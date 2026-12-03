# Publie l'installateur sur tlicompanion.com/download (à lancer après « npm run dist »).
# Usage (depuis la racine du projet) : powershell -File server\deploy\release.ps1
param(
  # Adresse SSH du serveur : paramètre -Host_, variable TLI_DEPLOY_HOST ou fichier deploy\host.txt (non publié).
  [string]$Host_ = $env:TLI_DEPLOY_HOST,
  [string]$Key = "$env:USERPROFILE\.ssh\tli_deploy"
)
$ErrorActionPreference = "Stop"
if (-not $Host_) { $hostFile = Join-Path $PSScriptRoot "host.txt"; if (Test-Path $hostFile) { $Host_ = (Get-Content $hostFile -Raw).Trim() } }
if (-not $Host_) { throw "Adresse du serveur inconnue : cree server\deploy\host.txt (ex. root@1.2.3.4) ou definis TLI_DEPLOY_HOST." }
$root = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$version = (Get-Content (Join-Path $root "package.json") -Raw | ConvertFrom-Json).version
$exe = Join-Path $root "dist\TLI-Companion-Setup-$version.exe"
if (-not (Test-Path $exe)) { throw "Installateur introuvable : $exe (lance d'abord npm run dist)" }
$name = Split-Path $exe -Leaf
$size = (Get-Item $exe).Length
$sha = (Get-FileHash $exe -Algorithm SHA256).Hash.ToLower()
$latest = @{ version = $version; file = $name; size = $size; sha256 = $sha; date = (Get-Date).ToUniversalTime().ToString("o") } | ConvertTo-Json -Compress
$tmpJson = Join-Path $env:TEMP "tli-latest.json"
[IO.File]::WriteAllText($tmpJson, $latest)

$ssh = @("-i", $Key, "-o", "IdentitiesOnly=yes")
$dir = "/var/lib/tli-server/downloads"
ssh @ssh $Host_ "mkdir -p $dir"
scp @ssh $exe "${Host_}:$dir/$name"
# Mises à jour automatiques : latest.yml et le .blockmap générés par electron-builder.
$yml = Join-Path $root "dist\latest.yml"
$blockmap = "$exe.blockmap"
if (-not (Test-Path $yml)) { throw "latest.yml introuvable (vérifie la section publish de package.json)" }
if (Test-Path $blockmap) { scp @ssh $blockmap "${Host_}:$dir/$name.blockmap" }
# GitHub Releases (dépôt public) : l'installateur et le .blockmap y sont aussi envoyés, et le serveur redirige les
# téléchargements vers eux (github.json) : c'est GitHub qui envoie les 120 Mo, pas le serveur. Si l'envoi échoue,
# rien ne change : le serveur envoie le fichier lui-même. Besoin de gh (GitHub CLI) connecté au compte.
$repo = "julien-szy/tli-companion"
$tag = "v$version"
if (Get-Command gh -ErrorAction SilentlyContinue) {
  $assets = @($exe); if (Test-Path $blockmap) { $assets += $blockmap }
  # gh écrit sur stderr (« release not found », progression) : avec Stop, PowerShell 5.1 en ferait une erreur.
  $ErrorActionPreference = "Continue"
  gh release view $tag --repo $repo 2>&1 | Out-Null
  if ($LASTEXITCODE -ne 0) { gh release create $tag @assets --repo $repo --title "TLI Companion $version" --notes "Download: https://tlicompanion.com/download" }
  else { gh release upload $tag @assets --repo $repo --clobber }
  if ($LASTEXITCODE -eq 0) {
    $base = "https://github.com/$repo/releases/download/$tag"
    $map = @{ $name = "$base/$name" }
    if (Test-Path $blockmap) { $map["$name.blockmap"] = "$base/$name.blockmap" }
    $tmpGh = Join-Path $env:TEMP "tli-github.json"
    [IO.File]::WriteAllText($tmpGh, ($map | ConvertTo-Json -Compress))
    scp @ssh $tmpGh "${Host_}:$dir/github.json"
    Write-Output "GitHub Releases : $tag"
  } else { Write-Warning "GitHub Releases : envoi échoué, l'installateur reste servi par le serveur." }
  $ErrorActionPreference = "Stop"
} else { Write-Warning "gh introuvable : l'installateur reste servi par le serveur." }
scp @ssh $tmpJson "${Host_}:$dir/latest.json"
scp @ssh $yml "${Host_}:$dir/latest.yml"
# Garde seulement les 3 dernières versions.
ssh @ssh $Host_ "chown -R tli:tli $dir && cd $dir && ls -t TLI-Companion-Setup-*.exe | tail -n +4 | xargs -r -I{} rm -f {} {}.blockmap && curl -s http://127.0.0.1:8080/api/version"
Write-Output "`nPublié : $name ($([math]::Round($size / 1MB)) Mo)"
