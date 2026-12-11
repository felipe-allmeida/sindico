<#
.SYNOPSIS
    Creates (or brings up to date) everything the Sindico panel needs on Azure, in the West US 3 region.

.DESCRIPTION
    Safe to run again: what already exists is kept, and the generated secrets are not replaced.
    It asks for no secret. The database has no password: the API reaches it with the identity of its app.
    The session key is generated here and goes straight to the settings of the API app (environment
    variables, kept encrypted by App Service); the secrets that
    come from other companies (GitHub, Meta, Anthropic) are typed later by the owner, with set-registry.ps1
    and set-secret.ps1.

    The site and the API are two apps with two addresses. Until domain.ps1 runs, they answer on the temporary
    addresses Azure gives them.

    Creates resources that are billed every month. The list and the estimate are shown before anything is
    created. The step by step is in docs/deploy-azure.md.

.EXAMPLE
    ./provision.ps1 -Subscription "Pay-As-You-Go" -AdminEmail "someone@example.com" -GoogleClientId "123.apps.googleusercontent.com"
#>
[CmdletBinding()]
param(
    # Name or id of the Azure subscription that pays for the resources.
    [Parameter(Mandatory)] [string] $Subscription,
    # Google account of the administrator of the service, who creates the buildings.
    [Parameter(Mandatory)] [string] $AdminEmail,
    # Client ID of the Google sign-in button (public value).
    [Parameter(Mandatory)] [string] $GoogleClientId,
    # Optional. Who gets an e-mail when the site stops answering.
    [string] $AlertEmail,
    # Image tag both apps start with.
    [string] $ImageTag = 'latest',
    [string] $ImageRepository = 'ghcr.io/felipe-allmeida/sindico',
    # Skips the confirmation question.
    [switch] $Yes
)

. "$PSScriptRoot/common.ps1"
$n = Get-SindicoNames -Subscription $Subscription

Write-Host ""
Write-Host "Subscription: $($n.SubscriptionName) ($($n.SubscriptionId))"
Write-Host "Region:       $($n.Location)"
Write-Host ""
Write-Host "Billed every month (list prices read on 2026-12-10, US dollars, before taxes):"
Write-Host "  App Service plan B1 Linux ($($n.Plan)): site and API       about 12.41"
Write-Host "  Azure SQL Database, Basic, 2 GB ($($n.SqlServer))          about 4.90"
Write-Host "  Storage account, blobs ($($n.Storage))                     cents per GB"
Write-Host "  Logs (first 5 GB free) and alert                           cents"
Write-Host "  Total                                                      about 18"
Write-Host ""
if (-not $Yes -and (Read-Host "Create or update these resources? Type 'sim' to go on") -ne 'sim') {
    Write-Host "Nothing was created."
    return
}

# A subscription that never used a kind of resource refuses to create it (the error says the subscription was
# not found). Registering is free and is done once.
Write-Host "Resource providers..."
foreach ($provider in @('Microsoft.Storage', 'Microsoft.Web', 'Microsoft.Sql', 'Microsoft.OperationalInsights', 'Microsoft.Insights')) {
    $state = Invoke-Az provider show -n $provider --query registrationState -o tsv
    if ($state -ne 'Registered') { Invoke-Az provider register -n $provider --wait | Out-Null }
}

Write-Host "Resource group and logs..."
Invoke-Az group create -n $n.ResourceGroup -l $n.Location --query name -o tsv | Out-Null
Invoke-Az monitor log-analytics workspace create -g $n.ResourceGroup -n $n.Logs -l $n.Location --retention-time 30 --query name -o tsv | Out-Null
$me = Invoke-Az ad signed-in-user show --query id -o tsv

Write-Host "Storage for uploaded files..."
& az storage account show -g $n.ResourceGroup -n $n.Storage --query name -o tsv 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) {
    Invoke-Az storage account create -g $n.ResourceGroup -n $n.Storage -l $n.Location --sku Standard_LRS --kind StorageV2 `
        --min-tls-version TLS1_2 --https-only true --allow-blob-public-access false --query name -o tsv | Out-Null
}
# This is the backup of the files: every version of a blob is kept, and a deleted blob or a deleted container
# can be brought back for 30 days.
Invoke-Az storage account blob-service-properties update -g $n.ResourceGroup --account-name $n.Storage `
    --enable-versioning true --enable-delete-retention true --delete-retention-days 30 `
    --enable-container-delete-retention true --container-delete-retention-days 30 --query name -o tsv | Out-Null
& az storage container-rm show -g $n.ResourceGroup --storage-account $n.Storage -n $n.Container --query name -o tsv 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) {
    Invoke-Az storage container-rm create -g $n.ResourceGroup --storage-account $n.Storage -n $n.Container --query name -o tsv | Out-Null
}
$storageId = Invoke-Az storage account show -g $n.ResourceGroup -n $n.Storage --query id -o tsv
$blobEndpoint = Invoke-Az storage account show -g $n.ResourceGroup -n $n.Storage --query primaryEndpoints.blob -o tsv
# Whoever runs this script may read and write the files (the restore test and the load from Hetzner need it).
Invoke-Az role assignment create --assignee-object-id $me --assignee-principal-type User --role "Storage Blob Data Contributor" --scope $storageId --query id -o tsv | Out-Null

Write-Host "App Service plan and the two apps..."
& az appservice plan show -g $n.ResourceGroup -n $n.Plan --query name -o tsv 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) {
    Invoke-Az appservice plan create -g $n.ResourceGroup -n $n.Plan -l $n.Location --is-linux --sku B1 --query name -o tsv | Out-Null
}
foreach ($app in @(@{ Name = $n.Api; Image = 'api' }, @{ Name = $n.Web; Image = 'web' })) {
    & az webapp show -g $n.ResourceGroup -n $app.Name --query name -o tsv 2>$null | Out-Null
    if ($LASTEXITCODE -ne 0) {
        Invoke-Az webapp create -g $n.ResourceGroup -p $n.Plan -n $app.Name `
            --container-image-name "$ImageRepository/$($app.Image):$ImageTag" --https-only true --query name -o tsv | Out-Null
    }
}
$apiHost = Invoke-Az webapp show -g $n.ResourceGroup -n $n.Api --query defaultHostName -o tsv
$webHost = Invoke-Az webapp show -g $n.ResourceGroup -n $n.Web --query defaultHostName -o tsv

# The API reaches the files with its own identity: there is no storage key anywhere.
$apiIdentity = Invoke-Az webapp identity assign -g $n.ResourceGroup -n $n.Api --query principalId -o tsv
Invoke-Az role assignment create --assignee-object-id $apiIdentity --assignee-principal-type ServicePrincipal `
    --role "Storage Blob Data Contributor" --scope $storageId --query id -o tsv | Out-Null

Invoke-Az webapp config set -g $n.ResourceGroup -n $n.Api --always-on true --min-tls-version 1.2 --ftps-state Disabled `
    --http20-enabled true --generic-configurations '{\"healthCheckPath\": \"/up\"}' --query name -o tsv | Out-Null
Invoke-Az webapp config set -g $n.ResourceGroup -n $n.Web --always-on true --min-tls-version 1.2 --ftps-state Disabled `
    --http20-enabled true --generic-configurations '{\"healthCheckPath\": \"/healthz\"}' --query name -o tsv | Out-Null

$apiHas = Get-AppSettingNames $n.ResourceGroup $n.Api
$webHas = Get-AppSettingNames $n.ResourceGroup $n.Web

Write-Host "Database..."
# The server has no password at all: it only takes sign-ins from Microsoft Entra. Whoever runs this script is
# its administrator, and the API signs in with the identity of its app.
& az sql server show -g $n.ResourceGroup -n $n.SqlServer --query name -o tsv 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) {
    $upn = Invoke-Az ad signed-in-user show --query userPrincipalName -o tsv
    Invoke-Az sql server create -g $n.ResourceGroup -n $n.SqlServer -l $n.Location --enable-ad-only-auth `
        --external-admin-principal-type User --external-admin-name $upn --external-admin-sid $me `
        --minimal-tls-version 1.2 --query name -o tsv | Out-Null
}
# The rule 0.0.0.0 lets in connections that come from inside Azure, and nothing else.
Invoke-Az sql server firewall-rule create -g $n.ResourceGroup -s $n.SqlServer -n AllowAzureServices `
    --start-ip-address 0.0.0.0 --end-ip-address 0.0.0.0 --query name -o tsv | Out-Null
& az sql db show -g $n.ResourceGroup -s $n.SqlServer -n $n.Database --query name -o tsv 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) {
    # Basic keeps seven days of backups, restorable to any minute. A larger size is one command away:
    # az sql db update ... --service-objective S0.
    Invoke-Az sql db create -g $n.ResourceGroup -s $n.SqlServer -n $n.Database --edition Basic --capacity 5 `
        --max-size 2GB --backup-storage-redundancy Local --query name -o tsv | Out-Null
}
# The user of the API inside the database, made from the identifier of its identity, so the server does not
# need permission to look names up in the directory. It may change tables, because the API applies the migrations.
$apiClientId = Invoke-Az ad sp show --id $apiIdentity --query appId -o tsv
$sid = '0x' + [System.Convert]::ToHexString([guid]::Parse($apiClientId).ToByteArray())
Invoke-SqlAsMe $n.ResourceGroup $n.SqlServer $n.Database @"
IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = '$($n.Api)')
    CREATE USER [$($n.Api)] WITH SID = $sid, TYPE = E;
ALTER ROLE db_ddladmin ADD MEMBER [$($n.Api)];
ALTER ROLE db_datareader ADD MEMBER [$($n.Api)];
ALTER ROLE db_datawriter ADD MEMBER [$($n.Api)];
"@
$apiSettings = @{
    WEBSITES_PORT                       = '8080'
    WEBSITES_ENABLE_APP_SERVICE_STORAGE = 'false'
    Database__MigrateOnStart            = 'true'
    Files__BlobContainer                = "$($blobEndpoint.TrimEnd('/'))/$($n.Container)"
    Admin__Emails__0                    = $AdminEmail
    Google__ClientId                    = $GoogleClientId
    ConnectionStrings__Database         = "Server=tcp:$($n.SqlServer).database.windows.net,1433;Database=$($n.Database);Authentication=Active Directory Managed Identity;Encrypt=True"
}
if ($apiHas -notcontains 'Jwt__Key') { $apiSettings['Jwt__Key'] = New-RandomText 64 }
# Which addresses of the site may call the API. domain.ps1 adds the real one; a later run here keeps it.
if ($apiHas -notcontains 'Cors__Origins') { $apiSettings['Cors__Origins'] = "https://$webHost" }
Set-AppSettings $n.ResourceGroup $n.Api $apiSettings
$apiSettings = $null

$webSettings = @{
    WEBSITES_PORT                       = '80'
    WEBSITES_ENABLE_APP_SERVICE_STORAGE = 'false'
    # The page calls the API directly (API_PUBLIC). The other two only let nginx start: the image still
    # carries the /api route used on Hetzner, and it must point at a host that exists.
    API_UPSTREAM                        = "https://$apiHost"
    API_HOST                            = $apiHost
}
if ($webHas -notcontains 'API_PUBLIC') { $webSettings['API_PUBLIC'] = "https://$apiHost" }
Set-AppSettings $n.ResourceGroup $n.Web $webSettings

Write-Host "Logs and alert..."
$logsId = Invoke-Az monitor log-analytics workspace show -g $n.ResourceGroup -n $n.Logs --query id -o tsv
foreach ($name in @($n.Api, $n.Web)) {
    $appId = Invoke-Az webapp show -g $n.ResourceGroup -n $name --query id -o tsv
    Invoke-Az monitor diagnostic-settings create --name to-logs --resource $appId --workspace $logsId `
        --logs '[{\"category\":\"AppServiceConsoleLogs\",\"enabled\":true},{\"category\":\"AppServiceHTTPLogs\",\"enabled\":true},{\"category\":\"AppServicePlatformLogs\",\"enabled\":true}]' `
        --query name -o tsv | Out-Null
}
if ($AlertEmail) {
    $groupId = Invoke-Az monitor action-group create -g $n.ResourceGroup -n $n.ActionGroup --short-name sindico `
        --action email owner $AlertEmail --query id -o tsv
    $webId = Invoke-Az webapp show -g $n.ResourceGroup -n $n.Web --query id -o tsv
    $apiId = Invoke-Az webapp show -g $n.ResourceGroup -n $n.Api --query id -o tsv
    foreach ($target in @(@{ Name = 'site-fora-do-ar'; Id = $webId }, @{ Name = 'api-fora-do-ar'; Id = $apiId })) {
        Invoke-Az monitor metrics alert create -g $n.ResourceGroup -n $target.Name --scopes $target.Id `
            --condition "avg HealthCheckStatus < 100" --window-size 5m --evaluation-frequency 5m --severity 1 `
            --description "The health check of the app is failing." --action $groupId --query name -o tsv | Out-Null
    }
}

Write-Host ""
Write-Host "Done. Nothing answers yet: the apps cannot download the images before set-registry.ps1 runs."
Write-Host "  Site (temporary address): https://$webHost"
Write-Host "  API (temporary address):  https://$apiHost"
Write-Host "  Next: ./set-registry.ps1, then ./domain.ps1 (docs/deploy-azure.md, steps 3 and 4)."
