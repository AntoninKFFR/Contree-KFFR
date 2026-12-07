param(
  [ValidateSet("tactical", "v4")][string]$Bot = "tactical"
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$stack = Join-Path $root '.local-bot-playtest'
$configDir = Join-Path $stack 'supabase'
New-Item -ItemType Directory -Force $configDir | Out-Null
Copy-Item -Path (Join-Path $root 'supabase/migrations') -Destination $configDir -Recurse -Force
@(
  'project_id = "contree-kffr-playtest"'
  '[api]'
  'port = 56421'
  'schemas = ["public", "graphql_public"]'
  'extra_search_path = ["public", "extensions"]'
  '[db]'
  'port = 56422'
  'shadow_port = 56420'
  'major_version = 15'
  '[studio]'
  'port = 56423'
  '[inbucket]'
  'port = 56424'
  '[auth]'
  'site_url = "http://127.0.0.1:3105"'
  'additional_redirect_urls = ["http://127.0.0.1:3105/**"]'
) | Set-Content (Join-Path $configDir 'config.toml')

$raw = supabase status --workdir $stack -o json 2>$null
if ($LASTEXITCODE -ne 0) {
  Write-Host "Démarrage de la base locale dédiée au test des bots."
  supabase start --workdir $stack --exclude studio,imgproxy,edge-runtime,logflare,vector,supavisor | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'Supabase local indisponible. Vérifie que Docker est démarré.' }
  $raw = supabase status --workdir $stack -o json 2>$null
  if ($LASTEXITCODE -ne 0) { throw 'Le statut de Supabase local est indisponible.' }
}
$local = $raw | ConvertFrom-Json
$api = [Uri]$local.API_URL
if ($api.Scheme -ne 'http' -or $api.Host -notin @('127.0.0.1', 'localhost') -or $api.Port -ne 56421) {
  throw 'L URL Supabase ne correspond pas à la base locale dédiée.'
}
$env:NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:56421'
$env:NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = $local.PUBLISHABLE_KEY ?? $local.ANON_KEY
$env:SUPABASE_SECRET_KEY = $local.SECRET_KEY ?? $local.SERVICE_ROLE_KEY
if (!$env:NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY -or !$env:SUPABASE_SECRET_KEY) {
  throw 'Clés de la base locale indisponibles.'
}
$env:COINCHE_LOCAL_PLAYTEST = $Bot
$env:NEXT_PUBLIC_LOCAL_TACTICAL_PLAYTEST = ($Bot -eq 'tactical').ToString().ToLowerInvariant()
$env:NEXT_PUBLIC_BOT_REVIEW_MODE = 'false'
Push-Location $root
try {
  Write-Host "Jeu local ($Bot) - http://127.0.0.1:3105"
  npm run dev -- --hostname 127.0.0.1 --port 3105
  exit $LASTEXITCODE
} finally {
  Pop-Location
}
