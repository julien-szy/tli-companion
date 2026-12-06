# Lecture de la commande Sandlord (src/sandocr.js) : worker OCR (Windows.Media.Ocr) gardé ouvert. Protocole binaire sur stdin, par requête :
#   largeur (uint32 LE), hauteur (uint32 LE), puis largeur*hauteur*4 octets BGRA.
# Pas de texte base64 : les pixels ne passent que par un byte[] qu'on peut effacer.
# Réponse sur stdout, une ligne JSON. L'image n'existe que dans ce processus, en mémoire : aucun fichier,
# aucun StorageFile, aucun flux disque. Les tampons sont mis à zéro juste après la lecture.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
$null = [Windows.Graphics.Imaging.SoftwareBitmap, Windows.Foundation, ContentType = WindowsRuntime]
$null = [Windows.Globalization.Language, Windows.Foundation, ContentType = WindowsRuntime]
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
$eng = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
if (-not $eng) { $eng = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage([Windows.Globalization.Language]::new('en-US')) }
[Console]::Out.WriteLine('{"ready":true,"lang":"' + $eng.RecognizerLanguage.LanguageTag + '"}')
$in = [Console]::OpenStandardInput()
function Read-Exact([byte[]]$b) { $o = 0; while ($o -lt $b.Length) { $n = $in.Read($b, $o, $b.Length - $o); if ($n -le 0) { return $false }; $o += $n }; return $true }
$hdr = New-Object byte[] 8
while (Read-Exact $hdr) {
  $px = $null; $sb = $null
  try {
    $w = [BitConverter]::ToInt32($hdr, 0); $h = [BitConverter]::ToInt32($hdr, 4)
    if ($w -le 0 -or $h -le 0 -or $w * $h -gt 4096 * 4096) { throw 'taille invalide' }
    $px = New-Object byte[] ($w * $h * 4)
    if (-not (Read-Exact $px)) { break }
    $buf = [System.Runtime.InteropServices.WindowsRuntime.WindowsRuntimeBufferExtensions]::AsBuffer($px)
    $sb = [Windows.Graphics.Imaging.SoftwareBitmap]::CreateCopyFromBuffer($buf, [Windows.Graphics.Imaging.BitmapPixelFormat]::Bgra8, $w, $h, [Windows.Graphics.Imaging.BitmapAlphaMode]::Premultiplied)
    $task = $asTask.MakeGenericMethod([Windows.Media.Ocr.OcrResult]).Invoke($null, @($eng.RecognizeAsync($sb))); $task.Wait(-1) | Out-Null
    $words = foreach ($ln in $task.Result.Lines) { foreach ($wd in $ln.Words) { $r = $wd.BoundingRect; @{ t = $wd.Text; x = [int]$r.X; y = [int]$r.Y; w = [int]$r.Width; h = [int]$r.Height } } }
    [Console]::Out.WriteLine((ConvertTo-Json -Compress -Depth 3 @{ ok = $true; words = @($words) }))
  } catch {
    [Console]::Out.WriteLine((ConvertTo-Json -Compress @{ ok = $false; error = $_.Exception.Message }))
  } finally {
    if ($null -ne $px) { [Array]::Clear($px, 0, $px.Length) }   # efface les pixels
    if ($null -ne $sb) { $sb.Dispose() }
    $px = $null; $sb = $null; $buf = $null; $task = $null
    [GC]::Collect()
  }
}
