# Operator-only: hydrate Worker secrets from a local PowerShell SecretStore vault via wrangler stdin.
# Set LARPER67_KEYBOX_VAULT to your own vault name if it differs from the default.
# Values never touch the console, command strings, or any file.
# Usage: pwsh scripts/set-secrets.ps1 -App gateway|agents|bridge
param([Parameter(Mandatory = $true)][ValidateSet('gateway', 'agents', 'bridge')][string]$App)
$ErrorActionPreference = 'Stop'
$env:CLOUDFLARE_API_TOKEN = $null  # must use OAuth creds, not the DNS-scoped token
$vault = if ($env:LARPER67_KEYBOX_VAULT) { $env:LARPER67_KEYBOX_VAULT } else { 'larper67-keybox' }
$repo = Split-Path $PSScriptRoot -Parent

function Ensure-RandomSecret([string]$Name) {
    if (-not (Get-SecretInfo -Vault $vault -Name $Name -ErrorAction SilentlyContinue)) {
        $bytes = [byte[]]::new(32); [Security.Cryptography.RandomNumberGenerator]::Fill($bytes)
        Set-Secret -Vault $vault -Name $Name -Secret ([Convert]::ToHexString($bytes).ToLower())
        Write-Output "generated $Name"
    }
}

# secretName(worker) -> keyboxName
$maps = @{
    gateway = @{ SESSION_SECRET = 'LARPER67_SESSION_SECRET'; BRIDGE_TOKEN = 'LARPER67_BRIDGE_TOKEN' }
    agents  = @{ DEMO_PAYER_PK = 'LARPER67_PAYER_PK'; DEPLOYER_PK = 'LARPER67_DEPLOYER_PK' }
    bridge  = @{ BRIDGE_TOKEN = 'LARPER67_BRIDGE_TOKEN' }
}

Ensure-RandomSecret 'LARPER67_SESSION_SECRET'
Ensure-RandomSecret 'LARPER67_BRIDGE_TOKEN'

$dir = Join-Path $repo "apps\$App"
foreach ($entry in $maps[$App].GetEnumerator()) {
    $value = Get-Secret -Vault $vault -Name $entry.Value -AsPlainText
    Push-Location $dir
    try {
        $value | npx wrangler secret put $entry.Key | Out-Null
        Write-Output "set $($entry.Key) on $App"
    } finally { Pop-Location; $value = $null }
}
