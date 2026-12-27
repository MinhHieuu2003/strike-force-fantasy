using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;

namespace RealmbreakersV15
{
    public static class WindDragonPainter
    {
        private const int W = 640;
        private const int H = 320;
        private static readonly Color Ink = Color.FromArgb(255, 6, 14, 36);
        private static readonly Color RoyalDark = Color.FromArgb(255, 8, 40, 120);
        private static readonly Color RoyalMid = Color.FromArgb(255, 19, 88, 216);
        private static readonly Color RoyalBright = Color.FromArgb(255, 68, 148, 255);
        private static readonly Color RoyalSpec = Color.FromArgb(255, 138, 200, 255);
        private static readonly Color FarBlueDark = Color.FromArgb(255, 6, 26, 82);
        private static readonly Color FarBlueMid = Color.FromArgb(255, 13, 60, 158);
        private static readonly Color IceLight = Color.FromArgb(255, 240, 249, 255);
        private static readonly Color IceMid = Color.FromArgb(255, 184, 224, 255);
        private static readonly Color IceDeep = Color.FromArgb(255, 110, 172, 238);
        private static readonly Color RibBlue = Color.FromArgb(255, 56, 114, 212);
        private static readonly Color ClawColor = Color.FromArgb(255, 222, 240, 255);

        public static void RenderAll(string outDir)
        {
            Directory.CreateDirectory(outDir);
            for (int f = 0; f < 4; f++)
            {
                string path = Path.Combine(outDir, "sky_dragon_" + f + ".png");
                using (var bmp = RenderFrame(f))
                {
                    bmp.Save(path, ImageFormat.Png);
                }
            }
            Console.WriteLine("[WindDragonPainter] Rendered 4 polished frames (640x320 RGBA) to " + outDir);
        }

        private static Bitmap RenderFrame(int frame)
        {
            var bmp = new Bitmap(W, H, PixelFormat.Format32bppArgb);
            using (var g = Graphics.FromImage(bmp))
            {
                g.SmoothingMode = SmoothingMode.HighQuality;
                g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                g.CompositingQuality = CompositingQuality.HighQuality;
                g.Clear(Color.Transparent);

                // Smooth 4-frame flap cycle:
                // 0 = high arched upstroke (matches Wind Dragon reference!)
                // 1 = sweeping soaring glide
                // 2 = deep downstroke
                // 3 = rising recovery stroke
                float[] wingRaise = { 1.00f, 0.30f, -0.70f, 0.45f };
                float[] tailWave  = { -18f,   2f,    16f,   -6f };
                float[] bodyBob   = { -1.5f,  0.5f,   2.0f, -0.5f };
                float[] legTuck   = { 0f,     4f,     7f,    2f };

                float wR = wingRaise[frame];
                float tW = tailWave[frame];
                float bY = bodyBob[frame];
                float lT = legTuck[frame];

                // 1. Far wing (behind neck/torso, darker royal sapphire)
                DrawWing(g, true, wR * 0.90f + 0.12f, 384f, 173f + bY, 201 + frame);

                // 2. Far legs (tucked behind)
                DrawBackLeg(g, 252f, 198f + bY, true, lT + 3f);
                DrawFrontLeg(g, 394f, 196f + bY, true, lT + 3f);

                // 3. Far horn behind skull
                DrawCurvedHorn(g, 514f, 146f + bY, -14f, -20f, -26f, -34f, true);

                // 4. Tail + Torso + Neck + clean seamless segmented underbelly + dorsal spikes
                DrawTailAndBody(g, tW, bY);

                // 5. Sleek hooked-beak Wind Dragon head facing +X
                DrawHead(g, 526f, 158f + bY);

                // 6. Near horn
                DrawCurvedHorn(g, 510f, 149f + bY, -18f, -14f, -34f, -28f, false);

                // 7. Near muscular agile legs (3 curved talons each)
                DrawBackLeg(g, 232f, 196f + bY, false, lT);
                DrawFrontLeg(g, 372f, 195f + bY, false, lT);

                // 8. Near hero wing (cobalt-blue outer + luminous ice-blue inner lower wing panel!)
                DrawWing(g, false, wR, 366f, 178f + bY, 101 + frame);

                // 9. Subtle trailing tail-slipstream wisps (never crossing wing!)
                DrawTrailingSlipstream(g, frame, bY, tW);
            }
            return bmp;
        }

        private static void DrawTailAndBody(Graphics g, float tailWave, float bY)
        {
            PointF tailTip = new PointF(76f, 184f + tailWave + bY * 0.5f);

            // Clean forward top spline (left tailTip -> hip -> flat dorsal ride plane Y=172 -> neck -> skull)
            PointF[] topFwd = {
                tailTip,
                new PointF(126f, 206f + bY + tailWave * 0.45f),
                new PointF(190f, 191f + bY + tailWave * 0.16f),
                new PointF(250f, 175f + bY),
                new PointF(306f, 172f + bY), // Rideable back plane Y=172!
                new PointF(366f, 172f + bY), // Rideable back plane Y=172!
                new PointF(426f, 168f + bY),
                new PointF(476f, 156f + bY),
                new PointF(518f, 146f + bY)
            };

            // Clean reverse bottom spline (jaw -> throat -> chest -> belly -> underside tail -> tailTip)
            PointF[] botRev = {
                new PointF(526f, 171f + bY),
                new PointF(488f, 182f + bY),
                new PointF(434f, 198f + bY),
                new PointF(378f, 214f + bY),
                new PointF(314f, 216f + bY),
                new PointF(252f, 209f + bY),
                new PointF(192f, 213f + bY + tailWave * 0.15f),
                new PointF(126f, 216f + bY + tailWave * 0.45f),
                tailTip
            };

            // Clean belly divider spline going forward (tailTip -> belly midline -> lower jaw)
            PointF[] bellyTopFwd = {
                tailTip,
                new PointF(126f, 211f + bY + tailWave * 0.45f),
                new PointF(192f, 206f + bY + tailWave * 0.15f),
                new PointF(254f, 198f + bY),
                new PointF(314f, 202f + bY),
                new PointF(380f, 199f + bY),
                new PointF(434f, 186f + bY),
                new PointF(488f, 173f + bY),
                new PointF(526f, 164f + bY)
            };

            using (var bodyPath = new GraphicsPath())
            {
                bodyPath.AddCurve(topFwd, 0.30f);
                bodyPath.AddLine(topFwd[topFwd.Length - 1], botRev[0]);
                bodyPath.AddCurve(botRev, 0.30f);
                bodyPath.CloseFigure();

                using (var br = new LinearGradientBrush(new PointF(0, 140 + bY), new PointF(0, 222 + bY), RoyalBright, RoyalDark))
                {
                    var cb = new ColorBlend(3);
                    cb.Colors = new[] { RoyalBright, RoyalMid, RoyalDark };
                    cb.Positions = new[] { 0.0f, 0.46f, 1.0f };
                    br.InterpolationColors = cb;
                    g.FillPath(br, bodyPath);
                }

                // Clip cleanly inside torso for dorsal sheen, subtle stippling, and continuous segmented underbelly!
                var st = g.Save();
                g.SetClip(bodyPath, CombineMode.Intersect);
                {
                    using (var hiPen = new Pen(Color.FromArgb(130, 145, 206, 255), 7f) { LineJoin = LineJoin.Round })
                        g.DrawCurve(hiPen, topFwd, 0.30f);

                    // Subtle organic scale stippling dots
                    var rng = new Random(77);
                    using (var scDark = new SolidBrush(Color.FromArgb(52, 6, 24, 88)))
                    using (var scLight = new SolidBrush(Color.FromArgb(44, 130, 194, 255)))
                    {
                        for (int i = 0; i < 130; i++)
                        {
                            float sx = 120f + (float)rng.NextDouble() * 392f;
                            float sy = 152f + bY + (float)rng.NextDouble() * 52f;
                            float sr = 1.6f + (float)rng.NextDouble() * 2.5f;
                            g.FillEllipse((i & 1) == 0 ? scDark : scLight, sx, sy, sr * 1.4f, sr);
                        }
                    }

                    // Continuous ice-blue segmented underbelly scute band (ZERO crossover artifacts!)
                    using (var bellyPath = new GraphicsPath())
                    {
                        bellyPath.AddCurve(bellyTopFwd, 0.30f);
                        bellyPath.AddLine(bellyTopFwd[bellyTopFwd.Length - 1], botRev[0]);
                        bellyPath.AddCurve(botRev, 0.30f);
                        bellyPath.CloseFigure();

                        using (var bBr = new LinearGradientBrush(new PointF(0, 164 + bY), new PointF(0, 222 + bY), IceLight, IceDeep))
                            g.FillPath(bBr, bellyPath);

                        using (var sepPen = new Pen(RibBlue, 1.5f))
                        {
                            for (int i = 1; i <= 24; i++)
                            {
                                float sx = 104f + (i / 25f) * 412f;
                                float yTop = LerpPolyY(bellyTopFwd, sx);
                                float yBot = LerpPolyY(botRev, sx);
                                if (yBot - yTop < 2.2f) continue;
                                g.DrawBezier(sepPen,
                                    sx + 1f, yTop,
                                    sx - 3f, yTop + (yBot - yTop) * 0.45f,
                                    sx - 1f, yTop + (yBot - yTop) * 0.8f,
                                    sx + 3f, yBot);
                            }
                        }
                        using (var bEdge = new Pen(Ink, 1.6f))
                            g.DrawCurve(bEdge, bellyTopFwd, 0.30f);
                    }
                }
                g.Restore(st);

                using (var outPen = new Pen(Ink, 2.7f) { LineJoin = LineJoin.Round, StartCap = LineCap.Round, EndCap = LineCap.Round })
                    g.DrawPath(outPen, bodyPath);
            }

            // Sharp swept-back dorsal spikes along neck & tail (clean smooth saddle plane X=275..390!)
            DrawDorsalSpike(g, 495f, 152f + bY, -10f, -12f, 8f);
            DrawDorsalSpike(g, 469f, 158f + bY, -11f, -13f, 8f);
            DrawDorsalSpike(g, 443f, 164f + bY, -10f, -12f, 8f);
            DrawDorsalSpike(g, 416f, 169f + bY, -9f, -10f, 7f);

            DrawDorsalSpike(g, 266f, 173f + bY, -8f, -10f, 7f);
            DrawDorsalSpike(g, 240f, 177f + bY, -10f, -12f, 8f);
            DrawDorsalSpike(g, 212f, 184f + bY + tailWave * 0.08f, -11f, -13f, 8f);
            DrawDorsalSpike(g, 182f, 193f + bY + tailWave * 0.19f, -11f, -12f, 7f);
            DrawDorsalSpike(g, 152f, 201f + bY + tailWave * 0.34f, -10f, -11f, 6f);
            DrawDorsalSpike(g, 122f, 206f + bY + tailWave * 0.45f, -10f, -10f, 5.5f);

            // Sharp triangular arrowhead tail spade!
            DrawTailArrow(g, tailTip.X, tailTip.Y, -0.52f - tailWave * 0.015f);
        }

        private static void DrawDorsalSpike(Graphics g, float bx, float by, float tipDx, float tipDy, float baseW)
        {
            PointF[] pts = {
                new PointF(bx - baseW * 0.5f, by + 2.5f),
                new PointF(bx + tipDx, by + tipDy),
                new PointF(bx + baseW * 0.5f, by + 1.5f)
            };
            using (var br = new LinearGradientBrush(pts[1], pts[2], RoyalBright, RoyalDark))
            using (var p = new Pen(Ink, 1.9f) { LineJoin = LineJoin.Round })
            {
                g.FillPolygon(br, pts);
                g.DrawPolygon(p, pts);
            }
        }

        private static void DrawTailArrow(Graphics g, float x, float y, float ang)
        {
            var st = g.Save();
            g.TranslateTransform(x, y);
            g.RotateTransform(ang * 180f / (float)Math.PI);
            // Sleek swept barbed dragon tail arrowhead!
            PointF[] spade = {
                new PointF(3f, 0f),
                new PointF(-12f, -13f),
                new PointF(-8f, -4f),
                new PointF(-30f, 0f),
                new PointF(-8f, 4f),
                new PointF(-12f, 13f)
            };
            using (var br = new LinearGradientBrush(new PointF(-30, 0), new PointF(4, 0), RoyalBright, RoyalDark))
            using (var p = new Pen(Ink, 2.2f) { LineJoin = LineJoin.Round })
            {
                g.FillPolygon(br, spade);
                g.DrawPolygon(p, spade);
                using (var hi = new Pen(RoyalSpec, 1.3f))
                    g.DrawLine(hi, -24f, 0f, -6f, -6f);
            }
            g.Restore(st);
        }

        private static void DrawHead(Graphics g, float hx, float hy)
        {
            PointF[] skull = {
                new PointF(hx - 18f, hy - 12f),
                new PointF(hx - 2f,  hy - 19f),
                new PointF(hx + 20f, hy - 13f),
                new PointF(hx + 40f, hy - 4f),
                new PointF(hx + 54f, hy + 5f),
                new PointF(hx + 47f, hy + 14f),
                new PointF(hx + 34f, hy + 9f),
                new PointF(hx + 15f, hy + 14f),
                new PointF(hx - 10f, hy + 16f),
                new PointF(hx - 24f, hy + 5f)
            };
            using (var path = new GraphicsPath())
            {
                path.AddClosedCurve(skull, 0.24f);
                using (var br = new LinearGradientBrush(new PointF(hx, hy - 20), new PointF(hx, hy + 16), RoyalBright, RoyalDark))
                    g.FillPath(br, path);

                var st = g.Save();
                g.SetClip(path, CombineMode.Intersect);
                {
                    PointF[] jaw = {
                        new PointF(hx - 24f, hy + 9f),
                        new PointF(hx + 12f, hy + 6f),
                        new PointF(hx + 44f, hy + 8f),
                        new PointF(hx + 42f, hy + 22f),
                        new PointF(hx - 22f, hy + 22f)
                    };
                    using (var jBr = new SolidBrush(IceMid))
                        g.FillPolygon(jBr, jaw);
                    using (var mouthPen = new Pen(Ink, 1.8f))
                        g.DrawLines(mouthPen, new[] { new PointF(hx + 4f, hy + 7f), new PointF(hx + 26f, hy + 6f), new PointF(hx + 45f, hy + 10f) });
                    using (var nBr = new SolidBrush(Ink))
                        g.FillEllipse(nBr, hx + 33f, hy - 2f, 4.5f, 2.4f);
                }
                g.Restore(st);

                using (var outPen = new Pen(Ink, 2.4f) { LineJoin = LineJoin.Round })
                    g.DrawPath(outPen, path);
            }

            DrawDorsalSpike(g, hx - 16f, hy + 5f, -15f, 9f, 7f);
            DrawDorsalSpike(g, hx - 10f, hy + 11f, -12f, 9f, 6f);

            PointF[] eye = {
                new PointF(hx + 2f, hy - 5f),
                new PointF(hx + 10f, hy - 9f),
                new PointF(hx + 19f, hy - 4f),
                new PointF(hx + 10f, hy - 1f)
            };
            using (var wBr = new SolidBrush(Color.White))
            using (var ePen = new Pen(Ink, 1.7f) { LineJoin = LineJoin.Round })
            {
                g.FillPolygon(wBr, eye);
                g.DrawPolygon(ePen, eye);
            }
            using (var pBr = new SolidBrush(Ink)) g.FillEllipse(pBr, hx + 10.5f, hy - 7.5f, 3.8f, 5.0f);
            using (var gBr = new SolidBrush(Color.White)) g.FillEllipse(gBr, hx + 12.2f, hy - 6.8f, 1.4f, 1.4f);
            using (var bPen = new Pen(Ink, 2.5f) { StartCap = LineCap.Round, EndCap = LineCap.Round })
                g.DrawLine(bPen, hx - 1f, hy - 7f, hx + 19f, hy - 9f);
        }

        private static void DrawCurvedHorn(Graphics g, float x, float y, float c1x, float c1y, float tx, float ty, bool isFar)
        {
            using (var path = new GraphicsPath())
            {
                path.AddBezier(x + 4f, y + 3f, x + c1x + 5f, y + c1y + 1f, x + tx * 0.7f + 3f, y + ty * 0.7f, x + tx, y + ty);
                path.AddBezier(x + tx, y + ty, x + tx * 0.7f - 2f, y + ty * 0.7f + 3f, x + c1x - 3f, y + c1y + 6f, x - 5f, y + 4f);
                path.CloseFigure();
                Color c1 = isFar ? FarBlueMid : RoyalBright;
                Color c2 = isFar ? FarBlueDark : RoyalDark;
                using (var br = new LinearGradientBrush(new PointF(x + tx, y + ty), new PointF(x, y), c1, c2))
                using (var p = new Pen(Ink, 2.0f) { LineJoin = LineJoin.Round })
                {
                    g.FillPath(br, path);
                    g.DrawPath(p, path);
                }
            }
        }

        private static void DrawBackLeg(Graphics g, float hx, float hy, bool isFar, float tuck)
        {
            float ox = isFar ? 14f : 0f;
            float oy = isFar ? 4f : 0f;
            // Smooth swept muscular dragon thigh + hock + foot
            PointF[] leg = {
                new PointF(hx + ox - 4f, hy + oy - 12f),
                new PointF(hx + ox + 17f, hy + oy - 4f),
                new PointF(hx + ox + 13f, hy + oy + 18f + tuck * 0.3f),
                new PointF(hx + ox + 2f, hy + oy + 29f + tuck * 0.3f),
                new PointF(hx + ox - 16f, hy + oy + 36f + tuck * 0.2f),
                new PointF(hx + ox - 25f, hy + oy + 28f + tuck * 0.2f),
                new PointF(hx + ox - 6f, hy + oy + 16f + tuck * 0.2f),
                new PointF(hx + ox - 17f, hy + oy + 4f)
            };
            DrawOrganicLeg(g, leg, hx + ox - 23f, hy + oy + 32f + tuck * 0.2f, isFar, false);
        }

        private static void DrawFrontLeg(Graphics g, float sx, float sy, bool isFar, float tuck)
        {
            float ox = isFar ? 16f : 0f;
            float oy = isFar ? 5f : 0f;
            PointF[] leg = {
                new PointF(sx + ox - 8f, sy + oy - 10f),
                new PointF(sx + ox + 14f, sy + oy - 4f),
                new PointF(sx + ox + 7f, sy + oy + 20f + tuck * 0.2f),
                new PointF(sx + ox + 24f, sy + oy + 32f + tuck * 0.25f),
                new PointF(sx + ox + 18f, sy + oy + 40f + tuck * 0.25f),
                new PointF(sx + ox - 5f, sy + oy + 28f + tuck * 0.2f),
                new PointF(sx + ox - 13f, sy + oy + 6f)
            };
            DrawOrganicLeg(g, leg, sx + ox + 21f, sy + oy + 36f + tuck * 0.25f, isFar, true);
        }

        private static void DrawOrganicLeg(Graphics g, PointF[] poly, float footX, float footY, bool isFar, bool faceRight)
        {
            Color cTop = isFar ? FarBlueMid : RoyalBright;
            Color cBot = isFar ? FarBlueDark : RoyalDark;
            using (var path = new GraphicsPath())
            {
                path.AddClosedCurve(poly, 0.36f);
                using (var br = new LinearGradientBrush(new PointF(footX, footY - 40), new PointF(footX, footY + 6), cTop, cBot))
                using (var p = new Pen(Ink, 2.2f) { LineJoin = LineJoin.Round })
                {
                    g.FillPath(br, path);
                    g.DrawPath(p, path);
                }
            }
            float dir = faceRight ? 1f : -1f;
            using (var cBr = new SolidBrush(isFar ? IceDeep : ClawColor))
            using (var cPen = new Pen(Ink, 1.5f) { LineJoin = LineJoin.Round })
            {
                for (int t = -1; t <= 1; t++)
                {
                    float tx = footX + t * 5f;
                    float ty = footY + (t == 0 ? 1.5f : -1f);
                    PointF[] talon = {
                        new PointF(tx - 2.5f * dir, ty - 2f),
                        new PointF(tx + 9f * dir, ty + 4f + t * 1.5f),
                        new PointF(tx + 1.5f * dir, ty + 3f)
                    };
                    g.FillPolygon(cBr, talon);
                    g.DrawPolygon(cPen, talon);
                }
            }
        }

        private static void DrawWing(Graphics g, bool isFar, float raise, float baseX, float baseY, int seed)
        {
            float hSpan = isFar ? 128f : 148f;
            float farShiftX = isFar ? 44f : 0f;

            PointF shoulder = new PointF(baseX + farShiftX * 0.25f, baseY);
            PointF flankAnchor = new PointF(baseX - (isFar ? 46f : 74f) + farShiftX * 0.2f, baseY + 6f);

            PointF elbow = new PointF(
                baseX + (isFar ? 12f : -28f) + farShiftX * 0.55f,
                baseY - hSpan * (0.48f * raise + 0.08f)
            );
            PointF wrist = new PointF(
                baseX + (isFar ? 66f : 16f) + farShiftX * 0.72f,
                baseY - hSpan * (0.86f * raise + 0.14f)
            );

            PointF tip1, tip2, tip3;
            if (isFar)
            {
                tip1 = new PointF(wrist.X + 76f, baseY - hSpan * (0.80f * raise + 0.08f));
                tip2 = new PointF(wrist.X + 32f, baseY - hSpan * (0.38f * raise - 0.08f));
                tip3 = new PointF(baseX - 24f,   baseY - hSpan * (0.12f * raise - 0.16f));
            }
            else
            {
                tip1 = new PointF(baseX - 222f, baseY - hSpan * (0.76f * raise + 0.08f));
                tip2 = new PointF(baseX - 252f, baseY - hSpan * (0.28f * raise - 0.08f));
                tip3 = new PointF(baseX - 198f, baseY - hSpan * (0.04f * raise - 0.16f));
            }

            PointF sc12 = Mid(tip1, tip2, isFar ? -18f : 26f, 12f * (raise >= 0 ? 1f : -0.6f));
            PointF sc23 = Mid(tip2, tip3, isFar ? -16f : 28f, 10f * (raise >= 0 ? 1f : -0.6f));
            PointF sc3F = Mid(tip3, flankAnchor, isFar ? -8f : 22f, -14f * (raise >= 0 ? 1f : -0.7f));

            using (var memPath = new GraphicsPath())
            {
                memPath.AddBezier(shoulder,
                    new PointF(shoulder.X + (elbow.X - shoulder.X) * 0.6f, shoulder.Y + (elbow.Y - shoulder.Y) * 0.6f),
                    new PointF(elbow.X + (wrist.X - elbow.X) * 0.3f, elbow.Y + (wrist.Y - elbow.Y) * 0.3f),
                    wrist);
                PointF leadCtrl = new PointF((wrist.X + tip1.X) * 0.52f, Math.Min(wrist.Y, tip1.Y) - (raise >= 0 ? 28f : -8f));
                memPath.AddBezier(wrist, leadCtrl, leadCtrl, tip1);
                memPath.AddBezier(tip1, sc12, sc12, tip2);
                memPath.AddBezier(tip2, sc23, sc23, tip3);
                memPath.AddBezier(tip3, sc3F, sc3F, flankAnchor);
                memPath.CloseFigure();

                Color outerHi = isFar ? Color.FromArgb(245, 22, 86, 204) : Color.FromArgb(250, 46, 126, 255);
                Color outerMid = isFar ? Color.FromArgb(245, 11, 52, 148) : Color.FromArgb(250, 17, 82, 212);
                Color outerLo = isFar ? Color.FromArgb(245, 5, 26, 86) : Color.FromArgb(250, 8, 42, 130);
                RectangleF b = memPath.GetBounds();
                if (b.Height < 10) b.Height = 10;
                using (var br = new LinearGradientBrush(b, outerHi, outerLo, LinearGradientMode.Vertical))
                {
                    var cb = new ColorBlend(3);
                    cb.Colors = new[] { outerHi, outerMid, outerLo };
                    cb.Positions = new[] { 0f, 0.5f, 1f };
                    br.InterpolationColors = cb;
                    g.FillPath(br, memPath);
                }

                // Luminous ICE-BLUE inner lower wing panel (exact signature look of Wind Dragon!)
                var st = g.Save();
                g.SetClip(memPath, CombineMode.Intersect);
                {
                    using (var ipPath = new GraphicsPath())
                    {
                        ipPath.AddLine(shoulder, wrist);
                        ipPath.AddLine(wrist, tip3);
                        ipPath.AddBezier(tip3, sc3F, sc3F, flankAnchor);
                        ipPath.CloseFigure();

                        using (var pgb = new PathGradientBrush(ipPath))
                        {
                            pgb.CenterPoint = new PointF(
                                shoulder.X * 0.35f + wrist.X * 0.25f + flankAnchor.X * 0.40f,
                                shoulder.Y * 0.35f + wrist.Y * 0.25f + flankAnchor.Y * 0.40f
                            );
                            pgb.CenterColor = isFar
                                ? Color.FromArgb(220, 172, 218, 255)
                                : Color.FromArgb(248, 228, 246, 255);
                            pgb.SurroundColors = new[] {
                                isFar ? Color.FromArgb(145, 72, 146, 232) : Color.FromArgb(175, 118, 184, 252)
                            };
                            g.FillPath(pgb, ipPath);
                        }
                    }

                    // Fine painted directional membrane striations
                    var rng = new Random(seed);
                    using (var sLight = new Pen(Color.FromArgb(32, 198, 232, 255), 1.3f))
                    using (var sDark = new Pen(Color.FromArgb(36, 4, 20, 72), 1.3f))
                    {
                        for (int i = 0; i < 40; i++)
                        {
                            float t = i / 39f;
                            PointF target = i < 20
                                ? LerpPt(tip1, tip2, t * 2f)
                                : LerpPt(tip2, flankAnchor, (t - 0.5f) * 2f);
                            PointF jitter = new PointF(target.X + (float)(rng.NextDouble() * 12 - 6), target.Y + (float)(rng.NextDouble() * 12 - 6));
                            g.DrawLine((i % 3 == 0) ? sLight : sDark, wrist, jitter);
                        }
                    }
                }
                g.Restore(st);

                using (var mPen = new Pen(Ink, isFar ? 2.1f : 2.6f) { LineJoin = LineJoin.Round })
                    g.DrawPath(mPen, memPath);
            }

            // Radiating finger ribs
            DrawWingRib(g, wrist, tip1, isFar ? 3.0f : 4.2f, isFar);
            DrawWingRib(g, wrist, tip2, isFar ? 2.6f : 3.8f, isFar);
            DrawWingRib(g, wrist, tip3, isFar ? 2.4f : 3.4f, isFar);

            // Smooth curved wing-arm bone
            Color armFill = isFar ? FarBlueMid : IceMid;
            using (var armInk = new Pen(Ink, isFar ? 8.2f : 10.6f) { StartCap = LineCap.Round, EndCap = LineCap.Round, LineJoin = LineJoin.Round })
            using (var armCol = new Pen(armFill, isFar ? 4.6f : 6.4f) { StartCap = LineCap.Round, EndCap = LineCap.Round, LineJoin = LineJoin.Round })
            using (var armHi = new Pen(isFar ? Color.FromArgb(140, 140, 198, 255) : IceLight, isFar ? 1.6f : 2.4f) { StartCap = LineCap.Round, EndCap = LineCap.Round })
            {
                PointF[] arm = { shoulder, elbow, wrist };
                g.DrawLines(armInk, arm);
                g.DrawLines(armCol, arm);
                g.DrawLines(armHi, arm);
            }

            // Curved hooked thumb-claw (no boxy triangle!)
            float sgn = (raise >= 0 ? 1f : -1f);
            using (var clawPath = new GraphicsPath())
            {
                clawPath.AddBezier(wrist.X - 3f, wrist.Y - 1f, wrist.X + 7f, wrist.Y - 9f * sgn, wrist.X + 16f, wrist.Y - 7f * sgn, wrist.X + 19f, wrist.Y + 4f * sgn);
                clawPath.AddBezier(wrist.X + 19f, wrist.Y + 4f * sgn, wrist.X + 11f, wrist.Y - 1f * sgn, wrist.X + 6f, wrist.Y + 2f * sgn, wrist.X + 2f, wrist.Y + 3f);
                clawPath.CloseFigure();
                using (var cBr = new SolidBrush(isFar ? IceDeep : ClawColor))
                using (var cPen = new Pen(Ink, 1.7f) { LineJoin = LineJoin.Round })
                {
                    g.FillPath(cBr, clawPath);
                    g.DrawPath(cPen, clawPath);
                }
            }
        }

        private static void DrawWingRib(Graphics g, PointF a, PointF b, float w, bool isFar)
        {
            using (var inkPen = new Pen(Ink, w + 2.2f) { StartCap = LineCap.Round, EndCap = LineCap.Round })
            using (var colPen = new Pen(isFar ? FarBlueMid : RoyalBright, w) { StartCap = LineCap.Round, EndCap = LineCap.Round })
            {
                g.DrawLine(inkPen, a, b);
                g.DrawLine(colPen, a, b);
            }
        }

        private static void DrawTrailingSlipstream(Graphics g, int frame, float bY, float tW)
        {
            float shift = frame * 14f;
            using (var p1 = new Pen(Color.FromArgb(95, 196, 238, 255), 1.9f) { StartCap = LineCap.Round, EndCap = LineCap.Round })
            {
                g.DrawArc(p1, 24f + shift * 0.35f, 180f + bY + tW * 0.4f, 68f, 14f, 185f, 150f);
                g.DrawArc(p1, 90f - shift * 0.25f, 212f + bY, 72f, 12f, 10f, 125f);
            }
        }

        private static PointF Mid(PointF a, PointF b, float dx, float dy)
        {
            return new PointF((a.X + b.X) * 0.5f + dx, (a.Y + b.Y) * 0.5f + dy);
        }

        private static PointF LerpPt(PointF a, PointF b, float t)
        {
            t = Math.Max(0f, Math.Min(1f, t));
            return new PointF(a.X + (b.X - a.X) * t, a.Y + (b.Y - a.Y) * t);
        }

        private static float LerpPolyY(PointF[] pts, float x)
        {
            for (int i = 0; i < pts.Length - 1; i++)
            {
                float x0 = pts[i].X, x1 = pts[i + 1].X;
                if ((x >= x0 && x <= x1) || (x >= x1 && x <= x0))
                {
                    float d = x1 - x0;
                    if (Math.Abs(d) < 0.01f) return pts[i].Y;
                    float t = (x - x0) / d;
                    return pts[i].Y + (pts[i + 1].Y - pts[i].Y) * t;
                }
            }
            return pts[pts.Length - 1].Y;
        }
    }
}
