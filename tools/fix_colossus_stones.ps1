<#
.SYNOPSIS
  Pixel-Art Stone Gap Mender for Colossus Golem 58-Frame Sprite Sheets
  Restores the missing dark-grey shadow stones around the Colossus's torso/ribs,
  upper arms, and shins/ankles across all standing/walking/attacking frames of
  golem_colossus_blue_sheet.png & golem_colossus_red_sheet.png without bridging
  the air gap between the legs or armpits, and without affecting the final rubble
  collapse death frames (51..57).
#>
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$creDir = Join-Path $root 'public\assets\creatures'

$cs = @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class ColossusStoneMender
{
    public static void MendSheet(string sheetPath, string previewPath, bool isBlue)
    {
        Bitmap bmp;
        using (var raw = new Bitmap(sheetPath))
        {
            bmp = new Bitmap(raw.Width, raw.Height, PixelFormat.Format32bppArgb);
            using (var g = Graphics.FromImage(bmp))
            {
                g.CompositingMode = System.Drawing.Drawing2D.CompositingMode.SourceCopy;
                g.DrawImage(raw, 0, 0, raw.Width, raw.Height);
            }
        }

        int cols = 8, rows = 8, frameCount = 58;
        int fw = bmp.Width / cols;
        int fh = bmp.Height / rows;
        double sc = fw / 180.0;
        var rect = new Rectangle(0, 0, bmp.Width, bmp.Height);
        var data = bmp.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        int len = Math.Abs(data.Stride) * bmp.Height;
        byte[] buf = new byte[len];
        Marshal.Copy(data.Scan0, buf, 0, len);
        int stride = data.Stride;

        // Exact HD 260x127 granite palette matching golem_colossus_blue & golem_colossus_red sheets
        Color cInk  = isBlue ? Color.FromArgb(255, 14, 20, 34)    : Color.FromArgb(255, 26, 14, 18);
        Color cDark = isBlue ? Color.FromArgb(255, 56, 70, 96)    : Color.FromArgb(255, 86, 58, 50);
        Color cMid  = isBlue ? Color.FromArgb(255, 80, 97, 126)   : Color.FromArgb(255, 122, 85, 72);
        Color cHi   = isBlue ? Color.FromArgb(255, 108, 129, 165) : Color.FromArgb(255, 158, 112, 96);

        // Scale bridge limits tightly to current frame dimensions (works for both 180x89 & HD 260x127!)
        // CRITICAL: searchLimit == maxSpan - 1 (NEVER step < span, which spawns floating mid-air islands!)
        int vMaxSpan = Math.Max(9, (int)Math.Round(8.4 * sc));     // ~12px at 260x127 (fills waist/arms/shins, never 27-30px armpits!)
        int dMaxSpan = Math.Max(3, (int)Math.Round(2.8 * sc));     // ~4px at 260x127 (never webs across armpits or fist-to-foot!)
        int hMaxSpan = Math.Max(2, (int)Math.Round(2.1 * sc));     // ~3px at 260x127 (never bridges 6-7px fist-to-thigh gap!)
        int rockCell = Math.Max(2, (int)Math.Round(2.0 * sc));     // 3px chunky granite facet cells at HD 260x127
        int maxEnclosedHoleArea = Math.Max(14, (int)Math.Round(12.0 * sc * sc)); // ~24px at 260x127 (fills 1..15px rib/shin holes; keeps >=41px armpits open!)
        int maxFloaterArea = Math.Max(22, (int)Math.Round(22.0 * sc * sc));      // ~45px at 260x127 (removes detached mid-air specks above ground dust!)
        int minBodyCompForBridge = Math.Max(60, (int)Math.Round(58.0 * sc * sc));// ~120px (excludes ground walk-dust from stone bridge endpoints!)

        // Deterministic idempotency check on Frame 0: only run initial multi-axis ray bridging if the sheet
        // is freshly built / unmended (split torso/limbs or >220 vertical body gap pixels in frame 0).
        bool sheetNeedsInitialBridge = false;
        {
            bool[,] f0Solid = new bool[fw, fh];
            for (int y = 0; y < fh; y++)
            {
                int rowOff = y * stride;
                for (int x = 0; x < fw; x++)
                    if (buf[rowOff + x * 4 + 3] > 35) f0Solid[x, y] = true;
            }
            // Count large components (>= minBodyCompForBridge) in frame 0
            bool[,] vis0 = new bool[fw, fh];
            int largeComps = 0;
            int[] dx8 = { 1, -1, 0, 0, 1, -1, 1, -1 }, dy8 = { 0, 0, 1, -1, 1, 1, -1, -1 };
            var q0 = new Queue<int>();
            for (int y = 0; y < fh; y++)
            {
                for (int x = 0; x < fw; x++)
                {
                    if (vis0[x, y] || !f0Solid[x, y]) continue;
                    int cnt = 0;
                    vis0[x, y] = true; q0.Enqueue(y * fw + x);
                    while (q0.Count > 0)
                    {
                        int c = q0.Dequeue(); cnt++;
                        int cx = c % fw, cy = c / fw;
                        for (int d = 0; d < 8; d++)
                        {
                            int nx = cx + dx8[d], ny = cy + dy8[d];
                            if (nx >= 0 && nx < fw && ny >= 0 && ny < fh && !vis0[nx, ny] && f0Solid[nx, ny])
                            {
                                vis0[nx, ny] = true; q0.Enqueue(ny * fw + nx);
                            }
                        }
                    }
                    if (cnt >= minBodyCompForBridge) largeComps++;
                }
            }
            int vGapCount = 0;
            int bx0 = (int)(fw * 0.08), bx1 = (int)(fw * 0.48), by0 = (int)(fh * 0.20), by1 = (int)(fh * 0.93);
            for (int y = by0; y <= by1; y++)
            {
                for (int x = bx0; x <= bx1; x++)
                {
                    if (f0Solid[x, y]) continue;
                    int dUp = -1, dDn = -1;
                    for (int k = 1; k < vMaxSpan && y - k >= 0; k++) { if (f0Solid[x, y - k]) { dUp = k; break; } }
                    for (int k = 1; k < vMaxSpan && y + k < fh; k++) { if (f0Solid[x, y + k]) { dDn = k; break; } }
                    if (dUp > 0 && dDn > 0 && dUp + dDn <= vMaxSpan) vGapCount++;
                }
            }
            sheetNeedsInitialBridge = (largeComps > 1 || vGapCount > 220);
        }

        int[] dx4 = { 1, -1, 0, 0 };
        int[] dy4 = { 0, 0, 1, -1 };
        int[] dx8All = { 1, -1, 0, 0, 1, -1, 1, -1 };
        int[] dy8All = { 0, 0, 1, -1, 1, 1, -1, -1 };

        for (int f = 0; f < frameCount; f++)
        {
            // Mend standing/walking/hit/attack frames 0..49; keep shudder/rubble death frames (50..57, esp. 51..57) shattered!
            if (f >= 50) continue;

            int ox = (f % cols) * fw;
            int oy = (f / cols) * fh;

            // Detect white hit/death flash frames (24 and 48)
            bool isWhiteFlash = (f == 24 || f == 48);

            if (isWhiteFlash)
            {
                // Clean trapped dark non-white armpit pocket inside the pure white hit-flash silhouette!
                for (int y = 0; y < fh; y++)
                {
                    int rowOff = (oy + y) * stride;
                    for (int x = 0; x < fw; x++)
                    {
                        int off = rowOff + (ox + x) * 4;
                        if (buf[off + 3] < 35) continue;
                        byte b = buf[off], g = buf[off + 1], r = buf[off + 2];
                        if (r < 220 || g < 220 || b < 220)
                        {
                            buf[off] = buf[off + 1] = buf[off + 2] = buf[off + 3] = 0;
                        }
                    }
                }
                continue;
            }

            // Detect glowing smash energy crescent pixels (frames 37..38) so we NEVER bridge stone to/from
            // smash energy arcs and NEVER draw dark outer ink touching the borderless smash glow!
            bool[,] isGlow = new bool[fw, fh];
            if (f == 37 || f == 38)
            {
                for (int y = 0; y < fh; y++)
                {
                    int rowOff = (oy + y) * stride;
                    for (int x = (int)(fw * 0.36); x < fw; x++)
                    {
                        int off = rowOff + (ox + x) * 4;
                        if (buf[off + 3] < 35) continue;
                        byte b = buf[off], g = buf[off + 1], r = buf[off + 2];
                        if (isBlue)
                        {
                            // Pale ice-cyan / white smash energy arc (brighter than blue granite max ~148,177,223)
                            if ((b >= 224 && g >= 190 && r >= 165) || (b >= 235 && g >= 210 && r >= 190))
                                isGlow[x, y] = true;
                        }
                        else
                        {
                            // Fiery molten amber-orange smash energy arc (bright vivid orange, low blue)
                            if (r >= 225 && g >= 115 && (r - b) >= 120)
                                isGlow[x, y] = true;
                        }
                    }
                }
            }

            // Limit stone mending strictly to the Golem's body column range (never touch far-right ground spike wave in frames 36..47!)
            int spikeLimitX = (int)Math.Round(fw * 0.565); // 147px on 260px frame
            int groundDustCutoffY = fh - Math.Max(5, (int)Math.Round(4.5 * sc)); // y >= 121 on 260x127

            // Pass 0: Clean any detached mid-air micro-artifacts (< maxFloaterArea, strictly above ground dust line)
            // so stray mid-air specks/bars (e.g. fist-to-dust bars in walk frames) NEVER survive!
            {
                bool[,] visF = new bool[fw, fh];
                var qF = new Queue<int>();
                var compF = new List<int>();
                for (int y = 0; y < fh; y++)
                {
                    for (int x = 0; x < fw; x++)
                    {
                        if (visF[x, y] || isGlow[x, y]) continue;
                        int off = (oy + y) * stride + (ox + x) * 4;
                        if (buf[off + 3] <= 35) continue;
                        compF.Clear();
                        int maxYComp = y;
                        int maxXComp = x;
                        visF[x, y] = true; qF.Enqueue(y * fw + x);
                        while (qF.Count > 0)
                        {
                            int c = qF.Dequeue();
                            compF.Add(c);
                            int cx = c % fw, cy = c / fw;
                            if (cy > maxYComp) maxYComp = cy;
                            if (cx > maxXComp) maxXComp = cx;
                            for (int d = 0; d < 8; d++)
                            {
                                int nx = cx + dx8All[d], ny = cy + dy8All[d];
                                if (nx < 0 || nx >= fw || ny < 0 || ny >= fh || visF[nx, ny] || isGlow[nx, ny]) continue;
                                if (buf[(oy + ny) * stride + (ox + nx) * 4 + 3] > 35)
                                {
                                    visF[nx, ny] = true; qF.Enqueue(ny * fw + nx);
                                }
                            }
                        }
                        if (compF.Count <= maxFloaterArea && maxYComp < groundDustCutoffY && maxXComp <= spikeLimitX)
                        {
                            foreach (int p in compF)
                            {
                                int px = p % fw, py = p / fw;
                                int poff = (oy + py) * stride + (ox + px) * 4;
                                buf[poff] = buf[poff + 1] = buf[poff + 2] = buf[poff + 3] = 0;
                            }
                        }
                    }
                }
            }

            // Build frame opaque non-glow stone mask (and body-only mask excluding ground dust specks!)
            bool[,] solid = new bool[fw, fh];
            bool[,] bodySolid = new bool[fw, fh];
            int minX = fw, maxX = -1, minY = fh, maxY = -1;
            for (int y = 0; y < fh; y++)
            {
                int rowOff = (oy + y) * stride;
                for (int x = 0; x < fw; x++)
                {
                    int off = rowOff + (ox + x) * 4;
                    if (buf[off + 3] > 35 && !isGlow[x, y])
                    {
                        solid[x, y] = true;
                        if (x < minX) minX = x;
                        if (x > maxX) maxX = x;
                        if (y < minY) minY = y;
                        if (y > maxY) maxY = y;
                    }
                }
            }
            if (maxX <= minX || maxY <= minY) continue;
            int bodyMaxX = Math.Min(fw - 1, (f >= 36 && f <= 47) ? spikeLimitX : (maxX + 1));

            bool[,] added = new bool[fw, fh];

            // Pass 1 (Initial unmended-sheet stone bridging only — 100% skipped on already-mended sheets for exact idempotency!)
            if (sheetNeedsInitialBridge)
            {
                // Build bodySolid excluding small ground walk-dust specks (< minBodyCompForBridge)
                bool[,] visB = new bool[fw, fh];
                var qB = new Queue<int>();
                var compB = new List<int>();
                for (int y = 0; y < fh; y++)
                {
                    for (int x = 0; x < fw; x++)
                    {
                        if (visB[x, y] || !solid[x, y]) continue;
                        compB.Clear();
                        visB[x, y] = true; qB.Enqueue(y * fw + x);
                        while (qB.Count > 0)
                        {
                            int c = qB.Dequeue(); compB.Add(c);
                            int cx = c % fw, cy = c / fw;
                            for (int d = 0; d < 8; d++)
                            {
                                int nx = cx + dx8All[d], ny = cy + dy8All[d];
                                if (nx >= 0 && nx < fw && ny >= 0 && ny < fh && !visB[nx, ny] && solid[nx, ny])
                                {
                                    visB[nx, ny] = true; qB.Enqueue(ny * fw + nx);
                                }
                            }
                        }
                        if (compB.Count >= minBodyCompForBridge)
                        {
                            foreach (int p in compB) bodySolid[p % fw, p / fw] = true;
                        }
                    }
                }

                for (int y = minY + 1; y <= maxY - 1; y++)
                {
                    for (int x = minX; x <= bodyMaxX; x++)
                    {
                        if (solid[x, y] || isGlow[x, y]) continue;
                        if ((x > 0 && isGlow[x - 1, y]) || (x + 1 < fw && isGlow[x + 1, y]) ||
                            (y > 0 && isGlow[x, y - 1]) || (y + 1 < fh && isGlow[x, y + 1]))
                            continue;

                        // Note: search up to maxSpan - 1 so EVERY pixel of a qualifying bridge passes (zero mid-air islands!)
                        int dUp = -1, dDn = -1;
                        for (int k = 1; k < vMaxSpan && y - k >= 0; k++) { if (isGlow[x, y - k]) break; if (bodySolid[x, y - k]) { dUp = k; break; } }
                        for (int k = 1; k < vMaxSpan && y + k < fh; k++) { if (isGlow[x, y + k]) break; if (bodySolid[x, y + k]) { dDn = k; break; } }
                        bool vertBridge = (dUp > 0 && dDn > 0 && (dUp + dDn) <= vMaxSpan);

                        bool diagBridge = false;
                        if (!vertBridge)
                        {
                            int d1a = -1, d1b = -1, d2a = -1, d2b = -1;
                            for (int k = 1; k < dMaxSpan && x - k >= 0 && y - k >= 0; k++) { if (isGlow[x - k, y - k]) break; if (bodySolid[x - k, y - k]) { d1a = k; break; } }
                            for (int k = 1; k < dMaxSpan && x + k < fw && y + k < fh; k++) { if (isGlow[x + k, y + k]) break; if (bodySolid[x + k, y + k]) { d1b = k; break; } }
                            for (int k = 1; k < dMaxSpan && x + k < fw && y - k >= 0; k++) { if (isGlow[x + k, y - k]) break; if (bodySolid[x + k, y - k]) { d2a = k; break; } }
                            for (int k = 1; k < dMaxSpan && x - k >= 0 && y + k < fh; k++) { if (isGlow[x - k, y + k]) break; if (bodySolid[x - k, y + k]) { d2b = k; break; } }
                            if ((d1a > 0 && d1b > 0 && d1a + d1b <= dMaxSpan) || (d2a > 0 && d2b > 0 && d2a + d2b <= dMaxSpan))
                                diagBridge = true;
                        }

                        bool horizBridge = false;
                        if (!vertBridge && !diagBridge)
                        {
                            int dL = -1, dR = -1;
                            for (int k = 1; k < hMaxSpan && x - k >= 0; k++) { if (isGlow[x - k, y]) break; if (bodySolid[x - k, y]) { dL = k; break; } }
                            for (int k = 1; k < hMaxSpan && x + k < fw; k++) { if (isGlow[x + k, y]) break; if (bodySolid[x + k, y]) { dR = k; break; } }
                            if (dL > 0 && dR > 0 && dL + dR <= hMaxSpan) horizBridge = true;
                        }

                        if (vertBridge || diagBridge || horizBridge)
                        {
                            added[x, y] = true;
                        }
                    }
                }
            }

            // Pass 2: Enclosed interior stone-hole fill (100% IDEMPOTENT! Fills tiny 1..24px rib/waist/shin
            // punctures completely surrounded by solid stone without EVER touching open armpits >= 41px or smash glow!)
            bool[,] merged = new bool[fw, fh];
            for (int y = 0; y < fh; y++)
                for (int x = 0; x < fw; x++)
                    merged[x, y] = solid[x, y] || added[x, y];

            {
                bool[,] ext = new bool[fw, fh];
                var qE = new Queue<int>();
                for (int x = 0; x < fw; x++)
                {
                    if (!merged[x, 0] && !isGlow[x, 0]) { ext[x, 0] = true; qE.Enqueue(x); }
                    if (!merged[x, fh - 1] && !isGlow[x, fh - 1]) { ext[x, fh - 1] = true; qE.Enqueue((fh - 1) * fw + x); }
                }
                for (int y = 0; y < fh; y++)
                {
                    if (!merged[0, y] && !isGlow[0, y] && !ext[0, y]) { ext[0, y] = true; qE.Enqueue(y * fw); }
                    if (!merged[fw - 1, y] && !isGlow[fw - 1, y] && !ext[fw - 1, y]) { ext[fw - 1, y] = true; qE.Enqueue(y * fw + fw - 1); }
                }
                while (qE.Count > 0)
                {
                    int c = qE.Dequeue();
                    int cx = c % fw, cy = c / fw;
                    for (int d = 0; d < 4; d++)
                    {
                        int nx = cx + dx4[d], ny = cy + dy4[d];
                        if (nx < 0 || nx >= fw || ny < 0 || ny >= fh || ext[nx, ny] || merged[nx, ny] || isGlow[nx, ny]) continue;
                        ext[nx, ny] = true; qE.Enqueue(ny * fw + nx);
                    }
                }

                bool[,] visH = new bool[fw, fh];
                var holePx = new List<int>();
                for (int y = minY + 1; y <= maxY - 1; y++)
                {
                    for (int x = minX + 1; x <= bodyMaxX - 1; x++)
                    {
                        if (merged[x, y] || isGlow[x, y] || ext[x, y] || visH[x, y]) continue;
                        holePx.Clear();
                        bool touchesGlow = false;
                        bool exceedsBodyX = false;
                        visH[x, y] = true; qE.Enqueue(y * fw + x);
                        while (qE.Count > 0)
                        {
                            int c = qE.Dequeue();
                            holePx.Add(c);
                            int cx = c % fw, cy = c / fw;
                            if (cx > bodyMaxX) exceedsBodyX = true;
                            for (int d = 0; d < 4; d++)
                            {
                                int nx = cx + dx4[d], ny = cy + dy4[d];
                                if (nx < 0 || nx >= fw || ny < 0 || ny >= fh) continue;
                                if (isGlow[nx, ny]) { touchesGlow = true; continue; }
                                if (!merged[nx, ny] && !ext[nx, ny] && !visH[nx, ny])
                                {
                                    visH[nx, ny] = true; qE.Enqueue(ny * fw + nx);
                                }
                            }
                        }
                        if (!touchesGlow && !exceedsBodyX && holePx.Count <= maxEnclosedHoleArea)
                        {
                            foreach (int p in holePx)
                            {
                                int px = p % fw, py = p / fw;
                                added[px, py] = true;
                                merged[px, py] = true;
                            }
                        }
                    }
                }
            }

            // Pass 3: Paint newly added stone pixels with cohesive chunky granite shading + 1px dark outer ink!
            for (int y = minY; y <= maxY; y++)
            {
                int rowOff = (oy + y) * stride;
                for (int x = minX; x <= bodyMaxX; x++)
                {
                    if (!added[x, y] || isGlow[x, y]) continue;
                    bool adjGlow = (x > 0 && isGlow[x - 1, y]) || (x + 1 < fw && isGlow[x + 1, y]) ||
                                   (y > 0 && isGlow[x, y - 1]) || (y + 1 < fh && isGlow[x, y + 1]);
                    bool isBorder = false;
                    if (!adjGlow)
                    {
                        if (x == 0 || x == fw - 1 || y == 0 || y == fh - 1) isBorder = true;
                        else if (!merged[x - 1, y] || !merged[x + 1, y] || !merged[x, y - 1] || !merged[x, y + 1]) isBorder = true;
                    }

                    // Deterministic pixel-art rock facet hash (chunky granite blocks matching HD art texel size!)
                    int bx = x / rockCell;
                    int by = y / rockCell;
                    int hash = ((bx * 73856093) ^ (by * 19349663) ^ ((bx + by) * 83492791)) & 0xFF;

                    Color col;
                    if (isBorder)
                    {
                        col = cInk;
                    }
                    else if ((y > 0 && !merged[x, y - 1]) || hash > 210)
                    {
                        col = cHi;
                    }
                    else if (hash > 95)
                    {
                        col = cMid;
                    }
                    else
                    {
                        col = cDark;
                    }

                    int off = rowOff + (ox + x) * 4;
                    buf[off]     = col.B;
                    buf[off + 1] = col.G;
                    buf[off + 2] = col.R;
                    buf[off + 3] = 255;
                }
            }
        }

        Marshal.Copy(buf, 0, data.Scan0, len);
        bmp.UnlockBits(data);
        bmp.Save(sheetPath, ImageFormat.Png);

        // Also update single-frame preview PNG (frame 0)
        using (var f0 = new Bitmap(fw, fh, PixelFormat.Format32bppArgb))
        using (var g = Graphics.FromImage(f0))
        {
            g.CompositingMode = System.Drawing.Drawing2D.CompositingMode.SourceCopy;
            g.DrawImage(bmp, new Rectangle(0, 0, fw, fh), new Rectangle(0, 0, fw, fh), GraphicsUnit.Pixel);
            f0.Save(previewPath, ImageFormat.Png);
        }

        bmp.Dispose();
    }
}
"@

if (-not ([System.Management.Automation.PSTypeName]'ColossusStoneMender').Type) {
  Add-Type -TypeDefinition $cs -ReferencedAssemblies System.Drawing
}

[ColossusStoneMender]::MendSheet(
  (Join-Path $creDir 'golem_colossus_blue_sheet.png'),
  (Join-Path $creDir 'golem_colossus_blue.png'),
  $true
)
Write-Output '[OK] Mended golem_colossus_blue_sheet.png & golem_colossus_blue.png'

[ColossusStoneMender]::MendSheet(
  (Join-Path $creDir 'golem_colossus_red_sheet.png'),
  (Join-Path $creDir 'golem_colossus_red.png'),
  $false
)
Write-Output '[OK] Mended golem_colossus_red_sheet.png & golem_colossus_red.png'
