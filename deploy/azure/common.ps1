# Shared by the scripts of this folder: the names of the Azure resources and small helpers.
# The step by step is in docs/deploy-azure.md.

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

# Runs the Azure CLI and stops the script when it fails. Output goes back to the caller.
function Invoke-Az {
    $output = & az @args
    if ($LASTEXITCODE -ne 0) { throw "az $($args[0..2] -join ' ') failed (exit code $LASTEXITCODE)." }
    $output
}

# Returns the names of every resource. Names that must be unique in the whole of Azure end in a short suffix
# taken from the subscription id, so the same subscription always gets the same names.
function Get-SindicoNames {
    param([string] $Subscription, [string] $Prefix = 'sindico')

    if ($Subscription) { Invoke-Az account set --subscription $Subscription | Out-Null }
    $account = Invoke-Az account show -o json | ConvertFrom-Json
    $hash = [System.Security.Cryptography.SHA256]::HashData([System.Text.Encoding]::UTF8.GetBytes($account.id))
    $suffix = ([System.Convert]::ToHexString($hash)).Substring(0, 6).ToLowerInvariant()

    [pscustomobject]@{
        SubscriptionId   = $account.id
        SubscriptionName = $account.name
        Location         = 'westus3'
        ResourceGroup    = "rg-$Prefix-prod"
        Logs             = "log-$Prefix-prod"
        Plan             = "plan-$Prefix-prod"
        Api              = "$Prefix-api-$suffix"
        Web              = "$Prefix-web-$suffix"
        SqlServer        = "$Prefix-sql-$suffix"
        Storage          = "${Prefix}files$suffix"
        Container        = 'files'
        Database         = 'sindico'
        ActionGroup      = "ag-$Prefix-prod"
    }
}

# Returns a random text of letters and digits, safe inside a connection string.
function New-RandomText {
    param([int] $Length = 48)
    $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
    -join (1..$Length | ForEach-Object { $alphabet[[System.Security.Cryptography.RandomNumberGenerator]::GetInt32($alphabet.Length)] })
}

# Returns the names of the settings an app already has. Values are never read here.
function Get-AppSettingNames {
    param([string] $ResourceGroup, [string] $App)
    @(Invoke-Az webapp config appsettings list -g $ResourceGroup -n $App --query "[].name" -o tsv)
}

# Returns the value of one setting of an app, or nothing when it is not set. For the scripts that need a
# generated secret back (the restore test reads the database password this way); never print the result.
function Get-AppSetting {
    param([string] $ResourceGroup, [string] $App, [string] $Name)
    Invoke-Az webapp config appsettings list -g $ResourceGroup -n $App --query "[?name=='$Name'].value | [0]" -o tsv
}

# Sets app settings from a table. Goes through a file, so no value is put on a command line or on the screen.
# App Service keeps the settings encrypted and gives them to the container as environment variables; whoever
# may open the app in the portal can read them.
function Set-AppSettings {
    param([string] $ResourceGroup, [string] $App, [hashtable] $Settings)
    $file = Join-Path ([System.IO.Path]::GetTempPath()) ([System.IO.Path]::GetRandomFileName() + '.json')
    try {
        $Settings | ConvertTo-Json | Set-Content -Path $file -Encoding utf8
        Invoke-Az webapp config appsettings set -g $ResourceGroup -n $App --settings "@$file" --query "[].name" -o tsv | Out-Null
    }
    finally {
        Remove-Item $file -Force -ErrorAction SilentlyContinue
    }
}
# Runs SQL on the database as whoever is signed in to the Azure CLI (the administrator of the SQL server),
# with a token and no password. The server only lets in Azure services, so this computer is let in by a
# firewall rule that exists only while the command runs.
function Invoke-SqlAsMe {
    param([string] $ResourceGroup, [string] $Server, [string] $Database, [string] $Sql,
        # Returns the rows of a query, one text per row with the columns joined by " = ".
        [switch] $Read)
    $token = Invoke-Az account get-access-token --resource https://database.windows.net/ --query accessToken -o tsv
    $rule = $null
    try {
        for ($attempt = 1; ; $attempt++) {
            $connection = [System.Data.SqlClient.SqlConnection]::new("Server=tcp:$Server.database.windows.net,1433;Database=$Database;Encrypt=True;Connect Timeout=30")
            $connection.AccessToken = $token
            try {
                $connection.Open()
                $command = $connection.CreateCommand()
                $command.CommandText = $Sql
                if (-not $Read) { $command.ExecuteNonQuery() | Out-Null; return }
                $reader = $command.ExecuteReader()
                $rows = while ($reader.Read()) { (0..($reader.FieldCount - 1) | ForEach-Object { $reader.GetValue($_) }) -join ' = ' }
                return $rows
            }
            catch {
                if ($attempt -ge 8 -or $_.Exception.Message -notmatch "IP address '([\d\.]+)'") { throw }
                if (-not $rule) {
                    $rule = 'script-temporary'
                    Invoke-Az sql server firewall-rule create -g $ResourceGroup -s $Server -n $rule `
                        --start-ip-address $Matches[1] --end-ip-address $Matches[1] --query name -o tsv | Out-Null
                }
                Start-Sleep -Seconds 15
            }
            finally { $connection.Dispose() }
        }
    }
    finally {
        $token = $null
        if ($rule) { & az sql server firewall-rule delete -g $ResourceGroup -s $Server -n $rule 2>$null | Out-Null }
    }
}

# Reads a secret from the keyboard without showing it and returns it as text.
function Read-Secret {
    param([string] $Prompt)
    $secure = Read-Host -Prompt $Prompt -AsSecureString
    [System.Net.NetworkCredential]::new('', $secure).Password
}
