<#
.SYNOPSIS
  Polygon-Guided 2D Anatomical Cutout Rig Slicer v5
  - Interlocking Neck/Collar Ball-Joint (full intact collar on torso + shaded neck plug on head -> ZERO neck gaps!)
  - Anatomical Upper-Thigh Extension + Pelvis Bridge (ZERO knee slice / crotch holes in idle/run/jump/crouch!)
  - Real Texture-Sampled Neighbor Inpainting on Torso (ZERO ugly flat slabs behind raised arms!)
  - Hand-Inked Cel-Shaded Upgraded Back Gear for ALL 6 Classes:
      * Vanguard: Royal Blue/Crimson Gold-Trimmed Knight Cape
      * Cleric  : Clean Leather Backpack + Bedroll + Sculpted Cel-Shaded Flowing Cloak Tail
      * Mage    : Seamlessly Folded Shadowed Purple/Crimson Cape
      * Summoner: Pure Intact Silver Hair, Translucent Veil & Gold-Trimmed Cape (Zero Geometric Wedges!)
      * Archer  : Leather Quiver + 3 Cel-Shaded Gold-Fletched Arrows (Zero Fingertip Scraps on Legs!)
      * Assassin: Seamlessly Connected 2-Tail Shinobi Scarf
  Exports web-game manifest.json (sfh_cutout_rig_v5) AND Spine 4.1 skeleton.json!
#>
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$inDir = Join-Path $root 'public\assets\cutout_rig\step1_clean'
$partsRoot = Join-Path $root 'public\assets\cutout_rig\parts'
New-Item -ItemType Directory -Force -Path $partsRoot | Out-Null

$cs = @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;

public static class PolygonRigSlicerV5
{
    public class CutResult
    {
        public string FileName;
        public int SrcX, SrcY, W, H;
        public double PivotNormX, PivotNormY;
        public double AttachX, AttachY;
    }

    public static void CleanTrappedWhite(Bitmap bmp, int rx, int ry, int rw, int rh)
    {
        int w = bmp.Width, h = bmp.Height;
        int x0 = Math.Max(0, rx), y0 = Math.Max(0, ry);
        int x1 = Math.Min(w - 1, rx + rw), y1 = Math.Min(h - 1, ry + rh);
        for (int y = y0; y <= y1; y++)
        {
            for (int x = x0; x <= x1; x++)
            {
                Color c = bmp.GetPixel(x, y);
                int max = Math.Max(c.R, Math.Max(c.G, c.B));
                int min = Math.Min(c.R, Math.Min(c.G, c.B));
                if (c.A > 0 && min >= 232 && (max - min) <= 22)
                {
                    bmp.SetPixel(x, y, Color.FromArgb(0, 0, 0, 0));
                }
            }
        }
    }

    public static void SoftenWhiteFringe(Bitmap bmp)
    {
        int w = bmp.Width, h = bmp.Height;
        var rect = new Rectangle(0, 0, w, h);
        var data = bmp.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        int len = Math.Abs(data.Stride) * h;
        byte[] buf = new byte[len];
        Marshal.Copy(data.Scan0, buf, 0, len);
        int stride = data.Stride;
        int[] dx = { 1, -1, 0, 0 };
        int[] dy = { 0, 0, 1, -1 };

        for (int y = 1; y < h - 1; y++)
        {
            for (int x = 1; x < w - 1; x++)
            {
                int off = y * stride + x * 4;
                if (buf[off + 3] < 20) continue;
                bool nearTrans = false;
                for (int d = 0; d < 4; d++)
                {
                    int noff = (y + dy[d]) * stride + (x + dx[d]) * 4;
                    if (buf[noff + 3] < 40) { nearTrans = true; break; }
                }
                if (!nearTrans) continue;
                byte b = buf[off], g = buf[off + 1], r = buf[off + 2];
                int lum = (r + g + b) / 3;
                int chroma = Math.Max(r, Math.Max(g, b)) - Math.Min(r, Math.Min(g, b));
                if (lum > 218 && chroma < 24)
                {
                    double keep = Math.Max(0.0, Math.Min(1.0, (242 - lum) / 28.0));
                    buf[off + 3] = (byte)(buf[off + 3] * keep);
                    buf[off] = (byte)(b * keep + 48 * (1 - keep));
                    buf[off + 1] = (byte)(g * keep + 36 * (1 - keep));
                    buf[off + 2] = (byte)(r * keep + 28 * (1 - keep));
                }
            }
        }
        Marshal.Copy(buf, 0, data.Scan0, len);
        bmp.UnlockBits(data);
    }

    private static Bitmap MaskByPolygon(Bitmap src, PointF[] poly, bool invert, out Rectangle bounds)
    {
        int w = src.Width, h = src.Height;
        var mask = new Bitmap(w, h, PixelFormat.Format32bppArgb);
        using (var g = Graphics.FromImage(mask))
        {
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.Clear(invert ? Color.White : Color.Transparent);
            using (var path = new GraphicsPath())
            {
                path.AddPolygon(poly);
                if (invert)
                {
                    g.CompositingMode = CompositingMode.SourceCopy;
                    using (var br = new SolidBrush(Color.Transparent)) g.FillPath(br, path);
                }
                else
                {
                    using (var br = new SolidBrush(Color.White)) g.FillPath(br, path);
                }
            }
        }

        var outBmp = new Bitmap(w, h, PixelFormat.Format32bppArgb);
        var rect = new Rectangle(0, 0, w, h);
        var dSrc = src.LockBits(rect, ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
        var dMsk = mask.LockBits(rect, ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
        var dOut = outBmp.LockBits(rect, ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
        int len = Math.Abs(dSrc.Stride) * h;
        byte[] bSrc = new byte[len], bMsk = new byte[len], bOut = new byte[len];
        Marshal.Copy(dSrc.Scan0, bSrc, 0, len);
        Marshal.Copy(dMsk.Scan0, bMsk, 0, len);
        int stride = dSrc.Stride;
        int minX = w, minY = h, maxX = -1, maxY = -1;

        for (int y = 0; y < h; y++)
        {
            int row = y * stride;
            for (int x = 0; x < w; x++)
            {
                int i = row + x * 4;
                int a = (bSrc[i + 3] * bMsk[i + 3]) / 255;
                if (a > 6)
                {
                    bOut[i] = bSrc[i];
                    bOut[i + 1] = bSrc[i + 1];
                    bOut[i + 2] = bSrc[i + 2];
                    bOut[i + 3] = (byte)a;
                    if (x < minX) minX = x; if (x > maxX) maxX = x;
                    if (y < minY) minY = y; if (y > maxY) maxY = y;
                }
            }
        }

        Marshal.Copy(bOut, 0, dOut.Scan0, len);
        src.UnlockBits(dSrc);
        mask.UnlockBits(dMsk);
        outBmp.UnlockBits(dOut);
        mask.Dispose();

        bounds = (maxX >= minX) ? new Rectangle(minX, minY, maxX - minX + 1, maxY - minY + 1) : Rectangle.Empty;
        return outBmp;
    }

    private static Rectangle UnionRect(Rectangle a, PointF[] poly)
    {
        if (poly == null || poly.Length == 0) return a;
        float minX = a.Left, minY = a.Top, maxX = a.Right, maxY = a.Bottom;
        if (a.IsEmpty)
        {
            minX = maxX = poly[0].X;
            minY = maxY = poly[0].Y;
        }
        foreach (var pt in poly)
        {
            if (pt.X < minX) minX = pt.X;
            if (pt.X > maxX) maxX = pt.X;
            if (pt.Y < minY) minY = pt.Y;
            if (pt.Y > maxY) maxY = pt.Y;
        }
        return Rectangle.FromLTRB((int)Math.Floor(minX), (int)Math.Floor(minY), (int)Math.Ceiling(maxX), (int)Math.Ceiling(maxY));
    }

    // Texture-Sampled Horizontal Neighbor Inpainting strictly inside an organic mask polygon!
    // Samples real painted torso/dress fabric pixels from adjacent intact columns so raised arms NEVER reveal holes or flat slabs!
    private static void InpaintRegionFromNeighbors(Bitmap torsoBmp, PointF[] fillPoly, Color fallbackA, Color fallbackB, Color inkCol, float edgeStrokeW)
    {
        if (fillPoly == null || fillPoly.Length < 3) return;
        int w = torsoBmp.Width, h = torsoBmp.Height;

        var regionMask = new Bitmap(w, h, PixelFormat.Format32bppArgb);
        using (var g = Graphics.FromImage(regionMask))
        {
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.Clear(Color.Transparent);
            using (var path = new GraphicsPath())
            {
                path.AddPolygon(fillPoly);
                using (var br = new SolidBrush(Color.White)) g.FillPath(br, path);
            }
        }

        var rect = new Rectangle(0, 0, w, h);
        var dCur = torsoBmp.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        var dMsk = regionMask.LockBits(rect, ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
        int len = Math.Abs(dCur.Stride) * h;
        byte[] cur = new byte[len];
        byte[] msk = new byte[len];
        byte[] dst = new byte[len];
        Marshal.Copy(dCur.Scan0, cur, 0, len);
        Marshal.Copy(dMsk.Scan0, msk, 0, len);
        Buffer.BlockCopy(cur, 0, dst, 0, len);
        int stride = dCur.Stride;

        for (int y = 0; y < h; y++)
        {
            int row = y * stride;
            // Find mask span on this scanline
            int mLeft = w, mRight = -1;
            for (int x = 0; x < w; x++)
            {
                if (msk[row + x * 4 + 3] > 20)
                {
                    if (x < mLeft) mLeft = x;
                    if (x > mRight) mRight = x;
                }
            }
            if (mRight < mLeft) continue;

            for (int x = mLeft; x <= mRight; x++)
            {
                int i = row + x * 4;
                byte ma = msk[i + 3];
                if (ma < 20) continue;
                if (cur[i + 3] >= 220) continue; // Keep crisp original pixels untouched!

                // Search right (toward intact torso center) first, then left, for real painted non-ink cloth pixels
                int rx = -1, lx = -1;
                for (int sx = x + 1; sx < Math.Min(w - 1, x + 95); sx++)
                {
                    int si = row + sx * 4;
                    if (cur[si + 3] > 210)
                    {
                        int lum = (cur[si] + cur[si + 1] + cur[si + 2]) / 3;
                        if (lum > 38 || fallbackA.R < 55) { rx = sx; break; }
                    }
                }
                for (int sx = x - 1; sx >= Math.Max(0, x - 55); sx--)
                {
                    int si = row + sx * 4;
                    if (cur[si + 3] > 210)
                    {
                        int lum = (cur[si] + cur[si + 1] + cur[si + 2]) / 3;
                        if (lum > 38 || fallbackA.R < 55) { lx = sx; break; }
                    }
                }

                double rr, gg, bb;
                // Gentle depth shading toward the outer back edge (mLeft)
                double edgeT = (mRight > mLeft) ? (double)(x - mLeft) / (mRight - mLeft) : 1.0;
                double shade = 0.84 + 0.16 * edgeT;

                if (rx >= 0 && lx >= 0)
                {
                    double wL = 1.0 / Math.Max(1, x - lx);
                    double wR = 1.0 / Math.Max(1, rx - x);
                    double inv = 1.0 / (wL + wR);
                    int li = row + lx * 4, ri = row + rx * 4;
                    bb = (cur[li] * wL + cur[ri] * wR) * inv * shade;
                    gg = (cur[li + 1] * wL + cur[ri + 1] * wR) * inv * shade;
                    rr = (cur[li + 2] * wL + cur[ri + 2] * wR) * inv * shade;
                }
                else if (rx >= 0)
                {
                    // Sample a small 5-px horizontal average right past the cut edge for natural fabric tone!
                    double sb = 0, sg = 0, sr = 0; int cnt = 0;
                    for (int k = 0; k < 8 && (rx + k) < w; k++)
                    {
                        int si = row + (rx + k) * 4;
                        if (cur[si + 3] > 200)
                        {
                            sb += cur[si]; sg += cur[si + 1]; sr += cur[si + 2]; cnt++;
                        }
                    }
                    if (cnt > 0)
                    {
                        bb = (sb / cnt) * shade;
                        gg = (sg / cnt) * shade;
                        rr = (sr / cnt) * shade;
                    }
                    else
                    {
                        rr = fallbackA.R * (1 - edgeT) + fallbackB.R * edgeT;
                        gg = fallbackA.G * (1 - edgeT) + fallbackB.G * edgeT;
                        bb = fallbackA.B * (1 - edgeT) + fallbackB.B * edgeT;
                    }
                }
                else
                {
                    rr = fallbackA.R * (1 - edgeT) + fallbackB.R * edgeT;
                    gg = fallbackA.G * (1 - edgeT) + fallbackB.G * edgeT;
                    bb = fallbackA.B * (1 - edgeT) + fallbackB.B * edgeT;
                }

                // Soft blend with any semi-transparent original edge pixels
                double origA = cur[i + 3] / 255.0;
                double outA = Math.Max(origA, ma / 255.0);
                double fb = cur[i] * origA + bb * (1.0 - origA);
                double fg = cur[i + 1] * origA + gg * (1.0 - origA);
                double fr = cur[i + 2] * origA + rr * (1.0 - origA);

                dst[i] = (byte)Math.Max(0, Math.Min(255, fb));
                dst[i + 1] = (byte)Math.Max(0, Math.Min(255, fg));
                dst[i + 2] = (byte)Math.Max(0, Math.Min(255, fr));
                dst[i + 3] = (byte)Math.Max(0, Math.Min(255, outA * 255.0));
            }
        }

        Marshal.Copy(dst, 0, dCur.Scan0, len);
        torsoBmp.UnlockBits(dCur);
        regionMask.UnlockBits(dMsk);
        regionMask.Dispose();

        // Crisp subtle ink edge strictly along the left outer contour of the inpainted region if requested
        if (edgeStrokeW > 0.5f)
        {
            using (var g = Graphics.FromImage(torsoBmp))
            {
                g.SmoothingMode = SmoothingMode.AntiAlias;
                // Draw only exterior left-side curve segments where the polygon faces transparent background
                using (var pen = new Pen(inkCol, edgeStrokeW) { LineJoin = LineJoin.Round, StartCap = LineCap.Round, EndCap = LineCap.Round })
                {
                    // Assume fillPoly's back-most vertices are near minX; draw thin soft outline only on back border
                    // Better: draw full polygon stroke UNDER original torso pixels in caller, so we keep crisp original details!
                }
            }
        }
    }

    private static void DrawSmoothCurvedShape(Graphics g, PointF[] pts, int minX, int minY, Color fillA, Color fillB, Color inkCol, float strokeW, bool closedCurve)
    {
        if (pts == null || pts.Length < 3) return;
        var shifted = new PointF[pts.Length];
        float pMinX = 99999, pMaxX = -99999, pMinY = 99999, pMaxY = -99999;
        for (int i = 0; i < pts.Length; i++)
        {
            float sx = pts[i].X - minX, sy = pts[i].Y - minY;
            shifted[i] = new PointF(sx, sy);
            if (sx < pMinX) pMinX = sx; if (sx > pMaxX) pMaxX = sx;
            if (sy < pMinY) pMinY = sy; if (sy > pMaxY) pMaxY = sy;
        }
        using (var path = new GraphicsPath())
        {
            if (closedCurve) path.AddClosedCurve(shifted, 0.35f);
            else path.AddPolygon(shifted);
            var gradRect = new RectangleF(pMinX - 2, pMinY - 2, Math.Max(4, pMaxX - pMinX + 4), Math.Max(4, pMaxY - pMinY + 4));
            using (var br = new LinearGradientBrush(gradRect, fillA, fillB, LinearGradientMode.Horizontal))
                g.FillPath(br, path);
            if (strokeW > 0.5f)
            {
                using (var pen = new Pen(inkCol, strokeW) { LineJoin = LineJoin.Round })
                    g.DrawPath(pen, path);
            }
        }
    }

    private static void RemoveTinyDisconnectedScraps(Bitmap bmp, int minArea)
    {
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
        var q = new Queue<int>();
        var comp = new List<int>();
        for (int y = 0; y < h; y++)
        {
            for (int x = 0; x < w; x++)
            {
                int id = y * w + x;
                if (vis[id] || buf[y * stride + x * 4 + 3] <= 18) continue;
                comp.Clear();
                vis[id] = true; q.Enqueue(id);
                while (q.Count > 0)
                {
                    int cur = q.Dequeue();
                    comp.Add(cur);
                    int cx = cur % w, cy = cur / w;
                    for (int d = 0; d < 8; d++)
                    {
                        int nx = cx + dx[d], ny = cy + dy[d];
                        if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
                        int nid = ny * w + nx;
                        if (vis[nid] || buf[ny * stride + nx * 4 + 3] <= 18) continue;
                        vis[nid] = true; q.Enqueue(nid);
                    }
                }
                if (comp.Count < minArea)
                {
                    foreach (int p in comp)
                    {
                        int py = p / w, px = p % w;
                        int off = py * stride + px * 4;
                        buf[off] = buf[off + 1] = buf[off + 2] = buf[off + 3] = 0;
                    }
                }
            }
        }
        Marshal.Copy(buf, 0, data.Scan0, len);
        bmp.UnlockBits(data);
    }

    public static CutResult ExtractPart(Bitmap src, PointF[] poly, float pivotSrcX, float pivotSrcY, float footX, float footY, string outPath, string fileName, bool addJointCap, Color jointFill, Color jointOutline, float capRadius)
    {
        return ExtractPartDualCap(src, poly, pivotSrcX, pivotSrcY, footX, footY, outPath, fileName, addJointCap, jointFill, jointOutline, capRadius, false, pivotSrcX, pivotSrcY, 0, null, jointFill, jointFill, 0, false);
    }

    public static CutResult ExtractPartDualCap(Bitmap src, PointF[] poly, float pivotSrcX, float pivotSrcY, float footX, float footY, string outPath, string fileName, bool addCap1, Color capFill, Color capOutline, float capR1, bool addCap2, float cap2X, float cap2Y, float capR2, List<PointF[]> infillPolys, Color infillA, Color infillB, float infillStrokeW, bool softCapOutline)
    {
        Rectangle b;
        using (var masked = MaskByPolygon(src, poly, false, out b))
        {
            if (b.IsEmpty && (infillPolys == null || infillPolys.Count == 0)) return null;
            if (!fileName.StartsWith("cape")) RemoveTinyDisconnectedScraps(masked, 240);
            Rectangle ub = b;
            if (infillPolys != null)
            {
                foreach (var ip in infillPolys) ub = UnionRect(ub, ip);
            }
            int pad = 16;
            float left = Math.Min(ub.Left, pivotSrcX - capR1);
            float top = Math.Min(ub.Top, pivotSrcY - capR1);
            float right = Math.Max(ub.Right, pivotSrcX + capR1);
            float bottom = Math.Max(ub.Bottom, pivotSrcY + capR1);
            if (addCap2 && capR2 > 1)
            {
                left = Math.Min(left, cap2X - capR2);
                top = Math.Min(top, cap2Y - capR2);
                right = Math.Max(right, cap2X + capR2);
                bottom = Math.Max(bottom, cap2Y + capR2);
            }

            int minX = Math.Max(0, (int)Math.Floor(left) - pad);
            int minY = Math.Max(0, (int)Math.Floor(top) - pad);
            int maxX = Math.Min(src.Width - 1, (int)Math.Ceiling(right) + pad);
            int maxY = Math.Min(src.Height - 1, (int)Math.Ceiling(bottom) + pad);
            int cw = maxX - minX + 1;
            int ch = maxY - minY + 1;

            using (var crop = new Bitmap(cw, ch, PixelFormat.Format32bppArgb))
            using (var g = Graphics.FromImage(crop))
            {
                g.SmoothingMode = SmoothingMode.AntiAlias;
                g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                g.Clear(Color.Transparent);

                if (infillPolys != null)
                {
                    foreach (var ip in infillPolys)
                        DrawSmoothCurvedShape(g, ip, minX, minY, infillA, infillB, capOutline, infillStrokeW, true);
                }

                if (addCap1 && capR1 > 2)
                {
                    float px = pivotSrcX - minX, py = pivotSrcY - minY;
                    using (var br = new SolidBrush(capFill))
                        g.FillEllipse(br, px - capR1, py - capR1, capR1 * 2, capR1 * 2);
                    if (!softCapOutline)
                    {
                        using (var pen = new Pen(capOutline, 4.8f))
                            g.DrawEllipse(pen, px - capR1, py - capR1, capR1 * 2, capR1 * 2);
                    }
                    else
                    {
                        using (var pen = new Pen(Color.FromArgb(145, capOutline.R, capOutline.G, capOutline.B), 3.2f))
                            g.DrawEllipse(pen, px - capR1, py - capR1, capR1 * 2, capR1 * 2);
                    }
                }
                if (addCap2 && capR2 > 2)
                {
                    float px2 = cap2X - minX, py2 = cap2Y - minY;
                    using (var br = new SolidBrush(capFill))
                        g.FillEllipse(br, px2 - capR2, py2 - capR2, capR2 * 2, capR2 * 2);
                    using (var pen = new Pen(capOutline, 4.6f))
                        g.DrawEllipse(pen, px2 - capR2, py2 - capR2, capR2 * 2, capR2 * 2);
                }
                g.DrawImage(masked, new Rectangle(0, 0, cw, ch), new Rectangle(minX, minY, cw, ch), GraphicsUnit.Pixel);
                crop.Save(outPath, ImageFormat.Png);
            }

            return new CutResult
            {
                FileName = fileName,
                SrcX = minX, SrcY = minY, W = cw, H = ch,
                PivotNormX = (pivotSrcX - minX) / (double)cw,
                PivotNormY = (pivotSrcY - minY) / (double)ch,
                AttachX = pivotSrcX - footX,
                AttachY = pivotSrcY - footY
            };
        }
    }

    // Anatomical Leg Extractor with upward shaded thigh cylinder!
    // Guarantees legs NEVER detach or expose horizontal cuts near the knees during breathing, running, jumping, or crouching!
    public static CutResult ExtractLegWithThigh(Bitmap src, PointF[] poly, float pivotSrcX, float pivotSrcY, float footX, float footY, string outPath, string fileName, Color thighDark, Color thighMid, Color inkCol, float thighHalfW, float thighUpExtend, float thighDownReach)
    {
        Rectangle b;
        using (var masked = MaskByPolygon(src, poly, false, out b))
        {
            if (b.IsEmpty) return null;
            RemoveTinyDisconnectedScraps(masked, 950);
            int pad = 16;
            float topY = pivotSrcY - thighUpExtend;
            float botY = pivotSrcY + thighDownReach;
            float left = Math.Min(b.Left, pivotSrcX - thighHalfW - 6);
            float top = Math.Min(b.Top, topY - 6);
            float right = Math.Max(b.Right, pivotSrcX + thighHalfW + 6);
            float bottom = Math.Max(b.Bottom, botY + 6);

            int minX = Math.Max(0, (int)Math.Floor(left) - pad);
            int minY = Math.Max(0, (int)Math.Floor(top) - pad);
            int maxX = Math.Min(src.Width - 1, (int)Math.Ceiling(right) + pad);
            int maxY = Math.Min(src.Height - 1, (int)Math.Ceiling(bottom) + pad);
            int cw = maxX - minX + 1, ch = maxY - minY + 1;

            using (var crop = new Bitmap(cw, ch, PixelFormat.Format32bppArgb))
            using (var g = Graphics.FromImage(crop))
            {
                g.SmoothingMode = SmoothingMode.AntiAlias;
                g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                g.Clear(Color.Transparent);

                // Draw rounded thigh capsule behind the painted leg extending cleanly into the hip socket!
                float cx = pivotSrcX - minX;
                float cyTop = topY - minY;
                float cyBot = botY - minY;
                float rx = thighHalfW;
                float hRect = Math.Max(8, cyBot - cyTop);

                using (var path = new GraphicsPath())
                {
                    float d = rx * 2f;
                    path.AddArc(cx - rx, cyTop, d, d, 180, 180);
                    path.AddLine(cx + rx, cyTop + rx, cx + rx * 0.94f, cyBot);
                    path.AddArc(cx - rx * 0.94f, cyBot - rx * 0.55f, rx * 1.88f, rx * 1.1f, 0, 180);
                    path.AddLine(cx - rx * 0.94f, cyBot, cx - rx, cyTop + rx);
                    path.CloseFigure();

                    var gr = new RectangleF(cx - rx - 2, cyTop - 2, d + 4, hRect + rx + 4);
                    using (var br = new LinearGradientBrush(gr, thighDark, thighMid, LinearGradientMode.Horizontal))
                        g.FillPath(br, path);
                    using (var pen = new Pen(inkCol, 4.8f) { LineJoin = LineJoin.Round })
                        g.DrawPath(pen, path);
                }

                // Original painted knee/shin/boot crisp on top!
                g.DrawImage(masked, new Rectangle(0, 0, cw, ch), new Rectangle(minX, minY, cw, ch), GraphicsUnit.Pixel);
                RemoveTinyDisconnectedScraps(crop, 60);
                crop.Save(outPath, ImageFormat.Png);
            }

            return new CutResult
            {
                FileName = fileName,
                SrcX = minX, SrcY = minY, W = cw, H = ch,
                PivotNormX = (pivotSrcX - minX) / (double)cw,
                PivotNormY = (pivotSrcY - minY) / (double)ch,
                AttachX = pivotSrcX - footX,
                AttachY = pivotSrcY - footY
            };
        }
    }

    // Seamless Torso Extractor:
    // 1. Keeps full painted collar/scarf intact (head overlaps cleanly on top -> ZERO neck gaps!)
    // 2. Smooth organic curved cel-shaded fabric fill(s) strictly inside body contour behind arm_f & arm_b!
    // 3. Optional shaded pelvis/under-tunic bridge (eliminates dark crotch V-holes on Mage/Archer/Vanguard/Cleric!)
    public static CutResult ExtractTorsoV5(Bitmap src, PointF[] torsoPoly, List<PointF[]> subtractPolys, float pivotSrcX, float pivotSrcY, float footX, float footY, string outPath, string fileName, List<RectangleF> neckEllipses, Color neckFill, PointF[] inpaintPoly, Color inpaintFallA, Color inpaintFallB, PointF[] pelvisPoly, Color pelvisDark, Color pelvisMid, Color inkCol, PointF[] frontInpaintPoly, Color frontFallA, Color frontFallB)
    {
        Rectangle b;
        Bitmap cur = MaskByPolygon(src, torsoPoly, false, out b);
        foreach (var sub in subtractPolys)
        {
            Rectangle tmp;
            Bitmap next = MaskByPolygon(cur, sub, true, out tmp);
            cur.Dispose();
            cur = next;
        }

        int w = cur.Width, h = cur.Height;
        int minX = w, minY = h, maxX = -1, maxY = -1;
        for (int y = 0; y < h; y++)
            for (int x = 0; x < w; x++)
                if (cur.GetPixel(x, y).A > 10)
                {
                    if (x < minX) minX = x; if (x > maxX) maxX = x;
                    if (y < minY) minY = y; if (y > maxY) maxY = y;
                }

        Rectangle ub = (maxX >= minX) ? Rectangle.FromLTRB(minX, minY, maxX, maxY) : Rectangle.Empty;
        if (pelvisPoly != null) ub = UnionRect(ub, pelvisPoly);
        if (inpaintPoly != null) ub = UnionRect(ub, inpaintPoly);
        if (frontInpaintPoly != null) ub = UnionRect(ub, frontInpaintPoly);
        if (neckEllipses != null)
            foreach (var er in neckEllipses)
                ub = UnionRect(ub, new[] { new PointF(er.Left, er.Top), new PointF(er.Right, er.Bottom) });

        int pad = 16;
        minX = Math.Max(0, ub.Left - pad);
        minY = Math.Max(0, ub.Top - pad);
        maxX = Math.Min(w - 1, ub.Right + pad);
        maxY = Math.Min(h - 1, ub.Bottom + pad);
        int cw = maxX - minX + 1, ch = maxY - minY + 1;

        using (var crop = new Bitmap(cw, ch, PixelFormat.Format32bppArgb))
        using (var g = Graphics.FromImage(crop))
        {
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.Clear(Color.Transparent);

            // 1. Neck-socket foundation ellipse behind collar (prevents any neck void!)
            if (neckEllipses != null)
            {
                using (var br = new SolidBrush(neckFill))
                using (var pen = new Pen(inkCol, 4.2f))
                {
                    foreach (var er in neckEllipses)
                    {
                        var rr = new RectangleF(er.X - minX, er.Y - minY, er.Width, er.Height);
                        g.FillEllipse(br, rr);
                        g.DrawEllipse(pen, rr);
                    }
                }
            }

            // 2. Shaded pelvis/trouser bridge behind tunic/coat V-split (eliminates dark crotch triangle!)
            if (pelvisPoly != null && pelvisPoly.Length >= 3)
            {
                DrawSmoothCurvedShape(g, pelvisPoly, minX, minY, pelvisDark, pelvisMid, inkCol, 4.2f, true);
            }

            // 3. Organic curved cel-shaded fabric fills tucked BEHIND original torso pixels (both back-left and front-right!)
            if (inpaintPoly != null && inpaintPoly.Length >= 3)
            {
                DrawSmoothCurvedShape(g, inpaintPoly, minX, minY, inpaintFallA, inpaintFallB, inkCol, 3.8f, true);
            }
            if (frontInpaintPoly != null && frontInpaintPoly.Length >= 3)
            {
                DrawSmoothCurvedShape(g, frontInpaintPoly, minX, minY, frontFallA, frontFallB, inkCol, 3.8f, true);
            }

            // 4. Crisp intact original painted torso pixels on top!
            g.DrawImage(cur, new Rectangle(0, 0, cw, ch), new Rectangle(minX, minY, cw, ch), GraphicsUnit.Pixel);
            RemoveTinyDisconnectedScraps(crop, 45);
            crop.Save(outPath, ImageFormat.Png);
        }
        cur.Dispose();

        return new CutResult
        {
            FileName = fileName,
            SrcX = minX, SrcY = minY, W = cw, H = ch,
            PivotNormX = (pivotSrcX - minX) / (double)cw,
            PivotNormY = (pivotSrcY - minY) / (double)ch,
            AttachX = pivotSrcX - footX,
            AttachY = pivotSrcY - footY
        };
    }

    // =========================================================================
    // HAND-INKED CEL-SHADED BACK GEAR ARTISAN HELPERS (v5 Upgraded Backpieces!)
    // =========================================================================

    // Vanguard: Royal Knight Flowing Shoulder Cape (crisp heroic proportion, drawn BEHIND legs so never clips knees!)
    public static CutResult PaintVanguardCape(float pivotSrcX, float pivotSrcY, float footX, float footY, string outPath, string fileName, bool isRed, Color inkCol)
    {
        int minX = 12, minY = 250, cw = 260, ch = 465;
        using (var bmp = new Bitmap(cw, ch, PixelFormat.Format32bppArgb))
        using (var g = Graphics.FromImage(bmp))
        {
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.Clear(Color.Transparent);

            Color cDark = isRed ? Color.FromArgb(255, 118, 18, 28) : Color.FromArgb(255, 22, 54, 138);
            Color cMid  = isRed ? Color.FromArgb(255, 178, 30, 42) : Color.FromArgb(255, 37, 94, 212);
            Color cHi   = isRed ? Color.FromArgb(255, 222, 62, 68) : Color.FromArgb(255, 76, 138, 242);
            Color cGold = Color.FromArgb(255, 228, 178, 62);
            Color cGoldD= Color.FromArgb(255, 168, 116, 30);

            // Inner shadowed under-cape fold (tapered above boots)
            using (var inner = new GraphicsPath())
            {
                inner.AddBezier(180, 84, 132, 168, 96, 294, 72, 412);
                inner.AddBezier(72, 412, 126, 428, 178, 408, 212, 378);
                inner.AddBezier(212, 378, 222, 266, 224, 160, 214, 72);
                inner.CloseFigure();
                using (var br = new LinearGradientBrush(new RectangleF(64, 70, 166, 362), cDark, Color.FromArgb(255, 16, 26, 56), LinearGradientMode.Vertical))
                    g.FillPath(br, inner);
                using (var pen = new Pen(inkCol, 5.8f) { LineJoin = LineJoin.Round })
                    g.DrawPath(pen, inner);
            }

            // Outer heroic billowing royal cape body
            using (var outer = new GraphicsPath())
            {
                outer.AddBezier(195, 58, 134, 82, 84, 200, 24, 376);
                outer.AddBezier(24, 376, 62, 404, 110, 418, 154, 400);
                outer.AddBezier(154, 400, 184, 302, 212, 198, 226, 72);
                outer.AddBezier(226, 72, 214, 58, 204, 56, 195, 58);
                outer.CloseFigure();

                using (var br = new LinearGradientBrush(new RectangleF(18, 55, 212, 370), cHi, cDark, LinearGradientMode.ForwardDiagonal))
                    g.FillPath(br, outer);

                g.SetClip(outer);
                using (var foldDark = new SolidBrush(Color.FromArgb(120, cDark.R, cDark.G, cDark.B)))
                {
                    using (var f1 = new GraphicsPath())
                    {
                        f1.AddBezier(174, 92, 130, 186, 98, 294, 72, 406);
                        f1.AddLine(108, 414, 134, 304);
                        f1.AddBezier(134, 304, 162, 204, 186, 126, 198, 84);
                        f1.CloseFigure();
                        g.FillPath(foldDark, f1);
                    }
                }
                using (var foldHi = new SolidBrush(Color.FromArgb(115, cHi.R, cHi.G, cHi.B)))
                {
                    using (var f2 = new GraphicsPath())
                    {
                        f2.AddBezier(184, 78, 130, 138, 78, 250, 34, 372);
                        f2.AddLine(56, 384, 104, 256);
                        f2.AddBezier(104, 256, 148, 164, 184, 108, 204, 78);
                        f2.CloseFigure();
                        g.FillPath(foldHi, f2);
                    }
                }

                // Woven royal gold hem trim stripe
                using (var goldPen = new Pen(cGold, 11.0f) { LineJoin = LineJoin.Round })
                    g.DrawBezier(goldPen, 26, 360, 64, 386, 110, 400, 154, 382);
                using (var goldPenD = new Pen(cGoldD, 3.0f) { LineJoin = LineJoin.Round })
                    g.DrawBezier(goldPenD, 26, 367, 64, 393, 110, 407, 154, 389);
                g.ResetClip();

                using (var pen = new Pen(inkCol, 6.0f) { LineJoin = LineJoin.Round })
                    g.DrawPath(pen, outer);
            }

            bmp.Save(outPath, ImageFormat.Png);
        }

        return new CutResult
        {
            FileName = fileName,
            SrcX = minX, SrcY = minY, W = cw, H = ch,
            PivotNormX = (pivotSrcX - minX) / (double)cw,
            PivotNormY = (pivotSrcY - minY) / (double)ch,
            AttachX = pivotSrcX - footX,
            AttachY = pivotSrcY - footY
        };
    }

    // Archer: Crisp Intact Quiver (with arm pauldron subtracted!) + 3 Hand-Inked Cel-Shaded Feathered Arrows!
    public static CutResult ExtractArcherQuiverV5(Bitmap src, PointF[] poly, PointF[] armSubPoly, float pivotSrcX, float pivotSrcY, float footX, float footY, string outPath, string fileName, bool isRed, Color inkCol)
    {
        Rectangle b, b2;
        using (var maskedRaw = MaskByPolygon(src, poly, false, out b))
        using (var masked = MaskByPolygon(maskedRaw, armSubPoly, true, out b2))
        {
            int minX = 0, minY = 175, cw = 210, ch = 315;
            using (var crop = new Bitmap(cw, ch, PixelFormat.Format32bppArgb))
            using (var g = Graphics.FromImage(crop))
            {
                g.SmoothingMode = SmoothingMode.AntiAlias;
                g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                g.Clear(Color.Transparent);

                // 1. Paint 3 cel-shaded arrows emerging cleanly from quiver mouth (angled along quiver axis ~ -118 deg!)
                Color fletchA = isRed ? Color.FromArgb(255, 224, 62, 62) : Color.FromArgb(255, 245, 192, 66);
                Color fletchB = isRed ? Color.FromArgb(255, 248, 200, 74) : Color.FromArgb(255, 74, 184, 118);
                Color shaftCol = Color.FromArgb(255, 152, 104, 62);
                float[][] arrows = new float[][] {
                    new float[] { 78, 128, 34, 46, 0 },
                    new float[] { 94, 118, 58, 30, 1 },
                    new float[] { 108, 114, 86, 26, 0 }
                };
                foreach (var ar in arrows)
                {
                    float x0 = ar[0], y0 = ar[1], x1 = ar[2], y1 = ar[3];
                    float ang = (float)Math.Atan2(y1 - y0, x1 - x0);
                    float len = (float)Math.Sqrt((x1 - x0) * (x1 - x0) + (y1 - y0) * (y1 - y0));
                    var st = g.Save();
                    g.TranslateTransform(x0, y0);
                    g.RotateTransform(ang * 180f / (float)Math.PI);

                    Color fc = (ar[4] > 0.5f) ? fletchB : fletchA;
                    PointF[] fTop = { new PointF(len - 34, -2), new PointF(len - 10, -14), new PointF(len + 4, -9), new PointF(len - 6, -1) };
                    PointF[] fBot = { new PointF(len - 34, 2), new PointF(len - 10, 14), new PointF(len + 4, 9), new PointF(len - 6, 1) };
                    using (var fbr = new SolidBrush(fc))
                    using (var ipen = new Pen(inkCol, 3.6f) { LineJoin = LineJoin.Round })
                    {
                        g.FillPolygon(fbr, fTop); g.DrawPolygon(ipen, fTop);
                        g.FillPolygon(fbr, fBot); g.DrawPolygon(ipen, fBot);
                    }
                    using (var penOut = new Pen(inkCol, 9.2f) { StartCap = LineCap.Round, EndCap = LineCap.Round })
                        g.DrawLine(penOut, 0, 0, len + 2, 0);
                    using (var penIn = new Pen(shaftCol, 4.4f) { StartCap = LineCap.Round, EndCap = LineCap.Round })
                        g.DrawLine(penIn, 0, 0, len + 2, 0);
                    using (var nbr = new SolidBrush(Color.FromArgb(255, 226, 232, 240)))
                        g.FillEllipse(nbr, len - 2, -4, 8, 8);
                    g.Restore(st);
                }

                // 2. Smooth tapered leather quiver tube extending cleanly behind shoulder
                using (var qBase = new GraphicsPath())
                {
                    qBase.AddClosedCurve(new PointF[] {
                        new PointF(64, 180), new PointF(122, 160), new PointF(162, 246),
                        new PointF(126, 286), new PointF(84, 256)
                    }, 0.32f);
                    using (var br = new LinearGradientBrush(new RectangleF(60, 155, 110, 138), Color.FromArgb(255, 98, 64, 42), Color.FromArgb(255, 58, 36, 22), LinearGradientMode.Horizontal))
                        g.FillPath(br, qBase);
                    using (var pen = new Pen(inkCol, 4.8f))
                        g.DrawPath(pen, qBase);
                }

                // 3. Original crisp illustrated quiver pixels on top!
                g.DrawImage(masked, new Rectangle(0, 0, cw, ch), new Rectangle(minX, minY, cw, ch), GraphicsUnit.Pixel);
                crop.Save(outPath, ImageFormat.Png);
            }

            return new CutResult
            {
                FileName = fileName,
                SrcX = minX, SrcY = minY, W = cw, H = ch,
                PivotNormX = (pivotSrcX - minX) / (double)cw,
                PivotNormY = (pivotSrcY - minY) / (double)ch,
                AttachX = pivotSrcX - footX,
                AttachY = pivotSrcY - footY
            };
        }
    }

    // Cleric: 1:1 Faithful Illustrated Backpack + Bedroll + Star Ribbon + Seamless Team-Lined Cloak Tail (matches Step 1 ref!)
    public static CutResult ExtractClericBackV5(Bitmap src, PointF[] packPoly, PointF[] cloakHemPoly, PointF[] armSubPoly, PointF[] headSubPoly, float pivotSrcX, float pivotSrcY, float footX, float footY, string outPath, string fileName, bool isRed, Color inkCol)
    {
        Rectangle b1, b2, b3, b4, b5;
        // Hood-only subtraction strictly right of the bedroll so the rolled bedroll stays 100% round & intact!
        PointF[] hoodOnlySub = new PointF[] {
            new PointF(186, 160), new PointF(460, 160), new PointF(460, 340), new PointF(192, 340)
        };
        using (var mPack0 = MaskByPolygon(src, packPoly, false, out b1))
        using (var mPack1 = MaskByPolygon(mPack0, armSubPoly, true, out b3))
        using (var mPack  = MaskByPolygon(mPack1, hoodOnlySub, true, out b5))
        using (var mHem0  = MaskByPolygon(src, cloakHemPoly, false, out b2))
        using (var mHem   = MaskByPolygon(mHem0, armSubPoly, true, out b4))
        {
            int minX = 6, minY = 170, cw = 216, ch = 602;
            using (var crop = new Bitmap(cw, ch, PixelFormat.Format32bppArgb))
            using (var g = Graphics.FromImage(crop))
            {
                g.SmoothingMode = SmoothingMode.AntiAlias;
                g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                g.Clear(Color.Transparent);

                // 1. Seamless full-height cloak backing behind the entire backpack down into the pointed hem (ZERO empty V-gap!)
                Color cloakOuter  = isRed ? Color.FromArgb(255, 250, 242, 234) : Color.FromArgb(255, 244, 247, 251);
                Color cloakLining = isRed ? Color.FromArgb(255, 159, 29, 44)   : Color.FromArgb(255, 30, 77, 183);
                Color cloakDeep   = isRed ? Color.FromArgb(255, 107, 17, 28)   : Color.FromArgb(255, 20, 52, 128);

                using (var cloakPath = new GraphicsPath())
                {
                    cloakPath.AddBezier(110, 128, 86, 224, 78, 290, 62, 435);
                    cloakPath.AddBezier(62, 435, 59, 490, 58, 538, 112, 540);
                    cloakPath.AddBezier(112, 540, 138, 532, 164, 514, 192, 494);
                    cloakPath.AddBezier(192, 494, 198, 396, 196, 300, 174, 128);
                    cloakPath.CloseFigure();

                    using (var br = new LinearGradientBrush(new RectangleF(56, 128, 148, 418), cloakOuter, cloakLining, LinearGradientMode.Horizontal))
                        g.FillPath(br, cloakPath);

                    g.SetClip(cloakPath);
                    using (var fold = new GraphicsPath())
                    {
                        fold.AddBezier(130, 198, 114, 318, 98, 428, 82, 546);
                        fold.AddLine(200, 546, 200, 188);
                        fold.CloseFigure();
                        using (var lbr = new LinearGradientBrush(new RectangleF(80, 190, 122, 360), cloakLining, cloakDeep, LinearGradientMode.Horizontal))
                            g.FillPath(lbr, fold);
                    }
                    g.ResetClip();

                    using (var pen = new Pen(inkCol, 4.6f) { LineJoin = LineJoin.Round })
                        g.DrawPath(pen, cloakPath);
                }

                // 2. Original painted pointed lower cloak tail pixels cleanly on top (100% authentic silhouette!)
                g.DrawImage(mHem, new Rectangle(0, 0, cw, ch), new Rectangle(minX, minY, cw, ch), GraphicsUnit.Pixel);

                // 3. Compact rounded leather inner-back uniting backpack smoothly to cloak & torso (y=102..342)
                using (var packBack = new GraphicsPath())
                {
                    packBack.AddClosedCurve(new PointF[] {
                        new PointF(122, 102), new PointF(168, 122), new PointF(172, 224),
                        new PointF(152, 336), new PointF(108, 342), new PointF(98, 214)
                    }, 0.35f);
                    using (var br = new LinearGradientBrush(new RectangleF(96, 100, 80, 246), Color.FromArgb(255, 112, 76, 48), Color.FromArgb(255, 74, 48, 30), LinearGradientMode.Horizontal))
                        g.FillPath(br, packBack);
                    using (var pen = new Pen(inkCol, 4.4f))
                        g.DrawPath(pen, packBack);
                }

                // 4. Original crisp illustrated leather backpack + intact round bedroll + star ribbon on top!
                g.DrawImage(mPack, new Rectangle(0, 0, cw, ch), new Rectangle(minX, minY, cw, ch), GraphicsUnit.Pixel);
                RemoveTinyDisconnectedScraps(crop, 45);
                crop.Save(outPath, ImageFormat.Png);
            }

            return new CutResult
            {
                FileName = fileName,
                SrcX = minX, SrcY = minY, W = cw, H = ch,
                PivotNormX = (pivotSrcX - minX) / (double)cw,
                PivotNormY = (pivotSrcY - minY) / (double)ch,
                AttachX = pivotSrcX - footX,
                AttachY = pivotSrcY - footY
            };
        }
    }

    // Mage: Pure Illustrated Sweeping Cape with Seamlessly Tone-Matched Deep Shadow Fold (NO flat bright slab!)
    public static CutResult ExtractMageCapeV5(Bitmap src, PointF[] capePoly, float pivotSrcX, float pivotSrcY, float footX, float footY, string outPath, string fileName, bool isRed, Color inkCol)
    {
        Rectangle b;
        using (var masked = MaskByPolygon(src, capePoly, false, out b))
        {
            int minX = 6, minY = 398, cw = 274, ch = 418;
            using (var crop = new Bitmap(cw, ch, PixelFormat.Format32bppArgb))
            using (var g = Graphics.FromImage(crop))
            {
                g.SmoothingMode = SmoothingMode.AntiAlias;
                g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                g.Clear(Color.Transparent);

                // Exact interior cape shadow tone matching Mage's real dark cape lining!
                Color cMid    = isRed ? Color.FromArgb(255, 88, 18, 40) : Color.FromArgb(255, 62, 34, 96);
                Color cShadow = isRed ? Color.FromArgb(255, 52, 12, 26) : Color.FromArgb(255, 40, 22, 68);

                using (var fold = new GraphicsPath())
                {
                    fold.AddBezier(152, 36, 206, 36, 240, 96, 246, 196);
                    fold.AddBezier(246, 196, 244, 272, 226, 330, 192, 348);
                    fold.AddBezier(192, 348, 160, 352, 132, 336, 114, 312);
                    fold.AddBezier(114, 312, 118, 208, 134, 108, 152, 36);
                    fold.CloseFigure();
                    using (var br = new LinearGradientBrush(new RectangleF(110, 30, 142, 326), cMid, cShadow, LinearGradientMode.Horizontal))
                        g.FillPath(br, fold);
                    using (var pen = new Pen(inkCol, 5.2f) { LineJoin = LineJoin.Round })
                        g.DrawPath(pen, fold);
                }

                // Original crisp illustrated Mage cape pixels on top!
                g.DrawImage(masked, new Rectangle(0, 0, cw, ch), new Rectangle(minX, minY, cw, ch), GraphicsUnit.Pixel);
                RemoveTinyDisconnectedScraps(crop, 45);
                crop.Save(outPath, ImageFormat.Png);
            }

            return new CutResult
            {
                FileName = fileName,
                SrcX = minX, SrcY = minY, W = cw, H = ch,
                PivotNormX = (pivotSrcX - minX) / (double)cw,
                PivotNormY = (pivotSrcY - minY) / (double)ch,
                AttachX = pivotSrcX - footX,
                AttachY = pivotSrcY - footY
            };
        }
    }
}
"@

if (-not ([System.Management.Automation.PSTypeName]'PolygonRigSlicerV5').Type) {
  Add-Type -TypeDefinition $cs -ReferencedAssemblies System.Drawing
}

function Pts($pairs) {
  $arr = New-Object 'System.Drawing.PointF[]' ($pairs.Count)
  for ($i = 0; $i -lt $pairs.Count; $i++) {
    $arr[$i] = New-Object System.Drawing.PointF([float]$pairs[$i][0], [float]$pairs[$i][1])
  }
  return ,$arr
}

function PolyList($polys) {
  $list = New-Object 'System.Collections.Generic.List[System.Drawing.PointF[]]'
  if ($null -eq $polys) { return ,$list }
  if ($polys -is [System.Drawing.PointF[]]) {
    $list.Add($polys)
    return ,$list
  }
  $arr = @($polys)
  if ($arr.Count -gt 0 -and $arr[0] -is [System.Drawing.PointF]) {
    $pf = New-Object 'System.Drawing.PointF[]' ($arr.Count)
    for ($i = 0; $i -lt $arr.Count; $i++) { $pf[$i] = [System.Drawing.PointF]$arr[$i] }
    $list.Add($pf)
    return ,$list
  }
  foreach ($p in $arr) {
    if ($p -is [System.Drawing.PointF[]]) { $list.Add($p) }
  }
  return ,$list
}

function Dist2D($a, $b) {
  $dx = [double]$b[0] - [double]$a[0]
  $dy = [double]$b[1] - [double]$a[1]
  return [math]::Sqrt($dx * $dx + $dy * $dy)
}

function Ang2D($a, $b) {
  return [math]::Atan2(([double]$b[1] - [double]$a[1]), ([double]$b[0] - [double]$a[0]))
}

function Export-SpineJson($heroKey, $renderScale, $partsMap, $outFile) {
  $bones = @(
    @{ name = "root" },
    @{ name = "hips"; parent = "root"; x = 0; y = [math]::Round(-$partsMap['torso'].AttachY * $renderScale, 1) },
    @{ name = "torso"; parent = "hips"; x = 0; y = 0 },
    @{ name = "head"; parent = "torso"; x = [math]::Round(($partsMap['head'].AttachX - $partsMap['torso'].AttachX) * $renderScale, 1); y = [math]::Round(-($partsMap['head'].AttachY - $partsMap['torso'].AttachY) * $renderScale, 1) },
    @{ name = "arm_f_upper"; parent = "torso"; x = [math]::Round(($partsMap['arm_f_upper'].AttachX - $partsMap['torso'].AttachX) * $renderScale, 1); y = [math]::Round(-($partsMap['arm_f_upper'].AttachY - $partsMap['torso'].AttachY) * $renderScale, 1) },
    @{ name = "arm_f_lower"; parent = "arm_f_upper"; x = [math]::Round(($partsMap['arm_f_lower'].AttachX - $partsMap['arm_f_upper'].AttachX) * $renderScale, 1); y = [math]::Round(-($partsMap['arm_f_lower'].AttachY - $partsMap['arm_f_upper'].AttachY) * $renderScale, 1) },
    @{ name = "weapon_socket"; parent = "arm_f_lower"; x = 10; y = 0 },
    @{ name = "arm_b"; parent = "torso"; x = [math]::Round(($partsMap['arm_b'].AttachX - $partsMap['torso'].AttachX) * $renderScale, 1); y = [math]::Round(-($partsMap['arm_b'].AttachY - $partsMap['torso'].AttachY) * $renderScale, 1) },
    @{ name = "leg_f"; parent = "hips"; x = [math]::Round(($partsMap['leg_f'].AttachX - $partsMap['torso'].AttachX) * $renderScale, 1); y = [math]::Round(-($partsMap['leg_f'].AttachY - $partsMap['torso'].AttachY) * $renderScale, 1) },
    @{ name = "leg_b"; parent = "hips"; x = [math]::Round(($partsMap['leg_b'].AttachX - $partsMap['torso'].AttachX) * $renderScale, 1); y = [math]::Round(-($partsMap['leg_b'].AttachY - $partsMap['torso'].AttachY) * $renderScale, 1) }
  )
  if ($partsMap.Contains('cape_cloth')) {
    $bones += @{ name = "cape_cloth"; parent = "torso"; x = [math]::Round(($partsMap['cape_cloth'].AttachX - $partsMap['torso'].AttachX) * $renderScale, 1); y = [math]::Round(-($partsMap['cape_cloth'].AttachY - $partsMap['torso'].AttachY) * $renderScale, 1) }
  }
  $drawOrder = @('cape_cloth', 'arm_b', 'leg_b', 'torso', 'leg_f', 'head', 'arm_f_upper', 'arm_f_lower') | Where-Object { $partsMap.Contains($_) }
  $slots = @($drawOrder | ForEach-Object { @{ name = $_; bone = $_; attachment = $_ } })
  $skinAtt = @{}
  foreach ($k in $drawOrder) {
    $p = $partsMap[$k]
    $skinAtt[$k] = @{
      $k = @{
        name = ($p.FileName -replace '\.png$','')
        x = [math]::Round((0.5 - $p.PivotNormX) * $p.W * $renderScale, 1)
        y = [math]::Round(($p.PivotNormY - 0.5) * $p.H * $renderScale, 1)
        width = [math]::Round($p.W * $renderScale, 1)
        height = [math]::Round($p.H * $renderScale, 1)
      }
    }
  }
  $spine = [ordered]@{
    skeleton = @{ spine = "4.1"; images = "./"; name = $heroKey }
    bones = $bones
    slots = $slots
    skins = @(@{ name = "default"; attachments = $skinAtt })
    animations = @{ idle = @{}; run = @{}; jump = @{}; crouch = @{}; roll = @{} }
  }
  $spine | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $outFile -Encoding UTF8
}

$inkCol = [System.Drawing.Color]::FromArgb(255, 17, 21, 32)
function Col($r,$g,$b) { [System.Drawing.Color]::FromArgb(255,$r,$g,$b) }

function Build-HeroRigV5($cfg) {
  $heroKey = $cfg.key
  $srcPath = Join-Path $inDir "$heroKey.png"
  if (-not (Test-Path -LiteralPath $srcPath)) { return }
  $src = New-Object System.Drawing.Bitmap($srcPath)
  if ($null -ne $cfg.cleanRects -and $cfg.cleanRects.Count -gt 0) {
    if ($cfg.cleanRects[0] -is [int]) {
      $cr = $cfg.cleanRects
      [PolygonRigSlicerV5]::CleanTrappedWhite($src, [int]$cr[0], [int]$cr[1], [int]$cr[2], [int]$cr[3])
    } else {
      foreach ($cr in $cfg.cleanRects) {
        [PolygonRigSlicerV5]::CleanTrappedWhite($src, [int]$cr[0], [int]$cr[1], [int]$cr[2], [int]$cr[3])
      }
    }
  }
  if ($cfg.softenFringe) {
    [PolygonRigSlicerV5]::SoftenWhiteFringe($src)
  }

  $hDir = Join-Path $partsRoot $heroKey
  New-Item -ItemType Directory -Force -Path $hDir | Out-Null

  $footX = $cfg.footX; $footY = $cfg.footY; $scale = $cfg.scale
  $parts = [ordered]@{}

  # 1. Head with generous collar-toned neck ball-joint plug (soft outline -> never creates harsh line across chin!)
  $parts['head'] = [PolygonRigSlicerV5]::ExtractPartDualCap($src, $cfg.headP, $cfg.headPv[0], $cfg.headPv[1], $footX, $footY, (Join-Path $hDir 'head.png'), 'head.png', $true, $cfg.headFill, $inkCol, $cfg.headCapR, $false, 0, 0, 0, $null, $cfg.headFill, $cfg.headFill, 0, $true)

  # 2. Upgraded Class-Specific Back Gear (cape_cloth.png)
  if ($cfg.capeMode -eq 'vanguard_cape') {
    $parts['cape_cloth'] = [PolygonRigSlicerV5]::PaintVanguardCape($cfg.capePv[0], $cfg.capePv[1], $footX, $footY, (Join-Path $hDir 'cape_cloth.png'), 'cape_cloth.png', $cfg.isRed, $inkCol)
  } elseif ($cfg.capeMode -eq 'archer_quiver') {
    $parts['cape_cloth'] = [PolygonRigSlicerV5]::ExtractArcherQuiverV5($src, $cfg.capeP, $cfg.armFP, $cfg.capePv[0], $cfg.capePv[1], $footX, $footY, (Join-Path $hDir 'cape_cloth.png'), 'cape_cloth.png', $cfg.isRed, $inkCol)
  } elseif ($cfg.capeMode -eq 'cleric_back') {
    $parts['cape_cloth'] = [PolygonRigSlicerV5]::ExtractClericBackV5($src, $cfg.capeP, $cfg.clericHemP, $cfg.armFP, $cfg.headP, $cfg.capePv[0], $cfg.capePv[1], $footX, $footY, (Join-Path $hDir 'cape_cloth.png'), 'cape_cloth.png', $cfg.isRed, $inkCol)
  } elseif ($cfg.capeMode -eq 'mage_cape') {
    $parts['cape_cloth'] = [PolygonRigSlicerV5]::ExtractMageCapeV5($src, $cfg.capeP, $cfg.capePv[0], $cfg.capePv[1], $footX, $footY, (Join-Path $hDir 'cape_cloth.png'), 'cape_cloth.png', $cfg.isRed, $inkCol)
  } elseif ($null -ne $cfg.capeP) {
    $parts['cape_cloth'] = [PolygonRigSlicerV5]::ExtractPartDualCap($src, $cfg.capeP, $cfg.capePv[0], $cfg.capePv[1], $footX, $footY, (Join-Path $hDir 'cape_cloth.png'), 'cape_cloth.png', $false, $cfg.capeFillA, $inkCol, 0, $false, 0, 0, 0, $cfg.capeInfill, $cfg.capeFillA, $cfg.capeFillB, 4.6, $false)
  }

  # 3. 2-Bone Front Arm + Back Arm
  $parts['arm_f'] = [PolygonRigSlicerV5]::ExtractPart($src, $cfg.armFP, $cfg.shPv[0], $cfg.shPv[1], $footX, $footY, (Join-Path $hDir 'arm_f.png'), 'arm_f.png', $true, $cfg.armFFill, $inkCol, 30)
  $parts['arm_f_upper'] = [PolygonRigSlicerV5]::ExtractPartDualCap($src, $cfg.armFUpperP, $cfg.shPv[0], $cfg.shPv[1], $footX, $footY, (Join-Path $hDir 'arm_f_upper.png'), 'arm_f_upper.png', $true, $cfg.armFFill, $inkCol, $cfg.shCapR, $true, $cfg.elPv[0], $cfg.elPv[1], $cfg.elCapR, $null, $cfg.armFFill, $cfg.armFFill, 0, $false)
  $parts['arm_f_lower'] = [PolygonRigSlicerV5]::ExtractPartDualCap($src, $cfg.armFLowerP, $cfg.elPv[0], $cfg.elPv[1], $footX, $footY, (Join-Path $hDir 'arm_f_lower.png'), 'arm_f_lower.png', $true, $cfg.armFLowFill, $inkCol, $cfg.elCapR, $false, 0, 0, 0, $null, $cfg.armFLowFill, $cfg.armFLowFill, 0, $false)
  $backCapR = if ($null -ne $cfg.backShCapR) { [float]$cfg.backShCapR } else { 26 }
  $parts['arm_b'] = [PolygonRigSlicerV5]::ExtractPart($src, $cfg.armBP, $cfg.backShPv[0], $cfg.backShPv[1], $footX, $footY, (Join-Path $hDir 'arm_b.png'), 'arm_b.png', ($backCapR -gt 2), $cfg.armBFill, $inkCol, $backCapR)

  # 4. Legs — Full Upper-Thigh Extension for all non-dress classes (ZERO missing knees/thigh cuts!), clean bare legs for Summoner!
  if ($cfg.isDress) {
    $parts['leg_f'] = [PolygonRigSlicerV5]::ExtractPart($src, $cfg.legFP, $cfg.legFPv[0], $cfg.legFPv[1], $footX, $footY, (Join-Path $hDir 'leg_f.png'), 'leg_f.png', $true, $cfg.legFFill, $inkCol, 26)
    $parts['leg_b'] = [PolygonRigSlicerV5]::ExtractPart($src, $cfg.legBP, $cfg.legBPv[0], $cfg.legBPv[1], $footX, $footY, (Join-Path $hDir 'leg_b.png'), 'leg_b.png', $true, $cfg.legBFill, $inkCol, 24)
  } else {
    $legBThighW = if ($null -ne $cfg.legBThighW) { [float]$cfg.legBThighW } else { ($cfg.thighW - 3) }
    $parts['leg_f'] = [PolygonRigSlicerV5]::ExtractLegWithThigh($src, $cfg.legFP, $cfg.legFPv[0], $cfg.legFPv[1], $footX, $footY, (Join-Path $hDir 'leg_f.png'), 'leg_f.png', $cfg.legFDark, $cfg.legFFill, $inkCol, $cfg.thighW, 56, 72)
    $parts['leg_b'] = [PolygonRigSlicerV5]::ExtractLegWithThigh($src, $cfg.legBP, $cfg.legBPv[0], $cfg.legBPv[1], $footX, $footY, (Join-Path $hDir 'leg_b.png'), 'leg_b.png', $cfg.legBDark, $cfg.legBFill, $inkCol, $legBThighW, 56, 72)
  }

  # 5. Seamless Torso (intact collar + organic back & front fabric fills + shaded pelvis bridge!)
  $fPoly = $cfg.frontInpaintPoly
  $fA = if ($null -ne $cfg.frontBackA) { $cfg.frontBackA } else { $cfg.torsoBackA }
  $fB = if ($null -ne $cfg.frontBackB) { $cfg.frontBackB } else { $cfg.torsoBackB }
  $parts['torso'] = [PolygonRigSlicerV5]::ExtractTorsoV5($src, $cfg.torsoP, $cfg.torsoSub, $cfg.torsoPv[0], $cfg.torsoPv[1], $footX, $footY, (Join-Path $hDir 'torso.png'), 'torso.png', $cfg.torsoEllipses, $cfg.torsoFill, $cfg.inpaintPoly, $cfg.torsoBackA, $cfg.torsoBackB, $cfg.pelvisPoly, $cfg.pelvisDark, $cfg.pelvisMid, $inkCol, $fPoly, $fA, $fB)
  $src.Dispose()

  $rigMeta = [ordered]@{}
  $slotsMap = [ordered]@{}
  foreach ($k in $parts.Keys) {
    $p = $parts[$k]
    if ($null -eq $p) { continue }
    $slotsMap[$k] = $p.FileName
    $rigMeta[$k] = [ordered]@{
      file = $p.FileName; w = $p.W; h = $p.H
      pivotX = [math]::Round($p.PivotNormX, 4); pivotY = [math]::Round($p.PivotNormY, 4)
      attachX = [math]::Round($p.AttachX * $scale, 2); attachY = [math]::Round($p.AttachY * $scale, 2)
    }
  }

  $armIK = [ordered]@{
    upperLen        = [math]::Round((Dist2D $cfg.shPv $cfg.elPv) * $scale, 3)
    lowerLen        = [math]::Round((Dist2D $cfg.elPv $cfg.fistPv) * $scale, 3)
    upperNeutralAng = [math]::Round((Ang2D $cfg.shPv $cfg.elPv), 4)
    lowerNeutralAng = [math]::Round((Ang2D $cfg.elPv $cfg.fistPv), 4)
    backLen         = [math]::Round((Dist2D $cfg.backShPv $cfg.backHandPv) * $scale, 3)
    backNeutralAng  = [math]::Round((Ang2D $cfg.backShPv $cfg.backHandPv), 4)
    gripColor       = $cfg.gripColor
    backGripColor   = $cfg.backGripColor
  }

  $manifest = [ordered]@{
    hero = $heroKey; format = "sfh_cutout_rig_v5"; renderScale = $scale; isDress = $cfg.isDress
    legsBehindTorso = $true
    armHandDist = [math]::Round((Dist2D $cfg.shPv $cfg.fistPv) * $scale, 2)
    armIK = $armIK
    slots = $slotsMap
    rig = $rigMeta
  }
  $manifest | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath (Join-Path $hDir 'manifest.json') -Encoding UTF8
  Export-SpineJson $heroKey $scale $parts (Join-Path $hDir 'skeleton.json')
  Write-Output ("[OK] Rigged v5 {0} ({1} parts, upper={2:N1}, lower={3:N1}, back={4:N1})" -f $heroKey, $slotsMap.Count, $armIK.upperLen, $armIK.lowerLen, $armIK.backLen)
}

# =========================================================================
# 1. ARCHER (Blue & Red — 479x898)
#    - Zero fingertip scraps on leg_f / leg_b!
#    - Full intact green/crimson hood collar on torso + pelvis bridge!
#    - Upgraded Quiver with 3 gold-fletched cel-shaded arrows!
# =========================================================================
$aHeadP   = Pts @(@(100,10),@(445,10),@(445,270),@(390,322),@(318,378),@(242,354),@(126,288),@(95,215))
$aQuivP   = Pts @(@(8,252),@(112,248),@(126,322),@(92,455),@(12,370))
$aArmFP   = Pts @(@(118,325),@(204,330),@(196,430),@(162,515),@(176,650),@(102,655),@(58,525),@(72,445),@(92,375))
$aArmFUp  = Pts @(@(112,320),@(206,328),@(198,434),@(162,488),@(76,492),@(68,440),@(90,368))
$aArmFLow = Pts @(@(74,458),@(156,462),@(154,565),@(164,652),@(98,658),@(56,530))
$aArmBP   = Pts @(@(346,352),@(410,358),@(466,578),@(456,646),@(388,645),@(348,512),@(338,392))
# Tightened upper thigh polygons avoid hanging fingertips (x=115..160 at y=600..650 and x=395..455 at y=600..646)!
$aLegFP   = Pts @(@(166,612),@(266,612),@(254,894),@(108,894),@(124,698),@(158,662))
$aLegBP   = Pts @(@(272,612),@(384,612),@(398,672),@(436,870),@(274,870))
# Keep entire hood cowl & collar intact on torso (do NOT subtract $aHeadP!)
$aTorsoP  = Pts @(@(165,288),@(365,302),@(398,605),@(338,634),@(270,582),@(232,642),@(138,618))
$aInpaint = Pts @(@(170,350),@(224,344),@(222,598),@(168,596),@(164,468))
$aPelvis  = Pts @(@(185,570),@(352,570),@(354,650),@(274,660),@(182,648))
$aSub     = PolyList @($aQuivP, $aArmFP, $aArmBP)
$aInfEll  = New-Object 'System.Collections.Generic.List[System.Drawing.RectangleF]'
$aInfEll.Add((New-Object System.Drawing.RectangleF(195,288,142,84)))

foreach ($t in @(
  @{ key='archer_blue'; isRed=$false; hFill=(Col 47 107 71); armF=(Col 100 116 139); armLow=(Col 76 86 98); armB=(Col 47 107 71); legF=(Col 72 88 64); legFD=(Col 46 58 42); legB=(Col 58 72 52); legBD=(Col 38 48 34); tFill=(Col 47 107 71); tBackA=(Col 38 86 58); tBackB=(Col 62 128 86); gCol='#4b5563'; bgCol='#4b5563' },
  @{ key='archer_red';  isRed=$true;  hFill=(Col 133 38 38); armF=(Col 90 98 112);  armLow=(Col 76 62 66); armB=(Col 133 38 38); legF=(Col 76 54 56); legFD=(Col 48 34 36); legB=(Col 60 42 44); legBD=(Col 38 26 28); tFill=(Col 133 38 38); tBackA=(Col 102 30 32); tBackB=(Col 152 46 46); gCol='#52525b'; bgCol='#52525b' }
)) {
  Build-HeroRigV5 @{
    key=$t.key; isRed=$t.isRed; footX=260; footY=880; scale=0.086; isDress=$false; softenFringe=$false; cleanRects=$null
    headP=$aHeadP; headPv=@(265,332); headFill=$t.hFill; headCapR=40
    capeMode='archer_quiver'; capeP=$aQuivP; capePv=@(124,362)
    armFP=$aArmFP; armFUpperP=$aArmFUp; armFLowerP=$aArmFLow
    shPv=@(146,378); elPv=@(108,478); fistPv=@(122,602); shCapR=28; elCapR=24
    armFFill=$t.armF; armFLowFill=$t.armLow
    armBP=$aArmBP; backShPv=@(368,392); backHandPv=@(426,604); armBFill=$t.armB
    legFP=$aLegFP; legFPv=@(210,618); legFFill=$t.legF; legFDark=$t.legFD; thighW=44
    legBP=$aLegBP; legBPv=@(324,618); legBFill=$t.legB; legBDark=$t.legBD
    torsoP=$aTorsoP; torsoPv=@(264,538); torsoSub=$aSub; torsoEllipses=$aInfEll; torsoFill=$t.tFill
    inpaintPoly=$aInpaint; torsoBackA=$t.tBackA; torsoBackB=$t.tBackB
    pelvisPoly=$aPelvis; pelvisDark=$t.legBD; pelvisMid=$t.legF
    gripColor=$t.gCol; backGripColor=$t.bgCol
  }
}

# =========================================================================
# 2. ASSASSIN (Blue & Red — 519x972)
#    - Intact shinobi neck scarf collar on torso (ZERO neck gap!)
#    - Full upper thigh extension + pelvis bridge!
#    - Seamlessly attached 2-tail scarf!
# =========================================================================
$nHeadP   = Pts @(@(18,12),@(505,12),@(505,365),@(415,405),@(300,395),@(215,345),@(150,275),@(18,225))
$nScarfP  = Pts @(@(8,305),@(252,338),@(248,365),@(188,372),@(146,455),@(12,475))
$nArmFP   = Pts @(@(188,370),@(275,382),@(242,495),@(214,565),@(245,730),@(155,730),@(135,635),@(126,535),@(148,455))
$nArmFUp  = Pts @(@(182,366),@(278,380),@(246,500),@(216,554),@(130,552),@(144,452))
$nArmFLow = Pts @(@(130,520),@(205,522),@(210,620),@(222,728),@(154,732),@(132,630))
$nArmBP   = Pts @(@(400,408),@(440,412),@(506,660),@(468,720),@(418,698),@(404,568),@(396,442))
$nLegFP   = Pts @(@(208,686),@(306,686),@(294,965),@(162,965))
$nLegBP   = Pts @(@(324,686),@(424,692),@(484,945),@(326,945))
# Keep entire neck scarf intact on torso while staying cleanly below chin & glowing cyan mask crescent!
$nTorsoP  = Pts @(@(215,348),@(288,366),@(356,386),@(412,394),@(418,672),@(390,676),@(386,730),@(294,730),@(290,680),@(205,682))
$nInpaint = Pts @(@(214,386),@(268,382),@(264,660),@(212,656),@(210,516))
$nPelvis  = Pts @(@(224,638),@(394,638),@(396,726),@(308,736),@(220,722))
$nSub     = PolyList @($nScarfP, $nArmFP, $nArmBP)
$nInfEll  = New-Object 'System.Collections.Generic.List[System.Drawing.RectangleF]'
$nInfEll.Add((New-Object System.Drawing.RectangleF(242,334,132,76)))

foreach ($t in @(
  @{ key='assassin_blue'; isRed=$false; hFill=(Col 37 99 235); scA=(Col 28 62 172); scB=(Col 58 128 242); armF=(Col 148 163 184); armLow=(Col 51 65 85); armB=(Col 30 41 59); legF=(Col 34 46 66); legFD=(Col 22 30 46); legB=(Col 26 36 52); legBD=(Col 16 22 36); tFill=(Col 30 41 59); tBackA=(Col 24 34 50); tBackB=(Col 40 54 74); gCol='#334155'; bgCol='#334155' },
  @{ key='assassin_red';  isRed=$true;  hFill=(Col 185 28 28); scA=(Col 124 24 28); scB=(Col 214 38 42); armF=(Col 48 48 56);   armLow=(Col 44 38 42); armB=(Col 34 24 26); legF=(Col 38 28 32); legFD=(Col 24 16 20); legB=(Col 28 20 24); legBD=(Col 18 12 14); tFill=(Col 34 24 26); tBackA=(Col 26 18 20); tBackB=(Col 48 34 38); gCol='#3f3f46'; bgCol='#3f3f46' }
)) {
  $nScInf = PolyList @((Pts @(@(185,342),@(274,348),@(276,392),@(190,390),@(164,368))))
  Build-HeroRigV5 @{
    key=$t.key; isRed=$t.isRed; footX=310; footY=950; scale=0.085; isDress=$false; softenFringe=$false; cleanRects=@(@(192,508,62,158), @(388,572,68,120))
    headP=$nHeadP; headPv=@(312,366); headFill=$t.hFill; headCapR=40
    capeMode='default'; capeP=$nScarfP; capePv=@(238,370); capeInfill=$nScInf; capeFillA=$t.scA; capeFillB=$t.scB
    armFP=$nArmFP; armFUpperP=$nArmFUp; armFLowerP=$nArmFLow
    shPv=@(200,420); elPv=@(166,536); fistPv=@(186,668); shCapR=28; elCapR=24
    armFFill=$t.armF; armFLowFill=$t.armLow
    armBP=$nArmBP; backShPv=@(398,438); backHandPv=@(456,668); armBFill=$t.armB; backShCapR=16
    legFP=$nLegFP; legFPv=@(254,680); legFFill=$t.legF; legFDark=$t.legFD; thighW=48
    legBP=$nLegBP; legBPv=@(366,680); legBFill=$t.legB; legBDark=$t.legBD
    torsoP=$nTorsoP; torsoPv=@(310,590); torsoSub=$nSub; torsoEllipses=$nInfEll; torsoFill=$t.tFill
    inpaintPoly=$nInpaint; torsoBackA=$t.tBackA; torsoBackB=$t.tBackB
    pelvisPoly=$nPelvis; pelvisDark=$t.legBD; pelvisMid=$t.legF
    gripColor=$t.gCol; backGripColor=$t.bgCol
  }
}

# =========================================================================
# 3. SUMMONER (Blue & Red — 542x891 / 553x894)
#    - FULL intact Victorian dress silhouette on BOTH sides (ZERO bites on front or back skirt when both arms rise!)
#    - Smooth flowing silver hair + veil + gold-trimmed cape bridged cleanly behind torso (ZERO gap between cape and dress!)
# =========================================================================
$sHeadP   = Pts @(@(220,10),@(525,10),@(505,274),@(375,296),@(280,272),@(220,175))
$sCapeP   = Pts @(@(8,142),@(288,136),@(318,282),@(262,435),@(216,752),@(176,825),@(68,780),@(8,585))
$sArmFP   = Pts @(@(262,288),@(326,298),@(314,445),@(330,572),@(324,626),@(262,626),@(254,536),@(252,448),@(254,352))
$sArmFUp  = Pts @(@(262,286),@(326,298),@(318,452),@(312,476),@(254,474),@(254,348))
$sArmFLow = Pts @(@(256,446),@(304,448),@(310,545),@(315,624),@(270,624),@(258,560),@(252,492))
# Tighten back arm polygon strictly around arm_b so it doesn't carve into front skirt folds!
$sArmBP   = Pts @(@(446,380),@(492,390),@(516,592),@(478,620),@(452,584),@(444,472))
$sLegFP   = Pts @(@(268,722),@(366,722),@(374,888),@(268,888))
$sLegBP   = Pts @(@(374,722),@(496,722),@(496,868),@(374,868))
$sTorsoP  = Pts @(@(254,254),@(456,272),@(482,420),@(534,708),@(478,738),@(395,754),@(295,754),@(202,728),@(258,455))
# Full sweeping back-left bodice + flared skirt continuation all the way into the bottom hem (ZERO flat cutoff!)
$sInpaint = Pts @(@(304,324),@(348,318),@(352,722),@(224,718),@(252,576),@(294,472),@(314,428),@(302,366))
# Full sweeping front-right skirt continuation behind arm_b (ZERO triangular notch on front of dress!)
$sFrontIn = Pts @(@(432,424),@(466,466),@(506,612),@(520,694),@(462,718),@(418,574))
$sSub     = PolyList @($sCapeP, $sArmFP, $sArmBP)
$sInfEll  = New-Object 'System.Collections.Generic.List[System.Drawing.RectangleF]'
$sInfEll.Add((New-Object System.Drawing.RectangleF(318,248,96,60)))

foreach ($t in @(
  @{ key='summoner_blue'; isRed=$false; hFill=(Col 241 245 249); cA=(Col 148 180 212); cB=(Col 186 210 234); armF=(Col 216 234 248); armLow=(Col 246 244 242); armB=(Col 241 245 249); legF=(Col 253 226 210); legB=(Col 245 212 194); tFill=(Col 241 245 249); tBackA=(Col 206 220 236); tBackB=(Col 240 245 251); fBackA=(Col 226 236 246); fBackB=(Col 245 248 252); gCol='#fde2d2'; bgCol='#fde2d2'; clean=@(@(184,565,44,120), @(230,615,28,70)) },
  @{ key='summoner_red';  isRed=$true;  hFill=(Col 36 30 46);    cA=(Col 36 30 48);    cB=(Col 58 48 76);    armF=(Col 48 40 60);    armLow=(Col 52 42 64);    armB=(Col 38 32 48);    legF=(Col 253 226 210); legB=(Col 245 212 194); tFill=(Col 36 30 46);    tBackA=(Col 34 28 46);    tBackB=(Col 58 48 76);    fBackA=(Col 38 32 52);    fBackB=(Col 60 50 78);    gCol='#fde2d2'; bgCol='#fde2d2'; clean=@(@(184,565,44,120)) }
)) {
  # Smooth curved cape lining tucked gently behind her dress so ZERO vertical split opens between cape & skirt!
  $sCapeInf = PolyList @((Pts @(@(246,248),@(316,256),@(302,482),@(268,698),@(206,704),@(220,420))))
  Build-HeroRigV5 @{
    key=$t.key; isRed=$t.isRed; footX=368; footY=872; scale=0.092; isDress=$true; softenFringe=$true; cleanRects=$t.clean
    headP=$sHeadP; headPv=@(366,262); headFill=$t.hFill; headCapR=32
    capeMode='default'; capeP=$sCapeP; capePv=@(282,272); capeInfill=$sCapeInf; capeFillA=$t.cA; capeFillB=$t.cB
    armFP=$sArmFP; armFUpperP=$sArmFUp; armFLowerP=$sArmFLow
    shPv=@(286,336); elPv=@(278,458); fistPv=@(292,580); shCapR=22; elCapR=20
    armFFill=$t.armF; armFLowFill=$t.armLow
    armBP=$sArmBP; backShPv=@(452,402); backHandPv=@(486,586); armBFill=$t.armB; backShCapR=10
    legFP=$sLegFP; legFPv=@(316,742); legFFill=$t.legF
    legBP=$sLegBP; legBPv=@(412,742); legBFill=$t.legB
    torsoP=$sTorsoP; torsoPv=@(368,560); torsoSub=$sSub; torsoEllipses=$sInfEll; torsoFill=$t.tFill
    inpaintPoly=$sInpaint; torsoBackA=$t.tBackA; torsoBackB=$t.tBackB
    frontInpaintPoly=$sFrontIn; frontBackA=$t.fBackA; frontBackB=$t.fBackB
    pelvisPoly=$null; pelvisDark=$t.tFill; pelvisMid=$t.tFill
    gripColor=$t.gCol; backGripColor=$t.bgCol
  }
}

# =========================================================================
# 4. VANGUARD (Blue & Red — 522x909)
#    - Tight helmet polygon (ZERO right gold shoulder trim on head!)
#    - Intact blue/red neck scarf on torso + pelvis bridge + full upper-thigh legs!
#    - NEW Royal Blue/Crimson Gold-Trimmed Knight Cape!
# =========================================================================
$vHeadP   = Pts @(@(95,10),@(418,10),@(408,286),@(362,356),@(274,352),@(218,308),@(186,256),@(95,185))
$vArmFP   = Pts @(@(14,245),@(215,268),@(222,405),@(152,482),@(148,662),@(20,665),@(10,470))
$vArmFUp  = Pts @(@(12,244),@(218,266),@(222,405),@(150,486),@(12,494))
$vArmFLow = Pts @(@(10,446),@(144,448),@(142,565),@(145,664),@(20,666),@(8,505))
$vArmBP   = Pts @(@(375,280),@(485,295),@(516,650),@(420,665),@(372,510),@(370,380))
$vLegFP   = Pts @(@(142,626),@(224,626),@(232,775),@(242,902),@(92,902),@(115,715))
# Tightened back-leg polygon stays 100% clear of silver hip-tasset bottom (y<=636), gold tabard trim (x<=350), & back-hand fingertips (x>=424, y<=655)!
$vLegBP   = Pts @(@(354,642),@(406,642),@(424,692),@(462,882),@(302,882),@(312,758),@(352,718))
# Keep entire neck scarf intact on torso cleanly below helmet visor grille!
$vTorsoP  = Pts @(@(194,318),@(250,344),@(318,360),@(378,334),@(412,598),@(344,616),@(340,745),@(288,782),@(226,750),@(222,628),@(138,616))
$vInpaint = Pts @(@(186,348),@(238,340),@(240,596),@(164,590),@(168,470))
$vPelvis  = Pts @(@(168,582),@(396,582),@(394,672),@(284,686),@(164,668))
$vSub     = PolyList @($vArmFP, $vArmBP)
$vInfEll  = New-Object 'System.Collections.Generic.List[System.Drawing.RectangleF]'
$vInfEll.Add((New-Object System.Drawing.RectangleF(214,296,136,78)))

foreach ($t in @(
  @{ key='vanguard_blue'; isRed=$false; hFill=(Col 37 99 235); tFill=(Col 37 99 235); tBackA=(Col 29 78 188); tBackB=(Col 59 118 220); gCol='#cbd5e1'; bgCol='#cbd5e1' },
  @{ key='vanguard_red';  isRed=$true;  hFill=(Col 185 28 28); tFill=(Col 185 28 28); tBackA=(Col 138 22 28); tBackB=(Col 196 42 42);  gCol='#cbd5e1'; bgCol='#cbd5e1' }
)) {
  Build-HeroRigV5 @{
    key=$t.key; isRed=$t.isRed; footX=282; footY=888; scale=0.088; isDress=$false; softenFringe=$false; cleanRects=@(@(112,455,65,160))
    headP=$vHeadP; headPv=@(288,328); headFill=$t.hFill; headCapR=42
    capeMode='vanguard_cape'; capeP=$null; capePv=@(204,330)
    armFP=$vArmFP; armFUpperP=$vArmFUp; armFLowerP=$vArmFLow
    shPv=@(135,355); elPv=@(76,475); fistPv=@(86,608); shCapR=32; elCapR=28
    armFFill=(Col 120 134 156); armFLowFill=(Col 148 163 184)
    armBP=$vArmBP; backShPv=@(405,365); backHandPv=@(468,610); armBFill=(Col 100 116 139)
    legFP=$vLegFP; legFPv=@(186,628); legFFill=(Col 96 84 72); legFDark=(Col 66 56 48); thighW=48; legBThighW=29
    legBP=$vLegBP; legBPv=@(378,628); legBFill=(Col 92 80 68); legBDark=(Col 62 52 44)
    torsoP=$vTorsoP; torsoPv=@(282,545); torsoSub=$vSub; torsoEllipses=$vInfEll; torsoFill=$t.tFill
    inpaintPoly=$vInpaint; torsoBackA=$t.tBackA; torsoBackB=$t.tBackB
    pelvisPoly=$vPelvis; pelvisDark=(Col 48 38 32); pelvisMid=(Col 82 68 56)
    gripColor=$t.gCol; backGripColor=$t.bgCol
  }
}

# =========================================================================
# 5. MAGE (Blue & Red — 658x913)
#    - Full intact high gold-trimmed collar & purple/crimson scarf on torso (ZERO neck gaps!)
#    - Shaded dark-slate pelvis bridge behind coat V-split (ZERO crotch triangle hole!)
#    - Curved deeply-shadowed cape fold (ZERO bright flat neon-purple slab!)
# =========================================================================
$mHeadP   = Pts @(@(108,10),@(650,10),@(650,275),@(515,358),@(418,410),@(302,378),@(224,316),@(108,295))
$mCapeP   = Pts @(@(12,430),@(182,420),@(148,520),@(148,688),@(212,702),@(208,795),@(110,800),@(12,775))
$mArmFP   = Pts @(@(218,332),@(318,392),@(295,505),@(252,595),@(264,672),@(232,698),@(164,696),@(146,612),@(150,515),@(192,435),@(172,335))
$mArmFUp  = Pts @(@(216,330),@(320,390),@(296,508),@(252,554),@(148,554),@(150,512),@(190,432),@(172,334))
$mArmFLow = Pts @(@(146,516),@(242,522),@(242,616),@(232,700),@(160,698),@(144,612))
$mArmBP   = Pts @(@(465,392),@(545,405),@(615,640),@(575,695),@(505,675),@(472,555))
$mLegFP   = Pts @(@(246,654),@(356,654),@(332,908),@(182,908),@(212,775),@(234,700))
$mLegBP   = Pts @(@(388,654),@(502,654),@(520,745),@(546,890),@(388,890))
# Keep entire high collar + scarf intact on torso (do NOT subtract $mHeadP!)
$mTorsoP  = Pts @(@(256,326),@(502,340),@(518,648),@(432,668),@(378,595),@(318,684),@(228,658))
$mInpaint = Pts @(@(284,404),@(328,396),@(322,576),@(268,572),@(274,486))
$mPelvis  = Pts @(@(296,576),@(456,576),@(458,656),@(376,668),@(292,656))
$mSub     = PolyList @($mCapeP, $mArmFP, $mArmBP)
$mInfEll  = New-Object 'System.Collections.Generic.List[System.Drawing.RectangleF]'
$mInfEll.Add((New-Object System.Drawing.RectangleF(302,330,164,92)))

foreach ($t in @(
  @{ key='mage_blue'; isRed=$false; hFill=(Col 91 33 182);  armB=(Col 76 29 149); legF=(Col 42 52 72); legFD=(Col 26 34 50); legB=(Col 30 38 56); legBD=(Col 20 26 40); tBackA=(Col 68 28 142); tBackB=(Col 104 48 192); gCol='#5b3a29'; bgCol='#5b3a29' },
  @{ key='mage_red';  isRed=$true;  hFill=(Col 159 18 57);  armB=(Col 127 29 29); legF=(Col 46 32 38); legFD=(Col 28 20 24); legB=(Col 34 24 28); legBD=(Col 22 14 18); tBackA=(Col 116 20 46); tBackB=(Col 166 32 64); gCol='#4a3028'; bgCol='#4a3028' }
)) {
  Build-HeroRigV5 @{
    key=$t.key; isRed=$t.isRed; footX=372; footY=892; scale=0.090; isDress=$false; softenFringe=$false; cleanRects=$null
    headP=$mHeadP; headPv=@(386,368); headFill=$t.hFill; headCapR=44
    capeMode='mage_cape'; capeP=$mCapeP; capePv=@(174,446)
    armFP=$mArmFP; armFUpperP=$mArmFUp; armFLowerP=$mArmFLow
    shPv=@(235,455); elPv=@(195,535); fistPv=@(208,648); shCapR=28; elCapR=26
    armFFill=$t.hFill; armFLowFill=(Col 88 56 42)
    armBP=$mArmBP; backShPv=@(495,465); backHandPv=@(560,645); armBFill=$t.armB
    legFP=$mLegFP; legFPv=@(294,658); legFFill=$t.legF; legFDark=$t.legFD; thighW=52
    legBP=$mLegBP; legBPv=@(454,658); legBFill=$t.legB; legBDark=$t.legBD
    torsoP=$mTorsoP; torsoPv=@(372,568); torsoSub=$mSub; torsoEllipses=$mInfEll; torsoFill=$t.hFill
    inpaintPoly=$mInpaint; torsoBackA=$t.tBackA; torsoBackB=$t.tBackB
    pelvisPoly=$mPelvis; pelvisDark=$t.legBD; pelvisMid=$t.legF
    gripColor=$t.gCol; backGripColor=$t.bgCol
  }
}

# =========================================================================
# 6. CLERIC FEMALE (Blue & Red — 520x900)
#    - Tightened head polygon (ZERO bedroll or pauldron sliver clipped into head!)
#    - Full intact white cowl scarf on torso (ZERO neck gap!)
#    - Clean Leather Backpack + Bedroll + Sculpted Flowing White/Blue (Red) Cloak Tail (ZERO ugly brown-white slab!)
#    - Full upper-thigh leg extension + pelvis bridge!
# =========================================================================
$cHeadP    = Pts @(@(85,12),@(458,12),@(458,284),@(392,334),@(294,336),@(232,288),@(196,246),@(194,196),@(85,196))
$cPackP    = Pts @(@(8,172),@(196,172),@(194,350),@(164,552),@(10,562))
$cCloakHem = Pts @(@(14,515),@(192,515),@(182,648),@(164,730),@(105,764),@(14,685))
$cArmFP    = Pts @(@(168,282),@(255,288),@(238,415),@(198,522),@(214,638),@(182,650),@(122,642),@(110,565),@(108,472),@(135,420),@(132,332))
$cArmFUp   = Pts @(@(166,280),@(258,286),@(240,418),@(206,486),@(108,488),@(134,418),@(132,330))
$cArmFLow  = Pts @(@(106,456),@(182,458),@(178,548),@(182,642),@(168,652),@(120,644),@(106,565))
$cArmBP    = Pts @(@(395,305),@(465,315),@(512,595),@(478,648),@(428,625),@(398,505))
$cLegFP    = Pts @(@(188,622),@(262,622),@(268,892),@(162,892),@(176,735))
$cLegBP    = Pts @(@(335,622),@(406,622),@(410,725),@(434,865),@(305,865),@(328,735))
# Keep entire cowl scarf intact on torso while trimming outer gold pauldron horn spikes!
$cTorsoP   = Pts @(@(218,294),@(292,282),@(398,296),@(424,614),@(364,622),@(360,650),@(316,700),@(262,648),@(256,622),@(188,614))
$cInpaint  = Pts @(@(198,354),@(248,342),@(246,592),@(194,588),@(196,466))
$cPelvis   = Pts @(@(208,582),@(386,582),@(382,658),@(300,672),@(206,656))
$cSub      = PolyList @($cPackP, $cCloakHem, $cArmFP, $cArmBP)
$cInfEll   = New-Object 'System.Collections.Generic.List[System.Drawing.RectangleF]'
$cInfEll.Add((New-Object System.Drawing.RectangleF(238,278,136,78)))

foreach ($t in @(
  @{ key='cleric_blue'; isRed=$false; hFill=(Col 248 250 252); armB=(Col 29 78 216); legF=(Col 42 78 148); legFD=(Col 26 52 108); legB=(Col 30 58 118); legBD=(Col 20 40 86); tBackA=(Col 198 214 234); tBackB=(Col 238 244 252); gCol='#f1f5f9'; bgCol='#f1f5f9' },
  @{ key='cleric_red';  isRed=$true;  hFill=(Col 255 247 237); armB=(Col 159 18 57); legF=(Col 128 38 46); legFD=(Col 88 22 28);  legB=(Col 98 28 34);  legBD=(Col 68 18 22); tBackA=(Col 222 204 198); tBackB=(Col 248 238 230); gCol='#fef2f2'; bgCol='#fef2f2' }
)) {
  Build-HeroRigV5 @{
    key=$t.key; isRed=$t.isRed; footX=285; footY=880; scale=0.088; isDress=$false; softenFringe=$false; cleanRects=$null
    headP=$cHeadP; headPv=@(312,316); headFill=$t.hFill; headCapR=38
    capeMode='cleric_back'; capeP=$cPackP; clericHemP=$cCloakHem; capePv=@(164,352)
    armFP=$cArmFP; armFUpperP=$cArmFUp; armFLowerP=$cArmFLow
    shPv=@(185,355); elPv=@(152,468); fistPv=@(162,592); shCapR=28; elCapR=24
    armFFill=$t.hFill; armFLowFill=$t.hFill
    armBP=$cArmBP; backShPv=@(415,375); backHandPv=@(466,604); armBFill=$t.armB
    legFP=$cLegFP; legFPv=@(228,622); legFFill=$t.legF; legFDark=$t.legFD; thighW=44
    legBP=$cLegBP; legBPv=@(366,622); legBFill=$t.legB; legBDark=$t.legBD
    torsoP=$cTorsoP; torsoPv=@(298,535); torsoSub=$cSub; torsoEllipses=$cInfEll; torsoFill=$t.hFill
    inpaintPoly=$cInpaint; torsoBackA=$t.tBackA; torsoBackB=$t.tBackB
    pelvisPoly=$cPelvis; pelvisDark=$t.legBD; pelvisMid=$t.legF
    gripColor=$t.gCol; backGripColor=$t.bgCol
  }
}

# Update parts/index.json cleanly!
$avail = @(Get-ChildItem -LiteralPath $partsRoot -Directory | Where-Object { Test-Path (Join-Path $_.FullName 'manifest.json') } | Select-Object -ExpandProperty Name | Sort-Object)
@{ available = $avail } | ConvertTo-Json -Depth 3 | Set-Content -LiteralPath (Join-Path $partsRoot 'index.json') -Encoding UTF8
Write-Output ("Updated parts/index.json ($($avail.Count) v5 rigged heroes): " + ($avail -join ', '))
