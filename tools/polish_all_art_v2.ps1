<#
.SYNOPSIS
  Strike Force Fantasy - Master Art Harmonization & Cleanup Pipeline v2.1 (100% Idempotent!)
  1. Re-extracts pristine step1_clean PNGs directly from step1_base/*.jpg for all heroes:
     - Purges Mage shoulder-crystal white/pink/cyan cutout halo (mage_blue, mage_red)
     - Purges Vanguard & Assassin trapped armpit white pockets
     - Purges Summoner Red true-white veil & armpit pockets WITHOUT chewing sheer gothic veil fabric!
     - Matches crisp comic ink weights identically across Blue & Red twins BEFORE slicing
  2. Re-slices all 12 heroes via auto_rig_step1.ps1 (zero floating scraps, clean collars & limbs)
  3. Upgrades flat Blender weapons (shields, hammer, mage staves, beast staff) to rich HD hand-inked cel-shading
  4. Rebuilds Sky Island Dragons (sky_dragon_red & sky_dragon_blue) DIRECTLY from pristine 845x859 Dragon.gif:
     - True white-matte alpha unpremultiplication (ZERO white/lavender/cyan rim halo!)
     - Crisp HD 240x306 frames with smooth painterly crimson-gold / glacial-sapphire grading (ZERO harsh blotches!)
     - Clean uniform comic ink contour + internal wing-rib linework matching drake_red & Farum Azula!
  5. Rebuilds Colossus Golem, Skeleton Melee & Skeleton Archer DIRECTLY from pristine source GIFs with
     TRUE GLOW-SAFE 1px pixel-art outlines (ZERO black borders around glowing sword slash or smash energy arcs!)
     (Leaves drake_red, drake_orig, golem_blue & golem_red intact!)
#>
param(
  [switch]$OnlyCreatures,
  [switch]$OnlyHeroes,
  [string]$GifSrcDir = 'E:\Games\Game Vibe Code\Ảnh Thú Quái'
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root     = Split-Path -Parent $PSScriptRoot
$baseDir  = Join-Path $root 'public\assets\cutout_rig\step1_base'
$cleanDir = Join-Path $root 'public\assets\cutout_rig\step1_clean'
$wepDir   = Join-Path $root 'public\assets\weapons'
$creDir   = Join-Path $root 'public\assets\creatures'
$vfxDir   = Join-Path $root 'public\assets\vfx'

$cs = @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class ArtPolishV3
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

    private static bool IsWhiteBg(byte r, byte g, byte b, int whiteThresh, int maxChroma)
    {
        int max = Math.Max(r, Math.Max(g, b));
        int min = Math.Min(r, Math.Min(g, b));
        return min >= whiteThresh && (max - min) <= maxChroma;
    }

    // Exact same crop bounds as process_cutout_rig.ps1 (whiteThresh=236, maxChroma=22, pad=18)
    // so all polygon coordinates in auto_rig_step1.ps1 remain 100% pixel-locked!
    public static Bitmap ExtractCleanFromBase(string basePath, int whiteThresh, int maxChroma, int pad)
    {
        using (var bmp = Load32(basePath))
        {
            int w = bmp.Width, h = bmp.Height;
            var rect = new Rectangle(0, 0, w, h);
            var data = bmp.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
            int len = Math.Abs(data.Stride) * h;
            byte[] buf = new byte[len];
            Marshal.Copy(data.Scan0, buf, 0, len);
            int stride = data.Stride;

            bool[] isBg = new bool[w * h];
            var q = new Queue<int>();
            Action<int, int> seed = (sx, sy) =>
            {
                int idx = sy * w + sx;
                if (isBg[idx]) return;
                int off = sy * stride + sx * 4;
                if (IsWhiteBg(buf[off + 2], buf[off + 1], buf[off], whiteThresh, maxChroma))
                {
                    isBg[idx] = true; q.Enqueue(idx);
                }
            };
            for (int x = 0; x < w; x++) { seed(x, 0); seed(x, h - 1); }
            for (int y = 0; y < h; y++) { seed(0, y); seed(w - 1, y); }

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
                        isBg[nidx] = true; q.Enqueue(nidx);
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
                    if (isBg[idx])
                    {
                        buf[off] = buf[off + 1] = buf[off + 2] = buf[off + 3] = 0;
                        continue;
                    }
                    if (x < minX) minX = x; if (x > maxX) maxX = x;
                    if (y < minY) minY = y; if (y > maxY) maxY = y;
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
                        if (lum > 210 && chroma < 26)
                        {
                            double keep = Math.Max(0.0, Math.Min(1.0, (whiteThresh - lum) / 42.0));
                            buf[off + 3] = (byte)(keep * 255);
                            double t = 1.0 - keep;
                            buf[off] = (byte)(b * keep + 38 * t);
                            buf[off + 1] = (byte)(g * keep + 28 * t);
                            buf[off + 2] = (byte)(r * keep + 22 * t);
                        }
                    }
                }
            }
            Marshal.Copy(buf, 0, data.Scan0, len);
            bmp.UnlockBits(data);

            int cw = (maxX - minX + 1) + pad * 2;
            int ch = (maxY - minY + 1) + pad * 2;
            var cropped = new Bitmap(cw, ch, PixelFormat.Format32bppArgb);
            using (var g = Graphics.FromImage(cropped))
            {
                g.Clear(Color.Transparent);
                g.CompositingMode = CompositingMode.SourceCopy;
                g.DrawImage(bmp, new Rectangle(pad, pad, maxX - minX + 1, maxY - minY + 1),
                                 new Rectangle(minX, minY, maxX - minX + 1, maxY - minY + 1), GraphicsUnit.Pixel);
            }
            return cropped;
        }
    }

    // Purge the baked pinkish-white / cyanish-white glow sticker stuck behind Mage's shoulder crystal!
    // Flood-fills strictly across high-luminance pastel halo pixels inside the crystal pocket,
    // stopping dead at the crisp dark ink borders of the crystal, hat brim, collar & shoulder pad!
    public static void ClearMageCrystalHalo(Bitmap bmp)
    {
        int w = bmp.Width, h = bmp.Height;
        int x0 = 144, y0 = 314, x1 = Math.Min(w - 1, 268), y1 = Math.Min(h - 1, 434);
        var data = bmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        int len = Math.Abs(data.Stride) * h;
        byte[] buf = new byte[len];
        Marshal.Copy(data.Scan0, buf, 0, len);
        int stride = data.Stride;

        Func<int, bool> isHalo = (off) =>
        {
            if (buf[off + 3] < 20) return true;
            byte b = buf[off], g = buf[off + 1], r = buf[off + 2];
            int min = Math.Min(r, Math.Min(g, b));
            int lum = (r + g + b) / 3;
            // Pastel white/pink/cyan baked-on-white background halo has high min channel (>155) & bright lum (>182)
            // while dark ink lines have lum < 120 and the red/blue crystal has vivid saturation inside its dark outline!
            return (lum >= 182 && min >= 152);
        };

        bool[] vis = new bool[w * h];
        var q = new Queue<int>();
        // Seed from transparent border pixels + known upper/inner trapped halo pockets inside the rect
        for (int y = y0; y <= y1; y++)
        {
            for (int x = x0; x <= x1; x++)
            {
                int off = y * stride + x * 4;
                if (buf[off + 3] < 24 || (x >= 210 && x <= 252 && y >= 332 && y <= 372 && isHalo(off)))
                {
                    int id = y * w + x;
                    if (!vis[id]) { vis[id] = true; q.Enqueue(id); }
                }
            }
        }
        int[] dx = { 1, -1, 0, 0 };
        int[] dy = { 0, 0, 1, -1 };
        while (q.Count > 0)
        {
            int cur = q.Dequeue();
            int cx = cur % w, cy = cur / w;
            int off = cy * stride + cx * 4;
            if (buf[off + 3] >= 20)
            {
                buf[off] = buf[off + 1] = buf[off + 2] = buf[off + 3] = 0;
            }
            for (int d = 0; d < 4; d++)
            {
                int nx = cx + dx[d], ny = cy + dy[d];
                if (nx < x0 || nx > x1 || ny < y0 || ny > y1) continue;
                int nid = ny * w + nx;
                if (vis[nid]) continue;
                int noff = ny * stride + nx * 4;
                if (isHalo(noff)) { vis[nid] = true; q.Enqueue(nid); }
            }
        }
        // 1-pass soft defringe of pale anti-aliased edge pixels right outside the crystal's dark ink outline
        byte[] copy = (byte[])buf.Clone();
        for (int y = y0 + 1; y < y1; y++)
        {
            for (int x = x0 + 1; x < x1; x++)
            {
                int off = y * stride + x * 4;
                if (copy[off + 3] < 20) continue;
                bool nearT = false;
                for (int d = 0; d < 4; d++)
                {
                    if (copy[(y + dy[d]) * stride + (x + dx[d]) * 4 + 3] < 24) { nearT = true; break; }
                }
                if (!nearT) continue;
                byte b = copy[off], g = copy[off + 1], r = copy[off + 2];
                int min = Math.Min(r, Math.Min(g, b));
                int lum = (r + g + b) / 3;
                if (lum > 152 && min > 120)
                {
                    buf[off] = buf[off + 1] = buf[off + 2] = buf[off + 3] = 0;
                }
            }
        }

        Marshal.Copy(buf, 0, data.Scan0, len);
        bmp.UnlockBits(data);
    }

    public static void ClearTrappedWhiteRect(Bitmap bmp, int rx, int ry, int rw, int rh, int minLum, int maxChroma, bool defringe)
    {
        int w = bmp.Width, h = bmp.Height;
        int x0 = Math.Max(0, rx), y0 = Math.Max(0, ry);
        int x1 = Math.Min(w - 1, rx + rw), y1 = Math.Min(h - 1, ry + rh);
        var rect = new Rectangle(0, 0, w, h);
        var data = bmp.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        int len = Math.Abs(data.Stride) * h;
        byte[] buf = new byte[len];
        Marshal.Copy(data.Scan0, buf, 0, len);
        int stride = data.Stride;

        for (int y = y0; y <= y1; y++)
        {
            int row = y * stride;
            for (int x = x0; x <= x1; x++)
            {
                int off = row + x * 4;
                if (buf[off + 3] < 16) continue;
                byte b = buf[off], g = buf[off + 1], r = buf[off + 2];
                int max = Math.Max(r, Math.Max(g, b));
                int min = Math.Min(r, Math.Min(g, b));
                int lum = (r + g + b) / 3;
                if (lum >= minLum && (max - min) <= maxChroma)
                {
                    buf[off] = buf[off + 1] = buf[off + 2] = buf[off + 3] = 0;
                }
            }
        }
        if (defringe)
        {
            int[] dx = { 1, -1, 0, 0, 1, -1, 1, -1 };
            int[] dy = { 0, 0, 1, -1, 1, 1, -1, -1 };
            for (int pass = 0; pass < 2; pass++)
            {
                byte[] copy = (byte[])buf.Clone();
                for (int y = Math.Max(1, y0 - 2); y <= Math.Min(h - 2, y1 + 2); y++)
                {
                    for (int x = Math.Max(1, x0 - 2); x <= Math.Min(w - 2, x1 + 2); x++)
                    {
                        int off = y * stride + x * 4;
                        if (copy[off + 3] < 16) continue;
                        bool nearT = false;
                        for (int d = 0; d < 8; d++)
                        {
                            if (copy[(y + dy[d]) * stride + (x + dx[d]) * 4 + 3] < 24) { nearT = true; break; }
                        }
                        if (!nearT) continue;
                        byte b = copy[off], g = copy[off + 1], r = copy[off + 2];
                        int lum = (r + g + b) / 3;
                        int chroma = Math.Max(r, Math.Max(g, b)) - Math.Min(r, Math.Min(g, b));
                        if (lum > minLum - 32 && chroma <= maxChroma + 8)
                        {
                            buf[off] = buf[off + 1] = buf[off + 2] = buf[off + 3] = 0;
                        }
                    }
                }
            }
        }
        Marshal.Copy(buf, 0, data.Scan0, len);
        bmp.UnlockBits(data);
    }

    // Smoothly fills tiny trapped pure-white background holes inside dark gothic lace veil
    // (including their harsh 2px dark lace-cutout rings!) using local inverse-distance-weighted
    // veil interpolation so ZERO white pockets, ZERO grey outlined bubbles, and ZERO ink blobs remain!
    public static void PatchTinyVeilWhiteHoles(Bitmap bmp, int[] rectsFlat, int minLum, int maxChroma)
    {
        int w = bmp.Width, h = bmp.Height;
        var rect = new Rectangle(0, 0, w, h);
        var data = bmp.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        int len = Math.Abs(data.Stride) * h;
        byte[] buf = new byte[len];
        Marshal.Copy(data.Scan0, buf, 0, len);
        int stride = data.Stride;
        byte[] src = (byte[])buf.Clone();
        int[] dx8 = { 1, -1, 0, 0, 1, -1, 1, -1 };
        int[] dy8 = { 0, 0, 1, -1, 1, 1, -1, -1 };

        for (int ri = 0; ri + 3 < rectsFlat.Length; ri += 4)
        {
            int x0 = Math.Max(2, rectsFlat[ri]);
            int y0 = Math.Max(2, rectsFlat[ri + 1]);
            int x1 = Math.Min(w - 3, rectsFlat[ri] + rectsFlat[ri + 2]);
            int y1 = Math.Min(h - 3, rectsFlat[ri + 1] + rectsFlat[ri + 3]);

            bool[,] hole = new bool[w, h];
            for (int y = y0; y <= y1; y++)
            {
                int row = y * stride;
                for (int x = x0; x <= x1; x++)
                {
                    int off = row + x * 4;
                    if (src[off + 3] < 16) continue;
                    byte b = src[off], g = src[off + 1], r = src[off + 2];
                    int max = Math.Max(r, Math.Max(g, b));
                    int min = Math.Min(r, Math.Min(g, b));
                    int lum = (r + g + b) / 3;
                    if (lum >= minLum && (max - min) <= maxChroma)
                    {
                        hole[x, y] = true;
                    }
                }
            }
            // Dilate by 2px strictly over opaque interior veil pixels to absorb the dark perforation ring too!
            bool[,] curMask = hole;
            for (int dp = 0; dp < 2; dp++)
            {
                bool[,] nextMask = (bool[,])curMask.Clone();
                for (int y = y0; y <= y1; y++)
                {
                    int row = y * stride;
                    for (int x = x0; x <= x1; x++)
                    {
                        if (curMask[x, y]) continue;
                        if (src[row + x * 4 + 3] < 180) continue; // never bleed into exterior transparency!
                        bool adj = false;
                        for (int d = 0; d < 8; d++)
                            if (curMask[x + dx8[d], y + dy8[d]]) { adj = true; break; }
                        if (adj) nextMask[x, y] = true;
                    }
                }
                curMask = nextMask;
            }

            // Collect clean surrounding veil samples right outside the dilated mask for local IDW blending
            var samples = new List<int[]>();
            for (int y = Math.Max(0, y0 - 7); y <= Math.Min(h - 1, y1 + 7); y++)
            {
                int row = y * stride;
                for (int x = Math.Max(0, x0 - 7); x <= Math.Min(w - 1, x1 + 7); x++)
                {
                    if (curMask[x, y]) continue;
                    int off = row + x * 4;
                    if (src[off + 3] < 210) continue;
                    byte b = src[off], g = src[off + 1], r = src[off + 2];
                    int lum = (r + g + b) / 3;
                    if (lum >= 36 && lum <= 142)
                    {
                        samples.Add(new int[] { x, y, r, g, b });
                    }
                }
            }

            for (int y = y0; y <= y1; y++)
            {
                int row = y * stride;
                for (int x = x0; x <= x1; x++)
                {
                    if (!curMask[x, y]) continue;
                    double wr = 0, wg = 0, wb = 0, wsum = 0;
                    for (int si = 0; si < samples.Count; si++)
                    {
                        var s = samples[si];
                        double ddx = x - s[0], ddy = y - s[1];
                        double d2 = ddx * ddx + ddy * ddy;
                        if (d2 > 225.0) continue; // within 15px local neighborhood
                        double wt = 1.0 / (d2 + 2.0);
                        wr += s[2] * wt; wg += s[3] * wt; wb += s[4] * wt; wsum += wt;
                    }
                    int off = row + x * 4;
                    if (wsum > 0.001)
                    {
                        buf[off]     = (byte)Math.Max(0, Math.Min(255, wb / wsum));
                        buf[off + 1] = (byte)Math.Max(0, Math.Min(255, wg / wsum));
                        buf[off + 2] = (byte)Math.Max(0, Math.Min(255, wr / wsum));
                        buf[off + 3] = 255;
                    }
                    else
                    {
                        buf[off] = 88; buf[off + 1] = 78; buf[off + 2] = 80; buf[off + 3] = 255;
                    }
                }
            }
        }
        Marshal.Copy(buf, 0, data.Scan0, len);
        bmp.UnlockBits(data);
    }

    // Strips bright low-chroma JPEG white-background halo speckles sitting along the outer 2px border
    // of DARK fabric (e.g. Summoner Red's gothic veil) BEFORE ApplyComicInk, without touching silver hair or skin!
    public static void DefringeDarkEdgeHalo(Bitmap bmp)
    {
        int w = bmp.Width, h = bmp.Height;
        var rect = new Rectangle(0, 0, w, h);
        var data = bmp.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        int len = Math.Abs(data.Stride) * h;
        byte[] buf = new byte[len];
        Marshal.Copy(data.Scan0, buf, 0, len);
        int stride = data.Stride;
        int[] dx8 = { 1, -1, 0, 0, 1, -1, 1, -1 };
        int[] dy8 = { 0, 0, 1, -1, 1, 1, -1, -1 };

        for (int pass = 0; pass < 2; pass++)
        {
            byte[] src = (byte[])buf.Clone();
            for (int y = 2; y < h - 2; y++)
            {
                int row = y * stride;
                for (int x = 2; x < w - 2; x++)
                {
                    int off = row + x * 4;
                    if (src[off + 3] < 20) continue;
                    // Check if within 1px of exterior transparency
                    bool nearTrans = false;
                    for (int d = 0; d < 8; d++)
                    {
                        if (src[(y + dy8[d]) * stride + (x + dx8[d]) * 4 + 3] < 45) { nearTrans = true; break; }
                    }
                    if (!nearTrans) continue;

                    byte b = src[off], g = src[off + 1], r = src[off + 2];
                    int lum = (r + g + b) / 3;
                    int chroma = Math.Max(r, Math.Max(g, b)) - Math.Min(r, Math.Min(g, b));
                    if (lum < 142 || chroma > 34) continue;

                    // Sample opaque non-fringe interior material within 4px radius:
                    // ONLY defringe if the adjacent body material is genuinely DARK fabric (avgLum < 118),
                    // keeping pale silver hair (avgLum > 165) and warm skin 100% untouched!
                    long matLum = 0, matR = 0, matG = 0, matB = 0, matCnt = 0;
                    for (int ny = Math.Max(0, y - 4); ny <= Math.Min(h - 1, y + 4); ny++)
                    {
                        int nrow = ny * stride;
                        for (int nx = Math.Max(0, x - 4); nx <= Math.Min(w - 1, x + 4); nx++)
                        {
                            int noff = nrow + nx * 4;
                            if (src[noff + 3] < 220) continue;
                            byte nb = src[noff], ng = src[noff + 1], nr = src[noff + 2];
                            int nlum = (nr + ng + nb) / 3;
                            if (nlum >= 22 && nlum <= 215)
                            {
                                matLum += nlum; matR += nr; matG += ng; matB += nb; matCnt++;
                            }
                        }
                    }
                    if (matCnt >= 4 && (matLum / matCnt) < 118)
                    {
                        if (pass == 0 && lum >= 176)
                        {
                            // Pure white JPEG edge fringe -> strip cleanly
                            buf[off] = buf[off + 1] = buf[off + 2] = buf[off + 3] = 0;
                        }
                        else
                        {
                            // Mid-bright pale halo pixel -> tint into local dark veil fabric
                            buf[off]     = (byte)(matB / matCnt);
                            buf[off + 1] = (byte)(matG / matCnt);
                            buf[off + 2] = (byte)(matR / matCnt);
                        }
                    }
                }
            }
        }
        Marshal.Copy(buf, 0, data.Scan0, len);
        bmp.UnlockBits(data);
    }

    public static void EnhanceSummonerRedDress(Bitmap bmp)
    {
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
                int off = row + x * 4;
                if (buf[off + 3] < 20) continue;
                byte b = buf[off], g = buf[off + 1], r = buf[off + 2];
                double lum = 0.299 * r + 0.587 * g + 0.114 * b;
                bool isWarmSkin = (r > 150 && g > 110 && r > b + 12);
                bool isSilverHair = (lum > 158 && Math.Abs(r - b) < 26);
                bool isRedEye = (r > 115 && r > g + 35 && r > b + 28);
                if (isWarmSkin || isSilverHair || isRedEye) continue;

                if (lum >= 22 && lum < 138)
                {
                    bool isPurpleTrim = (r > g + 8 && b > g + 10);
                    double nr, ng, nb;
                    if (isPurpleTrim)
                    {
                        nr = Math.Min(255, r * 1.44 + 18);
                        ng = Math.Min(255, g * 1.08 + 5);
                        nb = Math.Min(255, b * 1.38 + 20);
                    }
                    else
                    {
                        double t = (lum - 22.0) / 116.0;
                        double lift = 12.0 + t * 22.0;
                        nr = Math.Min(255, r * 1.18 + lift * 0.90);
                        ng = Math.Min(255, g * 1.14 + lift * 0.82);
                        nb = Math.Min(255, b * 1.26 + lift * 1.08);
                    }
                    buf[off] = (byte)nb; buf[off + 1] = (byte)ng; buf[off + 2] = (byte)nr;
                }
            }
        }
        Marshal.Copy(buf, 0, data.Scan0, len);
        bmp.UnlockBits(data);
    }

    public static void EnhanceAssassinReadability(Bitmap bmp, bool isRed)
    {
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
                int off = row + x * 4;
                byte a = buf[off + 3];
                if (a < 20) continue;
                if (a >= 75 && a < 245) buf[off + 3] = 255;
                else if (a < 75) { buf[off] = buf[off + 1] = buf[off + 2] = buf[off + 3] = 0; continue; }

                byte b = buf[off], g = buf[off + 1], r = buf[off + 2];
                double lum = 0.299 * r + 0.587 * g + 0.114 * b;
                if (lum >= 26 && lum < 98)
                {
                    double nr = Math.Min(255, r * 1.14 + (isRed ? 7 : 4));
                    double ng = Math.Min(255, g * 1.14 + 4);
                    double nb = Math.Min(255, b * 1.16 + (isRed ? 4 : 9));
                    buf[off] = (byte)nb; buf[off + 1] = (byte)ng; buf[off + 2] = (byte)nr;
                }
            }
        }
        Marshal.Copy(buf, 0, data.Scan0, len);
        bmp.UnlockBits(data);
    }

    public static void ApplyComicInk(Bitmap bmp, Color inkCol, double outRadius, double inRadius,
        bool darkenInternalLines, double lineThresh, double lineStrength, bool skipGlow)
    {
        int w = bmp.Width, h = bmp.Height;
        var data = bmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        int len = Math.Abs(data.Stride) * h;
        byte[] buf = new byte[len];
        Marshal.Copy(data.Scan0, buf, 0, len);
        int stride = data.Stride;
        byte[] src = (byte[])buf.Clone();

        bool[,] mask = new bool[w, h];
        for (int y = 0; y < h; y++)
        {
            int row = y * stride;
            for (int x = 0; x < w; x++)
            {
                int off = row + x * 4;
                if (src[off + 3] > 90) mask[x, y] = true;
            }
        }

        if (darkenInternalLines)
        {
            double[,] lumMap = new double[w, h];
            for (int y = 0; y < h; y++)
            {
                int row = y * stride;
                for (int x = 0; x < w; x++)
                {
                    int off = row + x * 4;
                    lumMap[x, y] = 0.299 * src[off + 2] + 0.587 * src[off + 1] + 0.114 * src[off];
                }
            }
            int rN = 2;
            for (int y = rN; y < h - rN; y++)
            {
                int row = y * stride;
                for (int x = rN; x < w - rN; x++)
                {
                    int off = row + x * 4;
                    if (src[off + 3] < 160) continue;
                    double lum = lumMap[x, y];
                    if (lum > 165) continue;
                    byte b = src[off], g = src[off + 1], r = src[off + 2];
                    int chroma = Math.Max(r, Math.Max(g, b)) - Math.Min(r, Math.Min(g, b));
                    if (chroma > 68 && lum > 72) continue;
                    double maxNear = lum;
                    for (int dy = -rN; dy <= rN; dy++)
                        for (int dx = -rN; dx <= rN; dx++)
                            if (mask[x + dx, y + dy] && lumMap[x + dx, y + dy] > maxNear)
                                maxNear = lumMap[x + dx, y + dy];
                    double contrast = maxNear - lum;
                    if (contrast > lineThresh)
                    {
                        double t = Math.Min(0.76, ((contrast - lineThresh) / 48.0) * lineStrength);
                        buf[off]     = (byte)(b * (1 - t) + inkCol.B * t);
                        buf[off + 1] = (byte)(g * (1 - t) + inkCol.G * t);
                        buf[off + 2] = (byte)(r * (1 - t) + inkCol.R * t);
                    }
                }
            }
        }

        int iOut = (int)Math.Ceiling(outRadius + 1.0);
        int iIn  = (int)Math.Ceiling(inRadius + 1.0);
        for (int y = 0; y < h; y++)
        {
            int row = y * stride;
            for (int x = 0; x < w; x++)
            {
                int off = row + x * 4;
                if (!mask[x, y])
                {
                    if (outRadius <= 0.05) continue;
                    double bestD2 = 1e9;
                    int y0 = Math.Max(0, y - iOut), y1 = Math.Min(h - 1, y + iOut);
                    int x0 = Math.Max(0, x - iOut), x1 = Math.Min(w - 1, x + iOut);
                    for (int ny = y0; ny <= y1; ny++)
                    {
                        int dy = ny - y; int dy2 = dy * dy;
                        for (int nx = x0; nx <= x1; nx++)
                        {
                            if (!mask[nx, ny]) continue;
                            int dx = nx - x; double d2 = dx * dx + dy2;
                            if (d2 < bestD2) bestD2 = d2;
                        }
                    }
                    if (bestD2 <= (outRadius + 0.75) * (outRadius + 0.75))
                    {
                        double d = Math.Sqrt(bestD2);
                        double cov = Math.Max(0.0, Math.Min(1.0, (outRadius + 0.55 - d) / 0.85));
                        byte outA = (byte)Math.Round(cov * 255.0);
                        if (outA > 14)
                        {
                            buf[off] = inkCol.B; buf[off + 1] = inkCol.G; buf[off + 2] = inkCol.R; buf[off + 3] = outA;
                        }
                    }
                }
                else if (inRadius > 0.05)
                {
                    double bestD2 = 1e9;
                    int y0 = Math.Max(0, y - iIn), y1 = Math.Min(h - 1, y + iIn);
                    int x0 = Math.Max(0, x - iIn), x1 = Math.Min(w - 1, x + iIn);
                    for (int ny = y0; ny <= y1; ny++)
                    {
                        int dy = ny - y; int dy2 = dy * dy;
                        for (int nx = x0; nx <= x1; nx++)
                        {
                            if (mask[nx, ny]) continue;
                            int dx = nx - x; double d2 = dx * dx + dy2;
                            if (d2 < bestD2) bestD2 = d2;
                        }
                    }
                    if (bestD2 <= (inRadius + 0.5) * (inRadius + 0.5))
                    {
                        double d = Math.Sqrt(bestD2);
                        double blend = Math.Max(0.0, Math.Min(1.0, (inRadius + 0.30 - d) / 0.85));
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
        Marshal.Copy(buf, 0, data.Scan0, len);
        bmp.UnlockBits(data);
    }

    // =========================================================================
    // HD PAINTERLY HAND-INKED CEL-SHADED WEAPON UPGRADES (Matching paint_weapons_hd.ps1!)
    // Keeps EXACT original dimensions & grip pivots 1:1!
    // =========================================================================
    private static Graphics CreateHDG(Bitmap bmp)
    {
        var g = Graphics.FromImage(bmp);
        g.SmoothingMode = SmoothingMode.AntiAlias;
        g.InterpolationMode = InterpolationMode.HighQualityBicubic;
        g.PixelOffsetMode = PixelOffsetMode.HighQuality;
        g.CompositingQuality = CompositingQuality.HighQuality;
        g.Clear(Color.Transparent);
        return g;
    }

    public static void PaintVanguardShieldHD(string outPath, bool isRed)
    {
        int W = 384, H = 512;
        Color ink = Color.FromArgb(255, 17, 21, 32);
        using (var bmp = new Bitmap(W, H, PixelFormat.Format32bppArgb))
        using (var g = CreateHDG(bmp))
        {
            // Outer kite/heater shield silhouette (matches exact pivot 0.5, 0.5!)
            PointF[] outer = {
                new PointF(192, 26), new PointF(346, 72), new PointF(338, 294),
                new PointF(192, 484), new PointF(46, 294), new PointF(38, 72)
            };
            PointF[] inner = {
                new PointF(192, 62), new PointF(308, 98), new PointF(302, 282),
                new PointF(192, 434), new PointF(82, 282), new PointF(76, 98)
            };
            using (var pOut = new GraphicsPath())
            using (var pIn = new GraphicsPath())
            {
                pOut.AddPolygon(outer);
                pIn.AddPolygon(inner);

                // Burnished gold beveled frame
                using (var brGold = new LinearGradientBrush(new Rectangle(30, 20, 324, 470),
                    Color.FromArgb(255, 253, 224, 118), Color.FromArgb(255, 180, 114, 16), LinearGradientMode.ForwardDiagonal))
                {
                    g.FillPath(brGold, pOut);
                }
                // Inner half-shadow on right side of frame for 3D comic bevel!
                g.SetClip(pOut);
                using (var brSh = new SolidBrush(Color.FromArgb(72, 92, 44, 8)))
                    g.FillRectangle(brSh, 192, 0, 200, H);
                g.ResetClip();

                // Main heraldic shield face (deep royal blue vs crimson red with vertical ridge shading!)
                Color cLight = isRed ? Color.FromArgb(255, 232, 54, 62) : Color.FromArgb(255, 56, 152, 252);
                Color cMid   = isRed ? Color.FromArgb(255, 178, 26, 38) : Color.FromArgb(255, 30, 96, 218);
                Color cDark  = isRed ? Color.FromArgb(255, 116, 14, 24) : Color.FromArgb(255, 18, 56, 152);
                using (var brFace = new LinearGradientBrush(new Rectangle(74, 62, 236, 372), cLight, cMid, LinearGradientMode.Vertical))
                    g.FillPath(brFace, pIn);

                g.SetClip(pIn);
                // Right-half vertical shield ridge shadow
                using (var brHalf = new SolidBrush(Color.FromArgb(95, cDark.R, cDark.G, cDark.B)))
                    g.FillRectangle(brHalf, 192, 60, 140, 380);
                // Diagonal metallic specular streak across top-left face
                using (var brSpec = new SolidBrush(Color.FromArgb(52, 255, 255, 255)))
                {
                    g.FillPolygon(brSpec, new[] { new PointF(70, 165), new PointF(215, 60), new PointF(260, 60), new PointF(70, 218) });
                }
                g.ResetClip();

                // Crisp gold trim inner border + outer comic ink
                using (var penIn = new Pen(ink, 11f) { LineJoin = LineJoin.Round }) g.DrawPath(penIn, pIn);
                using (var penOut = new Pen(ink, 15f) { LineJoin = LineJoin.Round }) g.DrawPath(penOut, pOut);

                // Central faceted crystal emblem
                PointF[] gem = { new PointF(192, 134), new PointF(252, 238), new PointF(192, 342), new PointF(132, 238) };
                Color gHi  = isRed ? Color.FromArgb(255, 254, 202, 202) : Color.FromArgb(255, 224, 248, 255);
                Color gMid = isRed ? Color.FromArgb(255, 248, 113, 113) : Color.FromArgb(255, 56, 206, 252);
                Color gLo  = isRed ? Color.FromArgb(255, 190, 24, 52)   : Color.FromArgb(255, 14, 116, 214);
                using (var pGem = new GraphicsPath())
                {
                    pGem.AddPolygon(gem);
                    using (var brG = new LinearGradientBrush(new Rectangle(132, 134, 120, 208), gHi, gLo, LinearGradientMode.ForwardDiagonal))
                        g.FillPath(brG, pGem);
                    // Upper-left bright facet
                    using (var brF1 = new SolidBrush(Color.FromArgb(165, gHi.R, gHi.G, gHi.B)))
                        g.FillPolygon(brF1, new[] { new PointF(192, 134), new PointF(192, 238), new PointF(132, 238) });
                    // Lower-right shadow facet
                    using (var brF2 = new SolidBrush(Color.FromArgb(120, gLo.R, gLo.G, gLo.B)))
                        g.FillPolygon(brF2, new[] { new PointF(192, 238), new PointF(252, 238), new PointF(192, 342) });
                    using (var penG = new Pen(ink, 10f) { LineJoin = LineJoin.Round }) g.DrawPath(penG, pGem);
                }

                // Gold rivets around border
                PointF[] rivets = { new PointF(192, 46), new PointF(324, 86), new PointF(60, 86), new PointF(318, 286), new PointF(66, 286), new PointF(192, 458) };
                foreach (var rv in rivets)
                {
                    using (var brR = new SolidBrush(Color.FromArgb(255, 254, 240, 138)))
                        g.FillEllipse(brR, rv.X - 7, rv.Y - 7, 14, 14);
                    using (var penR = new Pen(ink, 4.5f))
                        g.DrawEllipse(penR, rv.X - 7, rv.Y - 7, 14, 14);
                }
            }
            bmp.Save(outPath, ImageFormat.Png);
        }
    }

    public static void PaintVanguardHammerHD(string outPath)
    {
        int W = 640, H = 384;
        Color ink = Color.FromArgb(255, 17, 21, 32);
        using (var bmp = new Bitmap(W, H, PixelFormat.Format32bppArgb))
        using (var g = CreateHDG(bmp))
        {
            float cy = H * 0.50f;
            // Oak shaft with leather grip wrap (matches exact pivot 0.33, 0.50!)
            using (var brShaft = new LinearGradientBrush(new Rectangle(42, (int)(cy - 20), 420, 40),
                Color.FromArgb(255, 146, 92, 50), Color.FromArgb(255, 76, 44, 22), LinearGradientMode.Vertical))
            {
                g.FillRectangle(brShaft, 48, cy - 17, 385, 34);
            }
            // Leather cross-wrapped handle near grip x=150..270
            using (var brWrap = new SolidBrush(Color.FromArgb(255, 92, 52, 34)))
                g.FillRectangle(brWrap, 150, cy - 19, 128, 38);
            using (var penS = new Pen(ink, 11f) { LineJoin = LineJoin.Round })
                g.DrawRectangle(penS, 48, cy - 17, 385, 34);
            using (var penW = new Pen(ink, 6.5f))
            {
                for (float wx = 166; wx <= 264; wx += 22)
                    g.DrawLine(penW, wx - 6, cy - 18, wx + 8, cy + 18);
            }
            // Gold pommel cap
            using (var brPom = new LinearGradientBrush(new Rectangle(24, (int)(cy - 28), 44, 56),
                Color.FromArgb(255, 253, 224, 118), Color.FromArgb(255, 176, 110, 18), LinearGradientMode.Vertical))
            {
                g.FillEllipse(brPom, 26, cy - 26, 42, 52);
            }
            using (var penP = new Pen(ink, 10f)) g.DrawEllipse(penP, 26, cy - 26, 42, 52);

            // Massive beveled steel warhammer head (x=414..594, y=42..342)
            RectangleF headR = new RectangleF(416, 46, 176, 292);
            using (var brHead = new LinearGradientBrush(headR,
                Color.FromArgb(255, 226, 234, 244), Color.FromArgb(255, 106, 120, 142), LinearGradientMode.Vertical))
            {
                g.FillRectangle(brHead, headR);
            }
            // Steel highlight & deep lower bevel
            using (var brTop = new SolidBrush(Color.FromArgb(140, 255, 255, 255)))
                g.FillRectangle(brTop, 424, 78, 160, 44);
            using (var brBot = new SolidBrush(Color.FromArgb(95, 32, 42, 62)))
                g.FillRectangle(brBot, 424, 254, 160, 56);

            // Upper & lower forged gold impact flanges
            using (var brGold = new LinearGradientBrush(new Rectangle(396, 36, 216, 312),
                Color.FromArgb(255, 254, 230, 124), Color.FromArgb(255, 180, 112, 16), LinearGradientMode.Horizontal))
            {
                g.FillRectangle(brGold, 398, 42, 212, 34);
                g.FillRectangle(brGold, 398, 308, 212, 34);
            }
            using (var penH = new Pen(ink, 13f) { LineJoin = LineJoin.Round })
            {
                g.DrawRectangle(penH, 416, 76, 176, 232);
                g.DrawRectangle(penH, 398, 42, 212, 34);
                g.DrawRectangle(penH, 398, 308, 212, 34);
            }
            // Central inlaid rune diamond on hammer cheek
            PointF[] rune = { new PointF(504, 130), new PointF(548, 192), new PointF(504, 254), new PointF(460, 192) };
            using (var brR = new LinearGradientBrush(new Rectangle(460, 130, 88, 124),
                Color.FromArgb(255, 224, 248, 255), Color.FromArgb(255, 38, 188, 248), LinearGradientMode.Vertical))
                g.FillPolygon(brR, rune);
            using (var penR = new Pen(ink, 9f) { LineJoin = LineJoin.Round }) g.DrawPolygon(penR, rune);
            bmp.Save(outPath, ImageFormat.Png);
        }
    }

    public static void PaintBeastStaffHD(string outPath)
    {
        int W = 704, H = 320;
        Color ink = Color.FromArgb(255, 17, 21, 32);
        using (var bmp = new Bitmap(W, H, PixelFormat.Format32bppArgb))
        using (var g = CreateHDG(bmp))
        {
            float cy = H * 0.50f;
            // Carved ancient dragon-wood staff shaft (pivot 0.35, 0.50)
            using (var brWood = new LinearGradientBrush(new Rectangle(36, (int)(cy - 18), 520, 36),
                Color.FromArgb(255, 128, 78, 46), Color.FromArgb(255, 58, 32, 20), LinearGradientMode.Vertical))
                g.FillRectangle(brWood, 38, cy - 14, 494, 28);
            // Gold binding bands along shaft
            using (var brBand = new LinearGradientBrush(new Rectangle(36, (int)(cy - 20), 520, 40),
                Color.FromArgb(255, 253, 224, 118), Color.FromArgb(255, 176, 112, 18), LinearGradientMode.Vertical))
            {
                g.FillRectangle(brBand, 36, cy - 17, 28, 34);
                g.FillRectangle(brBand, 220, cy - 16, 22, 32);
                g.FillRectangle(brBand, 468, cy - 19, 34, 38);
            }
            using (var penS = new Pen(ink, 10f) { LineJoin = LineJoin.Round })
            {
                g.DrawRectangle(penS, 38, cy - 14, 494, 28);
                g.DrawRectangle(penS, 36, cy - 17, 28, 34);
                g.DrawRectangle(penS, 468, cy - 19, 34, 38);
            }

            // Sweeping bronze/gold dragon-claw crescent cradle around orb (x=500..668)
            using (var claw = new GraphicsPath())
            {
                claw.AddBezier(498, cy - 22, 540, cy - 92, 622, cy - 98, 668, cy - 54);
                claw.AddBezier(668, cy - 54, 624, cy - 54, 578, cy - 42, 558, cy - 10);
                claw.AddLine(558, cy + 10, 558, cy + 10);
                claw.AddBezier(558, cy + 10, 578, cy + 42, 624, cy + 54, 668, cy + 54);
                claw.AddBezier(668, cy + 54, 622, cy + 98, 540, cy + 92, 498, cy + 22);
                claw.CloseFigure();
                using (var brClaw = new LinearGradientBrush(new Rectangle(496, (int)(cy - 96), 178, 192),
                    Color.FromArgb(255, 250, 206, 88), Color.FromArgb(255, 146, 76, 22), LinearGradientMode.Vertical))
                    g.FillPath(brClaw, claw);
                using (var penC = new Pen(ink, 11f) { LineJoin = LineJoin.Round })
                    g.DrawPath(penC, claw);
            }

            // Radiant golden-amber dragon-eye summoning orb
            float ox = 602, oy = cy, orad = 48;
            using (var pOrb = new GraphicsPath())
            {
                pOrb.AddEllipse(ox - orad, oy - orad, orad * 2, orad * 2);
                using (var pgb = new PathGradientBrush(pOrb))
                {
                    pgb.CenterPoint = new PointF(ox - 12, oy - 14);
                    pgb.CenterColor = Color.FromArgb(255, 255, 252, 220);
                    pgb.SurroundColors = new[] { Color.FromArgb(255, 234, 132, 18) };
                    g.FillPath(pgb, pOrb);
                }
                // Crisp specular highlight crescent
                using (var brSp = new SolidBrush(Color.FromArgb(200, 255, 255, 255)))
                    g.FillEllipse(brSp, ox - 28, oy - 30, 26, 18);
                using (var penO = new Pen(ink, 10f))
                    g.DrawPath(penO, pOrb);
            }
            bmp.Save(outPath, ImageFormat.Png);
        }
    }

    public static void PaintMageStaffHD(string outPath, string elem)
    {
        int W = 704, H = 288;
        Color ink = Color.FromArgb(255, 17, 21, 32);
        bool isFire = elem == "fire";
        bool isIce  = elem == "ice";
        Color prongHi = isFire ? Color.FromArgb(255, 253, 224, 110) : (isIce ? Color.FromArgb(255, 224, 246, 255) : Color.FromArgb(255, 250, 224, 120));
        Color prongLo = isFire ? Color.FromArgb(255, 186, 98, 16)   : (isIce ? Color.FromArgb(255, 112, 152, 198) : Color.FromArgb(255, 162, 104, 18));
        Color gemHi   = isFire ? Color.FromArgb(255, 255, 244, 180) : (isIce ? Color.FromArgb(255, 240, 254, 255) : Color.FromArgb(255, 254, 252, 200));
        Color gemLo   = isFire ? Color.FromArgb(255, 234, 68, 18)   : (isIce ? Color.FromArgb(255, 14, 165, 233)  : Color.FromArgb(255, 168, 85, 247));

        using (var bmp = new Bitmap(W, H, PixelFormat.Format32bppArgb))
        using (var g = CreateHDG(bmp))
        {
            float cy = H * 0.50f;
            using (var brWood = new LinearGradientBrush(new Rectangle(36, (int)(cy - 14), 520, 28),
                Color.FromArgb(255, 134, 84, 48), Color.FromArgb(255, 62, 36, 20), LinearGradientMode.Vertical))
                g.FillRectangle(brWood, 40, cy - 12, 486, 24);
            using (var brRing = new LinearGradientBrush(new Rectangle(36, (int)(cy - 18), 520, 36), prongHi, prongLo, LinearGradientMode.Vertical))
            {
                g.FillRectangle(brRing, 34, cy - 16, 28, 32);
                g.FillRectangle(brRing, 476, cy - 18, 34, 36);
            }
            using (var penS = new Pen(ink, 9.5f) { LineJoin = LineJoin.Round })
            {
                g.DrawRectangle(penS, 40, cy - 12, 486, 24);
                g.DrawRectangle(penS, 34, cy - 16, 28, 32);
                g.DrawRectangle(penS, 476, cy - 18, 34, 36);
            }

            // Ornate 3-prong arcane crown (x=504..676)
            PointF[] crown = {
                new PointF(506, cy - 18), new PointF(576, cy - 82), new PointF(650, cy - 42),
                new PointF(586, cy - 26), new PointF(572, cy),
                new PointF(586, cy + 26), new PointF(650, cy + 42), new PointF(576, cy + 82),
                new PointF(506, cy + 18)
            };
            using (var brCr = new LinearGradientBrush(new Rectangle(504, (int)(cy - 84), 156, 168), prongHi, prongLo, LinearGradientMode.Vertical))
                g.FillPolygon(brCr, crown);
            using (var penC = new Pen(ink, 10.5f) { LineJoin = LineJoin.Round })
                g.DrawPolygon(penC, crown);

            // Faceted elemental crystal core
            PointF[] gem = { new PointF(568, cy), new PointF(624, cy - 36), new PointF(678, cy), new PointF(624, cy + 36) };
            using (var brG = new LinearGradientBrush(new Rectangle(568, (int)(cy - 36), 110, 72), gemHi, gemLo, LinearGradientMode.ForwardDiagonal))
                g.FillPolygon(brG, gem);
            using (var brHi = new SolidBrush(Color.FromArgb(160, 255, 255, 255)))
                g.FillPolygon(brHi, new[] { new PointF(568, cy), new PointF(624, cy - 36), new PointF(624, cy) });
            using (var penG = new Pen(ink, 9.5f) { LineJoin = LineJoin.Round })
                g.DrawPolygon(penG, gem);

            bmp.Save(outPath, ImageFormat.Png);
        }
    }

    // =========================================================================
    // PRISTINE 845x859 Dragon.gif -> HD 240x306 SKY DRAGONS (ZERO HALO, ZERO BLOTCHES!)
    // True mathematical white-matte unpremultiplication + smooth comic grading + clean ink!
    // =========================================================================
    public class AtlasMetrics
    {
        public int FrameW, FrameH, Cols, Rows, FrameCount;
        public double AnchorXNorm, FootYNorm, BodyHNorm, BodyWNorm, SpineNormY;
        public double MouthXNorm, MouthYNorm;
    }

    private static Bitmap ExtractGifFrame(Image gifImg, FrameDimension dim, int idx)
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

    private static Bitmap CropRect(Bitmap src, int x, int y, int w, int h)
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

    private static Bitmap FlipH(Bitmap src)
    {
        var bmp = new Bitmap(src.Width, src.Height, PixelFormat.Format32bppArgb);
        using (var g = Graphics.FromImage(bmp))
        {
            g.CompositingMode = CompositingMode.SourceCopy;
            g.DrawImage(src, 0, 0, src.Width, src.Height);
        }
        bmp.RotateFlip(RotateFlipType.RotateNoneFlipX);
        return bmp;
    }

    private static Bitmap ScaleSize(Bitmap src, int w, int h, bool pixelArt)
    {
        var dst = new Bitmap(w, h, PixelFormat.Format32bppArgb);
        using (var g = Graphics.FromImage(dst))
        {
            g.Clear(Color.Transparent);
            g.CompositingMode = CompositingMode.SourceCopy;
            g.InterpolationMode = pixelArt ? InterpolationMode.NearestNeighbor : InterpolationMode.HighQualityBicubic;
            g.PixelOffsetMode = pixelArt ? PixelOffsetMode.Half : PixelOffsetMode.HighQuality;
            g.SmoothingMode = pixelArt ? SmoothingMode.None : SmoothingMode.HighQuality;
            g.DrawImage(src, new Rectangle(0, 0, w, h), new Rectangle(0, 0, src.Width, src.Height), GraphicsUnit.Pixel);
        }
        return dst;
    }

    private static Rectangle GetAlphaBounds(Bitmap src, int thresh)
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
                if (buf[row + x * 4 + 3] > thresh)
                {
                    if (x < minX) minX = x; if (x > maxX) maxX = x;
                    if (y < minY) minY = y; if (y > maxY) maxY = y;
                }
            }
        }
        if (maxX < minX) return new Rectangle(0, 0, w, h);
        return new Rectangle(minX, minY, maxX - minX + 1, maxY - minY + 1);
    }

    // True white-matte unpremultiplication on pristine 845x859 Dragon.gif frame -> ZERO white/lavender halo!
    private static void CleanWhiteMatteDragonHD(Bitmap bmp)
    {
        int w = bmp.Width, h = bmp.Height;
        var data = bmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        int len = Math.Abs(data.Stride) * h;
        byte[] buf = new byte[len];
        Marshal.Copy(data.Scan0, buf, 0, len);
        int stride = data.Stride;

        Func<int, bool> isPureWhiteBg = (off) =>
        {
            byte b = buf[off], g = buf[off + 1], r = buf[off + 2];
            int min = Math.Min(r, Math.Min(g, b));
            int max = Math.Max(r, Math.Max(g, b));
            return (min >= 242 && (max - min) <= 14) || ((r + g + b) >= 738);
        };

        bool[] isBg = new bool[w * h];
        var q = new Queue<int>();
        Action<int, int> push = (x, y) =>
        {
            int id = y * w + x;
            if (isBg[id]) return;
            if (isPureWhiteBg(y * stride + x * 4)) { isBg[id] = true; q.Enqueue(id); }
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
                if (isBg[nid]) continue;
                if (isPureWhiteBg(ny * stride + nx * 4)) { isBg[nid] = true; q.Enqueue(nid); }
            }
        }
        // Clear any trapped interior pure-white pockets (between wings/legs)
        for (int y = 1; y < h - 1; y++)
        {
            int row = y * stride;
            for (int x = 1; x < w - 1; x++)
            {
                int off = row + x * 4;
                if (buf[off + 3] == 0) continue;
                byte b = buf[off], g = buf[off + 1], r = buf[off + 2];
                int min = Math.Min(r, Math.Min(g, b));
                int max = Math.Max(r, Math.Max(g, b));
                if (min >= 238 && (max - min) <= 16)
                {
                    buf[off] = buf[off + 1] = buf[off + 2] = buf[off + 3] = 0;
                }
            }
        }

        // Compute distance to transparent bg up to 6px so we ONLY unpremultiply matte fringe (preserving interior bright scales!)
        int[] dist = new int[w * h];
        for (int i = 0; i < w * h; i++) dist[i] = 99;
        var dq = new Queue<int>();
        for (int y = 0; y < h; y++)
        {
            int row = y * stride;
            for (int x = 0; x < w; x++)
            {
                if (buf[row + x * 4 + 3] == 0) { dist[y * w + x] = 0; dq.Enqueue(y * w + x); }
            }
        }
        while (dq.Count > 0)
        {
            int cur = dq.Dequeue();
            int cd = dist[cur];
            if (cd >= 6) continue;
            int cx = cur % w, cy = cur / w;
            for (int d = 0; d < 4; d++)
            {
                int nx = cx + dx[d], ny = cy + dy[d];
                if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
                int nid = ny * w + nx;
                if (dist[nid] > cd + 1) { dist[nid] = cd + 1; dq.Enqueue(nid); }
            }
        }

        // Unpremultiply white-matte AA fringe along the 1..5px outer boundary!
        for (int y = 0; y < h; y++)
        {
            int row = y * stride;
            for (int x = 0; x < w; x++)
            {
                int dd = dist[y * w + x];
                if (dd <= 0 || dd > 5) continue;
                int off = row + x * 4;
                double b = buf[off], g = buf[off + 1], r = buf[off + 2];
                double minC = Math.Min(r, Math.Min(g, b));
                double maxC = Math.Max(r, Math.Max(g, b));
                double lum = (r + g + b) / 3.0;
                // Pixels close to white on the outer matte fringe -> compute matte alpha & recover true foreground pigment!
                if (minC > 140 || (lum > 180 && (maxC - minC) < 55))
                {
                    double bgFrac = Math.Max(0.0, Math.Min(1.0, (minC - 110.0) / 135.0));
                    double a = Math.Max(0.0, 1.0 - bgFrac * (dd <= 2 ? 1.18 : 0.85));
                    if (a < 0.34)
                    {
                        buf[off] = buf[off + 1] = buf[off + 2] = buf[off + 3] = 0;
                    }
                    else
                    {
                        // True white-matte unpremultiplication: C_true = (C_obs - (1-a)*255) / a
                        double nr = Math.Max(0, Math.Min(255, (r - (1.0 - a) * 255.0) / a));
                        double ng = Math.Max(0, Math.Min(255, (g - (1.0 - a) * 255.0) / a));
                        double nb = Math.Max(0, Math.Min(255, (b - (1.0 - a) * 255.0) / a));
                        buf[off] = (byte)nb; buf[off + 1] = (byte)ng; buf[off + 2] = (byte)nr;
                        buf[off + 3] = (byte)(a > 0.72 ? 255 : (a * 255.0));
                    }
                }
            }
        }
        Marshal.Copy(buf, 0, data.Scan0, len);
        bmp.UnlockBits(data);
    }

    // Smooth continuous painterly comic color grading + crisp uniform ink (NO hard if cutoffs, NO blotches, NO bright rim!)
    private static Bitmap GradeAndInkSkyDragonHD(Bitmap src, bool isBlue, Color inkCol)
    {
        int w = src.Width, h = src.Height;
        var bmp = new Bitmap(w, h, PixelFormat.Format32bppArgb);
        using (var g = Graphics.FromImage(bmp))
        {
            g.CompositingMode = CompositingMode.SourceCopy;
            g.DrawImage(src, 0, 0, w, h);
        }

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
                int off = row + x * 4;
                byte a = buf[off + 3];
                if (a < 85) { buf[off] = buf[off + 1] = buf[off + 2] = buf[off + 3] = 0; continue; }
                buf[off + 3] = 255;

                double b = buf[off], g = buf[off + 1], r = buf[off + 2];
                double lum = 0.299 * r + 0.587 * g + 0.114 * b;
                // Smooth normalized value (0..1) and smooth warm-belly / cool-wingtip factors (NO binary thresholds!)
                double v = Math.Max(0.0, Math.Min(1.0, (lum - 16.0) / 192.0));
                // Smooth warm-highlight weight (belly plates & illuminated dorsal scales in Dragon.gif have high r & g, lower b)
                double warmRaw = ((r * 0.65 + g * 0.35) - b - 18.0) / 120.0;
                double warmW = Math.Max(0.0, Math.Min(1.0, warmRaw));
                double hiW = Math.Pow(Math.Max(0.0, Math.Min(1.0, (v - 0.56) / 0.44)), 1.35) * warmW;
                // Smooth dark wing-tip factor (original Dragon.gif has dark purple-slate wingtips where b > r)
                double tipW = Math.Max(0.0, Math.Min(1.0, (b - r + 10.0) / 68.0)) * (1.0 - v * 0.55);

                double nr, ng, nb;
                if (!isBlue)
                {
                    // FARUM AZULA CRIMSON-BURGUNDY SKY DRAGON (harmonized 1:1 with praised drake_red!)
                    double baseR = 32.0 + Math.Pow(v, 0.88) * 168.0;
                    double baseG = 14.0 + Math.Pow(v, 1.32) * 58.0;
                    double baseB = 16.0 + Math.Pow(v, 1.48) * 40.0;
                    // Smooth burnished bronze-gold belly & dorsal scale highlights
                    nr = baseR * (1.0 - hiW * 0.45) + 236.0 * (hiW * 0.45);
                    ng = baseG * (1.0 - hiW * 0.52) + 168.0 * (hiW * 0.52);
                    nb = baseB * (1.0 - hiW * 0.40) + 84.0  * (hiW * 0.40);
                    // Deep smoky obsidian-crimson wingtips (no pale purple!)
                    nr *= (1.0 - tipW * 0.42);
                    ng *= (1.0 - tipW * 0.48);
                    nb *= (1.0 - tipW * 0.35);
                }
                else
                {
                    // BLUE SUMMONER GLACIAL-SAPPHIRE SKY DRAGON (balanced 1:1 in value with drake_red + Viserion ice accents!)
                    double baseR = 14.0 + Math.Pow(v, 1.45) * 62.0;
                    double baseG = 32.0 + Math.Pow(v, 1.05) * 136.0;
                    double baseB = 56.0 + Math.Pow(v, 0.84) * 168.0;
                    // Smooth frosted glacial-ice belly & dorsal ridge highlights
                    nr = baseR * (1.0 - hiW * 0.50) + 158.0 * (hiW * 0.50);
                    ng = baseG * (1.0 - hiW * 0.52) + 228.0 * (hiW * 0.52);
                    nb = baseB * (1.0 - hiW * 0.45) + 252.0 * (hiW * 0.45);
                    // Deep abyssal-indigo wingtips
                    nr *= (1.0 - tipW * 0.45);
                    ng *= (1.0 - tipW * 0.42);
                    nb *= (1.0 - tipW * 0.28);
                }
                buf[off]     = (byte)Math.Max(0, Math.Min(255, nb));
                buf[off + 1] = (byte)Math.Max(0, Math.Min(255, ng));
                buf[off + 2] = (byte)Math.Max(0, Math.Min(255, nr));
            }
        }
        Marshal.Copy(buf, 0, data.Scan0, len);
        bmp.UnlockBits(data);

        // Clean uniform comic ink outline + subtle internal wing-rib crease darkening (matching drake_red!)
        ApplyComicInk(bmp, inkCol, 1.65, 0.55, true, 24.0, 0.44, false);
        return bmp;
    }

    public static AtlasMetrics BuildSkyDragonsFromPristineGif(string gifPath, string outBlueSheet, string outBlue0, string outRedSheet, string outRed0)
    {
        var gif = Image.FromFile(gifPath);
        var dim = new FrameDimension(gif.FrameDimensionsList[0]);
        int frameCount = gif.GetFrameCount(dim);
        var raw = new List<Bitmap>();
        int minX = 99999, minY = 99999, maxX = -1, maxY = -1;
        Rectangle idleB = Rectangle.Empty;

        for (int i = 0; i < frameCount; i++)
        {
            var f = ExtractGifFrame(gif, dim, i);
            // Crop bottom yellow watermark bar cleanly (y < 824 on 845x859)
            int cyLim = (int)Math.Floor(f.Height * 0.960);
            var c = CropRect(f, 0, 0, f.Width, cyLim);
            f.Dispose();
            CleanWhiteMatteDragonHD(c);
            var b = GetAlphaBounds(c, 40);
            if (i == 0) idleB = b;
            if (b.Left < minX) minX = b.Left;
            if (b.Top < minY) minY = b.Top;
            if (b.Right > maxX) maxX = b.Right;
            if (b.Bottom > maxY) maxY = b.Bottom;
            raw.Add(c);
        }
        gif.Dispose();

        int pad = 12;
        int cx = Math.Max(0, minX - pad);
        int cy = Math.Max(0, minY - pad);
        int cw = Math.Min(raw[0].Width - cx, (maxX - minX) + pad * 2);
        int ch = Math.Min(raw[0].Height - cy, (maxY - minY) + pad * 2);

        // Crisp HD target resolution (max dim 310 -> ~246x310 per frame, ~1.6x sharper than old 153x195!)
        double sc = Math.Min(1.0, 310.0 / Math.Max(cw, ch));
        int fw = Math.Max(1, (int)Math.Round(cw * sc));
        int fh = Math.Max(1, (int)Math.Round(ch * sc));
        int cols = 5;
        int rows = (int)Math.Ceiling(frameCount / (double)cols);

        var atlasRed  = new Bitmap(cols * fw, rows * fh, PixelFormat.Format32bppArgb);
        var atlasBlue = new Bitmap(cols * fw, rows * fh, PixelFormat.Format32bppArgb);
        Color inkRed  = Color.FromArgb(255, 24, 10, 14);
        Color inkBlue = Color.FromArgb(255, 11, 18, 32);

        double spineNormY = 0.454;
        double mouthXNorm = 0.96, mouthYNorm = 0.51;

        for (int i = 0; i < frameCount; i++)
        {
            var cr = CropRect(raw[i], cx, cy, cw, ch);
            raw[i].Dispose();
            var rs = ScaleSize(cr, fw, fh, false);
            cr.Dispose();

            var fRed  = GradeAndInkSkyDragonHD(rs, false, inkRed);
            var fBlue = GradeAndInkSkyDragonHD(rs, true, inkBlue);
            rs.Dispose();

            if (i == 0)
            {
                // Measure exact dorsal spine Y across x = 0.28..0.72 and exact snout/mouth position (rightmost head x = 0.88..0.99)
                var d = fRed.LockBits(new Rectangle(0, 0, fw, fh), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
                int len = Math.Abs(d.Stride) * fh;
                byte[] buf = new byte[len];
                Marshal.Copy(d.Scan0, buf, 0, len);
                int st = d.Stride;
                fRed.UnlockBits(d);

                var spineYs = new List<int>();
                for (int x = (int)(fw * 0.28); x <= (int)(fw * 0.72); x++)
                {
                    for (int y = 0; y < fh; y++)
                    {
                        if (buf[y * st + x * 4 + 3] > 120) { spineYs.Add(y); break; }
                    }
                }
                if (spineYs.Count > 0)
                {
                    spineYs.Sort();
                    spineNormY = spineYs[spineYs.Count / 2] / (double)fh;
                }
                // Find rightmost solid snout tip X and its vertical center Y!
                int snoutX = 0, snoutYMin = fh, snoutYMax = 0;
                for (int x = fw - 1; x >= (int)(fw * 0.82); x--)
                {
                    for (int y = 0; y < fh; y++)
                    {
                        if (buf[y * st + x * 4 + 3] > 140)
                        {
                            if (snoutX == 0) snoutX = x;
                            if (x >= snoutX - 10)
                            {
                                if (y < snoutYMin) snoutYMin = y;
                                if (y > snoutYMax) snoutYMax = y;
                            }
                        }
                    }
                }
                if (snoutX > 0 && snoutYMax >= snoutYMin)
                {
                    mouthXNorm = (snoutX - 2.0) / (double)fw;
                    mouthYNorm = (snoutYMin + (snoutYMax - snoutYMin) * 0.68) / (double)fh;
                }

                fRed.Save(outRed0, ImageFormat.Png);
                fBlue.Save(outBlue0, ImageFormat.Png);
            }

            int col = i % cols, row = i / cols;
            using (var gR = Graphics.FromImage(atlasRed))  { gR.CompositingMode = CompositingMode.SourceCopy; gR.DrawImage(fRed,  col * fw, row * fh, fw, fh); }
            using (var gB = Graphics.FromImage(atlasBlue)) { gB.CompositingMode = CompositingMode.SourceCopy; gB.DrawImage(fBlue, col * fw, row * fh, fw, fh); }
            fRed.Dispose();
            fBlue.Dispose();
        }

        atlasRed.Save(outRedSheet, ImageFormat.Png);
        atlasBlue.Save(outBlueSheet, ImageFormat.Png);
        atlasRed.Dispose();
        atlasBlue.Dispose();

        return new AtlasMetrics
        {
            FrameW = fw, FrameH = fh, Cols = cols, Rows = rows, FrameCount = frameCount,
            AnchorXNorm = ((idleB.Left + idleB.Width * 0.5) - cx) / (double)cw,
            FootYNorm   = (idleB.Bottom - cy) / (double)ch,
            BodyHNorm   = idleB.Height / (double)ch,
            BodyWNorm   = idleB.Width / (double)cw,
            SpineNormY  = spineNormY,
            MouthXNorm  = mouthXNorm,
            MouthYNorm  = mouthYNorm,
        };
    }

    // =========================================================================
    // PRISTINE CREATURE GIF -> GLOW-SAFE 1px PIXEL-INK SHEETS!
    // Detects magic slash/smash glow pixels BEFORE recoloring so ZERO black ink
    // EVER outlines glowing sword slash arcs or Colossus smash energy waves!
    // =========================================================================
    private static void FloodRemoveBgGif(Bitmap bmp, Color[] bgCols, int tol, bool includeInterior, int maxPocketChroma)
    {
        int w = bmp.Width, h = bmp.Height;
        var data = bmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        int len = Math.Abs(data.Stride) * h;
        byte[] buf = new byte[len];
        Marshal.Copy(data.Scan0, buf, 0, len);
        int stride = data.Stride;

        Func<int, bool> isBgCol = (off) =>
        {
            if (buf[off + 3] < 20) return true;
            byte b = buf[off], g = buf[off + 1], r = buf[off + 2];
            for (int i = 0; i < bgCols.Length; i++)
            {
                if (Math.Abs(r - bgCols[i].R) <= tol && Math.Abs(g - bgCols[i].G) <= tol && Math.Abs(b - bgCols[i].B) <= tol)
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
            if (isBgCol(y * stride + x * 4)) { vis[id] = true; q.Enqueue(id); }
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
                if (isBgCol(ny * stride + nx * 4)) { vis[nid] = true; q.Enqueue(nid); }
            }
        }
        if (includeInterior)
        {
            for (int y = 1; y < h - 1; y++)
            {
                int row = y * stride;
                for (int x = 1; x < w - 1; x++)
                {
                    int off = row + x * 4;
                    if (buf[off + 3] < 20) continue;
                    byte b = buf[off], g = buf[off + 1], r = buf[off + 2];
                    int chroma = Math.Max(r, Math.Max(g, b)) - Math.Min(r, Math.Min(g, b));
                    if (chroma <= maxPocketChroma && isBgCol(off))
                        buf[off] = buf[off + 1] = buf[off + 2] = buf[off + 3] = 0;
                }
            }
        }
        Marshal.Copy(buf, 0, data.Scan0, len);
        bmp.UnlockBits(data);
    }

    private static void RemoveTinySpecksGif(Bitmap bmp, int minArea)
    {
        int w = bmp.Width, h = bmp.Height;
        var data = bmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        int len = Math.Abs(data.Stride) * h;
        byte[] buf = new byte[len];
        Marshal.Copy(data.Scan0, buf, 0, len);
        int stride = data.Stride;
        bool[] vis = new bool[w * h];
        int[] dx = { 1, -1, 0, 0, 1, -1, 1, -1 };
        int[] dy = { 0, 0, 1, -1, 1, 1, -1, -1 };
        var q = new Queue<int>();
        var comp = new List<int>();
        for (int y = 0; y < h; y++)
        {
            for (int x = 0; x < w; x++)
            {
                int id = y * w + x;
                if (vis[id] || buf[y * stride + x * 4 + 3] <= 24) continue;
                comp.Clear(); vis[id] = true; q.Enqueue(id);
                while (q.Count > 0)
                {
                    int cur = q.Dequeue(); comp.Add(cur);
                    int cx = cur % w, cy = cur / w;
                    for (int d = 0; d < 8; d++)
                    {
                        int nx = cx + dx[d], ny = cy + dy[d];
                        if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
                        int nid = ny * w + nx;
                        if (vis[nid] || buf[ny * stride + nx * 4 + 3] <= 24) continue;
                        vis[nid] = true; q.Enqueue(nid);
                    }
                }
                if (comp.Count < minArea)
                {
                    foreach (int p in comp)
                    {
                        int off = (p / w) * stride + (p % w) * 4;
                        buf[off] = buf[off + 1] = buf[off + 2] = buf[off + 3] = 0;
                    }
                }
            }
        }
        Marshal.Copy(buf, 0, data.Scan0, len);
        bmp.UnlockBits(data);
    }

    // Detects glowing cyan/energy magic pixels directly on the PRISTINE pre-recolor frame!
    private static bool[,] DetectMagicGlowMask(Bitmap pristineFrame, string family)
    {
        int w = pristineFrame.Width, h = pristineFrame.Height;
        bool[,] glow = new bool[w, h];
        var d = pristineFrame.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
        int len = Math.Abs(d.Stride) * h;
        byte[] buf = new byte[len];
        Marshal.Copy(d.Scan0, buf, 0, len);
        int st = d.Stride;
        pristineFrame.UnlockBits(d);

        // First detect if this is a pure white hit-flash frame
        int op = 0, wh = 0;
        for (int y = 0; y < h; y++)
        {
            int row = y * st;
            for (int x = 0; x < w; x++)
            {
                int off = row + x * 4;
                if (buf[off + 3] > 80)
                {
                    op++;
                    if (buf[off + 2] > 230 && buf[off + 1] > 230 && buf[off] > 218) wh++;
                }
            }
        }
        if (op == 0 || wh > op * 0.52)
        {
            for (int y = 0; y < h; y++)
                for (int x = 0; x < w; x++)
                    glow[x, y] = true; // mark whole frame glow -> skip outlining hit flash!
            return glow;
        }

        for (int y = 0; y < h; y++)
        {
            int row = y * st;
            for (int x = 0; x < w; x++)
            {
                int off = row + x * 4;
                if (buf[off + 3] < 80) continue;
                byte b = buf[off], g = buf[off + 1], r = buf[off + 2];
                double lum = 0.299 * r + 0.587 * g + 0.114 * b;
                if (family == "golem_colossus")
                {
                    // On Golem .gif: smash energy crescent is bright cyan/sky-blue/white!
                    // Keep solid stone (neutral grey/brown) false; mark bright cyan/white energy arc true!
                    if ((b - r >= 18 && g > 120 && lum > 115) || (b > 205 && g > 205 && r > 180))
                        glow[x, y] = true;
                }
                else if (family == "skel_melee")
                {
                    // On skeleton 2.gif: sword slash arc is bright white-cyan/electric-teal/blue/red energy!
                    // Bones are warm ivory (r >= b, g >= b), sword steel is neutral grey, slash is bright saturated color or near-white glow!
                    bool isCyanSlash = (b - r >= 18 && lum > 95);
                    bool isBrightRedSlash = (r - g >= 48 && r - b >= 40 && r > 145);
                    bool isWhiteSlashEdge = (r > 228 && g > 234 && b > 238);
                    if (isCyanSlash || isBrightRedSlash || isWhiteSlashEdge)
                        glow[x, y] = true;
                }
            }
        }
        return glow;
    }

    private static Bitmap RecolorAndGlowSafeInk(Bitmap pristineFrame, bool[,] glowMask, string mode, Color inkCol, bool applyInk)
    {
        int w = pristineFrame.Width, h = pristineFrame.Height;
        var bmp = new Bitmap(w, h, PixelFormat.Format32bppArgb);
        using (var g = Graphics.FromImage(bmp)) { g.CompositingMode = CompositingMode.SourceCopy; g.DrawImage(pristineFrame, 0, 0, w, h); }

        var data = bmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        int len = Math.Abs(data.Stride) * h;
        byte[] buf = new byte[len];
        Marshal.Copy(data.Scan0, buf, 0, len);
        int stride = data.Stride;

        // 1. Recolor cleanly (matching build_creature_sprites.ps1 + rich balanced Blue/Red gear!)
        for (int y = 0; y < h; y++)
        {
            int row = y * stride;
            for (int x = 0; x < w; x++)
            {
                int off = row + x * 4;
                if (buf[off + 3] < 120) { buf[off] = buf[off + 1] = buf[off + 2] = buf[off + 3] = 0; continue; }
                buf[off + 3] = 255;
                byte b = buf[off], g = buf[off + 1], r = buf[off + 2];
                double lum = 0.299 * r + 0.587 * g + 0.114 * b;
                if (r > 234 && g > 234 && b > 224) continue; // preserve white hit-flash!

                double nr = r, ng = g, nb = b;
                if (mode == "colossus_blue")
                {
                    bool isGlow = glowMask[x, y];
                    // Golem .gif loincloth & arm-wraps are warm terracotta/brown (r > b + 12, lum < 165) and eyes are bright yellow (r > 195, g > 165, b < 110)!
                    bool isEye = (r > 185 && g > 150 && b < 115 && !isGlow);
                    bool isWrap = (!isGlow && !isEye && r > b + 10 && lum > 36 && lum < 170);
                    if (isGlow)
                    {
                        nr = Math.Min(255, r * 0.72 + 78);
                        ng = Math.Min(255, g * 0.96 + 44);
                        nb = Math.Min(255, b * 1.08 + 38);
                    }
                    else if (isEye)
                    {
                        // Radiant glacial-cyan eyes matching golem_blue & balancing Red Colossus's fiery orange eyes!
                        nr = 128; ng = 242; nb = 255;
                    }
                    else if (isWrap)
                    {
                        // Royal sapphire loincloth & arm-wraps matching Red Colossus's crimson wraps!
                        nr = Math.Max(18, Math.Min(255, lum * 0.30 + 12));
                        ng = Math.Max(54, Math.Min(255, lum * 0.96 + 34));
                        nb = Math.Max(128, Math.Min(255, lum * 1.54 + 58));
                    }
                    else if (lum >= 32)
                    {
                        nr = Math.Min(255, r * 0.78 + 8);
                        ng = Math.Min(255, g * 0.92 + 12);
                        nb = Math.Min(255, b * 1.12 + 22);
                    }
                }
                else if (mode == "colossus_red")
                {
                    bool isGlow = glowMask[x, y];
                    bool isEye = (r > 185 && g > 150 && b < 115 && !isGlow);
                    bool isWrap = (!isGlow && !isEye && r > b + 10 && lum > 36 && lum < 170);
                    if (isGlow)
                    {
                        // Fiery molten-amber smash arc!
                        nr = Math.Min(255, Math.Max(r, b) * 1.14 + 34);
                        ng = Math.Min(255, g * 0.74 + 28);
                        nb = Math.Max(18, r * 0.28 + 12);
                    }
                    else if (isEye)
                    {
                        nr = 255; ng = 186; nb = 42;
                    }
                    else if (isWrap)
                    {
                        // Crimson loincloth & arm-wraps!
                        nr = Math.Min(255, lum * 1.62 + 48);
                        ng = Math.Max(18, lum * 0.36);
                        nb = Math.Max(18, lum * 0.30);
                    }
                    else if (lum >= 32)
                    {
                        nr = Math.Min(255, r * 1.14 + 16);
                        ng = Math.Min(255, g * 0.86 + 6);
                        nb = Math.Min(255, b * 0.74 + 4);
                    }
                }
                else if (mode == "skel_red" || mode == "skel_blue")
                {
                    bool isBlue = (mode == "skel_blue");
                    if (lum < 32) { nr = r; ng = g; nb = b; }
                    else if (glowMask[x, y])
                    {
                        if (isBlue)
                        {
                            // Radiant electric glacial-cyan sword slash!
                            nr = Math.Min(255, lum * 0.42 + 44);
                            ng = Math.Min(255, lum * 1.06 + 52);
                            nb = Math.Min(255, lum * 1.18 + 62);
                        }
                        else
                        {
                            // Radiant crimson-ruby sword slash!
                            nr = Math.Min(255, lum * 1.24 + 58);
                            ng = Math.Min(255, lum * 0.38 + 20);
                            nb = Math.Min(255, lum * 0.42 + 24);
                        }
                    }
                    else
                    {
                        // Separate warm ivory bone vs cloth/quiver/bow/blade trim cleanly!
                        int chroma = Math.Max(r, Math.Max(g, b)) - Math.Min(r, Math.Min(g, b));
                        bool isBone = (lum > 128 && r >= b - 4 && Math.Abs(r - g) < 26 && chroma < 55);
                        bool isWarmCloth = (!isBone && r > b + 14 && lum < 168);
                        bool isDarkArmor = (!isBone && !isWarmCloth && lum >= 36 && lum < 126 && (b >= r - 8));
                        if (isWarmCloth || isDarkArmor)
                        {
                            if (isBlue)
                            {
                                // Crisp Royal Sapphire Blue tunic/quiver/bow/cape accents (twin-matched to Red!)
                                nr = Math.Max(18, Math.Min(255, lum * 0.32 + 12));
                                ng = Math.Max(48, Math.Min(255, lum * 0.92 + 34));
                                nb = Math.Max(112, Math.Min(255, lum * 1.44 + 54));
                            }
                            else
                            {
                                // Crisp Crimson Red tunic/quiver/bow/cape accents!
                                nr = Math.Max(112, Math.Min(255, lum * 1.48 + 46));
                                ng = Math.Max(22, Math.Min(255, lum * 0.38 + 14));
                                nb = Math.Max(24, Math.Min(255, lum * 0.42 + 16));
                            }
                        }
                    }
                }
                buf[off]     = (byte)Math.Max(0, Math.Min(255, nb));
                buf[off + 1] = (byte)Math.Max(0, Math.Min(255, ng));
                buf[off + 2] = (byte)Math.Max(0, Math.Min(255, nr));
            }
        }

        // 2. Crisp 1px opaque 4-neighbor pixel-art ink STRICTLY around NON-GLOW solid body pixels!
        if (applyInk)
        {
            bool[,] solidBody = new bool[w, h];
            for (int y = 0; y < h; y++)
            {
                int row = y * stride;
                for (int x = 0; x < w; x++)
                {
                    if (buf[row + x * 4 + 3] > 120 && !glowMask[x, y]) solidBody[x, y] = true;
                }
            }
            int[] dx = { 1, -1, 0, 0 };
            int[] dy = { 0, 0, 1, -1 };
            for (int y = 0; y < h; y++)
            {
                int row = y * stride;
                for (int x = 0; x < w; x++)
                {
                    int off = row + x * 4;
                    if (buf[off + 3] > 0) continue; // never overwrite body OR glow!
                    bool adjBody = false, adjGlow = false;
                    for (int d = 0; d < 4; d++)
                    {
                        int nx = x + dx[d], ny = y + dy[d];
                        if (nx >= 0 && nx < w && ny >= 0 && ny < h)
                        {
                            if (solidBody[nx, ny]) adjBody = true;
                            if (glowMask[nx, ny] && buf[ny * stride + nx * 4 + 3] > 120) adjGlow = true;
                        }
                    }
                    if (adjBody && !adjGlow)
                    {
                        buf[off] = inkCol.B; buf[off + 1] = inkCol.G; buf[off + 2] = inkCol.R; buf[off + 3] = 255;
                    }
                }
            }
        }

        Marshal.Copy(buf, 0, data.Scan0, len);
        bmp.UnlockBits(data);
        return bmp;
    }

    public static AtlasMetrics BuildGlowSafeCreatureAtlas(string gifPath, string family, int[] frameIndices, int cols,
        double cropMaxYFrac, Color[] bgCols, int bgTol, bool includeInterior, int maxPocketChroma, int minSpeck, int maxDim,
        string outBlueSheet, string outBlue0, string outRedSheet, string outRed0, string modeBlue, string modeRed, Color inkBlue, Color inkRed)
    {
        var img = Image.FromFile(gifPath);
        var dim = new FrameDimension(img.FrameDimensionsList[0]);
        var raw = new List<Bitmap>();
        int minX = 99999, minY = 99999, maxX = -1, maxY = -1;
        Rectangle idleB = Rectangle.Empty;

        for (int idx = 0; idx < frameIndices.Length; idx++)
        {
            var f = ExtractGifFrame(img, dim, frameIndices[idx]);
            if (cropMaxYFrac > 0 && cropMaxYFrac < 0.999)
            {
                var c = CropRect(f, 0, 0, f.Width, (int)Math.Floor(f.Height * cropMaxYFrac));
                f.Dispose(); f = c;
            }
            FloodRemoveBgGif(f, bgCols, bgTol, includeInterior, maxPocketChroma);
            if (minSpeck > 1) RemoveTinySpecksGif(f, minSpeck);
            var fl = FlipH(f); f.Dispose(); f = fl;
            var b = GetAlphaBounds(f, 20);
            if (idx == 0) idleB = b;
            if (b.Left < minX) minX = b.Left;
            if (b.Top < minY) minY = b.Top;
            if (b.Right > maxX) maxX = b.Right;
            if (b.Bottom > maxY) maxY = b.Bottom;
            raw.Add(f);
        }
        img.Dispose();

        int pad = 3;
        int cx = Math.Max(0, minX - pad);
        int cy = Math.Max(0, minY - pad);
        int cw = Math.Min(raw[0].Width - cx, (maxX - minX) + pad * 2);
        int ch = Math.Min(raw[0].Height - cy, (maxY - minY) + pad * 2);

        double sc = Math.Min(1.0, (double)maxDim / Math.Max(cw, ch));
        int fw = Math.Max(1, (int)Math.Round(cw * sc));
        int fh = Math.Max(1, (int)Math.Round(ch * sc));
        int rows = (int)Math.Ceiling(frameIndices.Length / (double)cols);

        var atlasBlue = new Bitmap(cols * fw, rows * fh, PixelFormat.Format32bppArgb);
        var atlasRed  = new Bitmap(cols * fw, rows * fh, PixelFormat.Format32bppArgb);

        for (int i = 0; i < frameIndices.Length; i++)
        {
            var cr = CropRect(raw[i], cx, cy, cw, ch); raw[i].Dispose();
            var rs = ScaleSize(cr, fw, fh, true); cr.Dispose();
            var glowMask = DetectMagicGlowMask(rs, family);

            var fB = RecolorAndGlowSafeInk(rs, glowMask, modeBlue, inkBlue, true);
            var fR = RecolorAndGlowSafeInk(rs, glowMask, modeRed,  inkRed,  true);
            rs.Dispose();

            int col = i % cols, row = i / cols;
            using (var gB = Graphics.FromImage(atlasBlue)) { gB.CompositingMode = CompositingMode.SourceCopy; gB.DrawImage(fB, col * fw, row * fh, fw, fh); }
            using (var gR = Graphics.FromImage(atlasRed))  { gR.CompositingMode = CompositingMode.SourceCopy; gR.DrawImage(fR, col * fw, row * fh, fw, fh); }
            if (i == 0) { fB.Save(outBlue0, ImageFormat.Png); fR.Save(outRed0, ImageFormat.Png); }
            fB.Dispose(); fR.Dispose();
        }
        atlasBlue.Save(outBlueSheet, ImageFormat.Png);
        atlasRed.Save(outRedSheet, ImageFormat.Png);
        atlasBlue.Dispose(); atlasRed.Dispose();

        return new AtlasMetrics
        {
            FrameW = fw, FrameH = fh, Cols = cols, Rows = rows, FrameCount = frameIndices.Length,
            AnchorXNorm = ((idleB.Left + idleB.Width * 0.5) - cx) / (double)cw,
            FootYNorm   = (idleB.Bottom - cy) / (double)ch,
            BodyHNorm   = idleB.Height / (double)ch,
            BodyWNorm   = idleB.Width / (double)cw,
            SpineNormY  = 0.45,
        };
    }
}
"@

if (-not ([System.Management.Automation.PSTypeName]'ArtPolishV3').Type) {
  Add-Type -TypeDefinition $cs -ReferencedAssemblies System.Drawing
}

function Col($r,$g,$b) { [System.Drawing.Color]::FromArgb(255,$r,$g,$b) }
$inkHero = Col 18 22 34
$inkBlue = Col 14 20 34
$inkRed  = Col 26 14 18

if (-not $OnlyCreatures) {
  Write-Output '=== STEP 1: Polishing ALL 12 Hero step1_clean sprites from pristine step1_base ==='

  # 1A. Vanguard (re-extract cleanly from base + purge trapped armpit white pocket)
  foreach ($k in @('vanguard_blue','vanguard_red')) {
    $bmp = [ArtPolishV3]::ExtractCleanFromBase((Join-Path $baseDir "$k.jpg"), 236, 22, 18)
    [ArtPolishV3]::ClearTrappedWhiteRect($bmp, 110, 445, 72, 175, 228, 22, $true)
    $bmp.Save((Join-Path $cleanDir "$k.png"), [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    Write-Output "  [OK] Rebuilt & cleaned $k"
  }

  # 1B. Mage (re-extract cleanly from base + purge baked white/pink/cyan cutout halo behind shoulder crystal!)
  foreach ($k in @('mage_blue','mage_red')) {
    $bmp = [ArtPolishV3]::ExtractCleanFromBase((Join-Path $baseDir "$k.jpg"), 236, 22, 18)
    [ArtPolishV3]::ClearMageCrystalHalo($bmp)
    $bmp.Save((Join-Path $cleanDir "$k.png"), [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    Write-Output "  [OK] Rebuilt & purged crystal halo on $k"
  }

  # 1C. Archer (re-extract cleanly from base)
  foreach ($k in @('archer_blue','archer_red')) {
    $bmp = [ArtPolishV3]::ExtractCleanFromBase((Join-Path $baseDir "$k.jpg"), 236, 22, 18)
    $bmp.Save((Join-Path $cleanDir "$k.png"), [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    Write-Output "  [OK] Rebuilt $k"
  }

  # 1D. Assassin (re-extract, purge BOTH front & back armpit white pockets, solidify hair + crisp ink!)
  foreach ($k in @('assassin_blue','assassin_red')) {
    $isRed = $k.EndsWith('_red')
    $bmp = [ArtPolishV3]::ExtractCleanFromBase((Join-Path $baseDir "$k.jpg"), 236, 22, 18)
    [ArtPolishV3]::ClearTrappedWhiteRect($bmp, 190, 505, 66, 165, 218, 28, $true)
    [ArtPolishV3]::ClearTrappedWhiteRect($bmp, 386, 570, 72, 125, 218, 28, $true)
    [ArtPolishV3]::EnhanceAssassinReadability($bmp, $isRed)
    [ArtPolishV3]::ApplyComicInk($bmp, $inkHero, 3.0, 1.2, $false, 30.0, 0.0, $false)
    $bmp.Save((Join-Path $cleanDir "$k.png"), [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    Write-Output "  [OK] Rebuilt & inked $k"
  }

  # 1E. Cleric (re-extract + crisp pre-slice comic ink!)
  foreach ($k in @('cleric_blue','cleric_red')) {
    $bmp = [ArtPolishV3]::ExtractCleanFromBase((Join-Path $baseDir "$k.jpg"), 236, 22, 18)
    [ArtPolishV3]::ApplyComicInk($bmp, $inkHero, 3.4, 1.4, $true, 24.0, 0.45, $false)
    $bmp.Save((Join-Path $cleanDir "$k.png"), [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    Write-Output "  [OK] Rebuilt & inked $k"
  }

  # 1F. Summoner Blue (re-extract, purge trapped veil pocket, balanced 3.6px comic ink!)
  $sb = [ArtPolishV3]::ExtractCleanFromBase((Join-Path $baseDir 'summoner_blue.jpg'), 236, 22, 18)
  [ArtPolishV3]::ClearTrappedWhiteRect($sb, 178, 555, 76, 155, 242, 12, $true)
  [ArtPolishV3]::ApplyComicInk($sb, (Col 20 26 40), 3.6, 1.5, $true, 22.0, 0.56, $false)
  $sb.Save((Join-Path $cleanDir 'summoner_blue.png'), [System.Drawing.Imaging.ImageFormat]::Png)
  $sb.Dispose()
  Write-Output '  [OK] Rebuilt & inked summoner_blue'

  # 1G. Summoner Red (re-extract cleanly from pristine base, keep pale silver hair 100% intact,
  #     and smoothly patch ONLY the tiny white background perforations in the lower gothic lace veil!)
  $sr = [ArtPolishV3]::ExtractCleanFromBase((Join-Path $baseDir 'summoner_red.jpg'), 236, 22, 18)
  [int[]]$veilHoles = @(
    24, 466, 22, 26,
    34, 526, 22, 24,
    98, 468, 26, 32,
    120, 524, 24, 28,
    104, 690, 24, 28,
    176, 692, 24, 24,
    124, 732, 34, 34
  )
  [ArtPolishV3]::PatchTinyVeilWhiteHoles($sr, $veilHoles, 152, 52)
  [ArtPolishV3]::DefringeDarkEdgeHalo($sr)
  [ArtPolishV3]::EnhanceSummonerRedDress($sr)
  [ArtPolishV3]::ApplyComicInk($sr, (Col 18 14 26), 3.6, 1.5, $false, 30.0, 0.0, $false)
  $sr.Save((Join-Path $cleanDir 'summoner_red.png'), [System.Drawing.Imaging.ImageFormat]::Png)
  $sr.Dispose()
  Write-Output '  [OK] Rebuilt & enhanced summoner_red (100% intact silver hair + smooth gothic veil, ZERO white holes or black blobs!)'

  Write-Output '=== STEP 2: Re-slicing all 12 Hero Cutout Rigs (auto_rig_step1.ps1) ==='
  & (Join-Path $PSScriptRoot 'auto_rig_step1.ps1')

  Write-Output '=== STEP 3: Upgrading flat Blender weapons to HD hand-inked painterly cel-shading ==='
  [ArtPolishV3]::PaintVanguardShieldHD((Join-Path $wepDir 'vanguard_shield_blue.png'), $false)
  [ArtPolishV3]::PaintVanguardShieldHD((Join-Path $wepDir 'vanguard_shield_red.png'),  $true)
  [ArtPolishV3]::PaintVanguardHammerHD((Join-Path $wepDir 'vanguard_hammer.png'))
  [ArtPolishV3]::PaintBeastStaffHD((Join-Path $wepDir 'summoner_beast_staff.png'))
  [ArtPolishV3]::PaintMageStaffHD((Join-Path $wepDir 'mage_staff_fire.png'),      'fire')
  [ArtPolishV3]::PaintMageStaffHD((Join-Path $wepDir 'mage_staff_ice.png'),       'ice')
  [ArtPolishV3]::PaintMageStaffHD((Join-Path $wepDir 'mage_staff_lightning.png'), 'lightning')
  Write-Output '  [OK] Upgraded 7 weapons to HD cel-shaded comic art (exact sizes & pivots preserved!)'
}

if (-not $OnlyHeroes) {
  if (-not (Test-Path -LiteralPath $GifSrcDir)) {
    throw "Source GIF directory not found: $GifSrcDir"
  }

  Write-Output '=== STEP 4A: Rebuilding HD Sky Island Dragons directly from pristine 845x859 Dragon.gif ==='
  $skyM = [ArtPolishV3]::BuildSkyDragonsFromPristineGif(
    (Join-Path $GifSrcDir 'Dragon.gif'),
    (Join-Path $vfxDir 'sky_dragon_blue_sheet.png'),
    (Join-Path $vfxDir 'sky_dragon_blue_0.png'),
    (Join-Path $vfxDir 'sky_dragon_red_sheet.png'),
    (Join-Path $vfxDir 'sky_dragon_red_0.png')
  )
  $skyJson = [ordered]@{
    frameW = $skyM.FrameW; frameH = $skyM.FrameH; cols = $skyM.Cols; rows = $skyM.Rows; frameCount = $skyM.FrameCount
    anchorXNorm = [math]::Round($skyM.AnchorXNorm, 4)
    footYNorm   = [math]::Round($skyM.FootYNorm, 4)
    bodyHNorm   = [math]::Round($skyM.BodyHNorm, 4)
    bodyWNorm   = [math]::Round($skyM.BodyWNorm, 4)
    spineNormY  = [math]::Round($skyM.SpineNormY, 4)
    mouthXNorm  = [math]::Round($skyM.MouthXNorm, 4)
    mouthYNorm  = [math]::Round($skyM.MouthYNorm, 4)
    clips = [ordered]@{ fly = [ordered]@{ start = 0; count = 20; fps = 13; loop = $true } }
  }
  ($skyJson | ConvertTo-Json -Depth 5) | Set-Content -LiteralPath (Join-Path $vfxDir 'sky_dragon_sheet.json') -Encoding UTF8
  Write-Output ("  [OK] Sky Dragons HD ({0}x{1}, anchorX={2:N4}, spineY={3:N4}, mouth=({4:N4},{5:N4}))" -f $skyM.FrameW, $skyM.FrameH, $skyM.AnchorXNorm, $skyM.SpineNormY, $skyM.MouthXNorm, $skyM.MouthYNorm)

  function Save-CreatureJson($path, $m, $clips) {
    $j = [ordered]@{
      frameW = $m.FrameW; frameH = $m.FrameH; cols = $m.Cols; rows = $m.Rows; frameCount = $m.FrameCount
      anchorXNorm = [math]::Round($m.AnchorXNorm, 4)
      footYNorm   = [math]::Round($m.FootYNorm, 4)
      bodyHNorm   = [math]::Round($m.BodyHNorm, 4)
      bodyWNorm   = [math]::Round($m.BodyWNorm, 4)
      spineNormY  = [math]::Round($m.SpineNormY, 4)
      clips = $clips
    }
    ($j | ConvertTo-Json -Depth 5) | Set-Content -LiteralPath $path -Encoding UTF8
  }

  Write-Output '=== STEP 4B: Rebuilding Colossus Golem & Skeletons directly from pristine GIFs (GLOW-SAFE 1px pixel ink!) ==='
  [int[]]$colFrames = @(0..11) + @(26..37) + @(50..54) + @(57..75) + @(76..85)
  $colM = [ArtPolishV3]::BuildGlowSafeCreatureAtlas(
    (Join-Path $GifSrcDir 'Golem .gif'), 'golem_colossus', $colFrames, 8, 0.863,
    [System.Drawing.Color[]]@((Col 61 61 61), (Col 39 39 39)), 11, $false, 14, 8, 260,
    (Join-Path $creDir 'golem_colossus_blue_sheet.png'), (Join-Path $creDir 'golem_colossus_blue.png'),
    (Join-Path $creDir 'golem_colossus_red_sheet.png'),  (Join-Path $creDir 'golem_colossus_red.png'),
    'colossus_blue', 'colossus_red', $inkBlue, $inkRed
  )
  Save-CreatureJson (Join-Path $creDir 'golem_colossus_sheet.json') $colM ([ordered]@{
    idle   = [ordered]@{ start = 0;  count = 12; fps = 12; loop = $true }
    walk   = [ordered]@{ start = 12; count = 12; fps = 11; loop = $true }
    hit    = [ordered]@{ start = 24; count = 5;  fps = 14; loop = $false }
    attack = [ordered]@{ start = 29; count = 19; fps = 18; loop = $false; impactIdx = 9 }
    death  = [ordered]@{ start = 48; count = 10; fps = 12; loop = $false }
  })
  Write-Output ("  [OK] Colossus Golem ({0}x{1}, anchorX={2:N4}, footY={3:N4}, bodyH={4:N4})" -f $colM.FrameW, $colM.FrameH, $colM.AnchorXNorm, $colM.FootYNorm, $colM.BodyHNorm)
  & (Join-Path $PSScriptRoot 'fix_colossus_stones.ps1')

  [int[]]$smFrames = @(0..3) + @(12..19) + @(36..50) + @(66..72) + @(80..83) + @(95..109)
  $smM = [ArtPolishV3]::BuildGlowSafeCreatureAtlas(
    (Join-Path $GifSrcDir 'skeleton 2.gif'), 'skel_melee', $smFrames, 8, 1.0,
    [System.Drawing.Color[]]@((Col 92 99 110), (Col 104 111 122), (Col 114 121 132)), 22, $true, 32, 6, 220,
    (Join-Path $creDir 'skel_melee_blue_sheet.png'), (Join-Path $creDir 'skel_melee_blue.png'),
    (Join-Path $creDir 'skel_melee_red_sheet.png'),  (Join-Path $creDir 'skel_melee_red.png'),
    'skel_blue', 'skel_red', $inkHero, $inkHero
  )
  Save-CreatureJson (Join-Path $creDir 'skel_melee_sheet.json') $smM ([ordered]@{
    idle   = [ordered]@{ start = 0;  count = 4;  fps = 7;  loop = $true }
    walk   = [ordered]@{ start = 4;  count = 8;  fps = 10; loop = $true }
    attack = [ordered]@{ start = 12; count = 15; fps = 18; loop = $false; impactIdx = 8 }
    jump   = [ordered]@{ start = 27; count = 7;  fps = 10; loop = $false }
    hit    = [ordered]@{ start = 34; count = 4;  fps = 12; loop = $false }
    death  = [ordered]@{ start = 38; count = 15; fps = 12; loop = $false }
  })
  Write-Output ("  [OK] Skeleton Melee ({0}x{1}, anchorX={2:N4}, footY={3:N4}, bodyH={4:N4})" -f $smM.FrameW, $smM.FrameH, $smM.AnchorXNorm, $smM.FootYNorm, $smM.BodyHNorm)

  [int[]]$saFrames = @(0..3) + @(12..19) + @(36..61) + @(88..94) + @(102..105) + @(117) + @(123..131)
  $saM = [ArtPolishV3]::BuildGlowSafeCreatureAtlas(
    (Join-Path $GifSrcDir 'skeleton.gif'), 'skel_archer', $saFrames, 8, 1.0,
    [System.Drawing.Color[]]@((Col 92 99 110), (Col 104 111 122), (Col 114 121 132)), 22, $true, 32, 6, 220,
    (Join-Path $creDir 'skel_archer_blue_sheet.png'), (Join-Path $creDir 'skel_archer_blue.png'),
    (Join-Path $creDir 'skel_archer_red_sheet.png'),  (Join-Path $creDir 'skel_archer_red.png'),
    'skel_blue', 'skel_red', $inkHero, $inkHero
  )
  Save-CreatureJson (Join-Path $creDir 'skel_archer_sheet.json') $saM ([ordered]@{
    idle   = [ordered]@{ start = 0;  count = 4;  fps = 7;  loop = $true }
    walk   = [ordered]@{ start = 4;  count = 8;  fps = 10; loop = $true }
    attack = [ordered]@{ start = 12; count = 26; fps = 22; loop = $false; impactIdx = 18 }
    jump   = [ordered]@{ start = 38; count = 7;  fps = 10; loop = $false }
    hit    = [ordered]@{ start = 45; count = 4;  fps = 12; loop = $false }
    death  = [ordered]@{ start = 49; count = 10; fps = 13; loop = $false }
  })
  Write-Output ("  [OK] Skeleton Archer ({0}x{1}, anchorX={2:N4}, footY={3:N4}, bodyH={4:N4})" -f $saM.FrameW, $saM.FrameH, $saM.AnchorXNorm, $saM.FootYNorm, $saM.BodyHNorm)
}

Write-Output '=== ALL ART POLISH V3 COMPLETE! ==='
