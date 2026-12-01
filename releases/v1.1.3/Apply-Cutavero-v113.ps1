param([switch]$VerifyOnly, [string]$ProductionUrl)
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$manifest = Get-Content -LiteralPath (Join-Path $root 'manifest.json') -Raw | ConvertFrom-Json
$front = Join-Path $HOME 'Documents\videograb\frontend'
$items = @($manifest.files.PSObject.Properties)
function Hash($p) { (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLowerInvariant() }
if ($VerifyOnly) {
    if (-not $ProductionUrl) { $ProductionUrl = Read-Host 'Paste your OFFICIAL production website URL (not a preview)' }
    $uri = [Uri]$ProductionUrl
    if (-not $uri.IsAbsoluteUri -or $uri.Scheme -ne 'https' -or $uri.UserInfo) { throw 'Expected a public HTTPS site URL.' }
    $base = $uri.GetLeftPart([UriPartial]::Authority)
    $temp = Join-Path $env:TEMP ('cutavero-verify-' + [Guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $temp | Out-Null
    $bad = @()
    try {
        foreach ($item in $items) {
            $url = $base + '/' + $item.Name + '?verify=' + [Guid]::NewGuid().ToString('N')
            $dest = Join-Path $temp 'response.bin'
            try {
                Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $dest -TimeoutSec 30 -Headers @{'Cache-Control'='no-cache'}
                if ((Hash $dest) -ne $item.Value.after) { throw 'Served bytes differ from this release.' }
                Write-Host ('OK ' + $item.Name) -ForegroundColor Green
            } catch {
                $bad += $item.Name
                Write-Host ('FAILED ' + $item.Name + ': ' + $_.Exception.Message) -ForegroundColor Red
            }
        }
        if ($bad.Count) { throw ('Official domain did not serve the exact release files: ' + ($bad -join ', ') + '. Check Vercel project, production alias and Root Directory; do not change the backend.') }
        Write-Host ('OFFICIAL FRONTEND VERIFIED: ' + $manifest.build) -ForegroundColor Green
    } finally { Remove-Item -LiteralPath $temp -Recurse -Force }
    exit
}
if (-not (Test-Path -LiteralPath (Join-Path $front 'index.html') -PathType Leaf)) { throw 'Expected frontend directory missing.' }
$link = Join-Path $front '.vercel\project.json'
if (-not (Test-Path -LiteralPath $link -PathType Leaf)) { throw 'No Vercel project link in the expected frontend folder. Do not link a new project; check the existing deployment directory.' }
$project = Get-Content -LiteralPath $link -Raw | ConvertFrom-Json
Write-Host ('Frontend folder: ' + $front)
Write-Host ('Linked Vercel project: ' + $project.projectName)
if ($project.settings -and $project.settings.rootDirectory -and $project.settings.rootDirectory -ne '.') { Write-Warning ('Project link reports Root Directory: ' + $project.settings.rootDirectory + '. Verify the Vercel dashboard is configured for this frontend folder before deployment.') }
foreach ($item in $items) {
    $relative = $item.Name.Replace('/', '\')
    $from = Join-Path (Join-Path $root 'files') $relative
    $to = Join-Path $front $relative
    if (-not (Test-Path -LiteralPath $from -PathType Leaf) -or (Hash $from) -ne $item.Value.after) { throw ('Package file missing or corrupted: ' + $relative) }
    if (Test-Path -LiteralPath $to -PathType Leaf) {
        $h = Hash $to
        if ($h -ne $item.Value.after -and $h -ne $item.Value.before) { throw ('Local file changed since your upload: ' + $relative + '. No writes performed.') }
    } elseif ($item.Value.before) { throw ('Expected original file missing: ' + $relative + '. No writes performed.') }
}
if ((Read-Host 'Verify the linked project is your existing Cutavero project. Type UPDATE to apply frontend files') -cne 'UPDATE') { throw 'Cancelled. No writes performed.' }
$backup = Join-Path $HOME ('Documents\Cutavero-Frontend-Backup-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + [Guid]::NewGuid().ToString('N').Substring(0,6))
New-Item -ItemType Directory -Path $backup | Out-Null
$existing = @(); $created = @()
try {
    foreach ($item in $items) {
        $relative = $item.Name.Replace('/', '\')
        $to = Join-Path $front $relative
        if (Test-Path -LiteralPath $to -PathType Leaf) {
            $save = Join-Path $backup $relative
            New-Item -ItemType Directory -Path (Split-Path $save -Parent) -Force | Out-Null
            Copy-Item -LiteralPath $to -Destination $save
            $existing += $relative
        } else { $created += $relative }
    }
    foreach ($item in $items) {
        $relative = $item.Name.Replace('/', '\')
        $to = Join-Path $front $relative
        New-Item -ItemType Directory -Path (Split-Path $to -Parent) -Force | Out-Null
        Copy-Item -LiteralPath (Join-Path (Join-Path $root 'files') $relative) -Destination $to -Force
        if ((Hash $to) -ne $item.Value.after) { throw ('Local write verification failed: ' + $relative) }
    }
} catch {
    foreach ($relative in $existing) { Copy-Item -LiteralPath (Join-Path $backup $relative) -Destination (Join-Path $front $relative) -Force }
    foreach ($relative in $created) { Remove-Item -LiteralPath (Join-Path $front $relative) -Force -ErrorAction SilentlyContinue }
    throw
}
Write-Host ('LOCAL FRONTEND VERIFIED: ' + $manifest.build) -ForegroundColor Green
Write-Host ('Backup: ' + $backup)
Write-Host 'No Vercel deployment or backend change has been made.'
Write-Host ('Deploy from: ' + $front)
