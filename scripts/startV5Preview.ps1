param(
  [Parameter(Mandatory)][string]$LanIp,
  [Parameter(Mandatory)][string]$Stack,
  [ValidateSet("advanced_rules_v4", "advanced_rules_v5")][string]$Bot = "advanced_rules_v5"
)

$ErrorActionPreference = 'Stop'
if ($LanIp -notmatch '^(10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.)' -or
    -not (Get-NetIPAddress -AddressFamily IPv4 -IPAddress $LanIp -ErrorAction SilentlyContinue)) {
  throw 'Indique une adresse IPv4 privée de ce PC, accessible depuis ton iPhone.'
}
$root = Split-Path -Parent $PSScriptRoot
$stackConfig = Get-Content -Raw -LiteralPath (Join-Path $Stack 'supabase/config.toml')
if ($stackConfig -notmatch '(?m)^project_id\s*=\s*"contree-kffr-playtest"\s*$') {
  throw 'Le dossier doit correspondre à la base locale dédiée au test des bots.'
}
$localText = supabase status --workdir $Stack -o json 2>$null
if ($LASTEXITCODE -ne 0) { throw 'Démarre la base locale de test dans Docker Desktop.' }
$local = $localText | ConvertFrom-Json
$localUri = [Uri]$local.API_URL
if ($localUri.Scheme -ne 'http' -or $localUri.Host -notin @('127.0.0.1', 'localhost') -or
    $localUri.Port -ne 56421 -or $local.PUBLISHABLE_KEY -notlike 'sb_publishable_*') {
  throw 'Configuration de la base locale de test incompatible.'
}
foreach ($port in @(3115, 8086)) {
  if (Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue) {
    throw "Le port $port est déjà utilisé. Arrête les processus de la preview précédente."
  }
}
$preview = Join-Path $root '.local-bot-playtest'
New-Item -ItemType Directory -Force $preview | Out-Null
$env:COINCHE_LOCAL_PLAYTEST = 'v5'
$env:NEXT_PUBLIC_KFFR_NEW_GAME_BOT_PROFILE = $Bot
$env:NEXT_PUBLIC_LOCAL_TACTICAL_PLAYTEST = 'false'
$env:NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:56421'
$env:NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = $local.PUBLISHABLE_KEY
$env:SUPABASE_SECRET_KEY = $local.SECRET_KEY ?? $local.SERVICE_ROLE_KEY
$env:EXPO_PUBLIC_KFFR_LAN_PREVIEW = '1'
$env:EXPO_PUBLIC_KFFR_LAN_API = "http://${LanIp}:3115"
$env:EXPO_PUBLIC_SUPABASE_URL = "http://${LanIp}:56421"
$env:EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = $local.PUBLISHABLE_KEY
$env:REACT_NATIVE_PACKAGER_HOSTNAME = $LanIp
$env:EXPO_OFFLINE = $null
if (!$env:SUPABASE_SECRET_KEY) { throw 'Clé administrative locale indisponible.' }

$node = (Get-Command node.exe).Source
$web = Start-Process $node -WorkingDirectory $root -WindowStyle Hidden -PassThru `
  -ArgumentList @('node_modules/next/dist/bin/next', 'dev', '--hostname', '0.0.0.0', '--port', '3115') `
  -RedirectStandardOutput (Join-Path $preview 'web.log') -RedirectStandardError (Join-Path $preview 'web-errors.log')

# Metro reçoit uniquement la configuration client.
$env:SUPABASE_SECRET_KEY = $null
$metro = Start-Process $node -WorkingDirectory (Join-Path $root 'apps/mobile') -WindowStyle Hidden -PassThru `
  -ArgumentList @('node_modules/expo/bin/cli', 'start', '--go', '--lan', '--port', '8086') `
  -RedirectStandardOutput (Join-Path $preview 'metro.log') -RedirectStandardError (Join-Path $preview 'metro-errors.log')
@{ web = $web.Id; metro = $metro.Id; profile = $Bot; lan = $LanIp } |
  ConvertTo-Json | Set-Content -LiteralPath (Join-Path $preview 'processes.json')
$qr = Join-Path $preview 'Expo-Go-V5.png'
& $node (Join-Path $PSScriptRoot 'v5PreviewQr.mjs') "exp://${LanIp}:8086" $qr
if ($LASTEXITCODE -ne 0) { throw 'La génération du QR a échoué.' }
Write-Host "QR $qr"
Write-Host "PC http://localhost:3115"
Write-Host "Expo Go exp://${LanIp}:8086"
Write-Host "Processus et journaux $preview"
