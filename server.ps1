# Tiny local web server for "Kooftzim" (no installs needed: uses built-in Windows PowerShell).
# Listens on localhost only. Serves the project folder, plus:
#   GET  /ping       -> "ok" (used by start.bat)
#   POST /api/bench  -> appends a benchmark report to bench-results.jsonl
param([int]$Port = 8765, [string]$Root = $PSScriptRoot)

$ErrorActionPreference = 'Stop'
$rootFull = [System.IO.Path]::GetFullPath($Root).TrimEnd('\') + '\'
$mime = @{
  '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.mjs' = 'text/javascript; charset=utf-8'
  '.css' = 'text/css; charset=utf-8'; '.json' = 'application/json; charset=utf-8'; '.wasm' = 'application/wasm'
  '.task' = 'application/octet-stream'; '.png' = 'image/png'; '.jpg' = 'image/jpeg'; '.svg' = 'image/svg+xml'; '.webp' = 'image/webp'; '.woff2' = 'font/woff2'
  '.mp3' = 'audio/mpeg'; '.ogg' = 'audio/ogg'; '.wav' = 'audio/wav'; '.ico' = 'image/x-icon'; '.webmanifest' = 'application/manifest+json'; '.txt' = 'text/plain; charset=utf-8'
}
$utf8 = New-Object System.Text.UTF8Encoding($false)

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
try { $listener.Start() } catch { Write-Host "Could not listen on port $Port : $_"; exit 1 }
$Host.UI.RawUI.WindowTitle = "Kooftzim server :$Port"
Write-Host "Serving $rootFull on http://localhost:$Port/  (close this window to stop)"

function Send-Text($res, [int]$code, [string]$text) {
  $bytes = $utf8.GetBytes($text)
  $res.StatusCode = $code
  $res.ContentType = 'text/plain; charset=utf-8'
  $res.ContentLength64 = $bytes.Length
  $res.OutputStream.Write($bytes, 0, $bytes.Length)
}

while ($listener.IsListening) {
  $ctx = $listener.GetContext()
  $req = $ctx.Request; $res = $ctx.Response
  try {
    $path = [Uri]::UnescapeDataString($req.Url.AbsolutePath)
    if ($path -eq '/ping') {
      Send-Text $res 200 'ok'
    }
    elseif ($req.HttpMethod -eq 'POST' -and $path -eq '/api/bench') {
      $reader = New-Object System.IO.StreamReader($req.InputStream, $utf8)
      $body = $reader.ReadToEnd(); $reader.Close()
      if ($body.Length -gt 200000) { Send-Text $res 413 'too large' }
      else {
        $line = ($body -replace "[\r\n]+", ' ') + "`n"
        [System.IO.File]::AppendAllText((Join-Path $rootFull 'bench-results.jsonl'), $line, $utf8)
        Write-Host "Saved benchmark results to bench-results.jsonl"
        Send-Text $res 200 'saved'
      }
    }
    else {
      if ($path -eq '/') { $path = '/index.html' }
      $full = [System.IO.Path]::GetFullPath((Join-Path $rootFull $path.TrimStart('/')))
      if (-not $full.StartsWith($rootFull, [StringComparison]::OrdinalIgnoreCase) -or -not [System.IO.File]::Exists($full)) {
        Send-Text $res 404 'not found'
      }
      else {
        $ext = [System.IO.Path]::GetExtension($full).ToLower()
        $res.ContentType = if ($mime.ContainsKey($ext)) { $mime[$ext] } else { 'application/octet-stream' }
        $res.Headers.Add('Cache-Control', 'no-cache')
        $fs = [System.IO.File]::OpenRead($full)
        try { $res.ContentLength64 = $fs.Length; $fs.CopyTo($res.OutputStream) } finally { $fs.Close() }
      }
    }
  }
  catch { Write-Host "Request error: $($_.Exception.Message)" }
  finally { try { $res.Close() } catch { } }
}
