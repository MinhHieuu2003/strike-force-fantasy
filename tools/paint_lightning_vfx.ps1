<#
.SYNOPSIS
  Realistic Electric-Blue & White-Core Fractal Lightning Bolt VFX Painter (Native C# System.Drawing GDI+)
  Matches user reference Image 2: 1 sharp primary jagged plasma bolt with rich edge-safe Gaussian-blurred
  electric-blue corona, blinding pure-white tapered core, and crisp visible dendritic fractal forks
  (1024x384 transparent RGBA PNG, startX=112, endX=948).
#>
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$outPath = Join-Path $root 'public\assets\vfx\lightning_bolt.png'
New-Item -ItemType Directory -Force -Path (Split-Path -Parent $outPath) | Out-Null

$cs = @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class LightningVfxPainterV3
{
    private class BoltPolyline
    {
        public PointF[] Pts;
        public float WidthStart;
        public float WidthEnd;
        public float Intensity;
        public int Gen; // 0 = main bolt, 1 = major fork, 2 = dendritic twig
    }

    // Sharp angular midpoint-displacement lightning (authentic crisp kinks, NO smooth sine wave!)
    private static List<PointF> BuildFractalPolyline(PointF start, PointF end, int depth, float maxDisp, Random rng, float envPow = 0.55f, float decay = 0.60f)
    {
        var pts = new List<PointF> { start, end };
        float disp = maxDisp;
        for (int d = 0; d < depth; d++)
        {
            var next = new List<PointF>(pts.Count * 2 - 1);
            int totalSegs = pts.Count - 1;
            for (int i = 0; i < totalSegs; i++)
            {
                PointF p1 = pts[i];
                PointF p2 = pts[i + 1];
                next.Add(p1);
                // Slight asymmetric split (0.42..0.58) creates sharp natural stepped lightning kinks!
                float split = 0.42f + (float)rng.NextDouble() * 0.16f;
                float mx = p1.X + (p2.X - p1.X) * split;
                float my = p1.Y + (p2.Y - p1.Y) * split;
                float dx = p2.X - p1.X;
                float dy = p2.Y - p1.Y;
                float len = (float)Math.Sqrt(dx * dx + dy * dy);
                if (len < 0.001f) len = 1f;
                float nx = -dy / len;
                float ny = dx / len;
                float u = (i + 0.5f) / totalSegs;
                float env = (float)Math.Pow(Math.Sin(u * Math.PI), envPow);
                // Bias away from zero so segments form crisp electric elbows rather than straight lines
                float raw = (float)(rng.NextDouble() * 2.0 - 1.0);
                float sharp = Math.Sign(raw) * (0.28f + 0.72f * (float)Math.Pow(Math.Abs(raw), 0.75));
                float jitter = sharp * disp * (0.20f + 0.80f * env);
                next.Add(new PointF(mx + nx * jitter, my + ny * jitter));
            }
            next.Add(pts[pts.Count - 1]);
            pts = next;
            disp *= decay;
        }
        return pts;
    }

    // Fast 3-pass separable box blur on premultiplied RGBA -> ultra-smooth true Gaussian electric corona
    private static Bitmap GaussianBlur(Bitmap src, int radius)
    {
        int w = src.Width, h = src.Height;
        var rect = new Rectangle(0, 0, w, h);
        var srcData = src.LockBits(rect, ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
        int byteCount = Math.Abs(srcData.Stride) * h;
        byte[] bufA = new byte[byteCount];
        Marshal.Copy(srcData.Scan0, bufA, 0, byteCount);
        src.UnlockBits(srcData);

        float[] cur = new float[w * h * 4];
        float[] tmp = new float[w * h * 4];
        for (int i = 0; i < w * h; i++)
        {
            float a = bufA[i * 4 + 3] / 255f;
            cur[i * 4 + 0] = bufA[i * 4 + 0] * a;
            cur[i * 4 + 1] = bufA[i * 4 + 1] * a;
            cur[i * 4 + 2] = bufA[i * 4 + 2] * a;
            cur[i * 4 + 3] = bufA[i * 4 + 3];
        }

        int diam = radius * 2 + 1;
        float inv = 1f / diam;
        for (int pass = 0; pass < 3; pass++)
        {
            for (int y = 0; y < h; y++)
            {
                int row = y * w;
                float s0 = 0, s1 = 0, s2 = 0, s3 = 0;
                for (int x = -radius; x <= radius; x++)
                {
                    int cx = Math.Max(0, Math.Min(w - 1, x));
                    int p = (row + cx) * 4;
                    s0 += cur[p]; s1 += cur[p + 1]; s2 += cur[p + 2]; s3 += cur[p + 3];
                }
                for (int x = 0; x < w; x++)
                {
                    int dp = (row + x) * 4;
                    tmp[dp] = s0 * inv; tmp[dp + 1] = s1 * inv; tmp[dp + 2] = s2 * inv; tmp[dp + 3] = s3 * inv;
                    int xAdd = Math.Min(w - 1, x + radius + 1);
                    int xSub = Math.Max(0, x - radius);
                    int pAdd = (row + xAdd) * 4;
                    int pSub = (row + xSub) * 4;
                    s0 += cur[pAdd] - cur[pSub];
                    s1 += cur[pAdd + 1] - cur[pSub + 1];
                    s2 += cur[pAdd + 2] - cur[pSub + 2];
                    s3 += cur[pAdd + 3] - cur[pSub + 3];
                }
            }
            for (int x = 0; x < w; x++)
            {
                float s0 = 0, s1 = 0, s2 = 0, s3 = 0;
                for (int y = -radius; y <= radius; y++)
                {
                    int cy = Math.Max(0, Math.Min(h - 1, y));
                    int p = (cy * w + x) * 4;
                    s0 += tmp[p]; s1 += tmp[p + 1]; s2 += tmp[p + 2]; s3 += tmp[p + 3];
                }
                for (int y = 0; y < h; y++)
                {
                    int dp = (y * w + x) * 4;
                    cur[dp] = s0 * inv; cur[dp + 1] = s1 * inv; cur[dp + 2] = s2 * inv; cur[dp + 3] = s3 * inv;
                    int yAdd = Math.Min(h - 1, y + radius + 1);
                    int ySub = Math.Max(0, y - radius);
                    int pAdd = (yAdd * w + x) * 4;
                    int pSub = (ySub * w + x) * 4;
                    s0 += tmp[pAdd] - tmp[pSub];
                    s1 += tmp[pAdd + 1] - tmp[pSub + 1];
                    s2 += tmp[pAdd + 2] - tmp[pSub + 2];
                    s3 += tmp[pAdd + 3] - tmp[pSub + 3];
                }
            }
        }

        var dst = new Bitmap(w, h, PixelFormat.Format32bppArgb);
        var dstData = dst.LockBits(rect, ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
        for (int i = 0; i < w * h; i++)
        {
            float a = Math.Max(0f, Math.Min(255f, cur[i * 4 + 3]));
            byte ba = (byte)a;
            if (ba == 0)
            {
                bufA[i * 4 + 0] = bufA[i * 4 + 1] = bufA[i * 4 + 2] = bufA[i * 4 + 3] = 0;
            }
            else
            {
                float invA = 255f / a;
                bufA[i * 4 + 0] = (byte)Math.Min(255f, cur[i * 4 + 0] * invA);
                bufA[i * 4 + 1] = (byte)Math.Min(255f, cur[i * 4 + 1] * invA);
                bufA[i * 4 + 2] = (byte)Math.Min(255f, cur[i * 4 + 2] * invA);
                bufA[i * 4 + 3] = ba;
            }
        }
        Marshal.Copy(bufA, 0, dstData.Scan0, byteCount);
        dst.UnlockBits(dstData);
        return dst;
    }

    private static void DrawTaperedPolyline(Graphics g, PointF[] pts, float wStart, float wEnd, Color col, float alphaScale = 1f)
    {
        if (pts.Length < 2) return;
        int n = pts.Length - 1;
        int a = Math.Max(0, Math.Min(255, (int)(col.A * alphaScale)));
        if (a <= 1) return;
        Color c = Color.FromArgb(a, col.R, col.G, col.B);
        for (int i = 0; i < n; i++)
        {
            float t = (float)i / n;
            float w = wStart + (wEnd - wStart) * t;
            using (var pen = new Pen(c, Math.Max(0.8f, w)) { StartCap = LineCap.Round, EndCap = LineCap.Round, LineJoin = LineJoin.Bevel })
            {
                g.DrawLine(pen, pts[i], pts[i + 1]);
            }
        }
    }

    public static void Paint(string outPath)
    {
        int W = 1024, H = 384;
        float cy = H * 0.5f;
        float startX = 112f;
        float endX = 948f;
        var rng = new Random(4729);

        var bolts = new List<BoltPolyline>();

        // 1. Primary Sharp Angular Jagged Lightning Bolt (1 strong trunk like Image 2, ZERO smooth sine-wave!)
        var mainPts = BuildFractalPolyline(new PointF(startX, cy), new PointF(endX, cy), 6, 62f, rng, 0.52f, 0.61f);
        for (int i = 0; i < mainPts.Count; i++)
        {
            mainPts[i] = new PointF(
                Math.Max(startX, Math.Min(endX, mainPts[i].X)),
                Math.Max(78f, Math.Min(H - 78f, mainPts[i].Y))
            );
        }
        mainPts[0] = new PointF(startX, cy);
        mainPts[mainPts.Count - 1] = new PointF(endX, cy);

        bolts.Add(new BoltPolyline { Pts = mainPts.ToArray(), WidthStart = 12.5f, WidthEnd = 2.6f, Intensity = 1.0f, Gen = 0 });

        // 2. Crisp Organic Forked Dendritic Side-Branches (readable even when scaled down in-game, matching Image 2!)
        int[] branchIdx  = { 7, 15, 22, 30, 38, 46, 53 };
        float[] bDirs    = { -1f, 1f, -1f, 1f, -1f, 1f, -1f };
        float[] bLens    = { 118f, 148f, 132f, 154f, 126f, 112f, 84f };

        for (int b = 0; b < branchIdx.Length; b++)
        {
            int idx = branchIdx[b];
            float tMain = (float)idx / (mainPts.Count - 1);
            PointF orig = mainPts[idx];
            float dirY = bDirs[b];
            float len = bLens[b];
            float ang = dirY * (0.36f + (float)rng.NextDouble() * 0.34f);
            PointF tip = new PointF(
                Math.Min(W - 46f, orig.X + (float)Math.Cos(ang) * len),
                Math.Max(46f, Math.Min(H - 46f, orig.Y + (float)Math.Sin(ang) * len))
            );
            var bPts = BuildFractalPolyline(orig, tip, 4, 22f, rng, 0.45f, 0.58f);
            bolts.Add(new BoltPolyline
            {
                Pts = bPts.ToArray(),
                WidthStart = Math.Max(2.2f, 4.6f - tMain * 1.6f),
                WidthEnd = 1.0f,
                Intensity = 0.94f - tMain * 0.16f,
                Gen = 1
            });

            // 2 crisp dendritic sub-twigs off each major fork!
            for (int sub = 0; sub < 2; sub++)
            {
                int sIdx = Math.Min(bPts.Count - 2, 3 + sub * 5);
                PointF sOrig = bPts[sIdx];
                float sLen = len * (0.42f + (float)rng.NextDouble() * 0.16f);
                float sAng = ang + (sub == 0 ? 0.52f : -0.44f) * dirY;
                PointF sTip = new PointF(
                    Math.Min(W - 36f, sOrig.X + (float)Math.Cos(sAng) * sLen),
                    Math.Max(36f, Math.Min(H - 36f, sOrig.Y + (float)Math.Sin(sAng) * sLen))
                );
                var sPts = BuildFractalPolyline(sOrig, sTip, 3, 11f, rng, 0.45f, 0.56f);
                bolts.Add(new BoltPolyline
                {
                    Pts = sPts.ToArray(),
                    WidthStart = 2.2f,
                    WidthEnd = 0.85f,
                    Intensity = 0.78f - tMain * 0.14f,
                    Gen = 2
                });
            }
        }

        // LAYER A: Deep Saturated Electric-Blue Outer Corona + Vibrant Cyan-Blue Mid Corona (edge-safe!)
        using (var wideRaw = new Bitmap(W / 2, H / 2, PixelFormat.Format32bppArgb))
        using (var midRaw = new Bitmap(W / 2, H / 2, PixelFormat.Format32bppArgb))
        using (var finalBmp = new Bitmap(W, H, PixelFormat.Format32bppArgb))
        {
            using (var gw = Graphics.FromImage(wideRaw))
            {
                gw.SmoothingMode = SmoothingMode.AntiAlias;
                gw.ScaleTransform(0.5f, 0.5f);
                gw.Clear(Color.Transparent);
                // Hot electric-blue plasma head at staff muzzle (like Image 2's bright origin!)
                using (var ob = new SolidBrush(Color.FromArgb(245, 37, 99, 235)))
                    gw.FillEllipse(ob, startX - 30f, cy - 30f, 60f, 60f);
                foreach (var bl in bolts)
                {
                    float mult = bl.Gen == 0 ? 3.4f : (bl.Gen == 1 ? 2.8f : 2.0f);
                    Color c = bl.Gen == 0 ? Color.FromArgb(245, 37, 99, 235) : Color.FromArgb(205, 59, 130, 246);
                    DrawTaperedPolyline(gw, bl.Pts, bl.WidthStart * mult, bl.WidthEnd * mult, c, bl.Intensity);
                }
            }
            using (var gm = Graphics.FromImage(midRaw))
            {
                gm.SmoothingMode = SmoothingMode.AntiAlias;
                gm.ScaleTransform(0.5f, 0.5f);
                gm.Clear(Color.Transparent);
                using (var ob = new SolidBrush(Color.FromArgb(250, 96, 165, 250)))
                    gm.FillEllipse(ob, startX - 18f, cy - 18f, 36f, 36f);
                foreach (var bl in bolts)
                {
                    float mult = bl.Gen == 0 ? 2.05f : (bl.Gen == 1 ? 1.85f : 1.55f);
                    DrawTaperedPolyline(gm, bl.Pts, bl.WidthStart * mult, bl.WidthEnd * mult, Color.FromArgb(240, 56, 189, 248), bl.Intensity);
                }
            }

            // Radius 15 at half-res (30px * 3-pass falloff < 112px margin -> ZERO edge clipping!)
            using (var wideGlow = GaussianBlur(wideRaw, 15))
            using (var midGlow = GaussianBlur(midRaw, 5))
            using (var g = Graphics.FromImage(finalBmp))
            {
                g.SmoothingMode = SmoothingMode.AntiAlias;
                g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                g.CompositingQuality = CompositingQuality.HighQuality;
                g.Clear(Color.Transparent);

                // Rich cobalt/electric-blue feathered corona (pops on BOTH bright daylight & dark night maps!)
                g.DrawImage(wideGlow, 0, 0, W, H);
                g.DrawImage(wideGlow, 0, 0, W, H);
                g.DrawImage(midGlow, 0, 0, W, H);

                // Crisp Sky-Cyan Inner Rim hugging every kink and branch
                foreach (var bl in bolts)
                {
                    Color rim = bl.Gen == 0 ? Color.FromArgb(245, 147, 197, 253) : Color.FromArgb(235, 125, 211, 252);
                    DrawTaperedPolyline(g, bl.Pts, bl.WidthStart * 1.18f, bl.WidthEnd * 1.18f, rim, bl.Intensity);
                }

                // Blazing Pure-White Razor Core!
                foreach (var bl in bolts)
                {
                    float cMult = bl.Gen == 0 ? 0.68f : (bl.Gen == 1 ? 0.58f : 0.48f);
                    DrawTaperedPolyline(g, bl.Pts, bl.WidthStart * cMult, bl.WidthEnd * cMult, Color.FromArgb(255, 255, 255, 255), Math.Min(1f, bl.Intensity * 1.15f));
                }

                // Bright white plasma node right at the origin
                using (var p = new GraphicsPath())
                {
                    p.AddEllipse(startX - 15f, cy - 15f, 30f, 30f);
                    using (var pgb = new PathGradientBrush(p))
                    {
                        pgb.CenterColor = Color.FromArgb(255, 255, 255, 255);
                        pgb.SurroundColors = new[] { Color.FromArgb(0, 255, 255, 255) };
                        g.FillPath(pgb, p);
                    }
                }
            }

            finalBmp.Save(outPath, ImageFormat.Png);
        }
    }
}
"@

if (-not ([System.Management.Automation.PSTypeName]'LightningVfxPainterV3').Type) {
  Add-Type -TypeDefinition $cs -ReferencedAssemblies System.Drawing
}

[LightningVfxPainterV3]::Paint($outPath)
Write-Output "[OK] Painted Image-2 style Gaussian fractal lightning bolt VFX -> $outPath"
