# Envoie le code du serveur sur le VPS et redémarre le service.
# Usage (depuis le dossier server) : powershell -File deploy\deploy.ps1
param(
  # Adresse SSH du serveur : paramètre -Host_, variable TLI_DEPLOY_HOST ou fichier deploy\host.txt (non publié).
  [string]$Host_ = $env:TLI_DEPLOY_HOST,
  [string]$Key = "$env:USERPROFILE\.ssh\tli_deploy"
)
$ErrorActionPreference = "Stop"
if (-not $Host_) { $hostFile = Join-Path $PSScriptRoot "host.txt"; if (Test-Path $hostFile) { $Host_ = (Get-Content $hostFile -Raw).Trim() } }
if (-not $Host_) { throw "Adresse du serveur inconnue : cree server\deploy\host.txt (ex. root@1.2.3.4) ou definis TLI_DEPLOY_HOST." }
$root = Split-Path $PSScriptRoot -Parent
$ssh = @("-i", $Key, "-o", "IdentitiesOnly=yes")

$tmp = Join-Path $env:TEMP "tli-server.tgz"
$parts = @("server.js", "db.js", "sanitize.js", "ai.js", "accounts.js", "social.js", "publicApi.js", "priceTools.js", "tobShare.js", "buildView.js", "accountBuilds.js", "accountChars.js", "beta.js", "beta-protocols.json", "guides.js", "datahub.js", "datahub-entities.js", "datahub-reviewers.js", "datahub-sources.json", "datahub-labels.json", "advice.js", "league.js", "leagues.js", "item_names_seed.json", "goods_seed.json", "item_cats.json", "loot_pacts.json", "package.json", "public")
# Extensions locales (non publiées) : envoyées si elles existent sur ce PC.
if (Test-Path (Join-Path $root "local")) { $parts += "local" }
# Tables de la base de données du jeu (node scripts/datahub-seed.js) : importées ou proposées au démarrage.
if (Test-Path (Join-Path $root "datahub-seed")) { $parts += "datahub-seed" }
tar -czf $tmp -C $root @parts
scp @ssh $tmp "${Host_}:/tmp/tli-server.tgz"
ssh @ssh $Host_ "tar -xzf /tmp/tli-server.tgz -C /opt/tli-server && rm /tmp/tli-server.tgz && systemctl restart tli-server && sleep 1 && systemctl is-active tli-server && curl -s http://127.0.0.1:8080/api/health"
