<#
.SYNOPSIS
    Proves that the backups can be restored: the database to a temporary server, and a deleted file from Blob Storage.

.DESCRIPTION
    Database: restores the backup of a few minutes ago to a new temporary server, counts the rows of a few
    tables there and on the real server, shows both side by side and deletes the temporary server.
    Files: uploads a small test blob, deletes it, brings it back from the deleted state and compares it with
    the original.

    Needs Docker running on this machine (psql runs from the postgres image). The temporary server is billed
    while it exists, about 5 US cents per hour. Nothing on the real server or among the real files is changed, except a
    firewall rule for this machine that is removed at the end.

.EXAMPLE
    ./restore-test.ps1 -Subscription "pampadevs-001"
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)] [string] $Subscription,
    # Skips the confirmation question.
    [switch] $Yes
)

. "$PSScriptRoot/common.ps1"
$n = Get-SindicoNames -Subscription $Subscription
$temporary = "$($n.Postgres)-restore-test"
$rule = 'restore-test-this-machine'
$tables = @('condos', 'users', 'memberships', 'units', 'tickets', 'notices', 'documents', 'chat_messages')

if (-not $Yes -and (Read-Host "Create the temporary server $temporary (about US$ 0.05 per hour, deleted at the end)? Type 'sim'") -ne 'sim') {
    Write-Host "Nothing was created."
    return
}

function Get-Counts {
    param([string] $Server)
    $query = ($tables | ForEach-Object { "select '$_' as t, count(*) from $_" }) -join ' union all '
    $query += " union all select 'last migration: ' || max(""MigrationId""), 0 from ""__EFMigrationsHistory"" order by 1"
    # The password lives only inside the connection string of the API app.
    $connection = Get-AppSetting $n.ResourceGroup $n.Api 'ConnectionStrings__Postgres'
    if ($connection -notmatch 'Password=([^;]+)') { throw "The API app has no database connection yet. Run provision.ps1 first." }
    $env:PGPASSWORD = $Matches[1]
    $connection = $null
    try {
        $rows = & docker run --rm -e PGPASSWORD -e PGSSLMODE=require postgres:17-alpine `
            psql -h "$Server.postgres.database.azure.com" -U $n.DatabaseUser -d $n.Database -At -F ' = ' -c $query
        if ($LASTEXITCODE -ne 0) { throw "psql could not read $Server." }
        $rows
    }
    finally {
        $env:PGPASSWORD = $null
    }
}

$myAddress = (Invoke-RestMethod -Uri 'https://api.ipify.org').Trim()
$restoreTime = (Get-Date).ToUniversalTime().AddMinutes(-10).ToString('yyyy-MM-ddTHH:mm:ssZ')

try {
    Write-Host "Restoring the database as it was at $restoreTime to $temporary (10 to 20 minutes)..."
    Invoke-Az postgres flexible-server restore -g $n.ResourceGroup -n $temporary --source-server $n.Postgres --restore-time $restoreTime --query name -o tsv | Out-Null

    foreach ($server in @($n.Postgres, $temporary)) {
        Invoke-Az postgres flexible-server firewall-rule create -g $n.ResourceGroup -n $server --rule-name $rule `
            --start-ip-address $myAddress --end-ip-address $myAddress --query name -o tsv | Out-Null
    }

    $real = Get-Counts $n.Postgres
    $restored = Get-Counts $temporary
    Write-Host ""
    Write-Host "Real server:";      $real | ForEach-Object { Write-Host "  $_" }
    Write-Host "Restored server:";  $restored | ForEach-Object { Write-Host "  $_" }
    Write-Host ""
    if (($real -join "`n") -eq ($restored -join "`n")) { Write-Host "DATABASE: the restored copy matches the real server." }
    else { Write-Host "DATABASE: the numbers differ. Rows written in the last 10 minutes explain a small difference; anything else needs a look." }
}
finally {
    Write-Host "Cleaning up..."
    & az postgres flexible-server firewall-rule delete -g $n.ResourceGroup -n $n.Postgres --rule-name $rule --yes 2>$null | Out-Null
    & az postgres flexible-server delete -g $n.ResourceGroup -n $temporary --yes 2>$null | Out-Null
}

Write-Host ""
Write-Host "Files: deleting a test blob and bringing it back..."
$folder = Join-Path ([System.IO.Path]::GetTempPath()) ("sindico-restore-" + [System.IO.Path]::GetRandomFileName())
$blob = "restore-test/" + [System.Guid]::NewGuid().ToString('N')
$common = @('--account-name', $n.Storage, '--container-name', $n.Container, '--name', $blob, '--auth-mode', 'login', '--only-show-errors')
try {
    New-Item -ItemType Directory -Path $folder | Out-Null
    $original = Join-Path $folder 'original'
    $restored = Join-Path $folder 'restored'
    [System.IO.File]::WriteAllText($original, "restore test of $(Get-Date -Format o)")
    Invoke-Az storage blob upload @common --file $original -o none
    Invoke-Az storage blob delete @common -o none
    Invoke-Az storage blob undelete @common -o none
    Invoke-Az storage blob download @common --file $restored -o none
    if ((Get-FileHash $original).Hash -eq (Get-FileHash $restored).Hash) { Write-Host "FILES: a deleted file was brought back identical to the original." }
    else { Write-Host "FILES: the file brought back differs from the original. This needs a look." }
    # The test blob is removed; like any deleted file, Azure still keeps it for 30 days.
    & az storage blob delete @common -o none 2>$null | Out-Null
}
finally {
    Remove-Item $folder -Recurse -Force -ErrorAction SilentlyContinue
}