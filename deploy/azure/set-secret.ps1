<#
.SYNOPSIS
    Gives the API one secret of another company. Run by the owner.

.DESCRIPTION
    The value is typed here and not shown. It goes to the settings of the API app (environment variables,
    kept encrypted by App Service) through a temporary file, never on a command line.
    With -Value the setting is not a secret (the id of the phone number, the name of the template, the sender of the e-mails).

.EXAMPLE
    ./set-secret.ps1 -Subscription "Pay-As-You-Go" -Name MetaAccessToken

.EXAMPLE
    ./set-secret.ps1 -Subscription "Pay-As-You-Go" -Name MetaPhoneNumberId -Value 123456789012345
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)] [string] $Subscription,
    [Parameter(Mandatory)]
    [ValidateSet('MetaAccessToken', 'MetaAppSecret', 'MetaVerifyToken', 'AnthropicApiKey',
        'MetaPhoneNumberId', 'MetaNoticeTemplate', 'MetaApiVersion',
        'ResendApiKey', 'ResendFrom', 'SiteBaseUrl', 'AppleClientId', 'FacebookAppId', 'FacebookAppSecret')]
    [string] $Name,
    # Only for the settings that are not secrets.
    [string] $Value
)

. "$PSScriptRoot/common.ps1"
$n = Get-SindicoNames -Subscription $Subscription

$secrets = @{
    MetaAccessToken   = 'Meta__AccessToken'
    MetaAppSecret     = 'Meta__AppSecret'
    MetaVerifyToken   = 'Meta__VerifyToken'
    AnthropicApiKey   = 'Anthropic__ApiKey'
    ResendApiKey      = 'Resend__ApiKey'
    FacebookAppSecret = 'Facebook__AppSecret'
}
$plain = @{
    MetaPhoneNumberId  = 'Meta__PhoneNumberId'
    MetaNoticeTemplate = 'Meta__NoticeTemplate'
    MetaApiVersion     = 'Meta__ApiVersion'
    ResendFrom         = 'Resend__From'
    SiteBaseUrl        = 'Site__BaseUrl'
    AppleClientId      = 'Apple__ClientId'
    FacebookAppId      = 'Facebook__AppId'
}

if ($plain.ContainsKey($Name)) {
    if (-not $PSBoundParameters.ContainsKey('Value')) { throw "$Name is not a secret: pass it with -Value." }
    Set-AppSettings $n.ResourceGroup $n.Api @{ $plain[$Name] = $Value }
}
else {
    if ($PSBoundParameters.ContainsKey('Value')) { throw "$Name is a secret: do not pass -Value, the script asks for it." }
    $typed = Read-Secret "$Name (not shown)"
    if (-not $typed) { throw "Nothing was typed." }
    Set-AppSettings $n.ResourceGroup $n.Api @{ $secrets[$Name] = $typed.Trim() }
    $typed = $null
}

# Changing a setting restarts the app by itself.
Write-Host "$Name saved. The API is restarting."
