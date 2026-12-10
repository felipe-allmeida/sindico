<#
.SYNOPSIS
    Puts the site and the API on their own addresses, each with a free HTTPS certificate that Azure renews by itself.

.DESCRIPTION
    First run without -Bind: it only prints the four DNS records to create. After they exist, run with -Bind.
    With -Bind the two addresses are tied to the two apps, the API starts to accept calls from the address of
    the site, and the site starts to call the API on its address. The temporary addresses keep working.
    Made for subdomains (painel.example.com.br and api.painel.example.com.br).

    Pointing a name that is in use somewhere else (the server on Hetzner) to Azure takes it away from there:
    the DNS change is the moment of the switch.

.EXAMPLE
    ./domain.ps1 -Subscription "Pay-As-You-Go" -SiteDomain painel.example.com.br -ApiDomain api.painel.example.com.br
    ./domain.ps1 -Subscription "Pay-As-You-Go" -SiteDomain painel.example.com.br -ApiDomain api.painel.example.com.br -Bind
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)] [string] $Subscription,
    [Parameter(Mandatory)] [string] $SiteDomain,
    [Parameter(Mandatory)] [string] $ApiDomain,
    [switch] $Bind
)

. "$PSScriptRoot/common.ps1"
$n = Get-SindicoNames -Subscription $Subscription
$SiteDomain = $SiteDomain.Trim().ToLowerInvariant()
$ApiDomain = $ApiDomain.Trim().ToLowerInvariant()

$targets = @(
    @{ App = $n.Web; Domain = $SiteDomain }
    @{ App = $n.Api; Domain = $ApiDomain }
)
foreach ($t in $targets) {
    $t.Host = Invoke-Az webapp show -g $n.ResourceGroup -n $t.App --query defaultHostName -o tsv
    $t.Proof = Invoke-Az webapp show -g $n.ResourceGroup -n $t.App --query customDomainVerificationId -o tsv
}

if (-not $Bind) {
    Write-Host "Create these four records where the DNS of the domain is managed:"
    Write-Host ""
    foreach ($t in $targets) {
        Write-Host "  CNAME  $($t.Domain)  ->  $($t.Host)"
        Write-Host "  TXT    asuid.$($t.Domain)  ->  $($t.Proof)"
    }
    Write-Host ""
    Write-Host "The TXT records can be created at any time and change nothing. The CNAME records are the switch:"
    Write-Host "from then on the names answer from Azure. When all four answer, run this script again with -Bind."
    return
}

foreach ($t in $targets) {
    Invoke-Az webapp config hostname add -g $n.ResourceGroup --webapp-name $t.App --hostname $t.Domain --query "[].name" -o tsv | Out-Null
    Write-Host "$($t.Domain) accepted. Asking for the certificate (a few minutes)..."
    $thumbprint = Invoke-Az webapp config ssl create -g $n.ResourceGroup -n $t.App --hostname $t.Domain --query thumbprint -o tsv
    if (-not $thumbprint) {
        $thumbprint = Invoke-Az webapp config ssl list -g $n.ResourceGroup --query "[?subjectName=='$($t.Domain)'].thumbprint | [0]" -o tsv
    }
    if (-not $thumbprint) { throw "Azure did not return a certificate for $($t.Domain). Wait a few minutes and run again with -Bind." }
    Invoke-Az webapp config ssl bind -g $n.ResourceGroup -n $t.App --certificate-thumbprint $thumbprint --ssl-type SNI --query name -o tsv | Out-Null
}

# The API accepts calls from both addresses of the site; the site calls the API on its own address.
Set-AppSettings $n.ResourceGroup $n.Api @{ Cors__Origins = "https://$SiteDomain;https://$($targets[0].Host)" }
Set-AppSettings $n.ResourceGroup $n.Web @{ API_PUBLIC = "https://$ApiDomain" }

Write-Host "Done: https://$SiteDomain (site) and https://$ApiDomain (API)."
Write-Host "Check that https://$SiteDomain is among the authorized JavaScript origins of the Google Client ID."
Write-Host "The address Meta calls is now https://$ApiDomain/webhooks/meta (change it at Meta only when ready)."
