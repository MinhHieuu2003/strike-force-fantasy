<#
.SYNOPSIS
  Slices a 2x2 plain-white-background weapon sprite sheet into 4 crisp transparent RGBA PNG cutouts.
  Uses edge-BFS flood-fill (preserving interior white/cream parchment pages & specular highlights!),
  gentle outer border defringing, optional minor noise island removal, and tight balanced cropping.
#>
param(
  [Parameter(Mandatory=$true)][string]$SheetPath,
  [Parameter(Mandatory=$true)][string]$TopLeftOut,
  [Parameter(Mandatory=$true)][string]$TopRightOut,
  [Parameter(Mandatory=$true)][string]$BottomLeftOut,
  [Parameter(Mandatory=$true)][string]$BottomRightOut,
  [int]$WhiteThreshold = 234,
  [int]$MaxChroma = 26,
  [int]$Padding = 12,
  [int]$MaxDim = 512
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$cs = @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;

public static class WeaponSheetSlicer
{
    private static bool IsWhiteBg(byte r, byte g, byte b, int whiteThresh, int maxChroma)
    {
        int max = Math.Max(r, Math.Max(g, b));
        int min = Math.Min(r, Math.Min(g, b));
        return min >= whiteThresh && (max - min) <= maxChroma;
    }

    public static string ExtractQuadrant(Bitmap sheet, Rectangle srcRect, string outPath, int whiteThresh, int maxChroma, int pad, int maxDim)
    {
        int w = srcRect.Width, h = srcRect.Height;
        var bmp = new Bitmap(w, h, PixelFormat.Format32bppArgb);
        using (var g = Graphics.FromImage(bmp))
        {
            g.Clear(Color.White);
            g.DrawImage(sheet, new Rectangle(0, 0, w, h), srcRect, GraphicsUnit.Pixel);
        }

        var rect = new Rectangle(0, 0, w, h);
        var data = bmp.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        int len = Math.Abs(data.Stride) * h;
        byte[] buf = new byte[len];
        Marshal.Copy(data.Scan0, buf, 0, len);
        int stride = data.Stride;

        // 1. Edge BFS flood fill to strip exterior white background cleanly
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

        // 2. Keep only connected foreground components with >= 80 pixels (drops specks/stray quadrant dots)
        int[] comp = new int[w * h];
        int cid = 0;
        var keepComp = new HashSet<int>();
        for (int y = 0; y < h; y++)
        {
            for (int x = 0; x < w; x++)
            {
                int idx = y * w + x;
                if (isBg[idx] || comp[idx] != 0) continue;
                cid++;
                int count = 0;
                var cq = new Queue<int>();
                comp[idx] = cid;
                cq.Enqueue(idx);
                while (cq.Count > 0)
                {
                    int cur = cq.Dequeue();
                    count++;
                    int cx = cur % w, cy = cur / w;
                    for (int d = 0; d < 4; d++)
                    {
                        int nx = cx + dx[d], ny = cy + dy[d];
                        if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
                        int nidx = ny * w + nx;
                        if (!isBg[nidx] && comp[nidx] == 0) { comp[nidx] = cid; cq.Enqueue(nidx); }
                    }
                }
                if (count >= 80) keepComp.Add(cid);
                else
                {
                    // mark tiny speck as background
                    var sq = new Queue<int>();
                    // simple pass below handles comp[idx] not in keepComp
                }
            }
        }

        int minX = w, minY = h, maxX = -1, maxY = -1;
        for (int y = 0; y < h; y++)
        {
            for (int x = 0; x < w; x++)
            {
                int idx = y * w + x;
                int off = y * stride + x * 4;
                if (isBg[idx] || !keepComp.Contains(comp[idx]))
                {
                    buf[off] = 0; buf[off + 1] = 0; buf[off + 2] = 0; buf[off + 3] = 0;
                    isBg[idx] = true;
                    continue;
                }
                if (x < minX) minX = x; if (x > maxX) maxX = x;
                if (y < minY) minY = y; if (y > maxY) maxY = y;
            }
        }

        // 3. Clean 1px white anti-aliasing halo bordering background (preserve dark outlines!)
        for (int y = 0; y < h; y++)
        {
            for (int x = 0; x < w; x++)
            {
                int idx = y * w + x;
                if (isBg[idx]) continue;
                bool nearBg = false;
                for (int d = 0; d < 4; d++)
                {
                    int nx = x + dx[d], ny = y + dy[d];
                    if (nx >= 0 && nx < w && ny >= 0 && ny < h && isBg[ny * w + nx]) { nearBg = true; break; }
                }
                if (!nearBg) continue;
                int off = y * stride + x * 4;
                byte b = buf[off], g = buf[off + 1], r = buf[off + 2];
                int lum = (r + g + b) / 3;
                int chroma = Math.Max(r, Math.Max(g, b)) - Math.Min(r, Math.Min(g, b));
                if (lum > 190 && chroma < 32)
                {
                    double keep = Math.Max(0.0, Math.Min(1.0, (whiteThresh - lum) / 50.0));
                    buf[off + 3] = (byte)(keep * 255);
                    buf[off] = (byte)(b * 0.55);
                    buf[off + 1] = (byte)(g * 0.55);
                    buf[off + 2] = (byte)(r * 0.55);
                }
            }
        }

        Marshal.Copy(buf, 0, data.Scan0, len);
        bmp.UnlockBits(data);

        if (maxX < minX) { bmp.Dispose(); return "EMPTY"; }

        int cw = (maxX - minX + 1) + pad * 2;
        int ch = (maxY - minY + 1) + pad * 2;
        double scale = 1.0;
        if (Math.Max(cw, ch) > maxDim) scale = (double)maxDim / Math.Max(cw, ch);
        int ow = Math.Max(1, (int)Math.Round(cw * scale));
        int oh = Math.Max(1, (int)Math.Round(ch * scale));

        using (var outBmp = new Bitmap(ow, oh, PixelFormat.Format32bppArgb))
        using (var g = Graphics.FromImage(outBmp))
        {
            g.Clear(Color.Transparent);
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.SmoothingMode = SmoothingMode.HighQuality;
            g.PixelOffsetMode = PixelOffsetMode.HighQuality;
            g.DrawImage(
                bmp,
                new Rectangle((int)Math.Round(pad * scale), (int)Math.Round(pad * scale), (int)Math.Round((maxX - minX + 1) * scale), (int)Math.Round((maxY - minY + 1) * scale)),
                new Rectangle(minX, minY, maxX - minX + 1, maxY - minY + 1),
                GraphicsUnit.Pixel
            );
            Directory.CreateDirectory(Path.GetDirectoryName(outPath));
            outBmp.Save(outPath, ImageFormat.Png);
        }
        bmp.Dispose();
        return string.Format("{0}x{1} (crop {2},{3} -> {4},{5})", ow, oh, minX, minY, maxX, maxY);
    }
}
"@

if (-not ([System.Management.Automation.PSTypeName]'WeaponSheetSlicer').Type) {
  Add-Type -TypeDefinition $cs -ReferencedAssemblies System.Drawing
}

$sheet = New-Object System.Drawing.Bitmap($SheetPath)
$hw = [int]($sheet.Width / 2)
$hh = [int]($sheet.Height / 2)
Write-Output ("Sheet: {0} ({1}x{2})" -f (Split-Path $SheetPath -Leaf), $sheet.Width, $sheet.Height)
Write-Output ("  TL -> {0}: {1}" -f (Split-Path $TopLeftOut -Leaf), [WeaponSheetSlicer]::ExtractQuadrant($sheet, (New-Object System.Drawing.Rectangle(0, 0, $hw, $hh)), $TopLeftOut, $WhiteThreshold, $MaxChroma, $Padding, $MaxDim))
Write-Output ("  TR -> {0}: {1}" -f (Split-Path $TopRightOut -Leaf), [WeaponSheetSlicer]::ExtractQuadrant($sheet, (New-Object System.Drawing.Rectangle($hw, 0, $sheet.Width - $hw, $hh)), $TopRightOut, $WhiteThreshold, $MaxChroma, $Padding, $MaxDim))
Write-Output ("  BL -> {0}: {1}" -f (Split-Path $BottomLeftOut -Leaf), [WeaponSheetSlicer]::ExtractQuadrant($sheet, (New-Object System.Drawing.Rectangle(0, $hh, $hw, $sheet.Height - $hh)), $BottomLeftOut, $WhiteThreshold, $MaxChroma, $Padding, $MaxDim))
Write-Output ("  BR -> {0}: {1}" -f (Split-Path $BottomRightOut -Leaf), [WeaponSheetSlicer]::ExtractQuadrant($sheet, (New-Object System.Drawing.Rectangle($hw, $hh, $sheet.Width - $hw, $sheet.Height - $hh)), $BottomRightOut, $WhiteThreshold, $MaxChroma, $Padding, $MaxDim))
$sheet.Dispose()
