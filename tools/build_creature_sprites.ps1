<#
.SYNOPSIS
  Authentic Multi-Frame GIF Sprite Sheet & Creature Atlas Generator
  Builds zero-halo, zero-watermark, shared-anchor GPU Sprite Sheet PNGs + JSON metadata:
    - golem_blue.png / golem_red.png (from golem Q.png)
    - golem_colossus_{blue,red}_sheet.png + golem_colossus_sheet.json (58 real GIF frames from Golem .gif)
    - skel_melee_{blue,red}_sheet.png + skel_melee_sheet.json (53 real GIF frames from skeleton 2.gif)
    - skel_archer_{blue,red}_sheet.png + skel_archer_sheet.json (56 real GIF frames from skeleton.gif)
    - drake_{orig,red,blue}_sheet.png + drake_sheet.json (9 real GIF frames from Dragon in Map thiên Không.gif)
    - sky_dragon_{blue,red}_sheet.png + sky_dragon_sheet.json (20 real GIF frames from Dragon.gif)
  Supports reading directly from E:\Games\Game Vibe Code\Ảnh Thú Quái OR from pre-extracted contact sheets (-SheetDir).
#>
param(
  [string]$SrcDir = 'E:\Games\Game Vibe Code\Ảnh Thú Quái',
  [string]$SheetDir = ''
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$creDir = Join-Path $root 'public\assets\creatures'
$vfxDir = Join-Path $root 'public\assets\vfx'
New-Item -ItemType Directory -Force -Path $creDir | Out-Null
New-Item -ItemType Directory -Force -Path $vfxDir | Out-Null

$cs = @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class GifAtlasBuilderV2
{
    public static Bitmap Load32(string path)
    {
        using (var raw = new Bitmap(path))
        {
            var bmp = new Bitmap(raw.Width, raw.Height, PixelFormat.Format32bppArgb);
            using (var g = Graphics.FromImage(bmp))
            {
                g.CompositingMode = CompositingMode.SourceCopy;
                g.DrawImage(raw, 0, 0, raw.Width, raw.Height);
            }
            return bmp;
        }
    }

    public static Bitmap ExtractGifFrame(Image gifImg, FrameDimension dim, int idx)
    {
        gifImg.SelectActiveFrame(dim, idx);
        var bmp = new Bitmap(gifImg.Width, gifImg.Height, PixelFormat.Format32bppArgb);
        using (var g = Graphics.FromImage(bmp))
        {
            g.CompositingMode = CompositingMode.SourceCopy;
            g.DrawImage(gifImg, 0, 0, gifImg.Width, gifImg.Height);
        }
        return bmp;
    }

    public static Bitmap ExtractSheetCell(Bitmap sheet, int cellCols, int cellW, int cellH, int headerH, int idx)
    {
        int col = idx % cellCols;
        int row = idx / cellCols;
        int x = col * cellW + 1;
        int y = row * cellH + headerH;
        int w = cellW - 2;
        int h = cellH - headerH - 1;
        return CropRect(sheet, x, y, w, h);
    }

    public static Bitmap Clone32(Bitmap src)
    {
        var bmp = new Bitmap(src.Width, src.Height, PixelFormat.Format32bppArgb);
        using (var g = Graphics.FromImage(bmp))
        {
            g.CompositingMode = CompositingMode.SourceCopy;
            g.DrawImage(src, 0, 0, src.Width, src.Height);
        }
        return bmp;
    }

    public static Bitmap CropRect(Bitmap src, int x, int y, int w, int h)
    {
        x = Math.Max(0, x); y = Math.Max(0, y);
        w = Math.Max(1, Math.Min(src.Width - x, w));
        h = Math.Max(1, Math.Min(src.Height - y, h));
        var dst = new Bitmap(w, h, PixelFormat.Format32bppArgb);
        using (var g = Graphics.FromImage(dst))
        {
            g.CompositingMode = CompositingMode.SourceCopy;
            g.DrawImage(src, new Rectangle(0, 0, w, h), new Rectangle(x, y, w, h), GraphicsUnit.Pixel);
        }
        return dst;
    }

    public static Bitmap FlipH(Bitmap src)
    {
        var bmp = Clone32(src);
        bmp.RotateFlip(RotateFlipType.RotateNoneFlipX);
        return bmp;
    }

    public static void FloodRemoveBg(Bitmap bmp, Color[] bgCols, int tol, bool includeInteriorPockets, int maxPocketChroma, bool smoothWhiteFringe)
    {
        int w = bmp.Width, h = bmp.Height;
        var rect = new Rectangle(0, 0, w, h);
        var data = bmp.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        int len = Math.Abs(data.Stride) * h;
        byte[] buf = new byte[len];
        Marshal.Copy(data.Scan0, buf, 0, len);
        int stride = data.Stride;

        Func<int, bool> isBg = (idx) =>
        {
            byte a = buf[idx + 3];
            if (a < 18) return true;
            byte b = buf[idx], g = buf[idx + 1], r = buf[idx + 2];
            int chroma = Math.Max(r, Math.Max(g, b)) - Math.Min(r, Math.Min(g, b));
            if (chroma > maxPocketChroma) return false;
            foreach (var c in bgCols)
            {
                int dr = r - c.R, dg = g - c.G, db = b - c.B;
                if (Math.Abs(dr) <= tol && Math.Abs(dg) <= tol && Math.Abs(db) <= tol && (dr * dr + dg * dg + db * db) <= tol * tol * 2)
                    return true;
            }
            return false;
        };

        bool[] vis = new bool[w * h];
        var q = new Queue<int>();
        Action<int, int> push = (x, y) =>
        {
            int id = y * w + x;
            if (vis[id]) return;
            int off = y * stride + x * 4;
            if (isBg(off)) { vis[id] = true; q.Enqueue(id); }
        };

        for (int x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
        for (int y = 0; y < h; y++) { push(0, y); push(w - 1, y); }

        int[] dx = { 1, -1, 0, 0 };
        int[] dy = { 0, 0, 1, -1 };
        while (q.Count > 0)
        {
            int cur = q.Dequeue();
            int cx = cur % w, cy = cur / w;
            int off = cy * stride + cx * 4;
            buf[off] = buf[off + 1] = buf[off + 2] = buf[off + 3] = 0;
            for (int d = 0; d < 4; d++)
            {
                int nx = cx + dx[d], ny = cy + dy[d];
                if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
                int nid = ny * w + nx;
                if (vis[nid]) continue;
                if (isBg(ny * stride + nx * 4)) { vis[nid] = true; q.Enqueue(nid); }
            }
        }

        if (includeInteriorPockets)
        {
            int strictTol = Math.Max(8, tol - 4);
            for (int y = 1; y < h - 1; y++)
            {
                for (int x = 1; x < w - 1; x++)
                {
                    int off = y * stride + x * 4;
                    if (buf[off + 3] < 20) continue;
                    byte b = buf[off], g = buf[off + 1], r = buf[off + 2];
                    int chroma = Math.Max(r, Math.Max(g, b)) - Math.Min(r, Math.Min(g, b));
                    if (chroma > maxPocketChroma) continue;
                    bool hit = false;
                    foreach (var c in bgCols)
                    {
                        if (Math.Abs(r - c.R) <= strictTol && Math.Abs(g - c.G) <= strictTol && Math.Abs(b - c.B) <= strictTol)
                        {
                            if (c.B > c.R + 8 && b < r + 6) continue;
                            hit = true; break;
                        }
                    }
                    if (hit)
                    {
                        buf[off] = buf[off + 1] = buf[off + 2] = buf[off + 3] = 0;
                    }
                }
            }
        }

        if (smoothWhiteFringe)
        {
            for (int pass = 0; pass < 2; pass++)
            {
                byte[] copy = (byte[])buf.Clone();
                for (int y = 1; y < h - 1; y++)
                {
                    for (int x = 1; x < w - 1; x++)
                    {
                        int off = y * stride + x * 4;
                        if (copy[off + 3] < 16) continue;
                        bool nearTrans = false;
                        for (int d = 0; d < 4; d++)
                        {
                            if (copy[(y + dy[d]) * stride + (x + dx[d]) * 4 + 3] < 25) { nearTrans = true; break; }
                        }
                        if (!nearTrans) continue;
                        byte b = copy[off], g = copy[off + 1], r = copy[off + 2];
                        int lum = (r + g + b) / 3;
                        int chroma = Math.Max(r, Math.Max(g, b)) - Math.Min(r, Math.Min(g, b));
                        if (lum > 188 && chroma < 54)
                        {
                            double keep = Math.Max(0.0, Math.Min(1.0, (238 - lum) / 56.0));
                            buf[off + 3] = (byte)(copy[off + 3] * keep);
                            buf[off] = (byte)(b * 0.55);
                            buf[off + 1] = (byte)(g * 0.45);
                            buf[off + 2] = (byte)(r * 0.48);
                        }
                    }
                }
            }
        }

        Marshal.Copy(buf, 0, data.Scan0, len);
        bmp.UnlockBits(data);
    }

    public static void RemoveTinySpecks(Bitmap bmp, int minArea)
    {
        if (minArea <= 1) return;
        int w = bmp.Width, h = bmp.Height;
        var rect = new Rectangle(0, 0, w, h);
        var data = bmp.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        int len = Math.Abs(data.Stride) * h;
        byte[] buf = new byte[len];
        Marshal.Copy(data.Scan0, buf, 0, len);
        int stride = data.Stride;
        bool[] vis = new bool[w * h];
        int[] dx = { 1, -1, 0, 0, 1, -1, 1, -1 };
        int[] dy = { 0, 0, 1, -1, 1, 1, -1, -1 };

        for (int y = 0; y < h; y++)
        {
            for (int x = 0; x < w; x++)
            {
                int id = y * w + x;
                if (vis[id] || buf[y * stride + x * 4 + 3] < 20) continue;
                var comp = new List<int>();
                var q = new Queue<int>();
                vis[id] = true; q.Enqueue(id);
                while (q.Count > 0)
                {
                    int c = q.Dequeue();
                    comp.Add(c);
                    int cx = c % w, cy = c / w;
                    for (int d = 0; d < 8; d++)
                    {
                        int nx = cx + dx[d], ny = cy + dy[d];
                        if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
                        int nid = ny * w + nx;
                        if (vis[nid] || buf[ny * stride + nx * 4 + 3] < 20) continue;
                        vis[nid] = true; q.Enqueue(nid);
                    }
                }
                if (comp.Count < minArea)
                {
                    foreach (int c in comp)
                    {
                        int off = (c / w) * stride + (c % w) * 4;
                        buf[off] = buf[off + 1] = buf[off + 2] = buf[off + 3] = 0;
                    }
                }
            }
        }
        Marshal.Copy(buf, 0, data.Scan0, len);
        bmp.UnlockBits(data);
    }

    public static Rectangle GetAlphaBounds(Bitmap src)
    {
        int w = src.Width, h = src.Height;
        var data = src.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
        int len = Math.Abs(data.Stride) * h;
        byte[] buf = new byte[len];
        Marshal.Copy(data.Scan0, buf, 0, len);
        int stride = data.Stride;
        src.UnlockBits(data);

        int minX = w, minY = h, maxX = -1, maxY = -1;
        for (int y = 0; y < h; y++)
        {
            int row = y * stride;
            for (int x = 0; x < w; x++)
            {
                if (buf[row + x * 4 + 3] > 24)
                {
                    if (x < minX) minX = x; if (x > maxX) maxX = x;
                    if (y < minY) minY = y; if (y > maxY) maxY = y;
                }
            }
        }
        if (maxX < minX) return new Rectangle(0, 0, w, h);
        return new Rectangle(minX, minY, maxX - minX + 1, maxY - minY + 1);
    }

    public static Bitmap ScaleSize(Bitmap src, int nw, int nh, bool pixelArt)
    {
        var dst = new Bitmap(Math.Max(1, nw), Math.Max(1, nh), PixelFormat.Format32bppArgb);
        using (var g = Graphics.FromImage(dst))
        {
            g.Clear(Color.Transparent);
            g.InterpolationMode = pixelArt ? InterpolationMode.NearestNeighbor : InterpolationMode.HighQualityBicubic;
            g.PixelOffsetMode = pixelArt ? PixelOffsetMode.Half : PixelOffsetMode.HighQuality;
            g.DrawImage(src, 0, 0, nw, nh);
        }
        return dst;
    }

    public static Bitmap ScaleFit(Bitmap src, int maxDim, bool pixelArt)
    {
        double sc = Math.Min(1.0, (double)maxDim / Math.Max(src.Width, src.Height));
        return ScaleSize(src, (int)Math.Round(src.Width * sc), (int)Math.Round(src.Height * sc), pixelArt);
    }

    public static Bitmap RecolorCreature(Bitmap src, string mode)
    {
        if (mode == "orig") return Clone32(src);
        var bmp = Clone32(src);
        int w = bmp.Width, h = bmp.Height;
        var data = bmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        int len = Math.Abs(data.Stride) * h;
        byte[] buf = new byte[len];
        Marshal.Copy(data.Scan0, buf, 0, len);
        int stride = data.Stride;

        for (int y = 0; y < h; y++)
        {
            int row = y * stride;
            for (int x = 0; x < w; x++)
            {
                int i = row + x * 4;
                if (buf[i + 3] < 16) continue;
                double b = buf[i], g = buf[i + 1], r = buf[i + 2];
                double lum = 0.299 * r + 0.587 * g + 0.114 * b;
                double chroma = Math.Max(r, Math.Max(g, b)) - Math.Min(r, Math.Min(g, b));

                // Preserve pure white/cream hit-flash frames untouched!
                if (r > 236 && g > 236 && b > 224) continue;
                // Preserve crisp dark ink outlines untouched!
                double inkCut = (mode == "drake_red") ? 22 : 34;
                if (lum < inkCut && chroma < 24) continue;

                double nr = r, ng = g, nb = b;
                if (mode == "golem_blue")
                {
                    if (lum > 155 && r > b + 12) { nr = 145; ng = 235; nb = 255; }
                    else { nr = r * 0.78 + 8; ng = g * 0.96 + 10; nb = Math.Min(255, b * 1.28 + 18); }
                }
                else if (mode == "golem_red")
                {
                    if (lum > 155 && r > b + 12) { nr = 255; ng = 128; nb = 42; }
                    else { nr = Math.Min(255, r * 1.18 + 14); ng = g * 0.84; nb = b * 0.72; }
                }
                else if (mode == "colossus_blue")
                {
                    bool isSlash = (b > r + 14 && lum > 130);
                    bool isEye = (r > 195 && g > 130 && b < 80);
                    bool isLeather = (r > b + 24 && r > 65 && g < r * 0.85);
                    if (isSlash) { nr = Math.Min(255, r * 0.72 + 25); ng = Math.Min(255, g * 1.08 + 20); nb = Math.Min(255, b * 1.15 + 22); }
                    else if (isEye) { nr = 92; ng = 232; nb = 255; }
                    else if (isLeather) { nr = b * 0.65 + 18; ng = g * 0.95 + 22; nb = Math.Min(255, r * 1.18 + 25); }
                    else { nr = r * 0.84; ng = g * 0.98 + 6; nb = Math.Min(255, b * 1.16 + 14); }
                }
                else if (mode == "colossus_red")
                {
                    bool isSlash = (b > r + 14 && lum > 130);
                    bool isEye = (r > 195 && g > 130 && b < 80);
                    bool isLeather = (r > b + 24 && r > 65 && g < r * 0.85);
                    if (isSlash) { nr = Math.Min(255, b * 1.08 + 28); ng = Math.Min(255, g * 0.72 + 14); nb = Math.Max(20, r * 0.42); }
                    else if (isEye) { nr = 255; ng = 115; nb = 36; }
                    else if (isLeather) { nr = Math.Min(255, r * 1.18 + 12); ng = g * 0.62; nb = b * 0.58; }
                    else { nr = Math.Min(255, r * 1.06 + 8); ng = g * 0.82; nb = b * 0.78; }
                }
                else if (mode == "drake_blue")
                {
                    bool isEye = (r > 155 && g < 165 && b < 70);
                    bool isSpike = (r > b + 22 && g > b + 10 && r > 70);
                    if (isEye) { nr = 110; ng = 242; nb = 255; }
                    else if (isSpike) { nr = Math.Min(255, lum * 1.25 + 25); ng = Math.Min(255, lum * 1.45 + 32); nb = Math.Min(255, lum * 1.65 + 42); }
                    else { nr = r * 0.52; ng = g * 1.02 + 12; nb = Math.Min(255, b * 1.52 + 34); }
                }
                else if (mode == "drake_red")
                {
                    bool isEye = (r > 155 && g < 165 && b < 70);
                    bool isSpike = (r > b + 22 && g > b + 10 && r > 70);
                    if (isEye) { nr = 255; ng = 120; nb = 24; }
                    else if (isSpike) { nr = Math.Min(255, r * 1.28 + 18); ng = Math.Min(255, g * 1.12 + 8); nb = b * 0.75; }
                    else { nr = Math.Min(255, r * 1.58 + 30); ng = g * 0.62; nb = b * 0.56; }
                }
                else if (mode == "skydrg_blue")
                {
                    double warm = Math.Max(0, r - b);
                    nr = b * 0.68 + lum * 0.14;
                    ng = g * 0.88 + warm * 0.46 + 18;
                    nb = Math.Min(255, r * 1.10 + b * 0.24 + 28);
                }
                else if (mode == "skydrg_red")
                {
                    nr = Math.Min(255, r * 1.04); ng = g * 0.99; nb = Math.Min(255, b * 1.03);
                }
                else if (mode == "skel_blue")
                {
                    if (lum < 56) continue;
                    bool isSlash = (b > r + 10 && lum > 140);
                    bool isEye = (g > 155 && b > 155 && r < 120);
                    bool isCloth = (g > r + 4 && lum >= 56 && lum < 138 && (b - r) < 18);
                    if (isSlash) { nr = Math.Min(255, r * 0.62 + 28); ng = Math.Min(255, g * 1.06 + 22); nb = Math.Min(255, b * 1.14 + 24); }
                    else if (isEye) { nr = 56; ng = 238; nb = 255; }
                    else if (isCloth) { nr = r * 0.52; ng = g * 0.92 + 12; nb = Math.Min(255, b * 1.48 + 32); }
                }
                else if (mode == "skel_red")
                {
                    if (lum < 48) continue;
                    bool isSlash = (b > r + 10 && lum > 140);
                    bool isEye = (g > 155 && b > 155 && r < 120);
                    bool isLeatherCloth = (r > b + 14 && g < r * 0.82 && lum < 118);
                    bool isGreenCloth = (g > r + 4 && lum < 135 && (b - r) < 16);
                    if (isSlash) { nr = Math.Min(255, b * 1.08 + 26); ng = Math.Max(28, g * 0.44); nb = Math.Max(42, r * 0.56); }
                    else if (isEye) { nr = 255; ng = 52; nb = 82; }
                    else if (isLeatherCloth || isGreenCloth) { nr = Math.Min(255, r * 1.52 + 26); ng = g * 0.50; nb = b * 0.52; }
                }

                buf[i]     = (byte)Math.Max(0, Math.Min(255, nb));
                buf[i + 1] = (byte)Math.Max(0, Math.Min(255, ng));
                buf[i + 2] = (byte)Math.Max(0, Math.Min(255, nr));
            }
        }

        Marshal.Copy(buf, 0, data.Scan0, len);
        bmp.UnlockBits(data);
        return bmp;
    }

    public static double MeasureSpineNormY(Bitmap bmp, double x0Frac, double x1Frac)
    {
        int w = bmp.Width, h = bmp.Height;
        int x0 = (int)(w * x0Frac), x1 = (int)(w * x1Frac);
        double sum = 0; int cnt = 0;
        for (int x = x0; x <= x1; x++)
        {
            for (int y = 0; y < h; y++)
            {
                if (bmp.GetPixel(x, y).A > 120) { sum += y; cnt++; break; }
            }
        }
        return cnt > 0 ? (sum / cnt) / h : 0.35;
    }

    public static Bitmap PackAtlas(List<Bitmap> frames, int cols, int fw, int fh)
    {
        int rows = (int)Math.Ceiling(frames.Count / (double)cols);
        var atlas = new Bitmap(cols * fw, rows * fh, PixelFormat.Format32bppArgb);
        using (var g = Graphics.FromImage(atlas))
        {
            g.Clear(Color.Transparent);
            g.CompositingMode = CompositingMode.SourceCopy;
            for (int i = 0; i < frames.Count; i++)
            {
                int col = i % cols;
                int row = i / cols;
                g.DrawImage(frames[i], col * fw, row * fh, fw, fh);
            }
        }
        return atlas;
    }
}
"@

if (-not ([System.Management.Automation.PSTypeName]'GifAtlasBuilderV2').Type) {
  Add-Type -TypeDefinition $cs -ReferencedAssemblies System.Drawing
}

function Col($r,$g,$b) { [System.Drawing.Color]::FromArgb(255,$r,$g,$b) }

$useSheets = ($SheetDir -ne '' -and (Test-Path -LiteralPath $SheetDir))

function Build-GifAtlas {
  param(
    [string]$GifFileName,
    [string]$SheetFileName,
    [int]$SheetCols,
    [int]$SheetCellW,
    [int]$SheetCellH,
    [int[]]$FrameIndices,
    [int]$Cols,
    [double]$CropMaxYFrac,
    [bool]$FlipHorizontal,
    [object[]]$BgColors,
    [int]$BgTol,
    [bool]$IncludeInteriorPockets,
    [int]$MaxPocketChroma,
    [bool]$SmoothWhiteFringe,
    [int]$MinSpeckArea,
    [int]$MaxFrameDim,
    [bool]$PixelArt,
    [hashtable]$Variants,
    [string]$OutDir,
    [string]$MetaName,
    [hashtable]$Clips,
    [string]$SingleFramePrefix = '',
    [double]$SpineX0 = 0.30,
    [double]$SpineX1 = 0.65,
    [int]$SpineRefFrameIdx = 0
  )

  $rawFrames = New-Object System.Collections.Generic.List[System.Drawing.Bitmap]
  $minX = 99999; $minY = 99999; $maxX = -1; $maxY = -1
  $idleBounds = $null

  if ($useSheets) {
    $sp = Join-Path $SheetDir $SheetFileName
    Write-Output ("Building atlas from sheet {0} ({1} frames)..." -f $SheetFileName, $FrameIndices.Count)
    $sheetBmp = [GifAtlasBuilderV2]::Load32($sp)
    for ($idx = 0; $idx -lt $FrameIndices.Count; $idx++) {
      $fi = $FrameIndices[$idx]
      $f = [GifAtlasBuilderV2]::ExtractSheetCell($sheetBmp, $SheetCols, $SheetCellW, $SheetCellH, 20, $fi)
      if ($CropMaxYFrac -gt 0 -and $CropMaxYFrac -lt 1.0) {
        $cyLim = [int][Math]::Floor($f.Height * $CropMaxYFrac)
        $c = [GifAtlasBuilderV2]::CropRect($f, 0, 0, $f.Width, $cyLim)
        $f.Dispose(); $f = $c
      }
      if ($BgColors -and $BgColors.Count -gt 0) {
        [GifAtlasBuilderV2]::FloodRemoveBg($f, [System.Drawing.Color[]]$BgColors, $BgTol, $IncludeInteriorPockets, $MaxPocketChroma, $SmoothWhiteFringe)
      }
      if ($MinSpeckArea -gt 1) {
        [GifAtlasBuilderV2]::RemoveTinySpecks($f, $MinSpeckArea)
      }
      if ($FlipHorizontal) {
        $fl = [GifAtlasBuilderV2]::FlipH($f)
        $f.Dispose(); $f = $fl
      }
      $b = [GifAtlasBuilderV2]::GetAlphaBounds($f)
      if ($idx -eq 0) { $idleBounds = $b }
      if ($b.Left -lt $minX) { $minX = $b.Left }
      if ($b.Top -lt $minY) { $minY = $b.Top }
      if ($b.Right -gt $maxX) { $maxX = $b.Right }
      if ($b.Bottom -gt $maxY) { $maxY = $b.Bottom }
      $rawFrames.Add($f)
    }
    $sheetBmp.Dispose()
  } else {
    $gp = Join-Path $SrcDir $GifFileName
    Write-Output ("Building atlas from GIF {0} ({1} frames)..." -f $GifFileName, $FrameIndices.Count)
    $img = [System.Drawing.Image]::FromFile($gp)
    $dim = New-Object System.Drawing.Imaging.FrameDimension($img.FrameDimensionsList[0])
    for ($idx = 0; $idx -lt $FrameIndices.Count; $idx++) {
      $fi = $FrameIndices[$idx]
      $f = [GifAtlasBuilderV2]::ExtractGifFrame($img, $dim, $fi)
      if ($CropMaxYFrac -gt 0 -and $CropMaxYFrac -lt 1.0) {
        $cyLim = [int][Math]::Floor($f.Height * $CropMaxYFrac)
        $c = [GifAtlasBuilderV2]::CropRect($f, 0, 0, $f.Width, $cyLim)
        $f.Dispose(); $f = $c
      }
      if ($BgColors -and $BgColors.Count -gt 0) {
        [GifAtlasBuilderV2]::FloodRemoveBg($f, [System.Drawing.Color[]]$BgColors, $BgTol, $IncludeInteriorPockets, $MaxPocketChroma, $SmoothWhiteFringe)
      }
      if ($MinSpeckArea -gt 1) {
        [GifAtlasBuilderV2]::RemoveTinySpecks($f, $MinSpeckArea)
      }
      if ($FlipHorizontal) {
        $fl = [GifAtlasBuilderV2]::FlipH($f)
        $f.Dispose(); $f = $fl
      }
      $b = [GifAtlasBuilderV2]::GetAlphaBounds($f)
      if ($idx -eq 0) { $idleBounds = $b }
      if ($b.Left -lt $minX) { $minX = $b.Left }
      if ($b.Top -lt $minY) { $minY = $b.Top }
      if ($b.Right -gt $maxX) { $maxX = $b.Right }
      if ($b.Bottom -gt $maxY) { $maxY = $b.Bottom }
      $rawFrames.Add($f)
    }
    $img.Dispose()
  }

  $pad = 3
  $cx = [Math]::Max(0, $minX - $pad)
  $cy = [Math]::Max(0, $minY - $pad)
  $cw = [Math]::Min($rawFrames[0].Width - $cx, ($maxX - $minX) + $pad * 2)
  $ch = [Math]::Min($rawFrames[0].Height - $cy, ($maxY - $minY) + $pad * 2)

  $sc = [Math]::Min(1.0, [double]$MaxFrameDim / [Math]::Max($cw, $ch))
  $fw = [Math]::Max(1, [int][Math]::Round($cw * $sc))
  $fh = [Math]::Max(1, [int][Math]::Round($ch * $sc))

  $anchorXNorm = (($idleBounds.Left + $idleBounds.Width * 0.5) - $cx) / [double]$cw
  $footYNorm   = ($idleBounds.Bottom - $cy) / [double]$ch
  $bodyHNorm   = $idleBounds.Height / [double]$ch
  $bodyWNorm   = $idleBounds.Width / [double]$cw

  $croppedBase = New-Object System.Collections.Generic.List[System.Drawing.Bitmap]
  for ($i = 0; $i -lt $rawFrames.Count; $i++) {
    $cr = [GifAtlasBuilderV2]::CropRect($rawFrames[$i], $cx, $cy, $cw, $ch)
    $rawFrames[$i].Dispose()
    $rs = [GifAtlasBuilderV2]::ScaleSize($cr, $fw, $fh, $PixelArt)
    $cr.Dispose()
    $croppedBase.Add($rs)
  }

  $spineNormY = [GifAtlasBuilderV2]::MeasureSpineNormY($croppedBase[$SpineRefFrameIdx], $SpineX0, $SpineX1)

  foreach ($kv in $Variants.GetEnumerator()) {
    $outFile = $kv.Key
    $mode = $kv.Value
    $vFrames = New-Object System.Collections.Generic.List[System.Drawing.Bitmap]
    for ($i = 0; $i -lt $croppedBase.Count; $i++) {
      $vFrames.Add([GifAtlasBuilderV2]::RecolorCreature($croppedBase[$i], $mode))
    }
    $atlas = [GifAtlasBuilderV2]::PackAtlas($vFrames, $Cols, $fw, $fh)
    $atlas.Save((Join-Path $OutDir $outFile), [System.Drawing.Imaging.ImageFormat]::Png)
    $atlas.Dispose()

    if ($SingleFramePrefix -ne '') {
      $previewName = $outFile -replace '_sheet\.png$', '.png'
      if ($SingleFramePrefix -eq 'frame0_suffix') {
        $previewName = $outFile -replace '_sheet\.png$', '_0.png'
      }
      $vFrames[0].Save((Join-Path $OutDir $previewName), [System.Drawing.Imaging.ImageFormat]::Png)
    }
    foreach ($vf in $vFrames) { $vf.Dispose() }
  }

  foreach ($bf in $croppedBase) { $bf.Dispose() }

  $rows = [int][Math]::Ceiling($FrameIndices.Count / [double]$Cols)
  $meta = [ordered]@{
    frameW = $fw
    frameH = $fh
    cols = $Cols
    rows = $rows
    frameCount = $FrameIndices.Count
    anchorXNorm = [Math]::Round($anchorXNorm, 4)
    footYNorm = [Math]::Round($footYNorm, 4)
    bodyHNorm = [Math]::Round($bodyHNorm, 4)
    bodyWNorm = [Math]::Round($bodyWNorm, 4)
    spineNormY = [Math]::Round($spineNormY, 4)
    clips = $Clips
  }
  ($meta | ConvertTo-Json -Depth 5) | Set-Content -LiteralPath (Join-Path $OutDir $MetaName) -Encoding UTF8
  Write-Output ("  [OK] {0} ({1}x{2} per frame, {3}x{4} grid, anchorX={5:N3}, footY={6:N3}, bodyH={7:N3}, spineY={8:N3})" -f $MetaName, $fw, $fh, $Cols, $rows, $anchorXNorm, $footYNorm, $bodyHNorm, $spineNormY)
}

# 1. REGULAR GOLEM Q (golem Q.png — keep existing if running in sheet fallback mode)
if (-not $useSheets -and (Test-Path -LiteralPath (Join-Path $SrcDir 'golem Q.png'))) {
  Write-Output 'Processing Regular Golem Q (golem Q.png)...'
  $gRaw = [GifAtlasBuilderV2]::Load32((Join-Path $SrcDir 'golem Q.png'))
  [GifAtlasBuilderV2]::FloodRemoveBg($gRaw, @((Col 43 43 69)), 24, $false, 48, $false)
  [GifAtlasBuilderV2]::RemoveTinySpecks($gRaw, 30)
  $gFlip = [GifAtlasBuilderV2]::FlipH($gRaw)
  $gb = [GifAtlasBuilderV2]::GetAlphaBounds($gFlip)
  $gCrop = [GifAtlasBuilderV2]::CropRect($gFlip, [Math]::Max(0,$gb.Left-6), [Math]::Max(0,$gb.Top-6), $gb.Width+12, $gb.Height+12)
  $gBase = [GifAtlasBuilderV2]::ScaleFit($gCrop, 240, $true)
  $gBlue = [GifAtlasBuilderV2]::RecolorCreature($gBase, 'golem_blue')
  $gRed  = [GifAtlasBuilderV2]::RecolorCreature($gBase, 'golem_red')
  $gBlue.Save((Join-Path $creDir 'golem_blue.png'), [System.Drawing.Imaging.ImageFormat]::Png)
  $gRed.Save((Join-Path $creDir 'golem_red.png'), [System.Drawing.Imaging.ImageFormat]::Png)
  Write-Output ("  [OK] golem_blue/red.png ({0}x{1})" -f $gBase.Width, $gBase.Height)
  $gRaw.Dispose(); $gFlip.Dispose(); $gCrop.Dispose(); $gBase.Dispose(); $gBlue.Dispose(); $gRed.Dispose()
}

# 2. COLOSSUS GOLEM R (Golem .gif — 58 unique real frames: idle, walk, hit, attack w/ cyan smash & stone spikes, death!)
$colFrames = @(0..11) + @(26..37) + @(50..54) + @(57..75) + @(76..85)
$colClips = [ordered]@{
  idle   = [ordered]@{ start = 0;  count = 12; fps = 12; loop = $true }
  walk   = [ordered]@{ start = 12; count = 12; fps = 11; loop = $true }
  hit    = [ordered]@{ start = 24; count = 5;  fps = 14; loop = $false }
  attack = [ordered]@{ start = 29; count = 19; fps = 18; loop = $false; impactIdx = 9 }
  death  = [ordered]@{ start = 48; count = 10; fps = 12; loop = $false }
}
Build-GifAtlas `
  -GifFileName 'Golem .gif' -SheetFileName 'Golem__sheet.png' -SheetCols 8 -SheetCellW 200 -SheetCellH 180 `
  -FrameIndices $colFrames -Cols 8 -CropMaxYFrac 0.863 `
  -FlipHorizontal $true -BgColors @((Col 61 61 61), (Col 39 39 39)) -BgTol 11 `
  -IncludeInteriorPockets $false -MaxPocketChroma 14 -SmoothWhiteFringe $false -MinSpeckArea 8 `
  -MaxFrameDim 260 -PixelArt $true `
  -Variants @{ 'golem_colossus_blue_sheet.png' = 'colossus_blue'; 'golem_colossus_red_sheet.png' = 'colossus_red' } `
  -OutDir $creDir -MetaName 'golem_colossus_sheet.json' -Clips $colClips -SingleFramePrefix 'base'

# 3. SKELETON MELEE (skeleton 2.gif — 53 unique real frames: idle, walk, sword slash attack, jump, hit, death!)
$smFrames = @(0..3) + @(12..19) + @(36..50) + @(66..72) + @(80..83) + @(95..109)
$smClips = [ordered]@{
  idle   = [ordered]@{ start = 0;  count = 4;  fps = 7;  loop = $true }
  walk   = [ordered]@{ start = 4;  count = 8;  fps = 10; loop = $true }
  attack = [ordered]@{ start = 12; count = 15; fps = 18; loop = $false; impactIdx = 8 }
  jump   = [ordered]@{ start = 27; count = 7;  fps = 10; loop = $false }
  hit    = [ordered]@{ start = 34; count = 4;  fps = 12; loop = $false }
  death  = [ordered]@{ start = 38; count = 15; fps = 12; loop = $false }
}
Build-GifAtlas `
  -GifFileName 'skeleton 2.gif' -SheetFileName 'skeleton_2_sheet.png' -SheetCols 8 -SheetCellW 200 -SheetCellH 163 `
  -FrameIndices $smFrames -Cols 8 -CropMaxYFrac 1.0 `
  -FlipHorizontal $true -BgColors @((Col 92 99 110), (Col 104 111 122), (Col 114 121 132)) -BgTol 22 `
  -IncludeInteriorPockets $true -MaxPocketChroma 32 -SmoothWhiteFringe $false -MinSpeckArea 6 `
  -MaxFrameDim 220 -PixelArt $true `
  -Variants @{ 'skel_melee_blue_sheet.png' = 'skel_blue'; 'skel_melee_red_sheet.png' = 'skel_red' } `
  -OutDir $creDir -MetaName 'skel_melee_sheet.json' -Clips $smClips -SingleFramePrefix 'base'

# 4. SKELETON ARCHER (skeleton.gif — 59 unique real frames: idle, walk, quiver->draw->shoot bow, jump, hit, death!)
$saFrames = @(0..3) + @(12..19) + @(36..61) + @(88..94) + @(102..105) + @(117) + @(123..131)
$saClips = [ordered]@{
  idle   = [ordered]@{ start = 0;  count = 4;  fps = 7;  loop = $true }
  walk   = [ordered]@{ start = 4;  count = 8;  fps = 10; loop = $true }
  attack = [ordered]@{ start = 12; count = 26; fps = 22; loop = $false; impactIdx = 18 }
  jump   = [ordered]@{ start = 38; count = 7;  fps = 10; loop = $false }
  hit    = [ordered]@{ start = 45; count = 4;  fps = 12; loop = $false }
  death  = [ordered]@{ start = 49; count = 10; fps = 13; loop = $false }
}
Build-GifAtlas `
  -GifFileName 'skeleton.gif' -SheetFileName 'skeleton_sheet.png' -SheetCols 8 -SheetCellW 200 -SheetCellH 176 `
  -FrameIndices $saFrames -Cols 8 -CropMaxYFrac 1.0 `
  -FlipHorizontal $true -BgColors @((Col 92 99 110), (Col 104 111 122), (Col 114 121 132)) -BgTol 22 `
  -IncludeInteriorPockets $true -MaxPocketChroma 32 -SmoothWhiteFringe $false -MinSpeckArea 6 `
  -MaxFrameDim 220 -PixelArt $true `
  -Variants @{ 'skel_archer_blue_sheet.png' = 'skel_blue'; 'skel_archer_red_sheet.png' = 'skel_red' } `
  -OutDir $creDir -MetaName 'skel_archer_sheet.json' -Clips $saClips -SingleFramePrefix 'base'

# 5. DRAKE DRAGON (Dragon in Map thiên Không.gif — ALL 9 real wing-flap frames! Orig for Farum map, Red for Red Summoner!)
$drkBg = if ($useSheets) { @((Col 32 36 44)) } else { @() }
$drkTol = if ($useSheets) { 10 } else { 0 }
$drkFrames = @(0..8)
$drkClips = [ordered]@{
  fly = [ordered]@{ start = 0; count = 9; fps = 11; loop = $true }
}
Build-GifAtlas `
  -GifFileName 'Dragon in Map thiên Không.gif' -SheetFileName 'Dragon_in_Map_thi_n_Kh_ng_sheet.png' -SheetCols 8 -SheetCellW 200 -SheetCellH 295 `
  -FrameIndices $drkFrames -Cols 5 -CropMaxYFrac 1.0 `
  -FlipHorizontal $true -BgColors $drkBg -BgTol $drkTol `
  -IncludeInteriorPockets $false -MaxPocketChroma 20 -SmoothWhiteFringe $false -MinSpeckArea 8 `
  -MaxFrameDim 260 -PixelArt $false `
  -Variants @{ 'drake_orig_sheet.png' = 'orig'; 'drake_red_sheet.png' = 'drake_red'; 'drake_blue_sheet.png' = 'drake_blue' } `
  -OutDir $creDir -MetaName 'drake_sheet.json' -Clips $drkClips -SingleFramePrefix 'frame0_suffix' `
  -SpineX0 0.28 -SpineX1 0.65 -SpineRefFrameIdx 0

# 6. SKY DRAGON (Dragon.gif — ALL 20 real wing-flap frames! Blue for Blue Summoner, Red/Orig for Farum map!)
$skyFrames = @(0..19)
$skyClips = [ordered]@{
  fly = [ordered]@{ start = 0; count = 20; fps = 13; loop = $true }
}
Build-GifAtlas `
  -GifFileName 'Dragon.gif' -SheetFileName 'Dragon_sheet.png' -SheetCols 8 -SheetCellW 200 -SheetCellH 223 `
  -FrameIndices $skyFrames -Cols 5 -CropMaxYFrac 0.975 `
  -FlipHorizontal $false -BgColors @((Col 254 254 254), (Col 248 248 248)) -BgTol 24 `
  -IncludeInteriorPockets $true -MaxPocketChroma 30 -SmoothWhiteFringe $true -MinSpeckArea 14 `
  -MaxFrameDim 300 -PixelArt $false `
  -Variants @{ 'sky_dragon_blue_sheet.png' = 'skydrg_blue'; 'sky_dragon_red_sheet.png' = 'skydrg_red' } `
  -OutDir $vfxDir -MetaName 'sky_dragon_sheet.json' -Clips $skyClips -SingleFramePrefix 'frame0_suffix' `
  -SpineX0 0.28 -SpineX1 0.72 -SpineRefFrameIdx 0

Write-Output 'ALL AUTHENTIC GIF SPRITE SHEETS BUILT!'
