<#
.SYNOPSIS
  SFH Hand-Inked Comic Outline Harmonizer
  1. Adds crisp dark comic ink contours + strengthens faint pale lineart on:
     - Cleric (cleric_blue, cleric_red) cutout rig parts + step1_clean
     - Summoner (summoner_blue, summoner_red) cutout rig parts + step1_clean
  2. Adds crisp dark comic ink exterior silhouettes matching drake_red & the SFH maps on:
     - Blue Sky Dragon (sky_dragon_blue_sheet.png + sky_dragon_blue_0.png)
     - Regular Golem Q (golem_blue.png, golem_red.png)
     - Colossus Golem R (golem_colossus_blue_sheet.png, golem_colossus_red_sheet.png)
     - Skeleton Melee & Archer (skel_melee_{blue,red}_sheet.png, skel_archer_{blue,red}_sheet.png)
  (Explicitly leaves drake_red untouched per user request!)
#>
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$partsDir = Join-Path $root 'public\assets\cutout_rig\parts'
$step1Dir = Join-Path $root 'public\assets\cutout_rig\step1_clean'
$creDir   = Join-Path $root 'public\assets\creatures'
$vfxDir   = Join-Path $root 'public\assets\vfx'

$cs = @"
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class ComicInkHarmonizer
{
    private static Bitmap Load32(string path)
    {
        using (var raw = new Bitmap(path))
        {
            var bmp = new Bitmap(raw.Width, raw.Height, PixelFormat.Format32bppArgb);
            using (var g = Graphics.FromImage(bmp))
            {
                g.CompositingMode = System.Drawing.Drawing2D.CompositingMode.SourceCopy;
                g.DrawImage(raw, 0, 0, raw.Width, raw.Height);
            }
            return bmp;
        }
    }

    // Apply crisp comic ink silhouette outline + optional internal pale-lineart darkening inside a cell rectangle (ox,oy,cw,ch)
    public static void InkCell(byte[] buf, int stride, int ox, int oy, int cw, int ch,
        Color inkCol, double outRadius, double inRadius,
        bool darkenInternalLines, double lineThresh, double lineStrength,
        bool skipGlowPixels, bool protectTopJointCap, double topCapFrac)
    {
        // Detect if cell is a pure white hit-flash frame (skip outlining white flash frames!)
        int opaqueCnt = 0, whiteCnt = 0;
        for (int y = 0; y < ch; y++)
        {
            int row = (oy + y) * stride;
            for (int x = 0; x < cw; x++)
            {
                int off = row + (ox + x) * 4;
                if (buf[off + 3] > 60)
                {
                    opaqueCnt++;
                    if (buf[off + 2] > 234 && buf[off + 1] > 234 && buf[off] > 224) whiteCnt++;
                }
            }
        }
        if (opaqueCnt == 0) return;
        if (whiteCnt > opaqueCnt * 0.62) return;

        // Snapshot cell RGBA
        byte[] src = new byte[cw * ch * 4];
        bool[,] mask = new bool[cw, ch];
        for (int y = 0; y < ch; y++)
        {
            int row = (oy + y) * stride;
            for (int x = 0; x < cw; x++)
            {
                int off = row + (ox + x) * 4;
                int si = (y * cw + x) * 4;
                byte b = buf[off], g = buf[off + 1], r = buf[off + 2], a = buf[off + 3];
                src[si] = b; src[si + 1] = g; src[si + 2] = r; src[si + 3] = a;
                if (a > 72)
                {
                    bool isGlow = false;
                    if (skipGlowPixels)
                    {
                        double lum = 0.299 * r + 0.587 * g + 0.114 * b;
                        // Cyan / ice / fire / crimson slash glow arcs stay radiant without dark outline!
                        if ((b - r > 32 && lum > 150) || (r - b > 65 && g < 115 && lum > 120) || (r > 235 && g > 205 && b < 130))
                            isGlow = true;
                    }
                    if (!isGlow) mask[x, y] = true;
                }
            }
        }

        // 1. Optional: Strengthen faint pale/grey internal lineart (Summoner & Cleric anime thin lines -> crisp comic ink!)
        if (darkenInternalLines)
        {
            double[,] lumMap = new double[cw, ch];
            for (int y = 0; y < ch; y++)
                for (int x = 0; x < cw; x++)
                {
                    int si = (y * cw + x) * 4;
                    lumMap[x, y] = 0.299 * src[si + 2] + 0.587 * src[si + 1] + 0.114 * src[si];
                }

            int rN = 3;
            for (int y = rN; y < ch - rN; y++)
            {
                for (int x = rN; x < cw - rN; x++)
                {
                    int si = (y * cw + x) * 4;
                    if (src[si + 3] < 140) continue;
                    double lum = lumMap[x, y];
                    if (lum > 172) continue; // preserve bright whites/skin highlights
                    // Preserve warm skin tones & bright vivid blues/golds/reds
                    byte b = src[si], g = src[si + 1], r = src[si + 2];
                    int chroma = Math.Max(r, Math.Max(g, b)) - Math.Min(r, Math.Min(g, b));
                    if (chroma > 68 && lum > 72) continue;

                    // Compare to local max neighborhood luminance -> true thin lineart sits significantly darker than nearby fill!
                    double maxNear = lum;
                    for (int dy = -rN; dy <= rN; dy += 2)
                        for (int dx = -rN; dx <= rN; dx += 2)
                            if (mask[x + dx, y + dy] && lumMap[x + dx, y + dy] > maxNear)
                                maxNear = lumMap[x + dx, y + dy];

                    double contrast = maxNear - lum;
                    if (contrast > lineThresh || lum < 68)
                    {
                        double t = Math.Min(1.0, (lum < 68 ? 0.65 : ((contrast - lineThresh) / 48.0)) * lineStrength);
                        int off = (oy + y) * stride + (ox + x) * 4;
                        buf[off]     = (byte)(b * (1 - t) + inkCol.B * t);
                        buf[off + 1] = (byte)(g * (1 - t) + inkCol.G * t);
                        buf[off + 2] = (byte)(r * (1 - t) + inkCol.R * t);
                    }
                }
            }
        }

        // 2. Exterior + Slight-Inward Crisp Comic Ink Contour (Euclidean distance field!)
        int iOut = (int)Math.Ceiling(outRadius + 1.0);
        int iIn  = (int)Math.Ceiling(inRadius + 1.0);
        int topCapY = protectTopJointCap ? (int)(ch * topCapFrac) : -1;

        for (int y = 0; y < ch; y++)
        {
            if (protectTopJointCap && y < topCapY) continue;
            int row = (oy + y) * stride;
            for (int x = 0; x < cw; x++)
            {
                int off = row + (ox + x) * 4;
                int si = (y * cw + x) * 4;
                byte a = src[si + 3];

                if (!mask[x, y])
                {
                    // Transparent or semi-transparent outer pixel -> paint crisp exterior ink if within outRadius of opaque silhouette!
                    if (outRadius <= 0.05) continue;
                    // Skip if pixel is a glowing slash pixel
                    if (a > 72 && skipGlowPixels) continue;

                    double bestD2 = 1e9;
                    int y0 = Math.Max(0, y - iOut), y1 = Math.Min(ch - 1, y + iOut);
                    int x0 = Math.Max(0, x - iOut), x1 = Math.Min(cw - 1, x + iOut);
                    for (int ny = y0; ny <= y1; ny++)
                    {
                        int dy = ny - y;
                        int dy2 = dy * dy;
                        for (int nx = x0; nx <= x1; nx++)
                        {
                            if (!mask[nx, ny]) continue;
                            int dx = nx - x;
                            double d2 = dx * dx + dy2;
                            if (d2 < bestD2) bestD2 = d2;
                        }
                    }
                    if (bestD2 <= (outRadius + 0.85) * (outRadius + 0.85))
                    {
                        double d = Math.Sqrt(bestD2);
                        double cov = Math.Max(0.0, Math.Min(1.0, (outRadius + 0.65 - d) / 0.95));
                        byte outA = (byte)Math.Round(cov * 255.0);
                        if (outA > 10)
                        {
                            // Replace pale semi-transparent halo cleanly with solid dark ink!
                            buf[off]     = inkCol.B;
                            buf[off + 1] = inkCol.G;
                            buf[off + 2] = inkCol.R;
                            buf[off + 3] = Math.Max(outA, a > 12 ? (byte)Math.Min(255, outA + a / 3) : outA);
                        }
                    }
                }
                else if (inRadius > 0.05)
                {
                    // Interior pixel right along silhouette border -> blend crisp inward ink rim so outline is uniform even at bitmap edge!
                    double bestD2 = 1e9;
                    int y0 = Math.Max(0, y - iIn), y1 = Math.Min(ch - 1, y + iIn);
                    int x0 = Math.Max(0, x - iIn), x1 = Math.Min(cw - 1, x + iIn);
                    for (int ny = y0; ny <= y1; ny++)
                    {
                        int dy = ny - y;
                        int dy2 = dy * dy;
                        for (int nx = x0; nx <= x1; nx++)
                        {
                            if (mask[nx, ny]) continue;
                            int dx = nx - x;
                            double d2 = dx * dx + dy2;
                            if (d2 < bestD2) bestD2 = d2;
                        }
                    }
                    if (bestD2 <= (inRadius + 0.5) * (inRadius + 0.5))
                    {
                        double d = Math.Sqrt(bestD2);
                        double blend = Math.Max(0.0, Math.Min(1.0, (inRadius + 0.35 - d) / 0.95));
                        if (blend > 0.05)
                        {
                            buf[off]     = (byte)(buf[off]     * (1 - blend) + inkCol.B * blend);
                            buf[off + 1] = (byte)(buf[off + 1] * (1 - blend) + inkCol.G * blend);
                            buf[off + 2] = (byte)(buf[off + 2] * (1 - blend) + inkCol.R * blend);
                        }
                    }
                }
            }
        }
    }

    public static void ProcessSingle(string path, Color inkCol, double outRadius, double inRadius,
        bool darkenInternalLines, double lineThresh, double lineStrength,
        bool skipGlowPixels, bool protectTopJointCap, double topCapFrac)
    {
        var bmp = Load32(path);
        var rect = new Rectangle(0, 0, bmp.Width, bmp.Height);
        var data = bmp.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        int len = Math.Abs(data.Stride) * bmp.Height;
        byte[] buf = new byte[len];
        Marshal.Copy(data.Scan0, buf, 0, len);

        InkCell(buf, data.Stride, 0, 0, bmp.Width, bmp.Height, inkCol, outRadius, inRadius,
            darkenInternalLines, lineThresh, lineStrength, skipGlowPixels, protectTopJointCap, topCapFrac);

        Marshal.Copy(buf, 0, data.Scan0, len);
        bmp.UnlockBits(data);
        bmp.Save(path, ImageFormat.Png);
        bmp.Dispose();
    }

    public static void ProcessSheet(string sheetPath, string previewPath, int fw, int fh, int cols, int frameCount,
        Color inkCol, double outRadius, double inRadius,
        bool darkenInternalLines, double lineThresh, double lineStrength, bool skipGlowPixels)
    {
        var bmp = Load32(sheetPath);
        var rect = new Rectangle(0, 0, bmp.Width, bmp.Height);
        var data = bmp.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        int len = Math.Abs(data.Stride) * bmp.Height;
        byte[] buf = new byte[len];
        Marshal.Copy(data.Scan0, buf, 0, len);

        for (int f = 0; f < frameCount; f++)
        {
            int ox = (f % cols) * fw;
            int oy = (f / cols) * fh;
            if (ox + fw > bmp.Width || oy + fh > bmp.Height) continue;
            InkCell(buf, data.Stride, ox, oy, fw, fh, inkCol, outRadius, inRadius,
                darkenInternalLines, lineThresh, lineStrength, skipGlowPixels, false, 0);
        }

        Marshal.Copy(buf, 0, data.Scan0, len);
        bmp.UnlockBits(data);
        bmp.Save(sheetPath, ImageFormat.Png);

        if (!string.IsNullOrEmpty(previewPath))
        {
            using (var f0 = new Bitmap(fw, fh, PixelFormat.Format32bppArgb))
            using (var g = Graphics.FromImage(f0))
            {
                g.CompositingMode = System.Drawing.Drawing2D.CompositingMode.SourceCopy;
                g.DrawImage(bmp, new Rectangle(0, 0, fw, fh), new Rectangle(0, 0, fw, fh), GraphicsUnit.Pixel);
                f0.Save(previewPath, ImageFormat.Png);
            }
        }
        bmp.Dispose();
    }
}
"@

if (-not ([System.Management.Automation.PSTypeName]'ComicInkHarmonizer').Type) {
  Add-Type -TypeDefinition $cs -ReferencedAssemblies System.Drawing
}

function Col($r,$g,$b) { [System.Drawing.Color]::FromArgb(255,$r,$g,$b) }

$inkHero  = Col 18 22 34   # Matches Vanguard/Archer/Mage/Map crisp dark comic ink!
$inkBlue  = Col 16 22 36
$inkRed   = Col 32 18 22

# =========================================================================
# 1. CLERIC (Blue & Red) + SUMMONER (Blue & Red) CUTOUT RIGS & STEP1 SPRITES
# =========================================================================
foreach ($heroKey in @('cleric_blue', 'cleric_red', 'summoner_blue', 'summoner_red')) {
  $isSum = $heroKey.StartsWith('summoner')
  $hDir = Join-Path $partsDir $heroKey
  $lineStrength = if ($isSum) { 0.88 } else { 0.72 }
  $lineThresh   = if ($isSum) { 18.0 } else { 24.0 }

  # Process each cutout part with smart joint protection so elbows/hips stay seamless!
  $partSpecs = @(
    @{ file = 'head.png';        outR = 5.5; inR = 3.2; prot = $false; frac = 0.0 },
    @{ file = 'torso.png';       outR = 5.0; inR = 3.0; prot = $false; frac = 0.0 },
    @{ file = 'cape_cloth.png';  outR = 5.5; inR = 3.0; prot = $false; frac = 0.0 },
    @{ file = 'arm_b.png';       outR = 4.5; inR = 2.5; prot = $true;  frac = 0.16 },
    @{ file = 'arm_f_upper.png'; outR = 4.5; inR = 2.5; prot = $true;  frac = 0.18 },
    @{ file = 'arm_f_lower.png'; outR = 4.5; inR = 2.5; prot = $true;  frac = 0.22 },
    @{ file = 'leg_f.png';       outR = 4.8; inR = 2.5; prot = $true;  frac = 0.20 },
    @{ file = 'leg_b.png';       outR = 4.8; inR = 2.5; prot = $true;  frac = 0.20 }
  )
  foreach ($sp in $partSpecs) {
    $fp = Join-Path $hDir $sp.file
    if (Test-Path $fp) {
      [ComicInkHarmonizer]::ProcessSingle($fp, $inkHero, $sp.outR, $sp.inR, $true, $lineThresh, $lineStrength, $false, $sp.prot, $sp.frac)
    }
  }
  $s1p = Join-Path $step1Dir "$heroKey.png"
  if (Test-Path $s1p) {
    [ComicInkHarmonizer]::ProcessSingle($s1p, $inkHero, 6.0, 3.0, $true, $lineThresh, $lineStrength, $false, $false, 0.0)
  }
  Write-Output "[OK] Harmonized comic ink outlines for $heroKey"
}

# =========================================================================
# 2. BLUE SKY DRAGON (`sky_dragon_blue_sheet.png` + `sky_dragon_blue_0.png`)
#    (Explicitly leaves `drake_red` 100% untouched!)
# =========================================================================
$skyMeta = Get-Content -Raw (Join-Path $vfxDir 'sky_dragon_sheet.json') | ConvertFrom-Json
[ComicInkHarmonizer]::ProcessSheet(
  (Join-Path $vfxDir 'sky_dragon_blue_sheet.png'),
  (Join-Path $vfxDir 'sky_dragon_blue_0.png'),
  [int]$skyMeta.frameW, [int]$skyMeta.frameH, [int]$skyMeta.cols, [int]$skyMeta.frameCount,
  $inkBlue, 1.8, 0.9, $true, 26.0, 0.58, $false
)
Write-Output '[OK] Harmonized comic ink outlines for sky_dragon_blue_sheet.png (20f)'

# =========================================================================
# 3. REGULAR GOLEM Q (`golem_blue.png`, `golem_red.png`)
# =========================================================================
[ComicInkHarmonizer]::ProcessSingle((Join-Path $creDir 'golem_blue.png'), $inkBlue, 2.2, 1.2, $false, 30.0, 0.0, $false, $false, 0.0)
[ComicInkHarmonizer]::ProcessSingle((Join-Path $creDir 'golem_red.png'),  $inkRed,  2.2, 1.2, $false, 30.0, 0.0, $false, $false, 0.0)
Write-Output '[OK] Harmonized comic ink outlines for golem_blue.png & golem_red.png'

# =========================================================================
# 4. COLOSSUS GOLEM R (`golem_colossus_{blue,red}_sheet.png`, 58f)
# =========================================================================
$colMeta = Get-Content -Raw (Join-Path $creDir 'golem_colossus_sheet.json') | ConvertFrom-Json
[ComicInkHarmonizer]::ProcessSheet(
  (Join-Path $creDir 'golem_colossus_blue_sheet.png'),
  (Join-Path $creDir 'golem_colossus_blue.png'),
  [int]$colMeta.frameW, [int]$colMeta.frameH, [int]$colMeta.cols, [int]$colMeta.frameCount,
  $inkBlue, 1.15, 0.55, $false, 30.0, 0.0, $true
)
[ComicInkHarmonizer]::ProcessSheet(
  (Join-Path $creDir 'golem_colossus_red_sheet.png'),
  (Join-Path $creDir 'golem_colossus_red.png'),
  [int]$colMeta.frameW, [int]$colMeta.frameH, [int]$colMeta.cols, [int]$colMeta.frameCount,
  $inkRed, 1.15, 0.55, $false, 30.0, 0.0, $true
)
Write-Output '[OK] Harmonized comic ink outlines for golem_colossus_blue/red_sheet.png (58f)'

# =========================================================================
# 5. SKELETON MELEE & SKELETON ARCHER (Blue & Red)
# =========================================================================
$smMeta = Get-Content -Raw (Join-Path $creDir 'skel_melee_sheet.json') | ConvertFrom-Json
[ComicInkHarmonizer]::ProcessSheet(
  (Join-Path $creDir 'skel_melee_blue_sheet.png'),
  (Join-Path $creDir 'skel_melee_blue.png'),
  [int]$smMeta.frameW, [int]$smMeta.frameH, [int]$smMeta.cols, [int]$smMeta.frameCount,
  $inkHero, 1.15, 0.50, $false, 30.0, 0.0, $true
)
[ComicInkHarmonizer]::ProcessSheet(
  (Join-Path $creDir 'skel_melee_red_sheet.png'),
  (Join-Path $creDir 'skel_melee_red.png'),
  [int]$smMeta.frameW, [int]$smMeta.frameH, [int]$smMeta.cols, [int]$smMeta.frameCount,
  $inkHero, 1.15, 0.50, $false, 30.0, 0.0, $true
)

$saMeta = Get-Content -Raw (Join-Path $creDir 'skel_archer_sheet.json') | ConvertFrom-Json
[ComicInkHarmonizer]::ProcessSheet(
  (Join-Path $creDir 'skel_archer_blue_sheet.png'),
  (Join-Path $creDir 'skel_archer_blue.png'),
  [int]$saMeta.frameW, [int]$saMeta.frameH, [int]$saMeta.cols, [int]$saMeta.frameCount,
  $inkHero, 1.15, 0.50, $false, 30.0, 0.0, $true
)
[ComicInkHarmonizer]::ProcessSheet(
  (Join-Path $creDir 'skel_archer_red_sheet.png'),
  (Join-Path $creDir 'skel_archer_red.png'),
  [int]$saMeta.frameW, [int]$saMeta.frameH, [int]$saMeta.cols, [int]$saMeta.frameCount,
  $inkHero, 1.15, 0.50, $false, 30.0, 0.0, $true
)
Write-Output '[OK] Harmonized comic ink outlines for skel_melee & skel_archer (Blue & Red)'
