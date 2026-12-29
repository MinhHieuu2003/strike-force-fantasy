<#
.SYNOPSIS
  Strike Force: Realmbreakers - Native 2D Cutout Rig Background Remover & Auto-Slicer
  Removes plain white (#FFFFFF) backgrounds via edge flood-fill (preserving interior white armor/robes/eyes!),
  applies gentle border defringing, and optionally slices Step 2 parts sheets into individual transparent PNG layers.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\tools\process_cutout_rig.ps1 -Mode all
#>
param(
  [ValidateSet('base', 'parts', 'all')]
  [string]$Mode = 'all',
  [int]$WhiteThreshold = 236,
  [int]$MaxChroma = 22,
  [int]$MinIslandPixels = 160,
  [int]$Padding = 18
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$rigRoot = Join-Path $root 'public\assets\cutout_rig'
$step1In = Join-Path $rigRoot 'step1_base'
$step1Out = Join-Path $rigRoot 'step1_clean'
$step2In = Join-Path $rigRoot 'step2_parts'
$step2Out = Join-Path $rigRoot 'parts'

New-Item -ItemType Directory -Force -Path $step1In, $step1Out, $step2In, $step2Out | Out-Null

# Compile fast C# LockBits processor once in-memory for instant RGBA flood-fill & connected-component slicing!
$csCode = @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;

public static class CutoutRigProcessor
{
    public class PartInfo
    {
        public string FileName;
        public int X, Y, Width, Height, PixelCount;
        public double PivotX, PivotY;
    }

    private static bool IsWhiteBg(byte r, byte g, byte b, int whiteThresh, int maxChroma)
    {
        int max = Math.Max(r, Math.Max(g, b));
        int min = Math.Min(r, Math.Min(g, b));
        return min >= whiteThresh && (max - min) <= maxChroma;
    }

    private static Bitmap LoadAs32bpp(string path)
    {
        using (var src = new Bitmap(path))
        {
            var bmp = new Bitmap(src.Width, src.Height, PixelFormat.Format32bppArgb);
            using (var g = Graphics.FromImage(bmp))
            {
                g.DrawImage(src, 0, 0, src.Width, src.Height);
            }
            return bmp;
        }
    }

    private static bool[] RemoveExteriorWhite(Bitmap bmp, int whiteThresh, int maxChroma, out byte[] pixels)
    {
        int w = bmp.Width, h = bmp.Height;
        var rect = new Rectangle(0, 0, w, h);
        var data = bmp.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        byte[] buf = new byte[Math.Abs(data.Stride) * h];
        Marshal.Copy(data.Scan0, buf, 0, buf.Length);
        int stride = data.Stride;

        bool[] isBg = new bool[w * h];
        var q = new Queue<int>();

        Action<int, int> trySeed = (sx, sy) =>
        {
            int idx = sy * w + sx;
            if (isBg[idx]) return;
            int off = sy * stride + sx * 4;
            if (IsWhiteBg(buf[off + 2], buf[off + 1], buf[off], whiteThresh, maxChroma))
            {
                isBg[idx] = true;
                q.Enqueue(idx);
            }
        };

        for (int x = 0; x < w; x++) { trySeed(x, 0); trySeed(x, h - 1); }
        for (int y = 0; y < h; y++) { trySeed(0, y); trySeed(w - 1, y); }

        int[] dx = { 1, -1, 0, 0 };
        int[] dy = { 0, 0, 1, -1 };

        while (q.Count > 0)
        {
            int cur = q.Dequeue();
            int cx = cur % w, cy = cur / w;
            for (int d = 0; d < 4; d++)
            {
                int nx = cx + dx[d], ny = cy + dy[d];
                if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
                int nidx = ny * w + nx;
                if (isBg[nidx]) continue;
                int off = ny * stride + nx * 4;
                if (IsWhiteBg(buf[off + 2], buf[off + 1], buf[off], whiteThresh, maxChroma))
                {
                    isBg[nidx] = true;
                    q.Enqueue(nidx);
                }
            }
        }

        // Apply alpha = 0 to exterior background + 1px soft defringe against white matte halo
        for (int y = 0; y < h; y++)
        {
            for (int x = 0; x < w; x++)
            {
                int idx = y * w + x;
                int off = y * stride + x * 4;
                if (isBg[idx])
                {
                    buf[off] = 0; buf[off + 1] = 0; buf[off + 2] = 0; buf[off + 3] = 0;
                    continue;
                }
                // Check if bordering background -> soften bright anti-aliased white fringe
                bool nearBg = false;
                for (int d = 0; d < 4; d++)
                {
                    int nx = x + dx[d], ny = y + dy[d];
                    if (nx >= 0 && nx < w && ny >= 0 && ny < h && isBg[ny * w + nx]) { nearBg = true; break; }
                }
                if (nearBg)
                {
                    byte b = buf[off], g = buf[off + 1], r = buf[off + 2];
                    int lum = (r + g + b) / 3;
                    int chroma = Math.Max(r, Math.Max(g, b)) - Math.Min(r, Math.Min(g, b));
                    // Keep dark ink outlines 100% opaque & crisp; smoothly feather only bright neutral white AA fringe!
                    if (lum > 215 && chroma < 24)
                    {
                        double keep = Math.Max(0.0, Math.Min(1.0, (whiteThresh - lum) / 40.0));
                        buf[off + 3] = (byte)(keep * 255);
                        double t = 1.0 - keep;
                        buf[off] = (byte)(b * keep + 59 * t);     // #3b (cool dark ink #1e293b)
                        buf[off + 1] = (byte)(g * keep + 41 * t); // #29
                        buf[off + 2] = (byte)(r * keep + 30 * t); // #1e
                    }
                    else if (lum > 185 && chroma < 18)
                    {
                        buf[off] = (byte)(b * 0.86);
                        buf[off + 1] = (byte)(g * 0.84);
                        buf[off + 2] = (byte)(r * 0.82);
                    }
                }
            }
        }

        Marshal.Copy(buf, 0, data.Scan0, buf.Length);
        bmp.UnlockBits(data);
        pixels = buf;
        return isBg;
    }

    public static string ProcessBaseSprite(string inPath, string outPath, int whiteThresh, int maxChroma, int pad)
    {
        using (var bmp = LoadAs32bpp(inPath))
        {
            byte[] pixels;
            bool[] isBg = RemoveExteriorWhite(bmp, whiteThresh, maxChroma, out pixels);
            int w = bmp.Width, h = bmp.Height;
            int minX = w, minY = h, maxX = -1, maxY = -1;
            for (int y = 0; y < h; y++)
            {
                for (int x = 0; x < w; x++)
                {
                    if (!isBg[y * w + x])
                    {
                        if (x < minX) minX = x;
                        if (x > maxX) maxX = x;
                        if (y < minY) minY = y;
                        if (y > maxY) maxY = y;
                    }
                }
            }
            if (maxX < minX) return "EMPTY";
            int cw = (maxX - minX + 1) + pad * 2;
            int ch = (maxY - minY + 1) + pad * 2;
            using (var cropped = new Bitmap(cw, ch, PixelFormat.Format32bppArgb))
            using (var g = Graphics.FromImage(cropped))
            {
                g.Clear(Color.Transparent);
                g.DrawImage(bmp, new Rectangle(pad, pad, maxX - minX + 1, maxY - minY + 1),
                                 new Rectangle(minX, minY, maxX - minX + 1, maxY - minY + 1), GraphicsUnit.Pixel);
                cropped.Save(outPath, ImageFormat.Png);
            }
            return string.Format("{0}x{1}", cw, ch);
        }
    }

    public static List<PartInfo> SlicePartsSheet(string inPath, string outDir, int whiteThresh, int maxChroma, int minPixels, int pad)
    {
        Directory.CreateDirectory(outDir);
        var parts = new List<PartInfo>();
        using (var bmp = LoadAs32bpp(inPath))
        {
            byte[] pixels;
            bool[] isBg = RemoveExteriorWhite(bmp, whiteThresh, maxChroma, out pixels);
            int w = bmp.Width, h = bmp.Height;
            int[] comp = new int[w * h];
            int compId = 0;
            int[] dx = { 1, -1, 0, 0, 1, -1, 1, -1 };
            int[] dy = { 0, 0, 1, -1, 1, 1, -1, -1 };
            var islands = new List<Tuple<int, int, int, int, int, int>>(); // id, minX, minY, maxX, maxY, count

            for (int y = 0; y < h; y++)
            {
                for (int x = 0; x < w; x++)
                {
                    int idx = y * w + x;
                    if (isBg[idx] || comp[idx] != 0) continue;
                    compId++;
                    var q = new Queue<int>();
                    comp[idx] = compId;
                    q.Enqueue(idx);
                    int minX = x, maxX = x, minY = y, maxY = y, count = 0;
                    while (q.Count > 0)
                    {
                        int cur = q.Dequeue();
                        count++;
                        int cx = cur % w, cy = cur / w;
                        if (cx < minX) minX = cx; if (cx > maxX) maxX = cx;
                        if (cy < minY) minY = cy; if (cy > maxY) maxY = cy;
                        for (int d = 0; d < 8; d++)
                        {
                            int nx = cx + dx[d], ny = cy + dy[d];
                            if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
                            int nidx = ny * w + nx;
                            if (!isBg[nidx] && comp[nidx] == 0)
                            {
                                comp[nidx] = compId;
                                q.Enqueue(nidx);
                            }
                        }
                    }
                    if (count >= minPixels)
                    {
                        islands.Add(Tuple.Create(compId, minX, minY, maxX, maxY, count));
                    }
                }
            }

            // Sort parts top-to-bottom (row buckets), left-to-right
            islands.Sort((a, b) =>
            {
                int rowA = a.Item3 / 120, rowB = b.Item3 / 120;
                return rowA != rowB ? rowA.CompareTo(rowB) : a.Item2.CompareTo(b.Item2);
            });

            int num = 1;
            foreach (var isl in islands)
            {
                int id = isl.Item1, minX = isl.Item2, minY = isl.Item3, maxX = isl.Item4, maxY = isl.Item5, cnt = isl.Item6;
                int pw = (maxX - minX + 1) + pad * 2;
                int ph = (maxY - minY + 1) + pad * 2;
                string fname = string.Format("part_{0:D2}.png", num);
                using (var partBmp = new Bitmap(pw, ph, PixelFormat.Format32bppArgb))
                {
                    for (int py = minY; py <= maxY; py++)
                    {
                        for (int px = minX; px <= maxX; px++)
                        {
                            if (comp[py * w + px] == id)
                            {
                                partBmp.SetPixel(px - minX + pad, py - minY + pad, bmp.GetPixel(px, py));
                            }
                        }
                    }
                    partBmp.Save(Path.Combine(outDir, fname), ImageFormat.Png);
                }
                parts.Add(new PartInfo
                {
                    FileName = fname,
                    X = minX, Y = minY, Width = pw, Height = ph, PixelCount = cnt,
                    PivotX = 0.5, PivotY = 0.5
                });
                num++;
            }
        }
        return parts;
    }
}
"@

if (-not ([System.Management.Automation.PSTypeName]'CutoutRigProcessor').Type) {
  Add-Type -TypeDefinition $csCode -ReferencedAssemblies System.Drawing
}

if ($Mode -eq 'base' -or $Mode -eq 'all') {
  $baseFiles = Get-ChildItem -LiteralPath $step1In -File | Where-Object { $_.Extension -match '^\.(png|jpg|jpeg|webp)$' }
  Write-Output "=== STEP 1 BASE SPRITES ($($baseFiles.Count) files) ==="
  foreach ($f in $baseFiles) {
    $outPng = Join-Path $step1Out ($f.BaseName + '.png')
    $dim = [CutoutRigProcessor]::ProcessBaseSprite($f.FullName, $outPng, $WhiteThreshold, $MaxChroma, $Padding)
    Write-Output "  [OK] $($f.Name) -> step1_clean\$($f.BaseName).png ($dim)"
  }
  $availBase = @(Get-ChildItem -LiteralPath $step1Out -File -Filter '*.png' | Select-Object -ExpandProperty BaseName | Sort-Object)
  @{ available = $availBase } | ConvertTo-Json -Depth 3 | Set-Content -LiteralPath (Join-Path $step1Out 'index.json') -Encoding UTF8
}

if ($Mode -eq 'parts' -or $Mode -eq 'all') {
  $sheetFiles = Get-ChildItem -LiteralPath $step2In -File | Where-Object { $_.Extension -match '^\.(png|jpg|jpeg|webp)$' }
  Write-Output "=== STEP 2 CUTOUT PARTS SHEETS ($($sheetFiles.Count) files) ==="
  foreach ($f in $sheetFiles) {
    $heroDir = Join-Path $step2Out $f.BaseName
    $parts = [CutoutRigProcessor]::SlicePartsSheet($f.FullName, $heroDir, $WhiteThreshold, $MaxChroma, $MinIslandPixels, 10)
    $manifest = [ordered]@{
      hero = $f.BaseName
      source = $f.Name
      partCount = $parts.Count
      slots = @{
        head = $null; hair_hat = $null; torso = $null; hips = $null;
        arm_f_upper = $null; arm_f_lower = $null; arm_b_upper = $null; arm_b_lower = $null;
        leg_f_upper = $null; leg_f_lower = $null; leg_b_upper = $null; leg_b_lower = $null;
        cape_cloth = $null; back_gear = $null
      }
      parts = @($parts | ForEach-Object {
        [ordered]@{
          file = $_.FileName; x = $_.X; y = $_.Y; w = $_.Width; h = $_.Height;
          pixels = $_.PixelCount; pivotX = $_.PivotX; pivotY = $_.PivotY
        }
      })
    }
    $manifest | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $heroDir 'manifest.json') -Encoding UTF8
    Write-Output "  [OK] $($f.Name) -> parts\$($f.BaseName)\ ($($parts.Count) cutout PNGs + manifest.json)"
  }
  $avail = @(Get-ChildItem -LiteralPath $step2Out -Directory | Where-Object { Test-Path (Join-Path $_.FullName 'manifest.json') } | Select-Object -ExpandProperty Name)
  @{ available = $avail } | ConvertTo-Json -Depth 3 | Set-Content -LiteralPath (Join-Path $step2Out 'index.json') -Encoding UTF8
}
