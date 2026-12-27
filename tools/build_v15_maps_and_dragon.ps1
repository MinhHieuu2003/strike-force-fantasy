$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$verifyDir = "C:\Users\ACER-FPT\.gemini\antigravity\brain\d463b0ae-f8be-44bc-8c10-0bbea85f9332\scratch"

Write-Host "=== Strike Force v15 Build: Blue Wind Dragon + 6x 4800x1350 Hand-Inked Maps ==="
$sw = [System.Diagnostics.Stopwatch]::StartNew()

$dragonPath = Join-Path $PSScriptRoot "WindDragonPainter.cs"
$mapPath    = Join-Path $PSScriptRoot "PaintedMapBuilder4800.cs"

Add-Type -ReferencedAssemblies "System.Drawing" -Path @($dragonPath, $mapPath)

# 1. Render 4-frame Wind Dragon (the blue) at 640x320 RGBA
$vfxDir = Join-Path $root "public\assets\vfx"
[RealmbreakersV15.WindDragonPainter]::RenderAll($vfxDir)

# 2. Render all 6 seamless 4800x1350 painted maps + slice tiles + composite previews + export maps.js + verify overlays
[RealmbreakersV15.PaintedMapBuilder4800]::BuildAll($root, $verifyDir)

$sw.Stop()
Write-Host ("=== DONE in {0:N2}s ===" -f $sw.Elapsed.TotalSeconds)
