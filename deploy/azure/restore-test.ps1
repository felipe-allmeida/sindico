<#
.SYNOPSIS
    Proves that the backups can be restored: the database to a temporary database, and a deleted file from Blob Storage.

.DESCRIPTION
    Database: restores the backup of a few minutes ago to a new temporary database on the same SQL server,
    counts the rows of a few tables there and on the real database, shows both side by side and deletes the
    temporary database.
    Files: uploads a small test blob, deletes it, brings it back from the deleted state and compares it with
    the original.

    The temporary database is billed while it exists, less than one US cent per run. Nothing on the real
    database or among the real files is changed. This computer is let into the SQL server by a firewall rule
    that exists only while each query runs.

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
$temporary = "$($n.Database)-restore-test"
$tables = @('condos', 'users', 'memberships', 'units', 'tickets', 'notices', 'documents', 'chat_messages')

if (-not $Yes -and (Read-Host "Create the temporary database $temporary (less than US$ 0.01, deleted at the end)? Type 'sim'") -ne 'sim') {
    Write-Host "Nothing was created."
    return
}

function Get-Counts {
    param([string] $Database)
    $query = ($tables | ForEach-Object { "select '$_' as t, cast(count(*) as varchar(200)) as n from [$_]" }) -join ' union all '
    $query += " union all select 'last migration', cast(max(MigrationId) as varchar(200)) from [__EFMigrationsHistory] order by 1"
    Invoke-SqlAsMe $n.ResourceGroup $n.SqlServer $Database $query -Read
}

$restoreTime = (Get-Date).ToUniversalTime().AddMinutes(-10).ToString('yyyy-MM-ddTHH:mm:ssZ')

try {
    Write-Host "Restoring the database as it was at $restoreTime to $temporary (5 to 10 minutes)..."
    Invoke-Az sql db restore -g $n.ResourceGroup -s $n.SqlServer -n $n.Database --dest-name $temporary --time $restoreTime `
        --edition Basic --service-objective Basic --query name -o tsv | Out-Null

    $real = Get-Counts $n.Database
    $restored = Get-Counts $temporary
    Write-Host ""
    Write-Host "Real database:";      $real | ForEach-Object { Write-Host "  $_" }
    Write-Host "Restored database:";  $restored | ForEach-Object { Write-Host "  $_" }
    Write-Host ""
    if (($real -join "`n") -eq ($restored -join "`n")) { Write-Host "DATABASE: the restored copy matches the real database." }
    else { Write-Host "DATABASE: the numbers differ. Rows written in the last 10 minutes explain a small difference; anything else needs a look." }
}
finally {
    Write-Host "Cleaning up..."
    & az sql db delete -g $n.ResourceGroup -s $n.SqlServer -n $temporary --yes 2>$null | Out-Null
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
