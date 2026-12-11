<#
.SYNOPSIS
    Lets the GitHub Actions of this repository act on the Azure resource group, without any stored secret.

.DESCRIPTION
    Creates an identity in Microsoft Entra that only the main branch of the repository can use (OpenID Connect:
    GitHub proves who it is at each run, so there is no password to keep or renew), gives it the Contributor
    role on the resource group only, and writes the names the workflows need as variables of the repository.
    None of these values is a secret. Used by .github/workflows/deploy-azure.yml.

    Needs the GitHub CLI (gh) signed in with permission to change the repository.

.EXAMPLE
    ./github-oidc.ps1 -Subscription "Pay-As-You-Go" -SiteDomain painel.example.com.br -ApiDomain api.painel.example.com.br
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)] [string] $Subscription,
    # Addresses the deploy checks at the end.
    [Parameter(Mandatory)] [string] $SiteDomain,
    [Parameter(Mandatory)] [string] $ApiDomain,
    [string] $Repository = 'felipe-allmeida/sindico'
)

. "$PSScriptRoot/common.ps1"
$n = Get-SindicoNames -Subscription $Subscription
$display = 'sindico-github-actions'

$clientId = Invoke-Az ad app list --display-name $display --query "[0].appId" -o tsv
if (-not $clientId) { $clientId = Invoke-Az ad app create --display-name $display --query appId -o tsv }
$principal = Invoke-Az ad sp list --filter "appId eq '$clientId'" --query "[0].id" -o tsv
if (-not $principal) { $principal = Invoke-Az ad sp create --id $clientId --query id -o tsv }

# GitHub names the repository in two ways when it proves who it is: by name, and (newer) by name with the
# numeric ids of the owner and of the repository, which survive a rename. Both are accepted.
$ids = (& gh api "repos/$Repository" --jq '"\(.owner.id) \(.id)"') -split ' '
if ($LASTEXITCODE -ne 0 -or $ids.Count -ne 2) { throw "gh could not read the repository $Repository." }
$owner, $name = $Repository -split '/'
$subjects = [ordered]@{
    'main'     = "repo:${Repository}:ref:refs/heads/main"
    'main-ids' = "repo:$owner@$($ids[0])/$name@$($ids[1]):ref:refs/heads/main"
}
foreach ($entry in $subjects.GetEnumerator()) {
    $existing = Invoke-Az ad app federated-credential list --id $clientId --query "[?name=='$($entry.Key)'].name" -o tsv
    if ($existing) { continue }
    $file = Join-Path ([System.IO.Path]::GetTempPath()) ([System.IO.Path]::GetRandomFileName() + '.json')
    try {
        @{
            name      = $entry.Key
            issuer    = 'https://token.actions.githubusercontent.com'
            subject   = $entry.Value
            audiences = @('api://AzureADTokenExchange')
        } | ConvertTo-Json | Set-Content -Path $file -Encoding utf8
        Invoke-Az ad app federated-credential create --id $clientId --parameters "@$file" --query name -o tsv | Out-Null
    }
    finally { Remove-Item $file -Force -ErrorAction SilentlyContinue }
}

$scope = Invoke-Az group show -n $n.ResourceGroup --query id -o tsv
Invoke-Az role assignment create --assignee-object-id $principal --assignee-principal-type ServicePrincipal `
    --role Contributor --scope $scope --query id -o tsv | Out-Null

$tenant = Invoke-Az account show --query tenantId -o tsv
$variables = [ordered]@{
    AZURE_CLIENT_ID       = $clientId
    AZURE_TENANT_ID       = $tenant
    AZURE_SUBSCRIPTION_ID = $n.SubscriptionId
    AZURE_RESOURCE_GROUP  = $n.ResourceGroup
    AZURE_API_APP         = $n.Api
    AZURE_WEB_APP         = $n.Web
    AZURE_SITE_URL        = "https://$SiteDomain"
    AZURE_API_URL         = "https://$ApiDomain"
}
foreach ($entry in $variables.GetEnumerator()) {
    & gh variable set $entry.Key --repo $Repository --body $entry.Value
    if ($LASTEXITCODE -ne 0) { throw "gh could not set the variable $($entry.Key)." }
}
Write-Host "Done. The deploy-azure workflow can now run from the main branch."
