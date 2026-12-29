<#
.SYNOPSIS
  High-Detail Hand-Inked Cel-Shaded 2D Weapon & Spellbook Painter (Native C# System.Drawing GDI+)
  Renders 8 crisp transparent RGBA PNGs matching the thick-ink cartoon fantasy style of Step 1 heroes:
    - archer_longbow.png (256x512, grip 0.60, 0.50, NO bowstring)
    - archer_shortbow.png (256x440, grip 0.60, 0.50, NO bowstring)
    - archer_crossbow.png (512x320, grip 0.28, 0.58)
    - summoner_runestone.png (320x380, center 0.50, 0.50, NO detached shards)
    - cleric_tome_light.png (420x340, spine 0.50, 0.64)
    - cleric_tome_wave.png (420x340, spine 0.50, 0.64)
    - cleric_tome_orb.png (420x340, spine 0.50, 0.64)
    - summoner_necronomicon.png (420x340, spine 0.50, 0.64)
#>
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$outDir = Join-Path $root 'public\assets\weapons'
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

$cs = @"
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;

public static class WeaponPainterHD
{
    private static readonly Color Ink = Color.FromArgb(255, 17, 21, 32);

    private static Graphics CreateG(Bitmap bmp)
    {
        var g = Graphics.FromImage(bmp);
        g.SmoothingMode = SmoothingMode.AntiAlias;
        g.InterpolationMode = InterpolationMode.HighQualityBicubic;
        g.PixelOffsetMode = PixelOffsetMode.HighQuality;
        g.CompositingQuality = CompositingQuality.HighQuality;
        g.Clear(Color.Transparent);
        return g;
    }

    private static Pen InkPen(float width)
    {
        return new Pen(Ink, width) { LineJoin = LineJoin.Round, StartCap = LineCap.Round, EndCap = LineCap.Round };
    }

    private static Pen RoundPen(Color c, float width)
    {
        return new Pen(c, width) { LineJoin = LineJoin.Round, StartCap = LineCap.Round, EndCap = LineCap.Round };
    }

    private static void DrawSoftGlow(Graphics g, float cx, float cy, float rx, float ry, Color col)
    {
        using (var path = new GraphicsPath())
        {
            path.AddEllipse(cx - rx, cy - ry, rx * 2, ry * 2);
            using (var pgb = new PathGradientBrush(path))
            {
                pgb.CenterColor = col;
                pgb.SurroundColors = new[] { Color.FromArgb(0, col.R, col.G, col.B) };
                g.FillPath(pgb, path);
            }
        }
    }

    private static void FillInkPath(Graphics g, GraphicsPath path, Brush fill, float strokeW)
    {
        g.FillPath(fill, path);
        using (var p = InkPen(strokeW)) g.DrawPath(p, path);
    }

    private static void DrawRoundedRect(Graphics g, float x, float y, float w, float h, float r, Brush fill, float strokeW)
    {
        using (var path = MakeRoundRect(x, y, w, h, r))
        {
            FillInkPath(g, path, fill, strokeW);
        }
    }

    private static GraphicsPath MakeRoundRect(float x, float y, float w, float h, float r)
    {
        var p = new GraphicsPath();
        float d = Math.Min(r * 2, Math.Min(w, h));
        p.AddArc(x, y, d, d, 180, 90);
        p.AddArc(x + w - d, y, d, d, 270, 90);
        p.AddArc(x + w - d, y + h - d, d, d, 0, 90);
        p.AddArc(x, y + h - d, d, d, 90, 90);
        p.CloseFigure();
        return p;
    }

    private static void DrawRecurveBow(string outPath, int W, int H, bool isShort)
    {
        using (var bmp = new Bitmap(W, H, PixelFormat.Format32bppArgb))
        using (var g = CreateG(bmp))
        {
            float cy = H * 0.50f;
            float gx = W * 0.60f; // grip center X -> exact pivotX = 0.60, pivotY = 0.50!
            float tipX = isShort ? 74f : 72f;
            float tipYTop = isShort ? 42f : 38f;
            float bellyX = isShort ? gx + 48f : gx + 54f;
            float limbHalf = isShort ? 10f : 11.5f;

            // Color palette
            Color woodDark   = isShort ? Color.FromArgb(255, 18, 56, 37)  : Color.FromArgb(255, 74, 40, 17);
            Color woodMid    = isShort ? Color.FromArgb(255, 32, 92, 58)  : Color.FromArgb(255, 114, 67, 32);
            Color woodHi     = isShort ? Color.FromArgb(255, 62, 148, 92) : Color.FromArgb(255, 158, 102, 52);
            Color goldDark   = Color.FromArgb(255, 180, 120, 18);
            Color goldMid    = Color.FromArgb(255, 245, 179, 36);
            Color goldHi     = Color.FromArgb(255, 254, 240, 138);
            Color leatherD   = Color.FromArgb(255, 48, 28, 18);
            Color leatherM   = Color.FromArgb(255, 86, 52, 30);
            Color accentLeaf = isShort ? Color.FromArgb(255, 134, 239, 172) : Color.FromArgb(255, 52, 168, 104);

            // Outer limb spine curve (outer right edge facing enemy + smooth recurved tips curving back left!)
            PointF[] spineOuter;
            PointF[] spineInner;
            if (isShort)
            {
                spineOuter = new[] {
                    new PointF(tipX + 6, tipYTop + 6),
                    new PointF(tipX + 36, tipYTop + 36),
                    new PointF(gx + 34, cy - 110),
                    new PointF(gx + 22, cy - 48),
                    new PointF(gx + 18, cy),
                    new PointF(gx + 22, cy + 48),
                    new PointF(gx + 34, cy + 110),
                    new PointF(tipX + 36, H - tipYTop - 36),
                    new PointF(tipX + 6, H - tipYTop - 6)
                };
                spineInner = new[] {
                    new PointF(tipX - 8, tipYTop + 16),
                    new PointF(tipX + 18, tipYTop + 44),
                    new PointF(gx + 10, cy - 106),
                    new PointF(gx - 11, cy - 46),
                    new PointF(gx - 12, cy),
                    new PointF(gx - 11, cy + 46),
                    new PointF(gx + 10, cy + 106),
                    new PointF(tipX + 18, H - tipYTop - 44),
                    new PointF(tipX - 8, H - tipYTop - 16)
                };
            }
            else
            {
                spineOuter = new[] {
                    new PointF(tipX + 4, tipYTop + 4),
                    new PointF(tipX + 38, tipYTop + 44),
                    new PointF(gx + 36, cy - 134),
                    new PointF(gx + 22, cy - 56),
                    new PointF(gx + 19, cy),
                    new PointF(gx + 22, cy + 56),
                    new PointF(gx + 36, cy + 134),
                    new PointF(tipX + 38, H - tipYTop - 44),
                    new PointF(tipX + 4, H - tipYTop - 4)
                };
                spineInner = new[] {
                    new PointF(tipX - 10, tipYTop + 14),
                    new PointF(tipX + 20, tipYTop + 54),
                    new PointF(gx + 12, cy - 130),
                    new PointF(gx - 12, cy - 54),
                    new PointF(gx - 12, cy),
                    new PointF(gx - 12, cy + 54),
                    new PointF(gx + 12, cy + 130),
                    new PointF(tipX + 20, H - tipYTop - 54),
                    new PointF(tipX - 10, H - tipYTop - 14)
                };
            }

            // Build smooth closed bow body using cardinal splines
            using (var body = new GraphicsPath())
            {
                body.AddCurve(spineOuter, 0.45f);
                var revInner = (PointF[])spineInner.Clone();
                Array.Reverse(revInner);
                body.AddCurve(revInner, 0.45f);
                body.CloseFigure();

                using (var br = new LinearGradientBrush(new RectangleF(0, 0, W, H), woodHi, woodDark, LinearGradientMode.Horizontal))
                {
                    var cb = new ColorBlend(3);
                    cb.Colors = new[] { woodDark, woodMid, woodHi };
                    cb.Positions = new[] { 0f, 0.55f, 1f };
                    br.InterpolationColors = cb;
                    g.FillPath(br, body);
                }

                // Clip inside bow for crisp cel highlight + wood grain streaks + inner shadow
                g.SetClip(body);
                using (var hiPen = RoundPen(Color.FromArgb(175, woodHi.R, woodHi.G, woodHi.B), limbHalf * 0.65f))
                {
                    var hiPts = new PointF[spineOuter.Length];
                    for (int i = 0; i < spineOuter.Length; i++)
                        hiPts[i] = new PointF(spineOuter[i].X - 7f, spineOuter[i].Y);
                    g.DrawCurve(hiPen, hiPts, 0.45f);
                }
                using (var shPen = RoundPen(Color.FromArgb(165, woodDark.R, woodDark.G, woodDark.B), limbHalf * 0.85f))
                {
                    var shPts = new PointF[spineInner.Length];
                    for (int i = 0; i < spineInner.Length; i++)
                        shPts[i] = new PointF(spineInner[i].X + 6f, spineInner[i].Y);
                    g.DrawCurve(shPen, shPts, 0.45f);
                }
                // Subtle hand-inked wood grain lines
                using (var grPen = RoundPen(Color.FromArgb(95, 22, 14, 10), 2.2f))
                {
                    var midPts = new PointF[spineOuter.Length];
                    for (int i = 0; i < spineOuter.Length; i++)
                        midPts[i] = new PointF((spineOuter[i].X + spineInner[i].X) * 0.5f, (spineOuter[i].Y + spineInner[i].Y) * 0.5f);
                    g.DrawCurve(grPen, midPts, 0.45f);
                }
                g.ResetClip();

                using (var p = InkPen(8.5f)) g.DrawPath(p, body);
            }

            // Carved emerald leaf/feather accents near upper & lower riser!
            for (int side = -1; side <= 1; side += 2)
            {
                float ly = cy + side * (isShort ? 54f : 68f);
                float lx = gx + 10f;
                using (var leaf = new GraphicsPath())
                {
                    leaf.AddBezier(
                        new PointF(lx - 14, ly),
                        new PointF(lx - 4, ly + side * 14),
                        new PointF(lx + 18, ly + side * 24),
                        new PointF(lx + 24, ly + side * 42)
                    );
                    leaf.AddBezier(
                        new PointF(lx + 24, ly + side * 42),
                        new PointF(lx + 10, ly + side * 34),
                        new PointF(lx - 10, ly + side * 24),
                        new PointF(lx - 18, ly + side * 4)
                    );
                    leaf.CloseFigure();
                    using (var lbr = new LinearGradientBrush(new PointF(lx - 18, ly), new PointF(lx + 24, ly + side * 42), accentLeaf, woodDark))
                        FillInkPath(g, leaf, lbr, 4.5f);
                }
                // Gold ferrule band sealing riser transition
                using (var band = MakeRoundRect(gx - 15f, cy + side * (isShort ? 38f : 46f) - 9f, 36f, 18f, 6f))
                using (var gbr = new LinearGradientBrush(new PointF(gx - 15, cy), new PointF(gx + 21, cy), goldDark, goldHi))
                {
                    FillInkPath(g, band, gbr, 6.0f);
                    using (var spec = RoundPen(goldHi, 3.0f))
                        g.DrawLine(spec, gx - 6f, cy + side * (isShort ? 38f : 46f) - 4f, gx + 13f, cy + side * (isShort ? 38f : 46f) - 4f);
                }
            }

            // Center Gold Arrow Rest Shelf (pointing slightly forward)
            using (var rest = new GraphicsPath())
            {
                rest.AddPolygon(new[] {
                    new PointF(gx + 10, cy - 26),
                    new PointF(gx + 34, cy - 22),
                    new PointF(gx + 31, cy - 11),
                    new PointF(gx + 10, cy - 12),
                });
                using (var gbr = new LinearGradientBrush(new PointF(gx + 10, cy - 26), new PointF(gx + 34, cy - 11), goldHi, goldDark))
                    FillInkPath(g, rest, gbr, 5.2f);
            }

            // Ornate Burnished Gold Tip Caps (carved recurve nocks — NO string!)
            for (int side = -1; side <= 1; side += 2)
            {
                float ty = side < 0 ? tipYTop : (H - tipYTop);
                // Specular highlight & gold band tips aligned cleanly along the smoother tip curve
                float tx = tipX - 1f;
                float collarY = side < 0 ? ty + 14f : ty - 26f;
                using (var tip = new GraphicsPath())
                {
                    if (side < 0)
                    {
                        tip.AddBezier(new PointF(tx - 16, ty + 20), new PointF(tx - 16, ty - 2), new PointF(tx + 12, ty - 10), new PointF(tx + 18, ty + 12));
                        tip.AddLine(tx + 18, ty + 12, tx + 2, ty + 26);
                    }
                    else
                    {
                        tip.AddBezier(new PointF(tx - 16, ty - 20), new PointF(tx - 16, ty + 2), new PointF(tx + 12, ty + 10), new PointF(tx + 18, ty - 12));
                        tip.AddLine(tx + 18, ty - 12, tx + 2, ty - 26);
                    }
                    tip.CloseFigure();
                    using (var gbr = new LinearGradientBrush(new PointF(tx - 18, ty), new PointF(tx + 18, ty), goldDark, goldHi))
                        FillInkPath(g, tip, gbr, 6.2f);
                }
                using (var np = InkPen(3.8f))
                {
                    g.DrawLine(np, tx - 10, ty + (side < 0 ? 10 : -10), tx + 2, ty + (side < 0 ? 14 : -14));
                }
                // Mid-limb gold wrap band aligned smoothly on the graceful D-arc limb!
                float mx = gx + (isShort ? 21f : 23f);
                float my = cy + side * (isShort ? 110f : 134f);
                var gs = g.Save();
                g.TranslateTransform(mx, my);
                g.RotateTransform(side * (isShort ? 28f : 24f));
                using (var band = MakeRoundRect(-17f, -7.5f, 34f, 15f, 5f))
                using (var gbr = new LinearGradientBrush(new PointF(-17, 0), new PointF(17, 0), goldDark, goldHi))
                    FillInkPath(g, band, gbr, 5.5f);
                g.Restore(gs);
            }

            // Criss-Cross Leather Wrapped Center Grip (centered precisely at gx, cy!)
            float gh = isShort ? 74f : 86f;
            float gw = 34f;
            using (var grip = MakeRoundRect(gx - gw * 0.5f, cy - gh * 0.5f, gw, gh, 9f))
            using (var lbr = new LinearGradientBrush(new PointF(gx - gw * 0.5f, cy), new PointF(gx + gw * 0.5f, cy), leatherD, leatherM))
            {
                FillInkPath(g, grip, lbr, 7.0f);
                g.SetClip(grip);
                using (var wp = InkPen(4.0f))
                {
                    for (float wy = -gh * 0.42f; wy <= gh * 0.42f; wy += 16f)
                    {
                        g.DrawLine(wp, gx - gw, cy + wy - 7f, gx + gw, cy + wy + 7f);
                    }
                }
                using (var hi = RoundPen(Color.FromArgb(90, 210, 155, 110), 4.0f))
                    g.DrawLine(hi, gx + 8f, cy - gh * 0.36f, gx + 8f, cy + gh * 0.36f);
                g.ResetClip();
                using (var p = InkPen(7.0f)) g.DrawPath(p, grip);
            }

            bmp.Save(outPath, ImageFormat.Png);
        }
    }

    private static void DrawCrossbow(string outPath)
    {
        int W = 512, H = 320;
        using (var bmp = new Bitmap(W, H, PixelFormat.Format32bppArgb))
        using (var g = CreateG(bmp))
        {
            Color woodDark  = Color.FromArgb(255, 62, 34, 15);
            Color woodMid   = Color.FromArgb(255, 108, 62, 30);
            Color woodHi    = Color.FromArgb(255, 152, 96, 48);
            Color steelDark = Color.FromArgb(255, 51, 65, 85);
            Color steelMid  = Color.FromArgb(255, 148, 163, 184);
            Color steelHi   = Color.FromArgb(255, 226, 232, 240);
            Color brassD    = Color.FromArgb(255, 180, 120, 18);
            Color brassM    = Color.FromArgb(255, 245, 179, 36);
            Color brassH    = Color.FromArgb(255, 254, 240, 138);

            // 1. Front Foot Stirrup (extending forward right of steel prod)
            using (var stir = new GraphicsPath())
            {
                stir.AddBezier(new PointF(418, 134), new PointF(486, 130), new PointF(492, 168), new PointF(418, 164));
                using (var p1 = InkPen(15f)) g.DrawPath(p1, stir);
                using (var p2 = RoundPen(steelMid, 7f)) g.DrawPath(p2, stir);
            }

            // 2. Cocked Bowstring pulled back to rear trigger latch!
            using (var sInk = InkPen(7.5f))
            using (var sLine = RoundPen(Color.FromArgb(255, 241, 245, 249), 3.0f))
            {
                g.DrawLine(sInk, 372, 46, 200, 118);
                g.DrawLine(sInk, 372, 256, 200, 118);
                g.DrawLine(sLine, 372, 46, 200, 118);
                g.DrawLine(sLine, 372, 256, 200, 118);
            }

            // 3. Curved Brushed-Steel Prod Limbs (perspective upper & lower arcs!)
            using (var prod = new GraphicsPath())
            {
                prod.AddBezier(new PointF(362, 34), new PointF(404, 62), new PointF(424, 108), new PointF(426, 148));
                prod.AddBezier(new PointF(426, 148), new PointF(424, 192), new PointF(404, 238), new PointF(362, 268));
                prod.AddLine(362, 268, 350, 254);
                prod.AddBezier(new PointF(350, 254), new PointF(382, 224), new PointF(394, 184), new PointF(394, 148));
                prod.AddBezier(new PointF(394, 148), new PointF(394, 112), new PointF(382, 74), new PointF(350, 48));
                prod.CloseFigure();
                using (var sbr = new LinearGradientBrush(new PointF(350, 34), new PointF(426, 268), steelHi, steelDark))
                    FillInkPath(g, prod, sbr, 7.5f);
                // Specular metallic highlight arc
                using (var hi = RoundPen(Color.FromArgb(200, 255, 255, 255), 3.6f))
                    g.DrawBezier(hi, new PointF(364, 48), new PointF(398, 78), new PointF(412, 116), new PointF(412, 148));
            }
            // Brass limb tip caps
            using (var c1 = new SolidBrush(brassM))
            {
                DrawRoundedRect(g, 350, 30, 24, 24, 6, c1, 5.5f);
                DrawRoundedRect(g, 350, 248, 24, 24, 6, c1, 5.5f);
            }

            // 4. Sculpted Dark-Walnut Ergonomic Stock & Angled Pistol Grip (centered at pivotX=0.28 -> x=143, pivotY=0.58 -> y=186!)
            using (var stock = new GraphicsPath())
            {
                // Rear shoulder stock curving into pistol grip & sleek forend
                stock.AddBezier(new PointF(28, 126), new PointF(42, 116), new PointF(88, 120), new PointF(140, 122));
                stock.AddLine(140, 122, 412, 122);
                stock.AddBezier(new PointF(418, 122), new PointF(422, 138), new PointF(422, 156), new PointF(412, 166));
                stock.AddLine(412, 166, 240, 168);
                // Trigger guard dip & curved ergonomic pistol grip (palm center ~143, 186!)
                stock.AddBezier(new PointF(214, 168), new PointF(192, 168), new PointF(176, 174), new PointF(168, 206));
                stock.AddBezier(new PointF(162, 232), new PointF(158, 248), new PointF(146, 250), new PointF(122, 244));
                stock.AddBezier(new PointF(110, 240), new PointF(110, 224), new PointF(118, 204), new PointF(120, 184));
                stock.AddBezier(new PointF(122, 170), new PointF(96, 176), new PointF(68, 188), new PointF(34, 198));
                stock.AddBezier(new PointF(22, 196), new PointF(18, 158), new PointF(22, 134), new PointF(28, 126));
                stock.CloseFigure();

                using (var wbr = new LinearGradientBrush(new PointF(0, 118), new PointF(0, 250), woodHi, woodDark))
                {
                    var cb = new ColorBlend(3);
                    cb.Colors = new[] { woodHi, woodMid, woodDark };
                    cb.Positions = new[] { 0f, 0.45f, 1f };
                    wbr.InterpolationColors = cb;
                    g.FillPath(wbr, stock);
                }
                g.SetClip(stock);
                using (var hi = RoundPen(Color.FromArgb(145, woodHi.R, woodHi.G, woodHi.B), 5.0f))
                    g.DrawLine(hi, 42, 132, 392, 132);
                using (var sh = RoundPen(Color.FromArgb(140, 34, 18, 8), 8.0f))
                    g.DrawLine(sh, 188, 164, 412, 164);
                // Grip leather wrapping lines
                using (var gp = InkPen(3.8f))
                {
                    g.DrawLine(gp, 112, 194, 166, 202);
                    g.DrawLine(gp, 108, 214, 164, 222);
                }
                g.ResetClip();
                using (var p = InkPen(8.0f)) g.DrawPath(p, stock);
            }

            // Trigger Guard & Brass Trigger
            using (var tg = new GraphicsPath())
            {
                tg.AddBezier(new PointF(172, 184), new PointF(182, 212), new PointF(222, 210), new PointF(228, 168));
                using (var p1 = InkPen(10.5f)) g.DrawPath(p1, tg);
                using (var p2 = RoundPen(steelMid, 4.0f)) g.DrawPath(p2, tg);
            }
            using (var tr = new GraphicsPath())
            {
                tr.AddBezier(new PointF(196, 166), new PointF(196, 180), new PointF(190, 188), new PointF(186, 192));
                using (var p1 = InkPen(8f)) g.DrawPath(p1, tr);
                using (var p2 = RoundPen(brassM, 3.2f)) g.DrawPath(p2, tr);
            }

            // 5. Brushed Steel Top Bolt Rail & Bronze Rear Sight
            using (var rail = MakeRoundRect(114, 106, 304, 22, 5))
            using (var rbr = new LinearGradientBrush(new PointF(114, 106), new PointF(114, 128), steelHi, steelDark))
                FillInkPath(g, rail, rbr, 6.5f);
            // Brass Rear Sight Mount & Bolt Groove
            using (var sight = new GraphicsPath())
            {
                sight.AddPolygon(new[] { new PointF(132, 106), new PointF(140, 86), new PointF(164, 86), new PointF(170, 106) });
                using (var bbr = new LinearGradientBrush(new PointF(132, 86), new PointF(170, 106), brassH, brassD))
                    FillInkPath(g, sight, bbr, 5.5f);
            }
            using (var nut = MakeRoundRect(190, 102, 24, 18, 4))
            using (var bbr = new LinearGradientBrush(new PointF(190, 102), new PointF(214, 120), brassH, brassD))
                FillInkPath(g, nut, bbr, 5.0f);

            // 6. Riveted Brass Front Prod Collar & Buttplate
            using (var col = MakeRoundRect(384, 106, 38, 66, 7))
            using (var bbr = new LinearGradientBrush(new PointF(384, 106), new PointF(422, 172), brassH, brassD))
                FillInkPath(g, col, bbr, 6.8f);
            using (var rv = new SolidBrush(steelHi))
            {
                g.FillEllipse(rv, 396, 120, 9, 9);
                g.FillEllipse(rv, 396, 150, 9, 9);
                using (var p = InkPen(3.0f)) { g.DrawEllipse(p, 396, 120, 9, 9); g.DrawEllipse(p, 396, 150, 9, 9); }
            }
            // Rear Steel Buttplate
            using (var butt = MakeRoundRect(16, 124, 16, 76, 5))
            using (var sbr = new LinearGradientBrush(new PointF(16, 124), new PointF(32, 200), steelHi, steelDark))
                FillInkPath(g, butt, sbr, 6.0f);

            bmp.Save(outPath, ImageFormat.Png);
        }
    }

    private static void DrawRunestone(string outPath)
    {
        int W = 320, H = 380;
        using (var bmp = new Bitmap(W, H, PixelFormat.Format32bppArgb))
        using (var g = CreateG(bmp))
        {
            float cx = W * 0.50f, cy = H * 0.50f;
            // Tight luminous cyan aura contained safely inside bounds (NO floating detached shards!)
            DrawSoftGlow(g, cx, cy, 128f, 148f, Color.FromArgb(145, 56, 189, 248));
            DrawSoftGlow(g, cx, cy, 86f, 108f, Color.FromArgb(180, 103, 232, 249));

            // Outer faceted carved slate-stone relic body
            var outerPts = new[] {
                new PointF(cx, 38),
                new PointF(cx + 88, 108),
                new PointF(cx + 106, cy),
                new PointF(cx + 86, 272),
                new PointF(cx, 342),
                new PointF(cx - 86, 272),
                new PointF(cx - 106, cy),
                new PointF(cx - 88, 108),
            };
            using (var stone = new GraphicsPath())
            {
                stone.AddPolygon(outerPts);
                using (var br = new LinearGradientBrush(new PointF(cx - 106, 38), new PointF(cx + 106, 342),
                    Color.FromArgb(255, 100, 116, 139), Color.FromArgb(255, 30, 41, 59)))
                    FillInkPath(g, stone, br, 8.5f);

                // Facet shading planes
                using (var leftBr = new SolidBrush(Color.FromArgb(95, 226, 232, 240)))
                using (var rightBr = new SolidBrush(Color.FromArgb(115, 15, 23, 42)))
                using (var lFacet = new GraphicsPath())
                using (var rFacet = new GraphicsPath())
                {
                    lFacet.AddPolygon(new[] { outerPts[0], new PointF(cx, cy), outerPts[6], outerPts[7] });
                    rFacet.AddPolygon(new[] { outerPts[0], outerPts[1], outerPts[2], new PointF(cx, cy) });
                    g.FillPath(leftBr, lFacet);
                    g.FillPath(rightBr, rFacet);
                }
                using (var ep = InkPen(3.5f))
                {
                    g.DrawLine(ep, outerPts[0], outerPts[7]);
                    g.DrawLine(ep, outerPts[7], new PointF(cx - 56, 128));
                    g.DrawLine(ep, outerPts[1], new PointF(cx + 56, 128));
                    g.DrawLine(ep, outerPts[5], new PointF(cx - 56, 252));
                    g.DrawLine(ep, outerPts[3], new PointF(cx + 56, 252));
                }
            }

            // Gold Filigree Frame Clasps hugging the 4 bevel sides!
            Color goldH = Color.FromArgb(255, 254, 240, 138);
            Color goldM = Color.FromArgb(255, 245, 179, 36);
            Color goldD = Color.FromArgb(255, 180, 120, 18);
            using (var gbr = new LinearGradientBrush(new PointF(cx - 108, 40), new PointF(cx + 108, 340), goldH, goldD))
            {
                // Top & bottom crown prongs
                var topProng = new GraphicsPath();
                topProng.AddPolygon(new[] { new PointF(cx - 26, 70), new PointF(cx, 26), new PointF(cx + 26, 70), new PointF(cx + 14, 96), new PointF(cx - 14, 96) });
                FillInkPath(g, topProng, gbr, 6.0f);
                var botProng = new GraphicsPath();
                botProng.AddPolygon(new[] { new PointF(cx - 26, 310), new PointF(cx, 354), new PointF(cx + 26, 310), new PointF(cx + 14, 284), new PointF(cx - 14, 284) });
                FillInkPath(g, botProng, gbr, 6.0f);
                // Side grip clasps (right where Summoner's 2 hands cradle the stone!)
                var lClasp = new GraphicsPath();
                lClasp.AddPolygon(new[] { new PointF(cx - 114, cy - 26), new PointF(cx - 82, cy - 38), new PointF(cx - 72, cy), new PointF(cx - 82, cy + 38), new PointF(cx - 114, cy + 26) });
                FillInkPath(g, lClasp, gbr, 6.0f);
                var rClasp = new GraphicsPath();
                rClasp.AddPolygon(new[] { new PointF(cx + 114, cy - 26), new PointF(cx + 82, cy - 38), new PointF(cx + 72, cy), new PointF(cx + 82, cy + 38), new PointF(cx + 114, cy + 26) });
                FillInkPath(g, rClasp, gbr, 6.0f);
            }

            // Inner glowing cyan etched stone border ring
            using (var rPen = RoundPen(Color.FromArgb(200, 56, 189, 248), 4.0f))
            {
                g.DrawPolygon(rPen, new[] {
                    new PointF(cx, 76), new PointF(cx + 68, 128), new PointF(cx + 72, 252),
                    new PointF(cx, 304), new PointF(cx - 72, 252), new PointF(cx - 68, 128)
                });
            }

            // Multi-faceted Luminous Cyan Crystal Core!
            var cryPts = new[] {
                new PointF(cx, 92),
                new PointF(cx + 56, cy),
                new PointF(cx, 288),
                new PointF(cx - 56, cy)
            };
            using (var core = new GraphicsPath())
            {
                core.AddPolygon(cryPts);
                using (var cbr = new LinearGradientBrush(new PointF(cx - 56, 92), new PointF(cx + 56, 288),
                    Color.FromArgb(255, 224, 242, 254), Color.FromArgb(255, 6, 182, 212)))
                    FillInkPath(g, core, cbr, 6.8f);

                // Upper-left bright specular facet, lower-right deep teal facet
                using (var b1 = new SolidBrush(Color.FromArgb(230, 236, 254, 255)))
                using (var b2 = new SolidBrush(Color.FromArgb(190, 14, 116, 144)))
                using (var f1 = new GraphicsPath())
                using (var f2 = new GraphicsPath())
                {
                    f1.AddPolygon(new[] { cryPts[0], new PointF(cx - 4, cy - 14), cryPts[3] });
                    f2.AddPolygon(new[] { cryPts[1], cryPts[2], new PointF(cx + 6, cy + 18) });
                    g.FillPath(b1, f1);
                    g.FillPath(b2, f2);
                }
                // Inner glowing star heart
                using (var inner = new GraphicsPath())
                {
                    inner.AddPolygon(new[] { new PointF(cx, 134), new PointF(cx + 26, cy), new PointF(cx, 246), new PointF(cx - 26, cy) });
                    using (var ib = new SolidBrush(Color.FromArgb(245, 255, 255, 255))) g.FillPath(ib, inner);
                }
                // Specular sparkles inside crystal
                using (var sp = RoundPen(Color.FromArgb(230, 255, 255, 255), 5.0f))
                    g.DrawLine(sp, cx - 22, cy - 32, cx - 8, cy - 52);
            }

            // Crisp etched rune dashes on slate frame
            using (var rInk = RoundPen(Color.FromArgb(220, 125, 211, 252), 3.6f))
            {
                g.DrawLine(rInk, cx - 48, 108, cx - 32, 92);
                g.DrawLine(rInk, cx + 48, 108, cx + 32, 92);
                g.DrawLine(rInk, cx - 48, 272, cx - 32, 288);
                g.DrawLine(rInk, cx + 48, 272, cx + 32, 288);
            }

            bmp.Save(outPath, ImageFormat.Png);
        }
    }

    private static void DrawSpellbook(string outPath, string kind)
    {
        int W = 420, H = 340;
        using (var bmp = new Bitmap(W, H, PixelFormat.Format32bppArgb))
        using (var g = CreateG(bmp))
        {
            float cx = W * 0.50f;
            float spineY = 232f; // spine base centered cleanly around pivotX=0.50, pivotY=0.64 (y=218)

            // Theme palettes per spellbook
            Color covDark, covMid, covHi, trimDark, trimMid, trimHi, pageBase, pageSh, sigilCol, glowCol;
            bool isNecro = (kind == "necro");
            if (kind == "light")
            {
                covDark = Color.FromArgb(255, 29, 78, 216); covMid = Color.FromArgb(255, 59, 130, 246); covHi = Color.FromArgb(255, 191, 219, 254);
                trimDark = Color.FromArgb(255, 180, 120, 18); trimMid = Color.FromArgb(255, 245, 179, 36); trimHi = Color.FromArgb(255, 254, 240, 138);
                pageBase = Color.FromArgb(255, 255, 251, 235); pageSh = Color.FromArgb(255, 224, 206, 168);
                sigilCol = Color.FromArgb(255, 245, 158, 11); glowCol = Color.FromArgb(145, 253, 224, 71);
            }
            else if (kind == "wave")
            {
                covDark = Color.FromArgb(255, 6, 78, 59); covMid = Color.FromArgb(255, 5, 150, 105); covHi = Color.FromArgb(255, 52, 211, 153);
                trimDark = Color.FromArgb(255, 180, 120, 18); trimMid = Color.FromArgb(255, 245, 179, 36); trimHi = Color.FromArgb(255, 254, 240, 138);
                pageBase = Color.FromArgb(255, 245, 255, 250); pageSh = Color.FromArgb(255, 186, 226, 210);
                sigilCol = Color.FromArgb(255, 20, 184, 166); glowCol = Color.FromArgb(145, 94, 234, 212);
            }
            else if (kind == "orb")
            {
                covDark = Color.FromArgb(255, 59, 7, 100); covMid = Color.FromArgb(255, 126, 34, 206); covHi = Color.FromArgb(255, 192, 132, 252);
                trimDark = Color.FromArgb(255, 180, 120, 18); trimMid = Color.FromArgb(255, 245, 179, 36); trimHi = Color.FromArgb(255, 254, 240, 138);
                pageBase = Color.FromArgb(255, 253, 245, 255); pageSh = Color.FromArgb(255, 216, 194, 228);
                sigilCol = Color.FromArgb(255, 192, 38, 211); glowCol = Color.FromArgb(145, 232, 121, 249);
            }
            else
            {
                // Gothic Necronomicon!
                covDark = Color.FromArgb(255, 18, 14, 26); covMid = Color.FromArgb(255, 52, 22, 68); covHi = Color.FromArgb(255, 104, 52, 132);
                trimDark = Color.FromArgb(255, 71, 85, 105); trimMid = Color.FromArgb(255, 148, 163, 184); trimHi = Color.FromArgb(255, 226, 232, 240);
                pageBase = Color.FromArgb(255, 232, 220, 198); pageSh = Color.FromArgb(255, 168, 148, 132);
                sigilCol = Color.FromArgb(255, 147, 51, 234); glowCol = Color.FromArgb(150, 168, 85, 247);
            }

            // Soft magical halo tightly behind open pages
            DrawSoftGlow(g, cx, 136f, 152f, 96f, glowCol);

            // 1. Thick Ornate Open Leather Covers (left + right swept wings)
            using (var cover = new GraphicsPath())
            {
                // Left cover wing
                cover.AddPolygon(new[] {
                    new PointF(cx - 18, spineY + 14),
                    new PointF(cx - 184, spineY - 38),
                    new PointF(cx - 166, 120),
                    new PointF(cx - 16, 166),
                });
                using (var cbr = new LinearGradientBrush(new PointF(cx - 184, 120), new PointF(cx - 16, spineY + 14), covHi, covDark))
                    FillInkPath(g, cover, cbr, 8.0f);
            }
            using (var coverR = new GraphicsPath())
            {
                coverR.AddPolygon(new[] {
                    new PointF(cx + 18, spineY + 14),
                    new PointF(cx + 184, spineY - 38),
                    new PointF(cx + 166, 120),
                    new PointF(cx + 16, 166),
                });
                using (var cbr = new LinearGradientBrush(new PointF(cx + 16, 120), new PointF(cx + 184, spineY + 14), covDark, covHi))
                    FillInkPath(g, coverR, cbr, 8.0f);
            }

            // Spine base block linking covers
            using (var sp = MakeRoundRect(cx - 28, spineY - 20, 56, 44, 10))
            using (var sbr = new LinearGradientBrush(new PointF(cx - 28, spineY), new PointF(cx + 28, spineY), covDark, covMid))
                FillInkPath(g, sp, sbr, 7.5f);

            // Ornate Gold / Silver Corner Brackets on both covers
            using (var tbr = new LinearGradientBrush(new PointF(cx - 180, 118), new PointF(cx + 180, spineY + 10), trimHi, trimDark))
            {
                var cL1 = new GraphicsPath();
                cL1.AddPolygon(new[] { new PointF(cx - 184, spineY - 38), new PointF(cx - 150, spineY - 50), new PointF(cx - 144, spineY - 26), new PointF(cx - 178, spineY - 12) });
                FillInkPath(g, cL1, tbr, 5.5f);
                var cR1 = new GraphicsPath();
                cR1.AddPolygon(new[] { new PointF(cx + 184, spineY - 38), new PointF(cx + 150, spineY - 50), new PointF(cx + 144, spineY - 26), new PointF(cx + 178, spineY - 12) });
                FillInkPath(g, cR1, tbr, 5.5f);
            }

            // 2. Thick Stacked Page Edge Block (giving rich 3D book thickness!)
            for (int side = -1; side <= 1; side += 2)
            {
                using (var block = new GraphicsPath())
                {
                    block.AddBezier(
                        new PointF(cx + side * 8, spineY - 8),
                        new PointF(cx + side * 66, spineY - 40),
                        new PointF(cx + side * 124, spineY - 46),
                        new PointF(cx + side * 168, spineY - 34)
                    );
                    block.AddLine(cx + side * 168, spineY - 34, cx + side * 160, 128);
                    block.AddLine(cx + side * 160, 128, cx + side * 8, 174);
                    block.CloseFigure();
                    using (var bbr = new LinearGradientBrush(new PointF(cx, 130), new PointF(cx + side * 168, spineY), pageSh, pageBase))
                        FillInkPath(g, block, bbr, 6.0f);
                }
            }

            // 3. Gently Curved Top Parchment Pages (left & right arching outward symmetrically!)
            for (int side = -1; side <= 1; side += 2)
            {
                using (var page = new GraphicsPath())
                {
                    page.AddBezier(
                        new PointF(cx + side * 3, spineY - 22),
                        new PointF(cx + side * 52, spineY - 62),
                        new PointF(cx + side * 114, spineY - 64),
                        new PointF(cx + side * 158, spineY - 48)
                    );
                    page.AddBezier(
                        new PointF(cx + side * 158, spineY - 48),
                        new PointF(cx + side * 150, 138),
                        new PointF(cx + side * 144, 102),
                        new PointF(cx + side * 136, 74)
                    );
                    page.AddBezier(
                        new PointF(cx + side * 136, 74),
                        new PointF(cx + side * 96, 56),
                        new PointF(cx + side * 44, 62),
                        new PointF(cx + side * 3, 108)
                    );
                    page.CloseFigure();

                    using (var pbr = new LinearGradientBrush(new PointF(cx, 100), new PointF(cx + side * 145, 160), pageSh, pageBase))
                        FillInkPath(g, page, pbr, 6.2f);

                    // Illuminated Page Border & Glowing Sigils clipped inside page!
                    g.SetClip(page);
                    // Gutter shadow along center crease
                    using (var gsh = new LinearGradientBrush(new PointF(cx, 120), new PointF(cx + side * 38, 120), Color.FromArgb(135, 92, 68, 52), Color.Transparent))
                        g.FillRectangle(gsh, side < 0 ? cx - 38 : cx, 50, 38, 200);

                    // Fine inked script lines & glowing arcane circle/wave diagram
                    using (var sigP = RoundPen(Color.FromArgb(215, sigilCol.R, sigilCol.G, sigilCol.B), 3.2f))
                    using (var lnP = RoundPen(Color.FromArgb(120, isNecro ? 72 : 120, isNecro ? 40 : 90, isNecro ? 92 : 60), 2.4f))
                    {
                        float px = cx + side * 74f;
                        float py = 122f;
                        if (side < 0)
                        {
                            // Left page: arcane emblem circle / sunburst / wave
                            g.DrawEllipse(sigP, px - 28, py - 24, 56, 48);
                            if (kind == "light")
                            {
                                for (int k = 0; k < 8; k++)
                                {
                                    double a = k * Math.PI / 4;
                                    g.DrawLine(sigP, px + (float)Math.Cos(a) * 10, py + (float)Math.Sin(a) * 10, px + (float)Math.Cos(a) * 26, py + (float)Math.Sin(a) * 22);
                                }
                            }
                            else if (kind == "wave")
                            {
                                g.DrawBezier(sigP, new PointF(px - 22, py + 4), new PointF(px - 8, py - 18), new PointF(px + 8, py + 20), new PointF(px + 22, py - 4));
                            }
                            else if (kind == "orb")
                            {
                                g.DrawPolygon(sigP, new[] { new PointF(px, py - 20), new PointF(px + 20, py + 12), new PointF(px - 20, py + 12) });
                                g.DrawEllipse(sigP, px - 9, py - 6, 18, 18);
                            }
                            else
                            {
                                g.DrawPolygon(sigP, new[] { new PointF(px, py - 22), new PointF(px + 18, py + 14), new PointF(px - 18, py + 14) });
                                g.DrawPolygon(sigP, new[] { new PointF(px, py + 20), new PointF(px + 18, py - 12), new PointF(px - 18, py - 12) });
                            }
                        }
                        else
                        {
                            // Right page: crisp illuminated rune script rows + small sigil seal
                            for (int row = 0; row < 5; row++)
                            {
                                float ry = 94f + row * 15f;
                                g.DrawLine(row == 0 ? sigP : lnP, cx + 28, ry + 6, cx + 120 - (row == 4 ? 26 : 0), ry - 6);
                            }
                            g.DrawEllipse(sigP, cx + 64, 152, 22, 20);
                        }
                    }
                    g.ResetClip();
                    using (var ep = InkPen(6.0f)) g.DrawPath(ep, page);
                }
            }

            // 4. Center Spine Clasp Emblem (Starburst / Gem / Finely Hand-Inked Ivory Skull for Necronomicon!)
            if (isNecro)
            {
                float sx = cx, sy = spineY - 4f;
                using (var skull = new GraphicsPath())
                {
                    skull.AddBezier(new PointF(sx - 20, sy + 6), new PointF(sx - 26, sy - 24), new PointF(sx + 26, sy - 24), new PointF(sx + 20, sy + 6));
                    skull.AddLine(sx + 13, sy + 8, sx + 12, sy + 20);
                    skull.AddLine(sx + 12, sy + 20, sx - 12, sy + 20);
                    skull.AddLine(sx - 12, sy + 20, sx - 13, sy + 8);
                    skull.CloseFigure();
                    using (var sb = new LinearGradientBrush(new PointF(sx - 22, sy - 20), new PointF(sx + 22, sy + 20), Color.FromArgb(255, 248, 250, 252), Color.FromArgb(255, 168, 162, 158)))
                        FillInkPath(g, skull, sb, 5.5f);
                }
                // Hollow eye sockets glowing softly violet + nose triangle + teeth notches
                using (var eb = new SolidBrush(Color.FromArgb(255, 24, 16, 36)))
                using (var gv = new SolidBrush(Color.FromArgb(255, 192, 132, 252)))
                {
                    g.FillEllipse(eb, sx - 13, sy - 9, 10, 11);
                    g.FillEllipse(eb, sx + 3, sy - 9, 10, 11);
                    g.FillEllipse(gv, sx - 10, sy - 5, 4.5f, 4.5f);
                    g.FillEllipse(gv, sx + 6, sy - 5, 4.5f, 4.5f);
                    g.FillPolygon(eb, new[] { new PointF(sx, sy + 1), new PointF(sx + 4, sy + 8), new PointF(sx - 4, sy + 8) });
                    using (var tp = InkPen(2.6f))
                    {
                        g.DrawLine(tp, sx - 5, sy + 14, sx - 5, sy + 20);
                        g.DrawLine(tp, sx, sy + 14, sx, sy + 20);
                        g.DrawLine(tp, sx + 5, sy + 14, sx + 5, sy + 20);
                    }
                }
            }
            else
            {
                using (var gem = new GraphicsPath())
                {
                    gem.AddPolygon(new[] {
                        new PointF(cx, spineY - 26), new PointF(cx + 22, spineY),
                        new PointF(cx, spineY + 22), new PointF(cx - 22, spineY)
                    });
                    using (var tbr = new LinearGradientBrush(new PointF(cx - 22, spineY - 24), new PointF(cx + 22, spineY + 22), trimHi, trimDark))
                        FillInkPath(g, gem, tbr, 6.0f);
                }
                using (var inner = new GraphicsPath())
                {
                    inner.AddPolygon(new[] {
                        new PointF(cx, spineY - 14), new PointF(cx + 12, spineY - 1),
                        new PointF(cx, spineY + 12), new PointF(cx - 12, spineY - 1)
                    });
                    using (var gb = new SolidBrush(sigilCol)) FillInkPath(g, inner, gb, 3.2f);
                }
            }

            // 5. Tiny crisp floating rune sparkle rising closely above center crease (inside bounds!)
            float starX = cx, starY = 54f;
            using (var star = new GraphicsPath())
            {
                star.AddPolygon(new[] {
                    new PointF(starX, starY - 20), new PointF(starX + 6, starY - 5), new PointF(starX + 20, starY),
                    new PointF(starX + 6, starY + 5), new PointF(starX, starY + 20), new PointF(starX - 6, starY + 5),
                    new PointF(starX - 20, starY), new PointF(starX - 6, starY - 5)
                });
                using (var sb = new SolidBrush(Color.FromArgb(245, trimHi.R, trimHi.G, 240)))
                using (var sp = RoundPen(sigilCol, 3.0f))
                {
                    g.FillPath(sb, star);
                    g.DrawPath(sp, star);
                }
            }

            bmp.Save(outPath, ImageFormat.Png);
        }
    }

    private static void DrawLongbow(string outPath)
    {
        // Tall sweeping crimson-red longbow matching user reference Image 1:
        // - Single graceful C-arc crescent silhouette (distinct from compact green S-recurve shortbow!)
        // - Sculpted stepped riser shoulders flanking a tan wood grip with 3 white cloth bandage wraps
        // - Sharp tapered pointed tips with slate-grey nock collars (NO bowstring baked in!)
        // Exact anchor: grip center = (176, 256) -> pivotX = 0.6875, pivotY = 0.50
        // Exact nock collars: (54, 34) & (54, 478) -> tipX = -0.4766*W, halfH = 0.4336*H
        int W = 256, H = 512;
        using (var bmp = new Bitmap(W, H, PixelFormat.Format32bppArgb))
        using (var g = CreateG(bmp))
        {
            float cy = H * 0.50f;
            float gx = 176f;

            Color redDark  = Color.FromArgb(255, 148, 34, 40);
            Color redMid   = Color.FromArgb(255, 218, 72, 74);
            Color redHi    = Color.FromArgb(255, 246, 132, 126);
            Color redPale  = Color.FromArgb(255, 254, 198, 192);
            Color tanDark  = Color.FromArgb(255, 196, 132, 86);
            Color tanMid   = Color.FromArgb(255, 238, 178, 130);
            Color tanHi    = Color.FromArgb(255, 252, 214, 178);
            Color wrapHi   = Color.FromArgb(255, 255, 255, 255);
            Color wrapMid  = Color.FromArgb(255, 232, 236, 242);
            Color wrapSh   = Color.FromArgb(255, 186, 195, 210);
            Color nockDark = Color.FromArgb(255, 82, 92, 106);
            Color nockHi   = Color.FromArgb(255, 176, 186, 198);

            // 1. Draw upper & lower sweeping crimson limbs with sculpted stepped riser shoulders
            for (int side = -1; side <= 1; side += 2)
            {
                Func<float, float> Y = (dy) => cy + side * dy;
                // Outer back edge (from riser base -> bold stepped shoulder -> sweeping C-arc -> sharp tip!)
                var outerPts = new[] {
                    new PointF(gx + 11f, Y(38f)),
                    new PointF(gx + 34f, Y(62f)),
                    new PointF(gx + 26f, Y(94f)),
                    new PointF(gx - 10f, Y(146f)),
                    new PointF(gx - 64f, Y(194f)),
                    new PointF(gx - 118f, Y(222f)),
                    new PointF(20f, Y(240f)),
                };
                // Inner belly edge (from sharp tip -> smooth inner curve -> angled inner riser notch -> grip!)
                var innerPts = new[] {
                    new PointF(20f, Y(240f)),
                    new PointF(gx - 124f, Y(210f)),
                    new PointF(gx - 78f, Y(180f)),
                    new PointF(gx - 32f, Y(134f)),
                    new PointF(gx - 2f, Y(88f)),
                    new PointF(gx + 6f, Y(62f)),
                    new PointF(gx - 11f, Y(38f)),
                };

                using (var limb = new GraphicsPath())
                {
                    limb.AddLine(outerPts[0], outerPts[1]);
                    limb.AddCurve(new[] { outerPts[1], outerPts[2], outerPts[3], outerPts[4], outerPts[5], outerPts[6] }, 0.38f);
                    limb.AddCurve(new[] { innerPts[0], innerPts[1], innerPts[2], innerPts[3], innerPts[4], innerPts[5] }, 0.38f);
                    limb.AddLine(innerPts[5], innerPts[6]);
                    limb.CloseFigure();

                    using (var br = new LinearGradientBrush(new RectangleF(16, side < 0 ? 12 : cy, 200, 246), redHi, redDark, LinearGradientMode.Horizontal))
                    {
                        var cb = new ColorBlend(3);
                        cb.Colors = new[] { redMid, redHi, redDark };
                        cb.Positions = new[] { 0f, 0.55f, 1f };
                        br.InterpolationColors = cb;
                        g.FillPath(br, limb);
                    }

                    // Cel-shaded bright rim along outer arc + deeper crimson inner belly shadow
                    g.SetClip(limb);
                    using (var hiPen = RoundPen(Color.FromArgb(185, redPale.R, redPale.G, redPale.B), 9.5f))
                    {
                        var hPts = new[] {
                            new PointF(outerPts[1].X - 5f, outerPts[1].Y),
                            new PointF(outerPts[2].X - 5f, outerPts[2].Y),
                            new PointF(outerPts[3].X - 5f, outerPts[3].Y),
                            new PointF(outerPts[4].X - 4f, outerPts[4].Y),
                            new PointF(outerPts[5].X - 3f, outerPts[5].Y),
                        };
                        g.DrawCurve(hiPen, hPts, 0.38f);
                    }
                    using (var shPen = RoundPen(Color.FromArgb(190, redDark.R, redDark.G, redDark.B), 10.5f))
                    {
                        var sPts = new[] {
                            new PointF(innerPts[1].X + 3f, innerPts[1].Y),
                            new PointF(innerPts[2].X + 4f, innerPts[2].Y),
                            new PointF(innerPts[3].X + 5f, innerPts[3].Y),
                            new PointF(innerPts[4].X + 5f, innerPts[4].Y),
                            new PointF(innerPts[5].X + 4f, innerPts[5].Y),
                        };
                        g.DrawCurve(shPen, sPts, 0.38f);
                    }
                    // Subtle carved wood grain highlight line along mid-limb
                    using (var grainP = RoundPen(Color.FromArgb(90, 110, 20, 24), 2.2f))
                    {
                        var mPts = new[] {
                            new PointF((outerPts[1].X + innerPts[5].X) * 0.5f, (outerPts[1].Y + innerPts[5].Y) * 0.5f),
                            new PointF((outerPts[2].X + innerPts[4].X) * 0.5f, (outerPts[2].Y + innerPts[4].Y) * 0.5f),
                            new PointF((outerPts[3].X + innerPts[3].X) * 0.5f, (outerPts[3].Y + innerPts[3].Y) * 0.5f),
                            new PointF((outerPts[4].X + innerPts[2].X) * 0.5f, (outerPts[4].Y + innerPts[2].Y) * 0.5f),
                            new PointF((outerPts[5].X + innerPts[1].X) * 0.5f, (outerPts[5].Y + innerPts[1].Y) * 0.5f),
                        };
                        g.DrawCurve(grainP, mPts, 0.38f);
                    }
                    g.ResetClip();

                    using (var p = InkPen(7.5f)) g.DrawPath(p, limb);
                }

                // Slate-grey nock collar ring near each sharp pointed tip (exact string anchor at x=54, y=34 / 478!)
                float nx = 54f, ny = Y(222f);
                var st = g.Save();
                g.TranslateTransform(nx, ny);
                g.RotateTransform(side * 28f);
                using (var collar = MakeRoundRect(-6.5f, -13f, 13f, 26f, 5.5f))
                using (var nbr = new LinearGradientBrush(new PointF(-7, -13), new PointF(7, 13), nockHi, nockDark))
                    FillInkPath(g, collar, nbr, 4.8f);
                g.Restore(st);
            }

            // 2. Warm Tan Wooden Handle Core (centered precisely at gx=176, cy=256!)
            float gw = 26f, gh = 86f;
            using (var handle = MakeRoundRect(gx - gw * 0.5f, cy - gh * 0.5f, gw, gh, 6f))
            using (var tbr = new LinearGradientBrush(new PointF(gx - gw * 0.5f, cy), new PointF(gx + gw * 0.5f, cy), tanDark, tanHi))
            {
                var cb = new ColorBlend(3);
                cb.Colors = new[] { tanDark, tanMid, tanHi };
                cb.Positions = new[] { 0f, 0.55f, 1f };
                tbr.InterpolationColors = cb;
                FillInkPath(g, handle, tbr, 6.5f);
            }

            // 3. Crisp White Cloth Bandage Wraps (Top Cluster, Diagonal Center Wrap, Bottom Cluster — matching Image 1!)
            Action<float, float, float, float> drawWrapBand = (wy, bw, bh, rotDeg) =>
            {
                var st = g.Save();
                g.TranslateTransform(gx, wy);
                g.RotateTransform(rotDeg);
                using (var band = MakeRoundRect(-bw * 0.5f, -bh * 0.5f, bw, bh, bh * 0.42f))
                using (var wbr = new LinearGradientBrush(new PointF(-bw * 0.5f, 0), new PointF(bw * 0.5f, 0), wrapSh, wrapHi))
                {
                    var cb = new ColorBlend(3);
                    cb.Colors = new[] { wrapSh, wrapMid, wrapHi };
                    cb.Positions = new[] { 0f, 0.45f, 1f };
                    wbr.InterpolationColors = cb;
                    FillInkPath(g, band, wbr, 4.6f);
                }
                g.Restore(st);
            };

            // Upper cloth wrap cluster (3 overlapping crisp white folds)
            drawWrapBand(cy - 41f, 38f, 12f, -12f);
            drawWrapBand(cy - 33f, 36f, 11f, 10f);
            drawWrapBand(cy - 26f, 33f, 9.5f, -6f);

            // Center diagonal bandage strips
            drawWrapBand(cy - 4f, 32f, 10.5f, 14f);
            drawWrapBand(cy + 4f, 32f, 10.5f, -12f);

            // Lower cloth wrap cluster (3 overlapping crisp white folds)
            drawWrapBand(cy + 26f, 33f, 9.5f, 6f);
            drawWrapBand(cy + 33f, 36f, 11f, -10f);
            drawWrapBand(cy + 41f, 38f, 12f, 12f);

            bmp.Save(outPath, ImageFormat.Png);
        }
    }

    public static void PaintAll(string outDir)
    {
        DrawLongbow(Path.Combine(outDir, "archer_longbow.png"));
        DrawRecurveBow(Path.Combine(outDir, "archer_shortbow.png"), 256, 440, true);
        DrawCrossbow(Path.Combine(outDir, "archer_crossbow.png"));
        DrawRunestone(Path.Combine(outDir, "summoner_runestone.png"));
        DrawSpellbook(Path.Combine(outDir, "cleric_tome_light.png"), "light");
        DrawSpellbook(Path.Combine(outDir, "cleric_tome_wave.png"), "wave");
        DrawSpellbook(Path.Combine(outDir, "cleric_tome_orb.png"), "orb");
        DrawSpellbook(Path.Combine(outDir, "summoner_necronomicon.png"), "necro");
    }
}
"@

if (-not ([System.Management.Automation.PSTypeName]'WeaponPainterHD').Type) {
  Add-Type -TypeDefinition $cs -ReferencedAssemblies System.Drawing
}

[WeaponPainterHD]::PaintAll($outDir)
Write-Output "[OK] Painted 8 high-detail cel-shaded 2D weapons & spellbooks into $outDir"
