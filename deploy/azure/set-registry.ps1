<#
.SYNOPSIS
    Gives the two apps the credential that downloads the images from GHCR. Run by the owner: it asks for a token.

.DESCRIPTION
    The token is a GitHub personal access token with the read:packages scope only. It is typed here, not shown,
    and kept by App Service with the app (encrypted at rest). It never goes to the repository.

.EXAMPLE
    ./set-registry.ps1 -Subscription "pampadevs-001" -GitHubUser "felipe-allmeida"
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)] [string] $Subscription,
    [Parameter(Mandatory)] [string] $GitHubUser
)

. "$PSScriptRoot/common.ps1"
$n = Get-SindicoNames -Subscription $Subscription

$token = Read-Secret "GitHub token with read:packages (not shown)"
if (-not $token) { throw "No token was typed." }

foreach ($app in @($n.Api, $n.Web)) {
    Set-AppSettings $n.ResourceGroup $app @{
        DOCKER_REGISTRY_SERVER_URL      = 'https://ghcr.io'
        DOCKER_REGISTRY_SERVER_USERNAME = $GitHubUser
        DOCKER_REGISTRY_SERVER_PASSWORD = $token
    }
    Invoke-Az webapp restart -g $n.ResourceGroup -n $app | Out-Null
}
$token = $null

$webHost = Invoke-Az webapp show -g $n.ResourceGroup -n $n.Web --query defaultHostName -o tsv
$apiHost = Invoke-Az webapp show -g $n.ResourceGroup -n $n.Api --query defaultHostName -o tsv
Write-Host "Saved. The apps are downloading the images; the first start takes a few minutes."
Write-Host "Check: https://$webHost/healthz (site) and https://$apiHost/up (API)."
