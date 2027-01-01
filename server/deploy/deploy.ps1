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

# Archive au nom unique pour chaque envoi (ici et sur le serveur), supprimée à la fin même en cas d'échec : deux
# déploiements lancés en même temps ne s'écrasent plus, et une ancienne archive plus grosse ne laisse plus d'octets en
# trop à la fin (« trailing garbage », refusé par tar sur le serveur).
$id = "{0}-{1}" -f (Get-Date -Format "yyyyMMddHHmmss"), ([guid]::NewGuid().ToString("N").Substring(0, 8))
$tmp = Join-Path $env:TEMP "tli-server-$id.tgz"
$remote = "/tmp/tli-server-$id.tgz"
$parts = @("server.js", "db.js", "sanitize.js", "ai.js", "accounts.js", "social.js", "publicApi.js", "priceTools.js", "tobShare.js", "buildView.js", "buildVersions.js", "buildCard.js", "siteSearch.js", "accountBuilds.js", "accountChars.js", "beta.js", "beta-protocols.json", "guides.js", "datahub.js", "datahub-entities.js", "datahub-reviewers.js", "datahub-sources.json", "datahub-labels.json", "advice.js", "league.js", "leagues.js", "item_names_seed.json", "goods_seed.json", "tlidb-icons.json", "item_cats.json", "loot_pacts.json", "package.json", "public")
# Modules npm du serveur (WebAssembly et JavaScript seulement, sans binaire natif : copiés tels quels depuis ce PC).
# Avant le premier envoi : npm ci --omit=dev dans le dossier server. Sans eux, pas d'image d'aperçu des builds.
if (Test-Path (Join-Path $root "node_modules")) { $parts += "node_modules" } else { Write-Warning "server\node_modules absent : lance 'npm ci --omit=dev' dans server (images d'apercu des builds)." }
# Extensions locales (non publiées) : envoyées si elles existent sur ce PC.
if (Test-Path (Join-Path $root "local")) { $parts += "local" }
# Tables de la base de données du jeu (node scripts/datahub-seed.js) : importées ou proposées au démarrage.
if (Test-Path (Join-Path $root "datahub-seed")) { $parts += "datahub-seed" }
$sent = $false
try {
  tar -czf $tmp -C $root @parts
  if ($LASTEXITCODE -ne 0) { throw "tar a echoue (code $LASTEXITCODE)." }
  $sent = $true
  scp @ssh $tmp "${Host_}:$remote"
  if ($LASTEXITCODE -ne 0) { throw "scp a echoue (code $LASTEXITCODE)." }
  # Sur le serveur, l'archive est supprimée à la sortie du shell (trap EXIT), que l'extraction réussisse ou non.
  ssh @ssh $Host_ "trap 'rm -f $remote' EXIT; tar -xzf $remote -C /opt/tli-server && systemctl restart tli-server && sleep 1 && systemctl is-active tli-server && curl -s http://127.0.0.1:8080/api/health"
  if ($LASTEXITCODE -ne 0) { throw "deploiement sur le serveur echoue (code $LASTEXITCODE)." }
  $sent = $false
} finally {
  Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue
  # Envoi interrompu avant la commande distante (scp coupé…) : archive partielle éventuelle retirée du serveur.
  if ($sent) { try { ssh @ssh $Host_ "rm -f $remote" } catch {} }
}
