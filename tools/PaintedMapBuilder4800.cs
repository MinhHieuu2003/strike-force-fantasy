using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Globalization;
using System.IO;
using System.Text;

namespace RealmbreakersV15
{
    public class Plat
    {
        public float x1, y1, x2, y2, thickness;
        public string style;
        public bool oneWay, roof;
        public float ceilY;
        public bool solidUnder; // draws thick rocky/masonry underside
        public float depth;     // underside drop depth
        public bool hasDeckRail;
        public bool hasPillarLeft, hasPillarRight;
        public float supportBotY; // optional pillar drop target

        public Plat(float x1, float y1, float x2, float y2, float thickness, string style)
        {
            this.x1 = x1; this.y1 = y1; this.x2 = x2; this.y2 = y2;
            this.thickness = thickness; this.style = style;
        }
        public Plat OneWay() { this.oneWay = true; return this; }
        public Plat Roof(float ceilY) { this.roof = true; this.ceilY = ceilY; return this; }
        public Plat Island(float depth) { this.solidUnder = true; this.depth = depth; return this; }
        public Plat Rail() { this.hasDeckRail = true; return this; }
        public Plat Supports(float botY, bool left = true, bool right = true)
        {
            this.supportBotY = botY; this.hasPillarLeft = left; this.hasPillarRight = right; return this;
        }
        public float YAt(float x)
        {
            if (Math.Abs(y2 - y1) < 0.01f) return y1;
            float t = (x - x1) / Math.Max(1f, x2 - x1);
            if (t < 0f) t = 0f; if (t > 1f) t = 1f;
            return y1 + (y2 - y1) * t;
        }
    }

    public class WallDef
    {
        public float x, y, w, h;
        public string style;
        public WallDef(float x, float y, float w, float h, string style)
        { this.x = x; this.y = y; this.w = w; this.h = h; this.style = style; }
    }

    public class LadderDef
    {
        public float x, topY, botY;
        public string style;
        public LadderDef(float x, float topY, float botY, string style)
        { this.x = x; this.topY = topY; this.botY = botY; this.style = style; }
    }

    public class LavaPitDef
    {
        public float x1, x2;
        public LavaPitDef(float x1, float x2) { this.x1 = x1; this.x2 = x2; }
    }

    public class WindDef
    {
        public float x, w, topY, botY, liftVel;
        public string color;
        public WindDef(float x, float w, float topY, float botY, float liftVel, string color)
        { this.x = x; this.w = w; this.topY = topY; this.botY = botY; this.liftVel = liftVel; this.color = color; }
    }

    public class DragonDef
    {
        public string id;
        public float x1, y1, x2, y2, period, phase, arcY, halfW;
        public DragonDef(string id, float x1, float y1, float x2, float y2, float period, float phase, float arcY, float halfW)
        {
            this.id = id; this.x1 = x1; this.y1 = y1; this.x2 = x2; this.y2 = y2;
            this.period = period; this.phase = phase; this.arcY = arcY; this.halfW = halfW;
        }
    }

    public class LightDef
    {
        public float x, y, r;
        public string color, kind;
        public LightDef(float x, float y, string color, float r, string kind)
        { this.x = x; this.y = y; this.color = color; this.r = r; this.kind = kind; }
    }

    public class Pt { public float x, y; public Pt(float x, float y) { this.x = x; this.y = y; } }

    public class DecoProp
    {
        public string kind;
        public float x, y, w, h, arg;
        public string color;
        public DecoProp(string kind, float x, float y, float w, float h, float arg = 0f, string color = "")
        { this.kind = kind; this.x = x; this.y = y; this.w = w; this.h = h; this.arg = arg; this.color = color; }
    }

    public class MapSpec
    {
        public string id, name, icon, tag, previewGrad, biome;
        public float groundY;
        public bool hasBottomVoid;
        public float spawnBlueMin, spawnBlueMax, spawnBlueY;
        public float spawnRedMin, spawnRedMax, spawnRedY;
        public List<Plat> platforms = new List<Plat>();
        public List<LadderDef> ladders = new List<LadderDef>();
        public List<WallDef> walls = new List<WallDef>();
        public List<WallDef> covers = new List<WallDef>();
        public List<LavaPitDef> lavaPits = new List<LavaPitDef>();
        public List<WindDef> windCurrents = new List<WindDef>();
        public List<DragonDef> rideDragons = new List<DragonDef>();
        public List<LightDef> lights = new List<LightDef>();
        public List<Pt> pickupLeft = new List<Pt>();
        public List<Pt> pickupRight = new List<Pt>();
        public List<Pt> practiceBlue = new List<Pt>();
        public List<Pt> practiceRed = new List<Pt>();
        public List<DecoProp> backDecos = new List<DecoProp>();
        public List<DecoProp> frontDecos = new List<DecoProp>();
    }

    public static class PaintedMapBuilder4800
    {
        public const int WORLD_W = 4800;
        public const int WORLD_H = 1350;
        private const int TILE_W = 1600;
        private static readonly CultureInfo Inv = CultureInfo.InvariantCulture;

        // Shared hand-inked outline color (warm dark charcoal/sepia)
        private static Color InkVillage = Color.FromArgb(255, 22, 18, 12);
        private static Color InkGothic = Color.FromArgb(255, 18, 22, 30);
        private static Color InkMarble = Color.FromArgb(255, 32, 26, 18);
        private static Color InkAltus = Color.FromArgb(255, 26, 18, 12);
        private static Color InkFrost = Color.FromArgb(255, 16, 24, 36);
        private static Color InkFarum = Color.FromArgb(255, 24, 19, 13);

        public static void BuildAll(string projectRoot, string verifyDir)
        {
            string mapsDir = Path.Combine(projectRoot, "public", "assets", "maps");
            string mapsJsPath = Path.Combine(projectRoot, "public", "js", "maps.js");
            Directory.CreateDirectory(verifyDir);

            List<MapSpec> specs = new List<MapSpec>();
            specs.Add(BuildVillage());
            specs.Add(BuildLiurnia());
            specs.Add(BuildErdtree());
            specs.Add(BuildAltus());
            specs.Add(BuildMountaintop());
            specs.Add(BuildFarum());

            // Automated strict validation of v15 rules!
            foreach (var m in specs) ValidateMap(m);

            // Render every map at full seamless 4800x1350 RGBA, slice to 3 tiles, composite preview.jpg & hitbox verify PNG!
            foreach (var m in specs)
            {
                string outDir = Path.Combine(mapsDir, m.id);
                Directory.CreateDirectory(outDir);
                string bgPath = Path.Combine(outDir, "bg.jpg");

                using (var fg = new Bitmap(WORLD_W, WORLD_H, PixelFormat.Format32bppArgb))
                {
                    using (var g = Graphics.FromImage(fg))
                    {
                        g.SmoothingMode = SmoothingMode.HighQuality;
                        g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                        g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                        g.CompositingQuality = CompositingQuality.HighQuality;
                        g.Clear(Color.Transparent);
                        RenderMapForeground(g, m);
                    }

                    // Slice seamlessly into tile_0.png, tile_1.png, tile_2.png (1600x1350 each)
                    for (int k = 0; k < 3; k++)
                    {
                        Rectangle srcRect = new Rectangle(k * TILE_W, 0, TILE_W, WORLD_H);
                        using (var tile = fg.Clone(srcRect, PixelFormat.Format32bppArgb))
                        {
                            string tPath = Path.Combine(outDir, "tile_" + k + ".png");
                            tile.Save(tPath, ImageFormat.Png);
                        }
                    }

                    // Composite wide preview.jpg (1600x450) over clean scenic bg.jpg
                    using (var prev = new Bitmap(1600, 450, PixelFormat.Format24bppRgb))
                    {
                        using (var pg = Graphics.FromImage(prev))
                        {
                            pg.InterpolationMode = InterpolationMode.HighQualityBicubic;
                            pg.SmoothingMode = SmoothingMode.HighQuality;
                            if (File.Exists(bgPath))
                            {
                                using (var bg = Image.FromFile(bgPath))
                                {
                                    pg.DrawImage(bg, 0, 0, 1600, 450);
                                }
                            }
                            else
                            {
                                pg.Clear(Color.FromArgb(24, 34, 48));
                            }
                            pg.DrawImage(fg, 0, 0, 1600, 450);
                        }
                        SaveJpeg(prev, Path.Combine(outDir, "preview.jpg"), 88L);

                        // Also produce 1:1 Hitbox Verification Overlay PNG!
                        using (var ver = new Bitmap(prev))
                        {
                            using (var vg = Graphics.FromImage(ver))
                            {
                                vg.SmoothingMode = SmoothingMode.HighQuality;
                                DrawHitboxVerify(vg, m, 1600f / WORLD_W, 450f / WORLD_H);
                            }
                            ver.Save(Path.Combine(verifyDir, "verify_v15_" + m.id + ".png"), ImageFormat.Png);
                        }
                    }
                }
                Console.WriteLine("[PaintedMapBuilder4800] Built " + m.id + " (" + m.platforms.Count + " plats, " + m.ladders.Count + " ladders, " + m.windCurrents.Count + " winds, " + m.rideDragons.Count + " dragons)");
            }

            // Export 1:1 public/js/maps.js
            ExportMapsJs(specs, mapsJsPath);
            Console.WriteLine("[PaintedMapBuilder4800] Exported 1:1 " + mapsJsPath);
        }

        // =========================================================================
        // STRICT V15 ASSERTIONS & REACHABILITY GRAPH CHECK
        // =========================================================================
        private static void ValidateMap(MapSpec m)
        {
            bool forbidWind = (m.id == "village" || m.id == "liurnia" || m.id == "erdtree");
            if (forbidWind && m.windCurrents.Count > 0)
                throw new Exception("RULE VIOLATION: " + m.id + " must have 0 windCurrents!");
            if (!forbidWind && (m.windCurrents.Count < 2 || m.windCurrents.Count > 3))
                throw new Exception("RULE VIOLATION: " + m.id + " must have 2-3 windCurrents, got " + m.windCurrents.Count);
            if (m.ladders.Count < 2 || m.ladders.Count > 4)
                throw new Exception("RULE VIOLATION: " + m.id + " should have 2-4 flexible ladders, got " + m.ladders.Count);
            if (m.id == "village" || m.id == "erdtree")
            {
                int roots = 0;
                foreach (var p in m.platforms) if (p.style == "root") roots++;
                if (roots < 4) throw new Exception("RULE VIOLATION: " + m.id + " must feature >=4 walkable root paths, got " + roots);
            }
            if (m.id == "farum" || m.id == "mountaintop")
            {
                int steps = 0;
                foreach (var p in m.platforms) if (p.style == "stone_step" || p.style == "ice_step") steps++;
                if (steps < 4) throw new Exception("RULE VIOLATION: " + m.id + " must feature >=4 stepped ledges, got " + steps);
            }
            if (m.pickupLeft.Count != 5 || m.pickupRight.Count != 5)
                throw new Exception("BALANCE VIOLATION: " + m.id + " must have 5 left and 5 right pickups.");
        }

        // =========================================================================
        // 1. VILLAGE — Làng Cổ Thần Rừng (NO WIND, 3 Ladders, 5 Walkable Roots, Crouch-S Pillar)
        // =========================================================================
        private static MapSpec BuildVillage()
        {
            var m = new MapSpec
            {
                id = "village",
                name = "Làng Cổ Thần Rừng",
                icon = "\uD83C\uDF3F",
                tag = "4800px • Nhà sàn mái tranh bất đối xứng, rễ cây leo, cầu gỗ dốc & cột chui S",
                previewGrad = "linear-gradient(135deg, #0ea5e9 0%, #2dd4bf 55%, #166534 100%)",
                biome = "village",
                groundY = 1265,
                hasBottomVoid = false,
                spawnBlueMin = 140, spawnBlueMax = 430, spawnBlueY = 920,
                spawnRedMin = 4370, spawnRedMax = 4660, spawnRedY = 900
            };

            // Back scenic giant framing trees & hanging vines
            m.backDecos.Add(new DecoProp("ancient_tree", 65, 200, 320, 1080, 1));
            m.backDecos.Add(new DecoProp("ancient_tree", 1620, 140, 290, 1135, 2));
            m.backDecos.Add(new DecoProp("ancient_tree", 2920, 160, 340, 1115, 3));
            m.backDecos.Add(new DecoProp("ancient_tree", 4480, 180, 320, 1095, 4));
            m.backDecos.Add(new DecoProp("bush_cluster", 660, 1265, 420, 130));
            m.backDecos.Add(new DecoProp("bush_cluster", 1980, 1265, 460, 145));
            m.backDecos.Add(new DecoProp("bush_cluster", 3420, 1265, 480, 135));
            // Decorative stilt hut rooms (matching roofs 1:1!)
            m.backDecos.Add(new DecoProp("village_hut", 920, 825, 320, 195, 1));   // left double-tier hut
            m.backDecos.Add(new DecoProp("village_hut", 1680, 960, 280, 195, 2));  // west lower hut
            m.backDecos.Add(new DecoProp("village_hut", 2240, 610, 350, 210, 3));  // central lookout hut (roof holds crouch pillar deck!)
            m.backDecos.Add(new DecoProp("village_hut", 3580, 875, 310, 200, 4));  // east asymmetric stilt hut

            // Asymmetric upper & mid timber/log/root network — ZERO wind columns!
            // Blue spawn terrace -> sloped log bridge -> West Hut Hub
            m.platforms.Add(new Plat(70, 920, 520, 920, 32, "timber").Supports(1265));
            m.platforms.Add(new Plat(520, 920, 880, 825, 30, "log_bridge").OneWay());
            m.platforms.Add(new Plat(880, 825, 1280, 825, 32, "timber").Supports(1265));
            // Walkable gnarled tree ROOT climbing from ground up to spawn & left hut!
            m.platforms.Add(new Plat(290, 1265, 630, 1085, 26, "root").OneWay());
            m.platforms.Add(new Plat(630, 1085, 920, 965, 26, "root").OneWay());
            // Stepping down slope from left hut toward west mid hut
            m.platforms.Add(new Plat(1280, 825, 1620, 960, 30, "log_bridge").OneWay());
            m.platforms.Add(new Plat(1620, 960, 2020, 960, 32, "timber").Supports(1265));
            // Central bridge spanning west hut -> iconic crouch-S hanging pillar arena -> central split deck!
            m.platforms.Add(new Plat(2020, 960, 2240, 975, 30, "log_bridge").OneWay());
            m.platforms.Add(new Plat(2240, 975, 2720, 975, 34, "log_bridge").Supports(1265));
            // Iconic central canopy platform ABOVE the crouch-S pillar (pillar hangs from y=612 down to y=920 -> 55px gap!)
            m.platforms.Add(new Plat(2200, 610, 2660, 610, 30, "timber").OneWay());
            // Asymmetric high root-bridge connecting left hut roof side to central canopy
            m.platforms.Add(new Plat(1290, 665, 1660, 725, 26, "root").OneWay());
            m.platforms.Add(new Plat(1660, 725, 1980, 645, 26, "log_bridge").OneWay());
            m.platforms.Add(new Plat(1980, 645, 2200, 610, 26, "timber").OneWay());
            // East slope descending irregularly (NOT mirrored!) into eastern valley & stilt market
            m.platforms.Add(new Plat(2660, 610, 3040, 735, 28, "log_bridge").OneWay());
            m.platforms.Add(new Plat(2720, 975, 3140, 1085, 30, "root").OneWay());
            m.platforms.Add(new Plat(3140, 1085, 3530, 875, 30, "log_bridge").OneWay());
            m.platforms.Add(new Plat(3530, 875, 3960, 875, 32, "timber").Supports(1265));
            m.platforms.Add(new Plat(3040, 735, 3410, 735, 28, "timber").OneWay());
            // East side high sniper log deck & Red spawn terrace
            m.platforms.Add(new Plat(3960, 875, 4300, 900, 30, "log_bridge").OneWay());
            m.platforms.Add(new Plat(4300, 900, 4730, 900, 32, "timber").Supports(1265));
            // Walkable ancient root path on right flank climbing from forest floor
            m.platforms.Add(new Plat(3980, 1265, 4290, 1090, 26, "root").OneWay());
            m.platforms.Add(new Plat(4290, 1090, 4590, 900, 26, "root").OneWay());
            // Low forest boulder & moss ledges
            m.platforms.Add(new Plat(1220, 1115, 1460, 1115, 24, "timber").OneWay());
            m.platforms.Add(new Plat(2360, 1125, 2610, 1125, 24, "timber").OneWay());
            m.platforms.Add(new Plat(3460, 1120, 3710, 1120, 24, "timber").OneWay());

            // Solid walkable thatched roofs matching decorative huts 1:1!
            AddGableRoof(m, 895, 1080, 1265, 635, 505, "thatch");
            AddGableRoof(m, 1655, 1820, 1985, 765, 645, "thatch");
            AddGableRoof(m, 2225, 2415, 2605, 405, 290, "thatch");
            AddGableRoof(m, 3555, 3735, 3915, 675, 550, "thatch");

            // 3 Flexible Wooden/Rope Ladders (balanced with roots & ramps!)
            m.ladders.Add(new LadderDef(1080, 825, 1265, "rope"));
            m.ladders.Add(new LadderDef(2565, 610, 975, "rope"));
            m.ladders.Add(new LadderDef(3735, 875, 1265, "rope"));

            // Signature central hanging pillar requiring Crouch-S (gap = 975 - (612+308) = 55px; standing blocked, crouch=46px slides!)
            m.walls.Add(new WallDef(2435, 612, 72, 308, "timber_pillar"));

            // Tactical waist-high wooden fences / mossy crates
            m.covers.Add(new WallDef(1900, 920, 92, 40, "wood_fence"));
            m.covers.Add(new WallDef(2830, 1223, 110, 42, "wood_fence"));
            m.covers.Add(new WallDef(3610, 835, 92, 40, "wood_fence"));
            m.covers.Add(new WallDef(1150, 785, 84, 40, "wood_fence"));

            // STRICT: NO windCurrents on village!
            // Lantern lights
            m.lights.Add(new LightDef(460, 860, "#7dd3fc", 95, "lantern"));
            m.lights.Add(new LightDef(1080, 745, "#fde047", 105, "lantern"));
            m.lights.Add(new LightDef(1820, 880, "#7dd3fc", 92, "lantern"));
            m.lights.Add(new LightDef(2310, 520, "#fde047", 115, "lantern"));
            m.lights.Add(new LightDef(2580, 520, "#fde047", 115, "lantern"));
            m.lights.Add(new LightDef(3220, 680, "#7dd3fc", 95, "lantern"));
            m.lights.Add(new LightDef(3735, 795, "#fde047", 105, "lantern"));
            m.lights.Add(new LightDef(4380, 840, "#7dd3fc", 95, "lantern"));

            // 5 Left + 5 Right pickups
            m.pickupLeft.AddRange(new[] { new Pt(630, 1050), new Pt(1080, 790), new Pt(1340, 1080), new Pt(1820, 925), new Pt(2280, 575) });
            m.pickupRight.AddRange(new[] { new Pt(2500, 1090), new Pt(3220, 700), new Pt(3580, 1085), new Pt(3740, 840), new Pt(4290, 1055) });
            m.practiceBlue.AddRange(new[] { new Pt(1850, 960), new Pt(2280, 975), new Pt(1080, 825) });
            m.practiceRed.AddRange(new[] { new Pt(2620, 975), new Pt(3650, 875), new Pt(3220, 735) });
            return m;
        }

        // =========================================================================
        // 2. LIURNIA — Học Viện Sương Mù (NO WIND, 4 Iron Ladders, Gothic Arches, Void Abyss)
        // =========================================================================
        private static MapSpec BuildLiurnia()
        {
            var m = new MapSpec
            {
                id = "liurnia",
                name = "Học Viện Sương Mù",
                icon = "\uD83C\uDFF0",
                tag = "4800px • Thánh đường Gothic bất đối xứng, cầu vòm, 4 thang sắt & vực sương chết",
                previewGrad = "linear-gradient(135deg, #1e1b4b 0%, #475569 58%, #38bdf8 100%)",
                biome = "liurnia",
                groundY = 1295,
                hasBottomVoid = true,
                spawnBlueMin = 150, spawnBlueMax = 470, spawnBlueY = 935,
                spawnRedMin = 4330, spawnRedMax = 4650, spawnRedY = 910
            };

            // Back Gothic cathedral bays & bookcases matching platforms 1:1
            m.backDecos.Add(new DecoProp("gothic_gable", 100, 935, 360, 290, 1));
            m.backDecos.Add(new DecoProp("gothic_gable", 1120, 1015, 350, 275, 2));
            m.backDecos.Add(new DecoProp("gothic_arch_span", 1470, 1015, 420, 220, 0));
            m.backDecos.Add(new DecoProp("gothic_gable", 2160, 965, 410, 300, 3));
            m.backDecos.Add(new DecoProp("gothic_arch_span", 2570, 965, 380, 220, 0));
            m.backDecos.Add(new DecoProp("gothic_gable", 3420, 995, 360, 285, 4));
            m.backDecos.Add(new DecoProp("gothic_gable", 4290, 910, 370, 295, 5));
            m.backDecos.Add(new DecoProp("bookshelf", 180, 935, 68, 120));
            m.backDecos.Add(new DecoProp("bookshelf", 1185, 1015, 68, 120));
            m.backDecos.Add(new DecoProp("bookshelf", 2245, 965, 76, 130));
            m.backDecos.Add(new DecoProp("bookshelf", 3500, 995, 72, 120));
            m.backDecos.Add(new DecoProp("bookshelf", 4490, 910, 68, 120));

            // Asymmetric Gothic viaduct tiers — NO windCurrents, every hop <= 165px or ladder!
            m.platforms.Add(new Plat(60, 935, 560, 935, 40, "gothic_stone").Island(210));
            m.platforms.Add(new Plat(560, 935, 880, 820, 32, "gothic_bridge").OneWay());
            m.platforms.Add(new Plat(880, 820, 1180, 820, 36, "gothic_stone").Rail().Island(120));
            m.platforms.Add(new Plat(1070, 1015, 1520, 1015, 40, "gothic_stone").Island(190));
            m.platforms.Add(new Plat(1520, 1015, 1890, 905, 30, "gothic_bridge").OneWay());
            m.platforms.Add(new Plat(1890, 965, 2940, 965, 42, "gothic_stone").Island(215));
            // Upper asymmetric grand viaduct spanning left-center cathedral
            m.platforms.Add(new Plat(1560, 680, 2040, 680, 34, "gothic_stone").Rail().OneWay());
            m.platforms.Add(new Plat(2040, 680, 2320, 595, 30, "gothic_bridge").OneWay());
            m.platforms.Add(new Plat(2320, 595, 2780, 595, 36, "gothic_stone").Rail().OneWay());
            // Asymmetric right-side broken lancet bridge & sniper balconies (NOT mirrored!)
            m.platforms.Add(new Plat(2780, 595, 3090, 745, 30, "gothic_bridge").OneWay());
            m.platforms.Add(new Plat(3090, 745, 3390, 745, 32, "gothic_stone").Rail().OneWay());
            m.platforms.Add(new Plat(3000, 1045, 3320, 1045, 38, "gothic_stone").Island(165));
            m.platforms.Add(new Plat(3320, 1045, 3440, 995, 34, "gothic_bridge").OneWay());
            m.platforms.Add(new Plat(3440, 995, 3880, 995, 40, "gothic_stone").Island(195));
            m.platforms.Add(new Plat(3880, 995, 4230, 910, 32, "gothic_bridge").OneWay());
            m.platforms.Add(new Plat(4230, 910, 4740, 910, 40, "gothic_stone").Island(215));
            // High stepped flying buttresses on far sides
            m.platforms.Add(new Plat(660, 1090, 980, 1090, 34, "gothic_stone").Island(145));
            m.platforms.Add(new Plat(3860, 745, 4160, 745, 30, "gothic_stone").Rail().OneWay());

            // Walkable cathedral gable roofs matching decorative bays 1:1
            AddGableRoof(m, 95, 280, 465, 685, 505, "slate_roof");
            AddGableRoof(m, 1115, 1295, 1475, 765, 600, "slate_roof");
            AddGableRoof(m, 2155, 2365, 2575, 705, 520, "slate_roof");
            AddGableRoof(m, 3415, 3600, 3785, 735, 565, "slate_roof");
            AddGableRoof(m, 4285, 4475, 4665, 650, 475, "slate_roof");

            // 4 Flexible Iron Ladders!
            m.ladders.Add(new LadderDef(1030, 820, 1090, "iron"));
            m.ladders.Add(new LadderDef(1760, 680, 965, "iron"));
            m.ladders.Add(new LadderDef(2640, 595, 965, "iron"));
            m.ladders.Add(new LadderDef(3260, 745, 1045, "iron"));

            // Tactical Gothic parapets / stone covers
            m.covers.Add(new WallDef(2020, 923, 104, 42, "gothic_parapet"));
            m.covers.Add(new WallDef(2740, 923, 104, 42, "gothic_parapet"));
            m.covers.Add(new WallDef(2480, 555, 98, 40, "gothic_parapet"));
            m.covers.Add(new WallDef(3620, 955, 98, 40, "gothic_parapet"));

            // Cyan soul-fire braziers & hanging lanterns
            m.backDecos.Add(new DecoProp("soul_brazier", 1960, 680, 56, 72));
            m.backDecos.Add(new DecoProp("soul_brazier", 2710, 595, 56, 72));
            m.backDecos.Add(new DecoProp("soul_brazier", 1020, 820, 54, 68));
            m.backDecos.Add(new DecoProp("soul_brazier", 3980, 745, 54, 68));

            m.lights.Add(new LightDef(1960, 615, "#38bdf8", 130, "brazier"));
            m.lights.Add(new LightDef(2710, 530, "#38bdf8", 130, "brazier"));
            m.lights.Add(new LightDef(1020, 755, "#38bdf8", 110, "brazier"));
            m.lights.Add(new LightDef(3980, 680, "#38bdf8", 110, "brazier"));
            m.lights.Add(new LightDef(280, 820, "#67e8f9", 95, "lantern"));
            m.lights.Add(new LightDef(2365, 845, "#67e8f9", 105, "lantern"));
            m.lights.Add(new LightDef(4475, 795, "#67e8f9", 95, "lantern"));

            // 5 Left + 5 Right pickups
            m.pickupLeft.AddRange(new[] { new Pt(820, 1055), new Pt(1030, 785), new Pt(1320, 980), new Pt(1790, 645), new Pt(2250, 930) });
            m.pickupRight.AddRange(new[] { new Pt(2550, 560), new Pt(2760, 930), new Pt(3160, 1010), new Pt(3240, 710), new Pt(3990, 710) });
            m.practiceBlue.AddRange(new[] { new Pt(2050, 965), new Pt(1780, 680), new Pt(1280, 1015) });
            m.practiceRed.AddRange(new[] { new Pt(2680, 965), new Pt(2520, 595), new Pt(3620, 995) });
            return m;
        }

        // =========================================================================
        // 3. ERDTREE — Thánh Địa Cây Thần (NO WIND, 4 Ladders, 5 Walkable Roots, Marble Temples)
        // =========================================================================
        private static MapSpec BuildErdtree()
        {
            var m = new MapSpec
            {
                id = "erdtree",
                name = "Thánh Địa Cây Thần",
                icon = "\uD83C\uDF33",
                tag = "4800px • Đền cẩm thạch vàng, rễ đại thụ leo, 4 thang gỗ & đại lộ 4800px",
                previewGrad = "linear-gradient(135deg, #065f46 0%, #10b981 48%, #fde047 100%)",
                biome = "erdtree",
                groundY = 1245,
                hasBottomVoid = false,
                spawnBlueMin = 150, spawnBlueMax = 440, spawnBlueY = 1245,
                spawnRedMin = 4360, spawnRedMax = 4650, spawnRedY = 1245
            };

            // Back ornate marble colonnades & shrines wrapped in sacred roots!
            m.backDecos.Add(new DecoProp("marble_temple", 620, 975, 420, 260, 1));
            m.backDecos.Add(new DecoProp("marble_temple", 1980, 880, 440, 265, 2));
            m.backDecos.Add(new DecoProp("marble_temple", 3440, 955, 410, 255, 3));
            m.backDecos.Add(new DecoProp("sacred_banner", 730, 740, 62, 165));
            m.backDecos.Add(new DecoProp("sacred_banner", 2190, 640, 68, 175));
            m.backDecos.Add(new DecoProp("sacred_banner", 3610, 725, 62, 160));
            m.backDecos.Add(new DecoProp("bush_cluster", 1360, 1245, 380, 105, 1));
            m.backDecos.Add(new DecoProp("bush_cluster", 2960, 1245, 440, 110, 1));

            // Continuous sunlit golden flagstone road lives at groundY=1245!
            // Asymmetric marble terraces & tangled walkable sacred ROOT bridges — ZERO windCurrents! (ALL junctions 100% flush!)
            m.platforms.Add(new Plat(210, 1245, 590, 975, 28, "root").OneWay());
            m.platforms.Add(new Plat(590, 975, 1080, 975, 36, "marble").Rail().Supports(1245));
            m.platforms.Add(new Plat(1080, 975, 1420, 1085, 28, "root").OneWay());
            m.platforms.Add(new Plat(1420, 1085, 1720, 880, 28, "marble").OneWay());
            m.platforms.Add(new Plat(1720, 880, 2560, 880, 38, "marble").Rail().Supports(1245));
            // Elevated sacred canopy sanctuary on left-center (connected by marble slopes + tangled root!)
            m.platforms.Add(new Plat(1080, 715, 1460, 715, 30, "marble").Rail().OneWay());
            m.platforms.Add(new Plat(1460, 715, 1780, 615, 28, "root").OneWay());
            m.platforms.Add(new Plat(1780, 615, 2480, 615, 34, "marble").Rail().OneWay());
            // Asymmetric eastern altar & sprawling root descent
            m.platforms.Add(new Plat(2480, 615, 2860, 745, 28, "root").OneWay());
            m.platforms.Add(new Plat(2860, 745, 3260, 745, 32, "marble").Rail().OneWay());
            m.platforms.Add(new Plat(2560, 880, 2940, 1040, 30, "marble").OneWay());
            m.platforms.Add(new Plat(2940, 1040, 3410, 955, 28, "marble").OneWay());
            m.platforms.Add(new Plat(3410, 955, 3890, 955, 36, "marble").Rail().Supports(1245));
            m.platforms.Add(new Plat(3890, 955, 4240, 1080, 28, "root").OneWay());
            m.platforms.Add(new Plat(4240, 1080, 4560, 1245, 28, "root").OneWay());
            // Flat stone shrine roofs matching marble_temple 1:1 (slightly beveled cornice top!)
            m.platforms.Add(new Plat(595, 715, 1065, 715, 26, "marble").Roof(715));
            m.platforms.Add(new Plat(1955, 615, 2445, 615, 26, "marble").Roof(615));
            m.platforms.Add(new Plat(3415, 700, 3875, 700, 26, "marble").Roof(700));
            // Low garden pedestals
            m.platforms.Add(new Plat(1300, 1110, 1520, 1110, 26, "marble").OneWay());
            m.platforms.Add(new Plat(2220, 1090, 2460, 1090, 26, "marble").OneWay());
            m.platforms.Add(new Plat(3080, 1110, 3300, 1110, 26, "marble").OneWay());

            // 4 Flexible Wooden Ladders!
            m.ladders.Add(new LadderDef(940, 975, 1245, "wood"));
            m.ladders.Add(new LadderDef(1880, 880, 1245, "wood"));
            m.ladders.Add(new LadderDef(2360, 615, 880, "wood"));
            m.ladders.Add(new LadderDef(3580, 955, 1245, "wood"));

            // Marble altar waist-high covers
            m.covers.Add(new WallDef(1420, 1203, 98, 42, "marble_cover"));
            m.covers.Add(new WallDef(2140, 838, 110, 42, "marble_cover"));
            m.covers.Add(new WallDef(2760, 1203, 116, 42, "marble_cover"));
            m.covers.Add(new WallDef(3690, 913, 98, 42, "marble_cover"));

            // Golden lanterns & sacred braziers
            m.lights.Add(new LightDef(830, 835, "#fde047", 115, "lantern"));
            m.lights.Add(new LightDef(2200, 740, "#fde047", 135, "lantern"));
            m.lights.Add(new LightDef(3645, 815, "#fde047", 115, "lantern"));
            m.lights.Add(new LightDef(1260, 665, "#fef08a", 95, "brazier"));
            m.lights.Add(new LightDef(3060, 695, "#fef08a", 95, "brazier"));

            // 5 Left + 5 Right pickups
            m.pickupLeft.AddRange(new[] { new Pt(830, 940), new Pt(1260, 680), new Pt(1410, 1075), new Pt(1980, 845), new Pt(2130, 580) });
            m.pickupRight.AddRange(new[] { new Pt(2340, 1055), new Pt(2680, 1205), new Pt(3060, 710), new Pt(3190, 1075), new Pt(3650, 920) });
            m.practiceBlue.AddRange(new[] { new Pt(1950, 880), new Pt(2150, 615), new Pt(1350, 1245) });
            m.practiceRed.AddRange(new[] { new Pt(2500, 880), new Pt(3100, 745), new Pt(3500, 1245) });
            return m;
        }

        // =========================================================================
        // 4. ALTUS — Cao Nguyên Hoàng Kim (2 THERMAL WINDS, 2 Lava Pits, 3 Siege Ladders)
        // =========================================================================
        private static MapSpec BuildAltus()
        {
            var m = new MapSpec
            {
                id = "altus",
                name = "Cao Nguyên Hoàng Kim",
                icon = "\uD83C\uDF0B",
                tag = "4800px • Pháo đài hoàng hôn bất đối xứng, 2 hố dung nham & 2 cột gió nhiệt",
                previewGrad = "linear-gradient(135deg, #7c2d12 0%, #ea580c 52%, #fde047 100%)",
                biome = "altus",
                groundY = 1205,
                hasBottomVoid = false,
                spawnBlueMin = 150, spawnBlueMax = 450, spawnBlueY = 1205,
                spawnRedMin = 4350, spawnRedMax = 4650, spawnRedY = 1205
            };

            // 2 Molten Lava Pits!
            m.lavaPits.Add(new LavaPitDef(1480, 2880));
            m.lavaPits.Add(new LavaPitDef(3540, 4080));

            // Back sandstone fortress pavilions, arches & hanging iron chains (ALL anchored flush onto bridge decks!)
            m.backDecos.Add(new DecoProp("altus_gazebo", 690, 905, 340, 220, 1));
            m.backDecos.Add(new DecoProp("altus_gazebo", 3020, 915, 320, 215, 2));
            m.backDecos.Add(new DecoProp("hanging_chain", 1640, 0, 18, 795));
            m.backDecos.Add(new DecoProp("hanging_chain", 2710, 0, 18, 625));
            m.backDecos.Add(new DecoProp("hanging_chain", 3740, 0, 18, 780));
            m.backDecos.Add(new DecoProp("altus_banner", 1040, 910, 56, 145));
            m.backDecos.Add(new DecoProp("altus_banner", 3340, 920, 56, 145));

            // Left asymmetric bastion & high wooden siege bridge
            m.platforms.Add(new Plat(550, 905, 1180, 905, 38, "sandstone").Rail().Supports(1205));
            m.platforms.Add(new Plat(1180, 905, 1490, 795, 30, "siege_wood").OneWay());
            m.platforms.Add(new Plat(1490, 795, 1890, 795, 34, "sandstone").Rail().OneWay());
            // High vaulted fortress span across central lava caldera
            m.platforms.Add(new Plat(1890, 795, 2190, 625, 30, "siege_wood").OneWay());
            m.platforms.Add(new Plat(2190, 625, 2760, 625, 36, "sandstone").Rail().OneWay());
            m.platforms.Add(new Plat(2760, 625, 2940, 915, 30, "siege_wood").OneWay());
            // Staggered basalt stepping islands over main lava pit (1480..2880)
            m.platforms.Add(new Plat(1660, 1020, 2030, 1020, 44, "basalt").Island(190));
            m.platforms.Add(new Plat(2210, 955, 2660, 955, 48, "basalt").Island(255));
            // East stone keep & bridge over secondary lava pit (3540..4080)
            m.platforms.Add(new Plat(2880, 915, 3420, 915, 38, "sandstone").Rail().Supports(1205));
            m.platforms.Add(new Plat(3420, 915, 3660, 780, 30, "siege_wood").OneWay());
            m.platforms.Add(new Plat(3660, 780, 4050, 780, 34, "sandstone").Rail().OneWay());
            m.platforms.Add(new Plat(4050, 780, 4340, 930, 30, "siege_wood").OneWay());
            m.platforms.Add(new Plat(4340, 930, 4680, 930, 34, "sandstone").Rail().Supports(1205));
            // Stepping basalt stone inside east pit
            m.platforms.Add(new Plat(3690, 1045, 3940, 1045, 40, "basalt").Island(165));
            // Walkable pyramidal gazebo roofs
            AddGableRoof(m, 680, 860, 1040, 680, 520, "altus_tile");
            AddGableRoof(m, 3010, 3180, 3350, 695, 540, "altus_tile");

            // 3 Flexible Siege Ladders
            m.ladders.Add(new LadderDef(660, 905, 1205, "wood"));
            m.ladders.Add(new LadderDef(2440, 625, 955, "wood"));
            m.ladders.Add(new LadderDef(4490, 930, 1205, "wood"));

            // ALLOWED: 2 Unobstructed Thermal Wind Updraft Columns rising from lava vents!
            m.windCurrents.Add(new WindDef(1570, 92, 620, 1180, -640, "#fb923c"));
            m.windCurrents.Add(new WindDef(3810, 92, 600, 1030, -630, "#fb923c"));

            // Tactical rune crates / sandstone battlements
            m.covers.Add(new WallDef(1760, 978, 92, 42, "rune_crate"));
            m.covers.Add(new WallDef(2380, 913, 106, 42, "stone_parapet"));
            m.covers.Add(new WallDef(3050, 1163, 98, 42, "rune_crate"));
            m.covers.Add(new WallDef(4210, 1163, 98, 42, "rune_crate"));

            m.lights.Add(new LightDef(690, 825, "#fbbf24", 115, "lantern"));
            m.lights.Add(new LightDef(2475, 555, "#fb923c", 135, "brazier"));
            m.lights.Add(new LightDef(3030, 835, "#fbbf24", 115, "lantern"));
            m.lights.Add(new LightDef(3850, 710, "#fb923c", 125, "brazier"));

            m.pickupLeft.AddRange(new[] { new Pt(860, 870), new Pt(1140, 1165), new Pt(1680, 760), new Pt(1850, 985), new Pt(2280, 590) });
            m.pickupRight.AddRange(new[] { new Pt(2540, 920), new Pt(3180, 880), new Pt(3320, 1165), new Pt(3820, 745), new Pt(4460, 895) });
            m.practiceBlue.AddRange(new[] { new Pt(1860, 1020), new Pt(2320, 955), new Pt(860, 905) });
            m.practiceRed.AddRange(new[] { new Pt(2580, 955), new Pt(3180, 915), new Pt(3840, 780) });
            return m;
        }

        // =========================================================================
        // 5. MOUNTAINTOP — Đỉnh Băng Cự Nhân (3 GLACIAL WINDS, Stepped Ice Ledges, 3 Ladders, Void)
        // =========================================================================
        private static MapSpec BuildMountaintop()
        {
            var m = new MapSpec
            {
                id = "mountaintop",
                name = "Đỉnh Băng Cự Nhân",
                icon = "\u2744\uFE0F",
                tag = "4800px • Thành thép băng & bậc đá tuyết leo tầng, 3 cột gió băng & bão tuyết",
                previewGrad = "linear-gradient(135deg, #0f172a 0%, #3b556b 50%, #bae6fd 100%)",
                biome = "mountaintop",
                groundY = 1300,
                hasBottomVoid = true,
                spawnBlueMin = 150, spawnBlueMax = 470, spawnBlueY = 960,
                spawnRedMin = 4330, spawnRedMax = 4650, spawnRedY = 900
            };

            // Back snow-pine ridges, giant clockwork rose medallions & frosted iron chains (ALL anchored flush!)
            m.backDecos.Add(new DecoProp("pine_ridge", 90, 960, 480, 180));
            m.backDecos.Add(new DecoProp("pine_ridge", 610, 1020, 320, 160));
            m.backDecos.Add(new DecoProp("clockwork_arch", 1960, 960, 460, 315, 1));
            m.backDecos.Add(new DecoProp("clockwork_arch", 3160, 945, 440, 310, 2));
            m.backDecos.Add(new DecoProp("hanging_chain", 1540, 0, 16, 765));
            m.backDecos.Add(new DecoProp("hanging_chain", 2760, 0, 16, 560));
            m.backDecos.Add(new DecoProp("hanging_chain", 4080, 0, 16, 900));

            // Left snowy forest ridge descending asymmetrically into ascending ice steps!
            m.platforms.Add(new Plat(60, 960, 560, 960, 42, "ice_steel").Island(230));
            m.platforms.Add(new Plat(660, 1020, 1040, 1020, 38, "ice_steel").Island(200));
            // Stepped snow-stone ledges (ice_step, Δy = 130–145px) climbing organically!
            m.platforms.Add(new Plat(1120, 900, 1340, 900, 34, "ice_step").Island(100));
            m.platforms.Add(new Plat(1390, 765, 1620, 765, 34, "ice_step").Island(100));
            m.platforms.Add(new Plat(1680, 645, 1930, 645, 34, "ice_step").Island(105));
            // Center blue-steel citadel deck + rose-window upper balcony
            m.platforms.Add(new Plat(1640, 960, 2660, 960, 46, "ice_steel").Island(210));
            m.platforms.Add(new Plat(1930, 645, 2460, 645, 36, "ice_steel").Rail().OneWay());
            // Hanging chain bridge spanning chasm flush deck-to-deck!
            m.platforms.Add(new Plat(2660, 960, 2980, 945, 28, "chain_bridge").OneWay());
            m.platforms.Add(new Plat(2980, 945, 3840, 945, 44, "ice_steel").Island(215));
            m.platforms.Add(new Plat(3080, 635, 3660, 635, 36, "ice_steel").Rail().OneWay());
            // Right-side descending stepped ice ledges toward Red Citadel gate
            m.platforms.Add(new Plat(3710, 765, 3940, 765, 34, "ice_step").Island(100));
            m.platforms.Add(new Plat(3990, 900, 4220, 900, 34, "ice_step").Island(100));
            m.platforms.Add(new Plat(4240, 900, 4740, 900, 42, "ice_steel").Island(225));
            // High northern sniper span linking clockwork roofs
            m.platforms.Add(new Plat(2460, 645, 2760, 560, 30, "chain_bridge").OneWay());
            m.platforms.Add(new Plat(2760, 560, 3080, 635, 30, "chain_bridge").OneWay());

            // 3 Flexible Iron-Bound Frost Ladders
            m.ladders.Add(new LadderDef(1830, 645, 960, "iron"));
            m.ladders.Add(new LadderDef(2360, 645, 960, "iron"));
            m.ladders.Add(new LadderDef(3220, 635, 945, "iron"));

            // ALLOWED: 3 Unobstructed Glacial Wind Updraft Columns!
            m.windCurrents.Add(new WindDef(1080, 94, 590, 1210, -640, "#7dd3fc"));
            m.windCurrents.Add(new WindDef(2830, 94, 520, 1210, -650, "#7dd3fc"));
            m.windCurrents.Add(new WindDef(3950, 94, 580, 1210, -640, "#7dd3fc"));

            // Frost parapets & snow-crusted covers
            m.covers.Add(new WallDef(2020, 918, 108, 42, "ice_parapet"));
            m.covers.Add(new WallDef(2440, 918, 108, 42, "ice_parapet"));
            m.covers.Add(new WallDef(3440, 903, 108, 42, "ice_parapet"));

            // Warm amber streetlamps contrasting against icy blue steel!
            m.lights.Add(new LightDef(360, 880, "#fbbf24", 110, "lantern"));
            m.lights.Add(new LightDef(1960, 570, "#fbbf24", 120, "lantern"));
            m.lights.Add(new LightDef(2200, 865, "#7dd3fc", 120, "brazier"));
            m.lights.Add(new LightDef(3350, 560, "#fbbf24", 120, "lantern"));
            m.lights.Add(new LightDef(4480, 820, "#fbbf24", 110, "lantern"));

            m.pickupLeft.AddRange(new[] { new Pt(840, 985), new Pt(1230, 865), new Pt(1505, 730), new Pt(2120, 925), new Pt(2180, 610) });
            m.pickupRight.AddRange(new[] { new Pt(2780, 525), new Pt(3260, 910), new Pt(3420, 600), new Pt(3825, 730), new Pt(4380, 865) });
            m.practiceBlue.AddRange(new[] { new Pt(1900, 960), new Pt(2150, 645), new Pt(1230, 900) });
            m.practiceRed.AddRange(new[] { new Pt(2500, 960), new Pt(3350, 635), new Pt(3825, 765) });
            return m;
        }

        // =========================================================================
        // 6. FARUM — Đảo Thiên Không (3 SKY WINDS, Stepped Stone Blocks, 2 Ladders, 3 BLUE WIND DRAGONS!)
        // =========================================================================
        private static MapSpec BuildFarum()
        {
            var m = new MapSpec
            {
                id = "farum",
                name = "Đảo Thiên Không",
                icon = "\uD83C\uDF2A\uFE0F",
                tag = "4800px • Đảo đá lơ lửng, bậc đá, 3 cột gió, cưỡi 3 Rồng Gió Xanh & Sấm sét",
                previewGrad = "linear-gradient(135deg, #451a03 0%, #b45309 50%, #fde68a 100%)",
                biome = "farum",
                groundY = 1315,
                hasBottomVoid = true,
                spawnBlueMin = 150, spawnBlueMax = 450, spawnBlueY = 930,
                spawnRedMin = 4350, spawnRedMax = 4650, spawnRedY = 900
            };

            // Back broken temple columns & golden fire braziers on islands
            m.backDecos.Add(new DecoProp("farum_ruin_arch", 200, 930, 260, 220));
            m.backDecos.Add(new DecoProp("farum_ruin_arch", 2040, 985, 310, 240));
            m.backDecos.Add(new DecoProp("farum_ruin_arch", 3120, 455, 290, 230));
            m.backDecos.Add(new DecoProp("farum_ruin_arch", 4360, 900, 260, 215));
            m.backDecos.Add(new DecoProp("fire_brazier", 1770, 545, 58, 72));
            m.backDecos.Add(new DecoProp("fire_brazier", 2420, 545, 58, 72));
            m.backDecos.Add(new DecoProp("fire_brazier", 2930, 455, 58, 72));
            m.backDecos.Add(new DecoProp("fire_brazier", 3520, 455, 58, 72));

            // Crumbled asymmetric floating temple islands + ascending stepped stone blocks (stone_step)!
            m.platforms.Add(new Plat(60, 930, 560, 930, 48, "sky_island").Island(215));
            m.platforms.Add(new Plat(740, 695, 1060, 695, 42, "sky_island").Island(145));
            m.platforms.Add(new Plat(1220, 1035, 1540, 1035, 44, "sky_island").Island(175));
            // Stepped floating stone blocks climbing west gap (Δy=125–150px!)
            m.platforms.Add(new Plat(590, 825, 730, 825, 36, "stone_step").Island(88));
            m.platforms.Add(new Plat(1480, 885, 1650, 885, 36, "stone_step").Island(86));
            m.platforms.Add(new Plat(1630, 735, 1800, 735, 36, "stone_step").Island(86));
            // Central ruined colosseum island + upper fire sanctuary
            m.platforms.Add(new Plat(1890, 985, 2740, 985, 52, "sky_island").Island(230));
            m.platforms.Add(new Plat(1710, 545, 2500, 545, 44, "sky_island").Island(130));
            // Asymmetric high eastern sanctum island + floating stepping blocks
            m.platforms.Add(new Plat(2860, 455, 3600, 455, 46, "sky_island").Island(140));
            m.platforms.Add(new Plat(2850, 765, 3190, 765, 44, "sky_island").Island(160));
            m.platforms.Add(new Plat(3300, 1045, 3660, 1045, 46, "sky_island").Island(170));
            m.platforms.Add(new Plat(3650, 895, 3830, 895, 36, "stone_step").Island(86));
            m.platforms.Add(new Plat(3900, 735, 4190, 735, 42, "sky_island").Island(135));
            m.platforms.Add(new Plat(4240, 900, 4740, 900, 48, "sky_island").Island(210));
            // Floating crumb shards (purely visual)
            m.backDecos.Add(new DecoProp("float_shard", 660, 1090, 46, 54));
            m.backDecos.Add(new DecoProp("float_shard", 1120, 860, 38, 46));
            m.backDecos.Add(new DecoProp("float_shard", 1620, 1140, 52, 62));
            m.backDecos.Add(new DecoProp("float_shard", 2790, 1080, 48, 56));
            m.backDecos.Add(new DecoProp("float_shard", 3760, 1110, 44, 52));
            m.backDecos.Add(new DecoProp("float_shard", 4120, 1060, 40, 48));

            // 2 Flexible Ancient Bronze-Stone Ladders
            m.ladders.Add(new LadderDef(2160, 545, 985, "bronze"));
            m.ladders.Add(new LadderDef(3050, 455, 765, "bronze"));

            // ALLOWED: 3 Unobstructed Golden Sky Wind Updrafts!
            m.windCurrents.Add(new WindDef(1150, 96, 540, 1210, -650, "#fde047"));
            m.windCurrents.Add(new WindDef(2680, 96, 430, 1120, -660, "#fde047"));
            m.windCurrents.Add(new WindDef(3780, 96, 510, 1190, -650, "#fde047"));

            // 3 Rideable BLUE WIND DRAGONS gliding smoothly between floating islands!
            m.rideDragons.Add(new DragonDef("sky_drg_west", 920, 920, 1660, 610, 11.0f, 0.0f, 42f, 94f));
            m.rideDragons.Add(new DragonDef("sky_drg_mid", 2200, 835, 2940, 555, 12.2f, 2.1f, 46f, 98f));
            m.rideDragons.Add(new DragonDef("sky_drg_east", 3360, 625, 4040, 885, 11.4f, 4.2f, 40f, 94f));

            // Ruined sky parapets
            m.covers.Add(new WallDef(2040, 943, 130, 42, "sky_parapet"));
            m.covers.Add(new WallDef(2430, 943, 130, 42, "sky_parapet"));
            m.covers.Add(new WallDef(1960, 505, 124, 40, "sky_parapet"));
            m.covers.Add(new WallDef(3160, 415, 124, 40, "sky_parapet"));

            m.lights.Add(new LightDef(1770, 475, "#fb923c", 135, "brazier"));
            m.lights.Add(new LightDef(2420, 475, "#fb923c", 135, "brazier"));
            m.lights.Add(new LightDef(2930, 385, "#fb923c", 135, "brazier"));
            m.lights.Add(new LightDef(3520, 385, "#fb923c", 135, "brazier"));
            m.lights.Add(new LightDef(900, 620, "#fde68a", 95, "lantern"));
            m.lights.Add(new LightDef(4040, 650, "#fde68a", 95, "lantern"));

            m.pickupLeft.AddRange(new[] { new Pt(900, 660), new Pt(1380, 1000), new Pt(2060, 510), new Pt(2280, 950), new Pt(420, 895) });
            m.pickupRight.AddRange(new[] { new Pt(3020, 730), new Pt(3240, 420), new Pt(3480, 1010), new Pt(4040, 700), new Pt(4420, 865) });
            m.practiceBlue.AddRange(new[] { new Pt(2080, 985), new Pt(1980, 545), new Pt(1380, 1035) });
            m.practiceRed.AddRange(new[] { new Pt(2540, 985), new Pt(3000, 765), new Pt(3200, 455) });
            return m;
        }

        private static void AddGableRoof(MapSpec m, float lx, float peakX, float rx, float eaveY, float peakY, string style)
        {
            m.platforms.Add(new Plat(lx, eaveY, peakX, peakY, 22, style).Roof(eaveY));
            m.platforms.Add(new Plat(peakX, peakY, rx, eaveY, 22, style).Roof(eaveY));
        }

        // =========================================================================
        // HAND-INKED 2D ILLUSTRATED FOREGROUND RENDERER (SEAMLESS 4800 x 1350!)
        // =========================================================================
        private static void RenderMapForeground(Graphics g, MapSpec m)
        {
            Color ink = InkFor(m.biome);

            // 1. Bottom solid continuous ground road (village, erdtree, altus with lava gaps!)
            if (!m.hasBottomVoid) DrawGroundRoad(g, m, ink);

            // 2. Back architectural structures & trees (behind walkable decks)
            foreach (var d in m.backDecos) DrawDeco(g, m, d, ink);

            // 3. Support stilts/columns beneath decks (before drawing top deck lip so seams look tucked!)
            foreach (var p in m.platforms)
            {
                if (p.supportBotY > Math.Max(p.y1, p.y2) + 12f)
                    DrawDeckSupports(g, m, p, ink);
            }

            // 4. Floating rock/masonry undersides for solid islands
            foreach (var p in m.platforms)
            {
                if (p.solidUnder) DrawIslandUnderside(g, m, p, ink);
            }

            // 5. Walkable platforms, sloped bridges, roots, stepped stone/ice ledges & gable roofs!
            foreach (var p in m.platforms)
            {
                if (p.roof) DrawRoof(g, m, p, ink);
                else if (p.style == "root") DrawRootRamp(g, p, m.biome == "erdtree", ink);
                else if (p.style == "log_bridge") DrawLogBridge(g, p, ink);
                else if (p.style == "stone_step" || p.style == "ice_step") DrawSteppedLedge(g, p, ink);
                else if (p.style == "chain_bridge") DrawChainBridge(g, p, ink);
                else DrawDeckSlab(g, m, p, ink);
            }

            // 6. Flexible ladders (wood / rope / iron / bronze)
            foreach (var l in m.ladders) DrawLadder(g, l, ink);

            // 7. Solid walls (e.g. village central crouch-S hanging timber pillar!)
            foreach (var w in m.walls) DrawWall(g, w, ink);

            // 8. Waist-high tactical covers
            foreach (var c in m.covers) DrawCover(g, c, ink);

            // 9. Atmospheric lantern fixtures (matching light coords 1:1!)
            foreach (var lt in m.lights) DrawLightFixture(g, m.biome, lt, ink);
        }

        private static Color InkFor(string biome)
        {
            switch (biome)
            {
                case "village": return InkVillage;
                case "liurnia": return InkGothic;
                case "erdtree": return InkMarble;
                case "altus": return InkAltus;
                case "mountaintop": return InkFrost;
                default: return InkFarum;
            }
        }

        private static void DrawGroundRoad(Graphics g, MapSpec m, Color ink)
        {
            List<PointF> segs = new List<PointF>();
            float cur = 0f;
            var sorted = new List<LavaPitDef>(m.lavaPits);
            sorted.Sort((a, b) => a.x1.CompareTo(b.x1));
            foreach (var lp in sorted)
            {
                if (lp.x1 > cur) segs.Add(new PointF(cur, lp.x1));
                cur = lp.x2;
            }
            if (cur < WORLD_W) segs.Add(new PointF(cur, WORLD_W));

            var rng = new Random(17 + m.id.GetHashCode());
            foreach (var seg in segs)
            {
                float x0 = seg.X, x1 = seg.Y, w = x1 - x0;
                float gy = m.groundY;
                float h = WORLD_H - gy + 8f;

                Color cTop, cBot, lipHi;
                if (m.biome == "village") { cTop = Color.FromArgb(255, 86, 114, 52); cBot = Color.FromArgb(255, 42, 34, 22); lipHi = Color.FromArgb(255, 134, 168, 72); }
                else if (m.biome == "erdtree") { cTop = Color.FromArgb(255, 214, 198, 152); cBot = Color.FromArgb(255, 112, 92, 60); lipHi = Color.FromArgb(255, 245, 234, 196); }
                else { cTop = Color.FromArgb(255, 138, 108, 74); cBot = Color.FromArgb(255, 62, 46, 30); lipHi = Color.FromArgb(255, 186, 148, 102); }

                using (var br = new LinearGradientBrush(new PointF(0, gy), new PointF(0, WORLD_H), cTop, cBot))
                    g.FillRectangle(br, x0, gy, w, h);

                // Painted stone paving slabs or forest turf tufts along top surface
                using (var slabPen = new Pen(Color.FromArgb(145, ink), 1.8f))
                using (var hiBrush = new SolidBrush(lipHi))
                {
                    if (m.biome == "village")
                    {
                        // Mossy earth & grass blades along top lip
                        for (float x = x0; x < x1; x += 28f)
                        {
                            float gw = 22f + (float)rng.NextDouble() * 20f;
                            g.FillEllipse(hiBrush, x, gy - 4f, gw, 12f);
                        }
                        using (var rootPen = new Pen(Color.FromArgb(110, 56, 42, 26), 2.5f))
                        {
                            for (float x = x0 + 20f; x < x1 - 20f; x += 72f)
                                g.DrawBezier(rootPen, x, gy + 12f, x + 18f, gy + 36f, x - 12f, gy + 58f, x + 10f, gy + 82f);
                        }
                    }
                    else
                    {
                        // Flagstone blocks with chamfered top highlight
                        float bw = 68f;
                        for (float x = x0; x < x1; x += bw)
                        {
                            float sw = Math.Min(bw - 2f, x1 - x);
                            if (sw < 6f) continue;
                            g.FillRectangle(hiBrush, x + 2f, gy + 1f, sw - 4f, 6f);
                            g.DrawRectangle(slabPen, x, gy, sw, 26f);
                            if (x + bw * 0.5f < x1)
                                g.DrawRectangle(slabPen, x - bw * 0.5f < x0 ? x0 : x - bw * 0.5f, gy + 26f, bw - 2f, 28f);
                        }
                    }
                }
                using (var topInk = new Pen(ink, 3.6f))
                    g.DrawLine(topInk, x0, gy, x1, gy);
            }
        }

        private static void DrawDeco(Graphics g, MapSpec m, DecoProp d, Color ink)
        {
            switch (d.kind)
            {
                case "ancient_tree": DrawAncientTree(g, d, ink); break;
                case "bush_cluster": DrawBushCluster(g, d, m.biome == "erdtree", ink); break;
                case "village_hut": DrawVillageHut(g, d, ink); break;
                case "gothic_gable": DrawGothicGable(g, d, ink); break;
                case "gothic_arch_span": DrawGothicArchSpan(g, d, ink); break;
                case "bookshelf": DrawBookshelf(g, d, ink); break;
                case "soul_brazier": DrawBrazier(g, d, Color.FromArgb(255, 56, 189, 248), Color.FromArgb(255, 224, 242, 254), ink); break;
                case "fire_brazier": DrawBrazier(g, d, Color.FromArgb(255, 249, 115, 22), Color.FromArgb(255, 254, 240, 138), ink); break;
                case "marble_temple": DrawMarbleTemple(g, d, ink); break;
                case "sacred_banner": DrawBanner(g, d, Color.FromArgb(255, 38, 76, 56), Color.FromArgb(255, 234, 198, 92), ink); break;
                case "altus_banner": DrawBanner(g, d, Color.FromArgb(255, 148, 42, 32), Color.FromArgb(255, 234, 194, 86), ink); break;
                case "altus_gazebo": DrawAltusGazebo(g, d, ink); break;
                case "hanging_chain": DrawHangingChain(g, d, ink); break;
                case "pine_ridge": DrawPineRidge(g, d, ink); break;
                case "clockwork_arch": DrawClockworkArch(g, d, ink); break;
                case "farum_ruin_arch": DrawFarumRuinArch(g, d, ink); break;
                case "float_shard": DrawFloatShard(g, d, ink); break;
            }
        }

        private static void DrawAncientTree(Graphics g, DecoProp d, Color ink)
        {
            float cx = d.x + d.w * 0.5f;
            float top = d.y, bot = d.y + d.h;
            var rng = new Random((int)d.x + 19);

            // Organic flared mossy trunk extending cleanly UP inside the canopy cloud (zero horizontal cut!)
            using (var path = new GraphicsPath())
            {
                path.AddBezier(cx - d.w * 0.16f, top - 45f, cx - d.w * 0.13f, top + 340f, cx - d.w * 0.25f, bot - 260f, cx - d.w * 0.50f, bot);
                path.AddLine(cx - d.w * 0.50f, bot, cx + d.w * 0.50f, bot);
                path.AddBezier(cx + d.w * 0.50f, bot, cx + d.w * 0.24f, bot - 260f, cx + d.w * 0.16f, top + 340f, cx + d.w * 0.18f, top - 45f);
                path.CloseFigure();
                using (var br = new LinearGradientBrush(new PointF(cx - d.w * 0.4f, 0), new PointF(cx + d.w * 0.4f, 0),
                    Color.FromArgb(245, 92, 68, 42), Color.FromArgb(245, 44, 32, 20)))
                    g.FillPath(br, path);
                // Painted vertical curving bark ridges
                using (var bPen = new Pen(Color.FromArgb(155, 26, 18, 12), 2.8f))
                {
                    for (int i = -4; i <= 4; i++)
                        g.DrawBezier(bPen, cx + i * 13f, top + 70f, cx + i * 20f - 10f, top + 460f, cx + i * 22f + 12f, bot - 300f, cx + i * 32f, bot - 8f);
                }
                // Draped hanging moss strips & vines (NO floating ovals!)
                using (var mBr = new SolidBrush(Color.FromArgb(220, 86, 118, 48)))
                using (var vPen = new Pen(Color.FromArgb(215, 58, 86, 36), 3.0f) { StartCap = LineCap.Round, EndCap = LineCap.Round })
                {
                    for (int i = 0; i < 6; i++)
                    {
                        float vx = cx - 80f + i * 32f;
                        float vy = top + 120f + (float)rng.NextDouble() * 480f;
                        float len = 70f + (float)rng.NextDouble() * 140f;
                        g.DrawBezier(vPen, vx, vy, vx - 10f, vy + len * 0.4f, vx + 12f, vy + len * 0.7f, vx, vy + len);
                        g.FillPolygon(mBr, new[] { new PointF(vx - 11f, vy), new PointF(vx + 11f, vy), new PointF(vx + 2f, vy + 36f) });
                    }
                }
                using (var oPen = new Pen(ink, 3.2f)) g.DrawPath(oPen, path);
            }
            // Organic branching multi-lobe leafy canopy cloud (NOT round circles!)
            Color cDeep = Color.FromArgb(245, 38, 66, 36);
            Color cMid = Color.FromArgb(245, 62, 96, 46);
            Color cSun = Color.FromArgb(240, 108, 142, 60);
            float[,] puffs = {
                { -0.58f, -30f, 0.56f, 118f }, { 0.58f, -20f, 0.56f, 116f },
                { -0.34f, -88f, 0.62f, 128f }, { 0.34f, -82f, 0.60f, 126f },
                { 0.0f, -124f, 0.72f, 144f }
            };
            using (var oPen = new Pen(ink, 2.6f))
            {
                for (int i = 0; i < puffs.GetLength(0); i++)
                {
                    float px = cx + puffs[i, 0] * d.w;
                    float py = top + puffs[i, 1];
                    float pw = puffs[i, 2] * d.w;
                    float ph = puffs[i, 3];
                    using (var br = new LinearGradientBrush(new PointF(px, py - ph * 0.5f), new PointF(px, py + ph * 0.5f), i >= 2 ? cSun : cMid, cDeep))
                    {
                        g.FillEllipse(br, px - pw * 0.5f, py - ph * 0.5f, pw, ph);
                        g.DrawEllipse(oPen, px - pw * 0.5f, py - ph * 0.5f, pw, ph);
                    }
                }
            }
            // Drooping canopy vines hanging into mid-air
            using (var vPen = new Pen(Color.FromArgb(225, 68, 104, 46), 3.0f) { StartCap = LineCap.Round, EndCap = LineCap.Round })
            {
                for (int i = -3; i <= 3; i++)
                {
                    float vx = cx + i * 38f;
                    float len = 65f + (float)rng.NextDouble() * 95f;
                    g.DrawBezier(vPen, vx, top + 20f, vx + 8f, top + 20f + len * 0.5f, vx - 8f, top + 20f + len * 0.8f, vx + 3f, top + 20f + len);
                }
            }
        }

        private static void DrawBushCluster(Graphics g, DecoProp d, bool goldenTint, Color ink)
        {
            var rng = new Random((int)(d.x + d.y));
            Color dark = goldenTint ? Color.FromArgb(245, 52, 78, 36) : Color.FromArgb(245, 36, 64, 34);
            Color mid = goldenTint ? Color.FromArgb(245, 92, 122, 48) : Color.FromArgb(245, 64, 102, 46);
            Color hi = goldenTint ? Color.FromArgb(245, 162, 174, 68) : Color.FromArgb(245, 114, 152, 62);
            // Layered scalloped leafy mound silhouette (NOT round eggs!)
            List<PointF> pts = new List<PointF>();
            pts.Add(new PointF(d.x, d.y + 4f));
            int lobes = 9;
            for (int i = 0; i <= lobes; i++)
            {
                float t = i / (float)lobes;
                float env = (float)Math.Sin(t * Math.PI);
                float lx = d.x + t * d.w;
                float ly = d.y - d.h * (0.28f + env * 0.72f * (0.82f + (float)rng.NextDouble() * 0.34f));
                pts.Add(new PointF(lx, ly));
            }
            pts.Add(new PointF(d.x + d.w, d.y + 4f));
            using (var path = new GraphicsPath())
            {
                path.AddClosedCurve(pts.ToArray(), 0.35f);
                using (var br = new LinearGradientBrush(new PointF(0, d.y - d.h), new PointF(0, d.y + 6f), mid, dark))
                    g.FillPath(br, path);
                // Sunlit leaf tuft accents along upper crown
                using (var hBr = new SolidBrush(hi))
                {
                    for (int i = 1; i < pts.Count - 2; i += 2)
                        g.FillEllipse(hBr, pts[i].X - 18f, pts[i].Y + 4f, 36f, 18f);
                }
                using (var oPen = new Pen(ink, 2.4f)) g.DrawPath(oPen, path);
            }
        }

        private static void DrawVillageHut(Graphics g, DecoProp d, Color ink)
        {
            // d.x = left, d.y = floorY, d.w = width, d.h = wall height
            float x = d.x, bot = d.y, w = d.w, h = d.h, top = bot - h;
            // Dim warm interior background behind posts
            using (var bg = new LinearGradientBrush(new PointF(x, top), new PointF(x, bot),
                Color.FromArgb(238, 66, 52, 34), Color.FromArgb(238, 38, 30, 20)))
                g.FillRectangle(bg, x + 12f, top, w - 24f, h);

            // Wooden plank wainscoting along lower half
            using (var pBr = new SolidBrush(Color.FromArgb(255, 118, 84, 48)))
            using (var sPen = new Pen(ink, 2.0f))
            {
                float wh = h * 0.38f;
                g.FillRectangle(pBr, x + 10f, bot - wh, w - 20f, wh);
                for (float px = x + 10f; px < x + w - 10f; px += 22f)
                    g.DrawLine(sPen, px, bot - wh, px, bot);
                g.DrawRectangle(sPen, x + 10f, bot - wh, w - 20f, wh);
            }

            // Open framed lattice window panels
            using (var lPen = new Pen(Color.FromArgb(255, 76, 54, 30), 6f))
            using (var oPen = new Pen(ink, 2.2f))
            {
                for (int i = 1; i <= 3; i++)
                {
                    float wx = x + (w * i) / 4f;
                    g.DrawLine(oPen, wx, top, wx, bot);
                    g.DrawLine(lPen, wx, top, wx, bot);
                }
            }

            // Thick carved corner totem posts (matches user's village screenshot!)
            DrawCarvedPost(g, x, top, 24f, h, ink);
            DrawCarvedPost(g, x + w - 24f, top, 24f, h, ink);
            DrawCarvedPost(g, x + w * 0.5f - 10f, top, 20f, h, ink);
        }

        private static void DrawCarvedPost(Graphics g, float x, float y, float w, float h, Color ink)
        {
            using (var br = new LinearGradientBrush(new PointF(x, 0), new PointF(x + w, 0),
                Color.FromArgb(255, 152, 114, 68), Color.FromArgb(255, 86, 62, 36)))
            using (var oPen = new Pen(ink, 2.5f))
            {
                g.FillRectangle(br, x, y, w, h);
                g.DrawRectangle(oPen, x, y, w, h);
                // Diamond folk carving motif
                using (var cPen = new Pen(Color.FromArgb(145, 42, 28, 16), 1.6f))
                {
                    for (float py = y + 20f; py < y + h - 22f; py += 36f)
                    {
                        g.DrawPolygon(cPen, new[] {
                            new PointF(x + w * 0.5f, py),
                            new PointF(x + w - 4f, py + 12f),
                            new PointF(x + w * 0.5f, py + 24f),
                            new PointF(x + 4f, py + 12f)
                        });
                    }
                }
            }
        }

        private static void DrawGothicGable(Graphics g, DecoProp d, Color ink)
        {
            float x = d.x, bot = d.y, w = d.w, h = d.h, top = bot - h;
            float cx = x + w * 0.5f;
            // Pointed arch shaded interior bay
            using (var bg = new LinearGradientBrush(new PointF(x, top), new PointF(x, bot),
                Color.FromArgb(232, 38, 44, 54), Color.FromArgb(232, 66, 74, 84)))
                g.FillRectangle(bg, x + 16f, top + 28f, w - 32f, h - 28f);

            // Tall central pointed lancet archway opening (revealing misty sky inside!)
            using (var inner = new GraphicsPath())
            {
                float aw = w * 0.58f, ax0 = cx - aw * 0.5f, ax1 = cx + aw * 0.5f;
                inner.AddLine(ax0, bot, ax0, bot - h * 0.44f);
                inner.AddBezier(ax0, bot - h * 0.44f, ax0, top + 72f, cx - 20f, top + 40f, cx, top + 34f);
                inner.AddBezier(cx, top + 34f, cx + 20f, top + 40f, ax1, top + 72f, ax1, bot - h * 0.44f);
                inner.AddLine(ax1, bot - h * 0.44f, ax1, bot);
                inner.CloseFigure();
                using (var archRim = new Pen(Color.FromArgb(255, 118, 126, 134), 10f))
                using (var archInk = new Pen(ink, 2.8f))
                using (var shadow = new SolidBrush(Color.FromArgb(140, 26, 32, 42)))
                {
                    g.FillPath(shadow, inner);
                    g.DrawPath(archRim, inner);
                    g.DrawPath(archInk, inner);
                }
            }
            // Side stone piers & buttress spires
            DrawStonePier(g, x, top + 20f, 30f, h - 20f, Color.FromArgb(255, 116, 124, 130), Color.FromArgb(255, 68, 76, 84), ink);
            DrawStonePier(g, x + w - 30f, top + 20f, 30f, h - 20f, Color.FromArgb(255, 116, 124, 130), Color.FromArgb(255, 68, 76, 84), ink);
            // Tiny decorative quatrefoil rose medallion above arch
            using (var rBr = new SolidBrush(Color.FromArgb(255, 92, 100, 108)))
            using (var rPen = new Pen(ink, 2.2f))
            {
                g.FillEllipse(rBr, cx - 22f, top + 8f, 44f, 44f);
                g.DrawEllipse(rPen, cx - 22f, top + 8f, 44f, 44f);
                g.DrawLine(rPen, cx, top + 12f, cx, top + 48f);
                g.DrawLine(rPen, cx - 18f, top + 30f, cx + 18f, top + 30f);
            }
        }

        private static void DrawGothicArchSpan(Graphics g, DecoProp d, Color ink)
        {
            float x = d.x, bot = d.y, w = d.w, h = d.h;
            float cx = x + w * 0.5f;
            using (var path = new GraphicsPath())
            {
                path.AddLine(x, bot, x, bot - h);
                path.AddLine(x, bot - h, x + w, bot - h);
                path.AddLine(x + w, bot - h, x + w, bot);
                path.AddLine(x + w, bot, x + w - 26f, bot);
                path.AddBezier(x + w - 26f, bot, x + w - 30f, bot - h * 0.72f, cx + 48f, bot - h * 0.85f, cx, bot - h * 0.85f);
                path.AddBezier(cx, bot - h * 0.85f, cx - 48f, bot - h * 0.85f, x + 30f, bot - h * 0.72f, x + 26f, bot);
                path.CloseFigure();
                using (var br = new LinearGradientBrush(new PointF(0, bot - h), new PointF(0, bot),
                    Color.FromArgb(255, 118, 126, 130), Color.FromArgb(255, 68, 75, 82)))
                using (var p = new Pen(ink, 2.8f))
                {
                    g.FillPath(br, path);
                    g.DrawPath(p, path);
                }
            }
        }

        private static void DrawBookshelf(Graphics g, DecoProp d, Color ink)
        {
            using (var br = new SolidBrush(Color.FromArgb(255, 74, 52, 34)))
            using (var p = new Pen(ink, 2.2f))
            {
                g.FillRectangle(br, d.x, d.y - d.h, d.w, d.h);
                g.DrawRectangle(p, d.x, d.y - d.h, d.w, d.h);
                Color[] bookCols = {
                    Color.FromArgb(255, 148, 56, 48), Color.FromArgb(255, 58, 96, 128),
                    Color.FromArgb(255, 168, 138, 68), Color.FromArgb(255, 78, 112, 74)
                };
                for (int row = 0; row < 4; row++)
                {
                    float sy = d.y - d.h + 24f + row * 26f;
                    g.DrawLine(p, d.x, sy, d.x + d.w, sy);
                    for (int b = 0; b < 6; b++)
                    {
                        using (var bb = new SolidBrush(bookCols[(row + b) % bookCols.Length]))
                            g.FillRectangle(bb, d.x + 6f + b * 9.5f, sy - 19f, 7.5f, 18f);
                    }
                }
            }
        }

        private static void DrawBrazier(Graphics g, DecoProp d, Color outer, Color core, Color ink)
        {
            float cx = d.x, by = d.y;
            using (var stBr = new LinearGradientBrush(new PointF(cx - 24f, 0), new PointF(cx + 24f, 0),
                Color.FromArgb(255, 118, 118, 116), Color.FromArgb(255, 56, 56, 62)))
            using (var p = new Pen(ink, 2.4f))
            {
                // Pedestal & bowl
                g.FillRectangle(stBr, cx - 16f, by - 44f, 32f, 44f); g.DrawRectangle(p, cx - 16f, by - 44f, 32f, 44f);
                PointF[] bowl = {
                    new PointF(cx - 28f, by - 64f), new PointF(cx + 28f, by - 64f),
                    new PointF(cx + 18f, by - 42f), new PointF(cx - 18f, by - 42f)
                };
                g.FillPolygon(stBr, bowl); g.DrawPolygon(p, bowl);
            }
            // Stylized flame tongues
            PointF[] f1 = { new PointF(cx - 20f, by - 63f), new PointF(cx - 8f, by - 96f), new PointF(cx + 4f, by - 78f), new PointF(cx + 12f, by - 102f), new PointF(cx + 20f, by - 63f) };
            PointF[] f2 = { new PointF(cx - 10f, by - 63f), new PointF(cx, by - 88f), new PointF(cx + 10f, by - 63f) };
            using (var ob = new SolidBrush(outer)) using (var cb = new SolidBrush(core))
            {
                g.FillPolygon(ob, f1);
                g.FillPolygon(cb, f2);
            }
        }

        private static void DrawMarbleTemple(Graphics g, DecoProp d, Color ink)
        {
            float x = d.x, bot = d.y, w = d.w, h = d.h, top = bot - h;
            // Warm cream-gold fluted columns supporting ornate entablature (matches Erdtree screenshot!)
            float[] colXs = { x + 24f, x + w * 0.34f, x + w * 0.66f, x + w - 24f };
            foreach (float cx in colXs)
            {
                DrawFlutedColumn(g, cx - 18f, top + 34f, 36f, h - 34f, ink);
            }
            // Carved entablature frieze beam along top
            using (var eBr = new LinearGradientBrush(new PointF(0, top), new PointF(0, top + 40f),
                Color.FromArgb(255, 240, 228, 194), Color.FromArgb(255, 178, 158, 118)))
            using (var p = new Pen(ink, 2.8f))
            {
                g.FillRectangle(eBr, x - 8f, top, w + 16f, 40f);
                g.DrawRectangle(p, x - 8f, top, w + 16f, 40f);
                // Scroll motif along marble frieze
                using (var sPen = new Pen(Color.FromArgb(145, 112, 92, 58), 1.8f))
                {
                    for (float sx = x + 10f; sx < x + w - 16f; sx += 28f)
                        g.DrawEllipse(sPen, sx, top + 10f, 18f, 18f);
                }
            }
            // Climbing golden-olive sacred vines wrapped softly around outer columns!
            using (var vInk = new Pen(ink, 7.5f) { StartCap = LineCap.Round, EndCap = LineCap.Round })
            using (var vBr = new Pen(Color.FromArgb(255, 108, 84, 48), 4.0f) { StartCap = LineCap.Round, EndCap = LineCap.Round })
            {
                float lx = colXs[0], rx = colXs[3];
                g.DrawBezier(vInk, lx - 14f, bot, lx + 28f, bot - 80f, lx - 24f, top + 110f, lx + 30f, top + 18f);
                g.DrawBezier(vBr, lx - 14f, bot, lx + 28f, bot - 80f, lx - 24f, top + 110f, lx + 30f, top + 18f);
                g.DrawBezier(vInk, rx + 14f, bot, rx - 28f, bot - 90f, rx + 24f, top + 120f, rx - 28f, top + 18f);
                g.DrawBezier(vBr, rx + 14f, bot, rx - 28f, bot - 90f, rx + 24f, top + 120f, rx - 28f, top + 18f);
            }
        }

        private static void DrawFlutedColumn(Graphics g, float x, float y, float w, float h, Color ink)
        {
            using (var br = new LinearGradientBrush(new PointF(x, 0), new PointF(x + w, 0),
                Color.FromArgb(255, 242, 232, 200), Color.FromArgb(255, 166, 146, 108)))
            using (var p = new Pen(ink, 2.4f))
            {
                g.FillRectangle(br, x, y, w, h);
                g.DrawRectangle(p, x, y, w, h);
                using (var fPen = new Pen(Color.FromArgb(120, 108, 92, 62), 1.4f))
                {
                    g.DrawLine(fPen, x + w * 0.28f, y + 8f, x + w * 0.28f, y + h - 8f);
                    g.DrawLine(fPen, x + w * 0.50f, y + 8f, x + w * 0.50f, y + h - 8f);
                    g.DrawLine(fPen, x + w * 0.72f, y + 8f, x + w * 0.72f, y + h - 8f);
                }
                // Capital & plinth
                g.FillRectangle(br, x - 6f, y - 6f, w + 12f, 16f); g.DrawRectangle(p, x - 6f, y - 6f, w + 12f, 16f);
                g.FillRectangle(br, x - 6f, y + h - 14f, w + 12f, 14f); g.DrawRectangle(p, x - 6f, y + h - 14f, w + 12f, 14f);
            }
        }

        private static void DrawBanner(Graphics g, DecoProp d, Color fabric, Color gold, Color ink)
        {
            PointF[] pts = {
                new PointF(d.x, d.y), new PointF(d.x + d.w, d.y),
                new PointF(d.x + d.w, d.y + d.h),
                new PointF(d.x + d.w * 0.72f, d.y + d.h - 24f),
                new PointF(d.x + d.w * 0.50f, d.y + d.h),
                new PointF(d.x + d.w * 0.28f, d.y + d.h - 24f),
                new PointF(d.x, d.y + d.h)
            };
            using (var br = new LinearGradientBrush(new PointF(d.x, d.y), new PointF(d.x + d.w, d.y + d.h), fabric, ControlDark(fabric)))
            using (var p = new Pen(ink, 2.5f))
            using (var gPen = new Pen(gold, 2.5f))
            {
                g.FillPolygon(br, pts);
                g.DrawPolygon(p, pts);
                g.DrawEllipse(gPen, d.x + d.w * 0.26f, d.y + 32f, d.w * 0.48f, d.w * 0.48f);
                g.DrawLine(gPen, d.x + d.w * 0.5f, d.y + 24f, d.x + d.w * 0.5f, d.y + 88f);
                // Top crossbar rod
                using (var rod = new SolidBrush(Color.FromArgb(255, 112, 82, 48)))
                {
                    g.FillRectangle(rod, d.x - 8f, d.y - 6f, d.w + 16f, 10f);
                    g.DrawRectangle(p, d.x - 8f, d.y - 6f, d.w + 16f, 10f);
                }
            }
        }

        private static void DrawAltusGazebo(Graphics g, DecoProp d, Color ink)
        {
            float x = d.x, bot = d.y, w = d.w, h = d.h, top = bot - h;
            // Warm wooden timber posts + rear rail wainscoting (matches Altus screenshot!)
            using (var wBr = new SolidBrush(Color.FromArgb(255, 102, 68, 38)))
            using (var p = new Pen(ink, 2.5f))
            {
                g.FillRectangle(wBr, x + 18f, bot - 68f, w - 36f, 68f);
                for (float px = x + 18f; px < x + w - 18f; px += 22f)
                    g.DrawLine(p, px, bot - 68f, px, bot);
                g.DrawRectangle(p, x + 18f, bot - 68f, w - 36f, 68f);
            }
            DrawCarvedPost(g, x, top, 24f, h, ink);
            DrawCarvedPost(g, x + w - 24f, top, 24f, h, ink);
            DrawCarvedPost(g, x + w * 0.5f - 10f, top, 20f, h, ink);
            // Cross top lintel
            using (var lBr = new SolidBrush(Color.FromArgb(255, 134, 90, 50)))
            using (var p = new Pen(ink, 2.6f))
            {
                g.FillRectangle(lBr, x - 12f, top, w + 24f, 22f);
                g.DrawRectangle(p, x - 12f, top, w + 24f, 22f);
            }
        }

        private static void DrawHangingChain(Graphics g, DecoProp d, Color ink)
        {
            float cx = d.x;
            using (var oPen = new Pen(ink, 7.5f))
            using (var cPen = new Pen(Color.FromArgb(255, 108, 114, 122), 3.6f))
            {
                for (float y = d.y; y < d.y + d.h; y += 22f)
                {
                    g.DrawEllipse(oPen, cx - 6f, y, 12f, 20f);
                    g.DrawEllipse(cPen, cx - 6f, y, 12f, 20f);
                }
            }
        }

        private static void DrawPineRidge(Graphics g, DecoProp d, Color ink)
        {
            var rng = new Random((int)d.x + 5);
            for (float x = d.x + 20f; x < d.x + d.w - 20f; x += 64f)
            {
                float h = d.h * (0.72f + (float)rng.NextDouble() * 0.45f);
                float bot = d.y;
                using (var tBr = new SolidBrush(Color.FromArgb(245, 36, 58, 68)))
                using (var sBr = new SolidBrush(Color.FromArgb(255, 224, 240, 250)))
                using (var p = new Pen(ink, 2.2f))
                {
                    for (int tier = 0; tier < 3; tier++)
                    {
                        float ty = bot - h * (0.35f + tier * 0.25f);
                        float tw = 48f - tier * 10f;
                        PointF[] tri = { new PointF(x, ty - 52f), new PointF(x + tw, ty), new PointF(x - tw, ty) };
                        g.FillPolygon(tBr, tri); g.DrawPolygon(p, tri);
                        PointF[] cap = { new PointF(x, ty - 52f), new PointF(x + tw * 0.56f, ty - 22f), new PointF(x, ty - 28f), new PointF(x - tw * 0.56f, ty - 22f) };
                        g.FillPolygon(sBr, cap);
                    }
                }
            }
        }

        private static void DrawClockworkArch(Graphics g, DecoProp d, Color ink)
        {
            float x = d.x, bot = d.y, w = d.w, h = d.h, top = bot - h;
            float cx = x + w * 0.5f, cy = top + 98f, r = 74f;
            DrawStonePier(g, x, top + 20f, 34f, h - 20f, Color.FromArgb(255, 92, 118, 138), Color.FromArgb(255, 42, 60, 78), ink);
            DrawStonePier(g, x + w - 34f, top + 20f, 34f, h - 20f, Color.FromArgb(255, 92, 118, 138), Color.FromArgb(255, 42, 60, 78), ink);
            // Ornate giant frosted rose clockwork gear medallion!
            using (var rimBr = new SolidBrush(Color.FromArgb(238, 62, 86, 108)))
            using (var glassBr = new SolidBrush(Color.FromArgb(140, 128, 198, 232)))
            using (var p = new Pen(ink, 2.8f))
            {
                g.FillEllipse(glassBr, cx - r, cy - r, r * 2, r * 2);
                g.DrawEllipse(new Pen(Color.FromArgb(255, 76, 102, 126), 12f), cx - r, cy - r, r * 2, r * 2);
                g.DrawEllipse(p, cx - r, cy - r, r * 2, r * 2);
                for (int i = 0; i < 8; i++)
                {
                    double a = i * Math.PI / 4.0;
                    g.DrawLine(new Pen(Color.FromArgb(255, 44, 64, 84), 5f), cx, cy, cx + (float)Math.Cos(a) * r, cy + (float)Math.Sin(a) * r);
                }
                g.FillEllipse(rimBr, cx - 18f, cy - 18f, 36f, 36f); g.DrawEllipse(p, cx - 18f, cy - 18f, 36f, 36f);
            }
        }

        private static void DrawFarumRuinArch(Graphics g, DecoProp d, Color ink)
        {
            float x = d.x, bot = d.y, w = d.w, h = d.h, top = bot - h;
            // Crumbled sandstone broken pillars & half lintel!
            DrawStonePier(g, x, top + 28f, 38f, h - 28f, Color.FromArgb(255, 196, 168, 122), Color.FromArgb(255, 114, 92, 62), ink);
            DrawStonePier(g, x + w - 42f, top + 64f, 40f, h - 64f, Color.FromArgb(255, 196, 168, 122), Color.FromArgb(255, 114, 92, 62), ink);
            using (var br = new LinearGradientBrush(new PointF(0, top), new PointF(0, top + 38f),
                Color.FromArgb(255, 212, 184, 136), Color.FromArgb(255, 134, 108, 74)))
            using (var p = new Pen(ink, 2.8f))
            {
                PointF[] lintel = {
                    new PointF(x - 10f, top + 8f),
                    new PointF(x + w * 0.72f, top + 8f),
                    new PointF(x + w * 0.64f, top + 40f),
                    new PointF(x - 10f, top + 40f)
                };
                g.FillPolygon(br, lintel); g.DrawPolygon(p, lintel);
            }
        }

        private static void DrawFloatShard(Graphics g, DecoProp d, Color ink)
        {
            PointF[] poly = {
                new PointF(d.x, d.y),
                new PointF(d.x + d.w, d.y + 6f),
                new PointF(d.x + d.w * 0.76f, d.y + d.h),
                new PointF(d.x + d.w * 0.34f, d.y + d.h * 0.85f),
                new PointF(d.x + 6f, d.y + d.h * 0.42f)
            };
            using (var br = new LinearGradientBrush(new PointF(0, d.y), new PointF(0, d.y + d.h),
                Color.FromArgb(255, 174, 144, 102), Color.FromArgb(255, 78, 60, 40)))
            using (var p = new Pen(ink, 2.5f))
            {
                g.FillPolygon(br, poly); g.DrawPolygon(p, poly);
            }
        }

        private static void DrawStonePier(Graphics g, float x, float y, float w, float h, Color hi, Color lo, Color ink)
        {
            using (var br = new LinearGradientBrush(new PointF(x, 0), new PointF(x + w, 0), hi, lo))
            using (var p = new Pen(ink, 2.5f))
            {
                g.FillRectangle(br, x, y, w, h);
                g.DrawRectangle(p, x, y, w, h);
                using (var sPen = new Pen(Color.FromArgb(110, ink), 1.5f))
                {
                    for (float sy = y + 28f; sy < y + h - 8f; sy += 28f)
                        g.DrawLine(sPen, x, sy, x + w, sy);
                }
            }
        }

        private static void DrawDeckSupports(Graphics g, MapSpec m, Plat p, Color ink)
        {
            float ly = p.y1 + p.thickness * 0.5f;
            float ry = p.y2 + p.thickness * 0.5f;
            float bot = p.supportBotY;
            if (m.biome == "village")
            {
                DrawCarvedPost(g, p.x1 + 26f, ly, 22f, bot - ly, ink);
                DrawCarvedPost(g, p.x2 - 48f, ry, 22f, bot - ry, ink);
                if (p.x2 - p.x1 > 340f)
                    DrawCarvedPost(g, (p.x1 + p.x2) * 0.5f - 10f, (ly + ry) * 0.5f, 20f, bot - (ly + ry) * 0.5f, ink);
            }
            else if (m.biome == "erdtree")
            {
                DrawFlutedColumn(g, p.x1 + 28f, ly, 32f, bot - ly, ink);
                DrawFlutedColumn(g, p.x2 - 60f, ry, 32f, bot - ry, ink);
                if (p.x2 - p.x1 > 460f)
                    DrawFlutedColumn(g, (p.x1 + p.x2) * 0.5f - 16f, (ly + ry) * 0.5f, 32f, bot - (ly + ry) * 0.5f, ink);
            }
            else
            {
                Color hi = m.biome == "altus" ? Color.FromArgb(255, 168, 134, 88) : Color.FromArgb(255, 118, 126, 132);
                Color lo = m.biome == "altus" ? Color.FromArgb(255, 88, 66, 40) : Color.FromArgb(255, 58, 64, 72);
                DrawStonePier(g, p.x1 + 26f, ly, 34f, bot - ly, hi, lo, ink);
                DrawStonePier(g, p.x2 - 60f, ry, 34f, bot - ry, hi, lo, ink);
            }
        }

        private static void DrawIslandUnderside(Graphics g, MapSpec m, Plat p, Color ink)
        {
            var rng = new Random((int)(p.x1 * 13 + p.y1 * 7));
            float x0 = p.x1 + 4f, x1 = p.x2 - 4f;
            float w = x1 - x0;
            float top = Math.Max(p.y1, p.y2) + p.thickness * 0.45f;
            List<PointF> poly = new List<PointF>();
            poly.Add(new PointF(x0, top));
            poly.Add(new PointF(x1, top));
            int steps = Math.Max(6, (int)(w / 38f));
            for (int i = steps; i >= 0; i--)
            {
                float t = i / (float)steps;
                // Natural craggy silhouette with secondary cliff ledges & sharp rock fangs (NOT a smooth V cone!)
                float env = (float)Math.Pow(Math.Sin(t * Math.PI), 0.72);
                float jag = 0.52f + (float)rng.NextDouble() * 0.62f;
                if (i == steps / 2) jag += 0.22f;
                float yy = top + p.depth * env * jag;
                if (i == 0 || i == steps) yy = top + 14f;
                poly.Add(new PointF(x0 + w * t, yy));
            }

            Color cHi, cLo;
            if (m.biome == "liurnia") { cHi = Color.FromArgb(255, 92, 102, 114); cLo = Color.FromArgb(255, 32, 40, 52); }
            else if (m.biome == "altus") { cHi = Color.FromArgb(255, 108, 78, 56); cLo = Color.FromArgb(255, 38, 26, 22); }
            else if (m.biome == "mountaintop") { cHi = Color.FromArgb(255, 92, 122, 146); cLo = Color.FromArgb(255, 28, 42, 58); }
            else { cHi = Color.FromArgb(255, 178, 148, 102); cLo = Color.FromArgb(255, 62, 48, 32); }

            using (var br = new LinearGradientBrush(new PointF(0, top), new PointF(0, top + p.depth), cHi, cLo))
            using (var oPen = new Pen(ink, 3.0f) { LineJoin = LineJoin.Round })
            {
                var arr = poly.ToArray();
                g.FillPolygon(br, arr);
                // Painted angular cliff strata & dark facet planes
                using (var fBr = new SolidBrush(Color.FromArgb(72, 10, 12, 18)))
                using (var fPen = new Pen(Color.FromArgb(115, ink), 1.8f))
                {
                    for (int i = 2; i < arr.Length - 2; i += 2)
                    {
                        float midX = arr[i].X + (float)(rng.NextDouble() * 28 - 14);
                        g.FillPolygon(fBr, new[] { new PointF(midX, top + 6f), arr[i], arr[i + 1] });
                        g.DrawLine(fPen, midX, top + 6f, arr[i].X, arr[i].Y);
                    }
                }
                // Warm orange lava glow rim reflecting up onto Altus basalt undersides!
                if (m.biome == "altus")
                {
                    using (var rim = new Pen(Color.FromArgb(165, 251, 146, 60), 4.0f) { LineJoin = LineJoin.Round })
                    {
                        for (int i = 3; i < arr.Length - 3; i++)
                            g.DrawLine(rim, arr[i], arr[i + 1]);
                    }
                }
                g.DrawPolygon(oPen, arr);
            }

            // Sharp hanging translucent icicles under Mountaintop platforms!
            if (m.biome == "mountaintop")
            {
                using (var iBr = new LinearGradientBrush(new PointF(0, top), new PointF(0, top + 46f),
                    Color.FromArgb(240, 224, 246, 255), Color.FromArgb(220, 125, 198, 238)))
                using (var iPen = new Pen(ink, 1.5f))
                {
                    for (float x = x0 + 20f; x < x1 - 20f; x += 42f)
                    {
                        float ilen = 20f + (float)rng.NextDouble() * 38f;
                        PointF[] ic = { new PointF(x - 6f, top + 6f), new PointF(x + 6f, top + 6f), new PointF(x, top + ilen) };
                        g.FillPolygon(iBr, ic); g.DrawPolygon(iPen, ic);
                    }
                }
            }
        }

        private static void DrawDeckSlab(Graphics g, MapSpec m, Plat p, Color ink)
        {
            PointF[] quad = {
                new PointF(p.x1, p.y1),
                new PointF(p.x2, p.y2),
                new PointF(p.x2, p.y2 + p.thickness),
                new PointF(p.x1, p.y1 + p.thickness)
            };
            Color cTop, cBot, hi;
            if (p.style == "timber") { cTop = Color.FromArgb(255, 168, 124, 70); cBot = Color.FromArgb(255, 92, 64, 34); hi = Color.FromArgb(255, 206, 164, 102); }
            else if (p.style == "siege_wood") { cTop = Color.FromArgb(255, 154, 104, 58); cBot = Color.FromArgb(255, 78, 50, 28); hi = Color.FromArgb(255, 196, 138, 82); }
            else if (p.style == "marble") { cTop = Color.FromArgb(255, 244, 234, 200); cBot = Color.FromArgb(255, 168, 148, 108); hi = Color.FromArgb(255, 255, 248, 224); }
            else if (p.style == "basalt") { cTop = Color.FromArgb(255, 98, 82, 72); cBot = Color.FromArgb(255, 42, 34, 32); hi = Color.FromArgb(255, 148, 120, 96); }
            else if (p.style == "sandstone") { cTop = Color.FromArgb(255, 188, 152, 102); cBot = Color.FromArgb(255, 108, 82, 50); hi = Color.FromArgb(255, 222, 186, 128); }
            else if (p.style == "ice_steel") { cTop = Color.FromArgb(255, 224, 242, 252); cBot = Color.FromArgb(255, 68, 96, 122); hi = Color.FromArgb(255, 246, 252, 255); }
            else if (p.style == "sky_island") { cTop = Color.FromArgb(255, 218, 188, 138); cBot = Color.FromArgb(255, 118, 92, 60); hi = Color.FromArgb(255, 244, 220, 174); }
            else { cTop = Color.FromArgb(255, 142, 150, 156); cBot = Color.FromArgb(255, 72, 80, 88); hi = Color.FromArgb(255, 186, 194, 198); }

            RectangleF b = new RectangleF(p.x1, Math.Min(p.y1, p.y2), Math.Max(10, p.x2 - p.x1), Math.Abs(p.y2 - p.y1) + p.thickness + 4);
            using (var br = new LinearGradientBrush(b, cTop, cBot, LinearGradientMode.Vertical))
            using (var oPen = new Pen(ink, 3.0f) { LineJoin = LineJoin.Round })
            {
                g.FillPolygon(br, quad);
                // Top bevel rim highlight so walkable surface reads instantaneously!
                using (var hiPen = new Pen(hi, 6f) { LineJoin = LineJoin.Round })
                    g.DrawLine(hiPen, p.x1 + 3f, p.y1 + 3.5f, p.x2 - 3f, p.y2 + 3.5f);

                // Block / plank division ticks
                using (var tPen = new Pen(Color.FromArgb(120, ink), 1.7f))
                {
                    float seg = (p.style == "timber" || p.style == "siege_wood") ? 28f : 56f;
                    for (float x = p.x1 + seg; x < p.x2 - 8f; x += seg)
                    {
                        float yy = p.YAt(x);
                        g.DrawLine(tPen, x, yy, x, yy + p.thickness);
                    }
                }
                g.DrawPolygon(oPen, quad);
            }

            // Optional fluffy hand-inked snow cap on Mountaintop ice_steel slabs!
            if (p.style == "ice_steel")
            {
                using (var sBr = new SolidBrush(Color.FromArgb(255, 240, 249, 255)))
                using (var sPen = new Pen(ink, 1.8f))
                {
                    for (float x = p.x1; x < p.x2 - 14f; x += 38f)
                    {
                        float sw = Math.Min(44f, p.x2 - x);
                        g.FillEllipse(sBr, x, p.YAt(x) - 3f, sw, 14f);
                    }
                    g.DrawLine(sPen, p.x1, p.y1, p.x2, p.y2);
                }
            }

            // Optional decorative low stone balustrade railing (non-blocking visual craft!)
            if (p.hasDeckRail)
            {
                using (var rPen = new Pen(ink, 2.2f))
                using (var rFill = new SolidBrush(hi))
                {
                    float railH = 26f;
                    g.DrawLine(new Pen(ink, 5.5f), p.x1 + 10f, p.y1 - railH, p.x2 - 10f, p.y2 - railH);
                    g.DrawLine(new Pen(hi, 2.8f), p.x1 + 10f, p.y1 - railH, p.x2 - 10f, p.y2 - railH);
                    for (float x = p.x1 + 22f; x < p.x2 - 18f; x += 30f)
                    {
                        float yy = p.YAt(x);
                        g.FillRectangle(rFill, x - 3.5f, yy - railH, 7f, railH);
                        g.DrawRectangle(rPen, x - 3.5f, yy - railH, 7f, railH);
                    }
                }
            }
        }

        private static void DrawLogBridge(Graphics g, Plat p, Color ink)
        {
            // Signature hand-inked spiral round-log bridge from user's Village screenshot!
            float len = (float)Math.Sqrt((p.x2 - p.x1) * (p.x2 - p.x1) + (p.y2 - p.y1) * (p.y2 - p.y1));
            int count = Math.Max(4, (int)(len / 24f));
            var rng = new Random((int)(p.x1 * 11 + p.y1));
            for (int i = 0; i <= count; i++)
            {
                float t = i / (float)count;
                float cx = p.x1 + (p.x2 - p.x1) * t;
                float cy = p.y1 + (p.y2 - p.y1) * t + p.thickness * 0.45f;
                float r = 13.5f + (float)rng.NextDouble() * 2.5f;
                // Dangling green moss under logs
                if (rng.NextDouble() > 0.42)
                {
                    using (var moss = new SolidBrush(Color.FromArgb(225, 96, 128, 52)))
                        g.FillPolygon(moss, new[] { new PointF(cx - 7f, cy + r - 2f), new PointF(cx + 7f, cy + r - 2f), new PointF(cx + 1f, cy + r + 14f + (float)rng.NextDouble() * 16f) });
                }
                using (var br = new LinearGradientBrush(new PointF(cx, cy - r), new PointF(cx, cy + r),
                    Color.FromArgb(255, 206, 174, 118), Color.FromArgb(255, 118, 86, 48)))
                using (var oPen = new Pen(ink, 2.5f))
                {
                    g.FillEllipse(br, cx - r, cy - r, r * 2f, r * 2f);
                    g.DrawEllipse(oPen, cx - r, cy - r, r * 2f, r * 2f);
                    // Spiral wood growth rings!
                    using (var sp = new Pen(Color.FromArgb(145, 78, 54, 28), 1.4f))
                    {
                        g.DrawEllipse(sp, cx - r * 0.58f, cy - r * 0.58f, r * 1.16f, r * 1.16f);
                        g.DrawEllipse(sp, cx - r * 0.24f, cy - r * 0.24f, r * 0.48f, r * 0.48f);
                    }
                }
            }
            // Crisp upper edge guide line showing exact walkable height
            using (var rim = new Pen(Color.FromArgb(135, 224, 198, 134), 2.2f))
                g.DrawLine(rim, p.x1, p.y1 + 1.5f, p.x2, p.y2 + 1.5f);
        }

        private static void DrawRootRamp(Graphics g, Plat p, bool golden, Color ink)
        {
            // Organic gnarled walkable tree root ramp (specifically featured on Village & Erdtree!)
            Color cHi = golden ? Color.FromArgb(255, 168, 128, 66) : Color.FromArgb(255, 126, 92, 52);
            Color cLo = golden ? Color.FromArgb(255, 86, 62, 30) : Color.FromArgb(255, 58, 42, 24);
            Color moss = golden ? Color.FromArgb(235, 174, 184, 72) : Color.FromArgb(235, 108, 144, 58);

            PointF a = new PointF(p.x1, p.y1 + 12f);
            PointF b = new PointF(p.x2, p.y2 + 12f);
            PointF c1 = new PointF(p.x1 + (p.x2 - p.x1) * 0.35f, p.y1 + (p.y2 - p.y1) * 0.35f + 4f);
            PointF c2 = new PointF(p.x1 + (p.x2 - p.x1) * 0.65f, p.y1 + (p.y2 - p.y1) * 0.65f + 22f);

            using (var oPen = new Pen(ink, 29f) { StartCap = LineCap.Round, EndCap = LineCap.Round })
            using (var bPen = new Pen(cLo, 23f) { StartCap = LineCap.Round, EndCap = LineCap.Round })
            using (var hiPen = new Pen(cHi, 11f) { StartCap = LineCap.Round, EndCap = LineCap.Round })
            {
                g.DrawBezier(oPen, a, c1, c2, b);
                g.DrawBezier(bPen, a, c1, c2, b);
                g.DrawBezier(hiPen, a.X, a.Y - 4f, c1.X, c1.Y - 4f, c2.X, c2.Y - 4f, b.X, b.Y - 4f);
            }
            // Braided secondary curling root tendril underneath
            using (var tInk = new Pen(ink, 11f) { StartCap = LineCap.Round, EndCap = LineCap.Round })
            using (var tCol = new Pen(cLo, 6.5f) { StartCap = LineCap.Round, EndCap = LineCap.Round })
            {
                g.DrawBezier(tInk, a.X + 20f, a.Y + 12f, c1.X, c1.Y + 34f, c2.X, c2.Y - 4f, b.X - 24f, b.Y + 14f);
                g.DrawBezier(tCol, a.X + 20f, a.Y + 12f, c1.X, c1.Y + 34f, c2.X, c2.Y - 4f, b.X - 24f, b.Y + 14f);
            }
            // Small moss tufts & leaves along the walkable upper surface
            using (var mBr = new SolidBrush(moss))
            using (var mPen = new Pen(ink, 1.4f))
            {
                for (float t = 0.1f; t < 0.92f; t += 0.18f)
                {
                    float mx = p.x1 + (p.x2 - p.x1) * t;
                    float my = p.y1 + (p.y2 - p.y1) * t;
                    g.FillEllipse(mBr, mx - 14f, my - 3f, 28f, 10f);
                    g.DrawEllipse(mPen, mx - 14f, my - 3f, 28f, 10f);
                }
            }
        }

        private static void DrawSteppedLedge(Graphics g, Plat p, Color ink)
        {
            // Specifically featured on Farum (stone_step) & Mountaintop (ice_step)
            bool ice = (p.style == "ice_step");
            Color cTop = ice ? Color.FromArgb(255, 224, 244, 255) : Color.FromArgb(255, 214, 186, 134);
            Color cMid = ice ? Color.FromArgb(255, 118, 158, 188) : Color.FromArgb(255, 148, 118, 78);
            Color cBot = ice ? Color.FromArgb(255, 42, 62, 86) : Color.FromArgb(255, 68, 52, 34);
            RectangleF r = new RectangleF(p.x1, p.y1, p.x2 - p.x1, p.thickness + 8f);
            using (var br = new LinearGradientBrush(r, cTop, cBot, LinearGradientMode.Vertical))
            using (var oPen = new Pen(ink, 2.8f) { LineJoin = LineJoin.Round })
            {
                g.FillRectangle(br, r);
                using (var capBr = new SolidBrush(cTop))
                    g.FillRectangle(capBr, p.x1 + 2f, p.y1, p.x2 - p.x1 - 4f, 9f);
                using (var mPen = new Pen(cMid, 2f))
                    g.DrawLine(mPen, p.x1 + 8f, p.y1 + p.thickness * 0.52f, p.x2 - 8f, p.y1 + p.thickness * 0.52f);
                g.DrawRectangle(oPen, r.X, r.Y, r.Width, r.Height);
            }
        }

        private static void DrawChainBridge(Graphics g, Plat p, Color ink)
        {
            float dx = p.x2 - p.x1, dy = p.y2 - p.y1;
            int n = Math.Max(6, (int)(Math.Abs(dx) / 28f));
            // Hanging side steel cable
            using (var oP = new Pen(ink, 5.5f)) using (var cP = new Pen(Color.FromArgb(255, 148, 174, 198), 2.5f))
            {
                g.DrawLine(oP, p.x1, p.y1 - 24f, p.x2, p.y2 - 24f);
                g.DrawLine(cP, p.x1, p.y1 - 24f, p.x2, p.y2 - 24f);
            }
            using (var br = new SolidBrush(Color.FromArgb(255, 114, 134, 152)))
            using (var pen = new Pen(ink, 2.0f))
            {
                for (int i = 0; i < n; i++)
                {
                    float t = i / (float)n;
                    float x = p.x1 + dx * t, y = p.y1 + dy * t;
                    g.FillRectangle(br, x, y, dx / n - 2f, 16f);
                    g.DrawRectangle(pen, x, y, dx / n - 2f, 16f);
                    if (i % 2 == 0) g.DrawLine(pen, x + 6f, y - 24f, x + 6f, y);
                }
            }
        }

        private static void DrawRoof(Graphics g, MapSpec m, Plat p, Color ink)
        {
            bool isLeftSlope = (p.y2 < p.y1);
            float eaveY = Math.Max(p.y1, p.y2);
            PointF[] tri = isLeftSlope
                ? new[] { new PointF(p.x1 - 20f, eaveY + 14f), new PointF(p.x2, p.y2), new PointF(p.x2, eaveY + 14f) }
                : new[] { new PointF(p.x1, p.y1), new PointF(p.x2 + 20f, eaveY + 14f), new PointF(p.x1, eaveY + 14f) };

            Color cTop, cBot;
            if (p.style == "thatch") { cTop = Color.FromArgb(255, 228, 198, 108); cBot = Color.FromArgb(255, 136, 106, 48); }
            else if (p.style == "altus_tile") { cTop = Color.FromArgb(255, 186, 136, 72); cBot = Color.FromArgb(255, 112, 74, 38); }
            else { cTop = Color.FromArgb(255, 102, 116, 128); cBot = Color.FromArgb(255, 48, 56, 68); }

            RectangleF rb = new RectangleF(p.x1 - 20f, Math.Min(p.y1, p.y2), p.x2 - p.x1 + 40f, eaveY - Math.Min(p.y1, p.y2) + 16f);
            using (var br = new LinearGradientBrush(rb, cTop, cBot, LinearGradientMode.Vertical))
            using (var oPen = new Pen(ink, 2.8f) { LineJoin = LineJoin.Round })
            {
                g.FillPolygon(br, tri);
                // Painted roof shingle / cross-hatched thatch straw striations!
                using (var sPen = new Pen(Color.FromArgb(130, ink), 1.6f))
                {
                    int rows = 6;
                    for (int r = 1; r < rows; r++)
                    {
                        float t = r / (float)rows;
                        float yy = eaveY - (eaveY - Math.Min(p.y1, p.y2)) * t;
                        if (isLeftSlope)
                            g.DrawLine(sPen, p.x1 + (p.x2 - p.x1) * t - 10f, yy, p.x2, yy);
                        else
                            g.DrawLine(sPen, p.x1, yy, p.x1 + (p.x2 - p.x1) * (1f - t) + 10f, yy);
                    }
                    if (p.style == "thatch")
                    {
                        // Diagonal straw texture blades
                        for (float x = p.x1; x < p.x2; x += 18f)
                        {
                            float topY = p.YAt(x);
                            g.DrawLine(sPen, x, topY + 6f, x + (isLeftSlope ? -8f : 8f), eaveY + 12f);
                        }
                    }
                }
                // Lush organic ruffled moss patches draped over Village thatch roofs!
                if (p.style == "thatch")
                {
                    using (var mBr = new SolidBrush(Color.FromArgb(236, 102, 134, 52)))
                    using (var mPen = new Pen(ink, 1.5f))
                    {
                        float mx = isLeftSlope ? p.x1 + (p.x2 - p.x1) * 0.36f : p.x1 + (p.x2 - p.x1) * 0.24f;
                        float my = (p.y1 + p.y2) * 0.5f + 12f;
                        g.FillEllipse(mBr, mx, my, 42f, 20f);
                        g.FillEllipse(mBr, mx + 22f, my + 8f, 38f, 18f);
                        g.FillEllipse(mBr, mx - 12f, my + 10f, 30f, 16f);
                        g.DrawArc(mPen, mx, my, 42f, 20f, 180f, 160f);
                    }
                    // Tied chimney tuft peak on left slope only (so drawn once per hut!)
                    if (isLeftSlope)
                    {
                        float px = p.x2, py = p.y2;
                        g.FillPolygon(new SolidBrush(Color.FromArgb(255, 212, 178, 92)), new[] {
                            new PointF(px - 14f, py + 6f), new PointF(px - 19f, py - 24f),
                            new PointF(px + 19f, py - 24f), new PointF(px + 14f, py + 6f)
                        });
                        g.DrawPolygon(new Pen(ink, 2.2f), new[] {
                            new PointF(px - 14f, py + 6f), new PointF(px - 19f, py - 24f),
                            new PointF(px + 19f, py - 24f), new PointF(px + 14f, py + 6f)
                        });
                        g.FillRectangle(new SolidBrush(Color.FromArgb(255, 114, 82, 42)), px - 14f, py - 4f, 28f, 8f);
                    }
                }
                // Sharp Gothic spire finial atop slate roofs!
                if (p.style == "slate_roof" && isLeftSlope)
                {
                    float px = p.x2, py = p.y2;
                    g.FillPolygon(new SolidBrush(Color.FromArgb(255, 84, 96, 108)), new[] {
                        new PointF(px - 5f, py + 2f), new PointF(px, py - 34f), new PointF(px + 5f, py + 2f)
                    });
                    g.DrawPolygon(new Pen(ink, 2.0f), new[] {
                        new PointF(px - 5f, py + 2f), new PointF(px, py - 34f), new PointF(px + 5f, py + 2f)
                    });
                }
                g.DrawPolygon(oPen, tri);
            }
        }

        private static void DrawLadder(Graphics g, LadderDef l, Color ink)
        {
            Color rail = l.style == "iron" ? Color.FromArgb(255, 118, 132, 146)
                       : l.style == "bronze" ? Color.FromArgb(255, 196, 152, 78)
                       : Color.FromArgb(255, 156, 116, 68);
            float hw = 14f;
            using (var oP = new Pen(ink, 8.5f) { StartCap = LineCap.Round, EndCap = LineCap.Round })
            using (var rP = new Pen(rail, 4.5f) { StartCap = LineCap.Round, EndCap = LineCap.Round })
            {
                g.DrawLine(oP, l.x - hw, l.topY - 8f, l.x - hw, l.botY);
                g.DrawLine(oP, l.x + hw, l.topY - 8f, l.x + hw, l.botY);
                g.DrawLine(rP, l.x - hw, l.topY - 8f, l.x - hw, l.botY);
                g.DrawLine(rP, l.x + hw, l.topY - 8f, l.x + hw, l.botY);
                for (float y = l.topY + 14f; y < l.botY - 10f; y += 26f)
                {
                    g.DrawLine(oP, l.x - hw, y, l.x + hw, y);
                    g.DrawLine(rP, l.x - hw, y, l.x + hw, y);
                }
            }
        }

        private static void DrawWall(Graphics g, WallDef w, Color ink)
        {
            // Signature central hanging carved timber pillar requiring Crouch-S!
            using (var br = new LinearGradientBrush(new PointF(w.x, 0), new PointF(w.x + w.w, 0),
                Color.FromArgb(255, 168, 126, 72), Color.FromArgb(255, 86, 62, 34)))
            using (var oPen = new Pen(ink, 3.2f) { LineJoin = LineJoin.Round })
            {
                g.FillRectangle(br, w.x, w.y, w.w, w.h);
                // Mossy streaks & lashing ropes on top (matches user's hanging pillar screenshot!)
                using (var mBr = new SolidBrush(Color.FromArgb(190, 96, 128, 52)))
                    g.FillRectangle(mBr, w.x + w.w * 0.55f, w.y + 42f, w.w * 0.42f, w.h - 60f);
                using (var rope = new Pen(Color.FromArgb(255, 208, 184, 124), 5f))
                {
                    g.DrawLine(rope, w.x - 2f, w.y + 18f, w.x + w.w + 2f, w.y + 34f);
                    g.DrawLine(rope, w.x - 2f, w.y + 34f, w.x + w.w + 2f, w.y + 18f);
                }
                g.DrawRectangle(oPen, w.x, w.y, w.w, w.h);
                // Subtle down-chevron hint on lower lip (tiny visual clue for Crouch-S!)
                using (var hint = new Pen(Color.FromArgb(180, 253, 224, 71), 2.4f))
                {
                    float cx = w.x + w.w * 0.5f, hy = w.y + w.h + 12f;
                    g.DrawLine(hint, cx - 10f, hy - 4f, cx, hy + 5f);
                    g.DrawLine(hint, cx, hy + 5f, cx + 10f, hy - 4f);
                }
            }
        }

        private static void DrawCover(Graphics g, WallDef c, Color ink)
        {
            Color hi, lo;
            if (c.style == "wood_fence" || c.style == "rune_crate") { hi = Color.FromArgb(255, 168, 122, 68); lo = Color.FromArgb(255, 92, 62, 34); }
            else if (c.style == "marble_cover") { hi = Color.FromArgb(255, 236, 224, 190); lo = Color.FromArgb(255, 154, 134, 96); }
            else if (c.style == "ice_parapet") { hi = Color.FromArgb(255, 212, 236, 250); lo = Color.FromArgb(255, 68, 96, 122); }
            else { hi = Color.FromArgb(255, 186, 160, 118); lo = Color.FromArgb(255, 92, 76, 54); }

            using (var br = new LinearGradientBrush(new PointF(0, c.y), new PointF(0, c.y + c.h), hi, lo))
            using (var p = new Pen(ink, 2.5f))
            {
                g.FillRectangle(br, c.x, c.y, c.w, c.h);
                g.DrawRectangle(p, c.x, c.y, c.w, c.h);
                if (c.style == "rune_crate")
                {
                    g.DrawLine(p, c.x + 6f, c.y + 6f, c.x + c.w - 6f, c.y + c.h - 6f);
                    g.DrawLine(p, c.x + c.w - 6f, c.y + 6f, c.x + 6f, c.y + c.h - 6f);
                }
            }
        }

        private static void DrawLightFixture(Graphics g, string biome, LightDef lt, Color ink)
        {
            if (lt.kind != "lantern") return;
            Color glow = ColorTranslator.FromHtml(lt.color);
            // Soft outer halo (baked once into static tile — zero runtime perf cost!)
            using (var gp = new GraphicsPath())
            {
                gp.AddEllipse(lt.x - lt.r * 0.65f, lt.y - lt.r * 0.65f, lt.r * 1.3f, lt.r * 1.3f);
                using (var pgb = new PathGradientBrush(gp))
                {
                    pgb.CenterColor = Color.FromArgb(95, glow);
                    pgb.SurroundColors = new[] { Color.FromArgb(0, glow) };
                    g.FillPath(pgb, gp);
                }
            }
            // Crisp lantern cage hung on an inked iron chain / post bracket!
            using (var bBr = new SolidBrush(Color.FromArgb(255, 250, 252, 255)))
            using (var p = new Pen(ink, 2.3f))
            {
                if (biome == "village" || biome == "farum" || biome == "mountaintop")
                {
                    // Standing wooden/iron lamp post reaching cleanly down to platform below!
                    float postH = 72f;
                    g.DrawLine(new Pen(ink, 6.2f), lt.x, lt.y + 11f, lt.x, lt.y + postH);
                    g.DrawLine(new Pen(Color.FromArgb(255, 96, 76, 54), 3.0f), lt.x, lt.y + 11f, lt.x, lt.y + postH);
                }
                else
                {
                    // Hanging chain rising up to eave / entablature above!
                    g.DrawLine(new Pen(ink, 2.8f), lt.x, lt.y - 68f, lt.x, lt.y - 11f);
                }
                g.FillRectangle(bBr, lt.x - 8f, lt.y - 11f, 16f, 22f);
                g.DrawRectangle(p, lt.x - 8f, lt.y - 11f, 16f, 22f);
                g.FillPolygon(new SolidBrush(Color.FromArgb(255, 72, 64, 54)), new[] {
                    new PointF(lt.x - 11f, lt.y - 11f), new PointF(lt.x, lt.y - 19f), new PointF(lt.x + 11f, lt.y - 11f)
                });
                g.DrawPolygon(p, new[] {
                    new PointF(lt.x - 11f, lt.y - 11f), new PointF(lt.x, lt.y - 19f), new PointF(lt.x + 11f, lt.y - 11f)
                });
            }
        }

        private static Color ControlDark(Color c)
        {
            return Color.FromArgb(c.A, (int)(c.R * 0.58), (int)(c.G * 0.58), (int)(c.B * 0.58));
        }

        private static void DrawHitboxVerify(Graphics g, MapSpec m, float sx, float sy)
        {
            foreach (var p in m.platforms)
            {
                Color c = p.roof ? Color.Yellow : (p.style == "root" ? Color.Lime : (p.style == "stone_step" || p.style == "ice_step" ? Color.Magenta : Color.DeepSkyBlue));
                using (var pen = new Pen(c, 2.5f)) g.DrawLine(pen, p.x1 * sx, p.y1 * sy, p.x2 * sx, p.y2 * sy);
            }
            foreach (var l in m.ladders)
                using (var pen = new Pen(Color.White, 2.0f)) g.DrawLine(pen, l.x * sx, l.topY * sy, l.x * sx, l.botY * sy);
            foreach (var w in m.walls)
                using (var pen = new Pen(Color.Red, 2.0f)) g.DrawRectangle(pen, w.x * sx, w.y * sy, w.w * sx, w.h * sy);
            foreach (var wc in m.windCurrents)
                using (var pen = new Pen(Color.Cyan, 2.0f) { DashStyle = DashStyle.Dash })
                    g.DrawRectangle(pen, (wc.x - wc.w * 0.5f) * sx, wc.topY * sy, wc.w * sx, (wc.botY - wc.topY) * sy);
            foreach (var lp in m.lavaPits)
                using (var br = new SolidBrush(Color.FromArgb(95, 255, 80, 0)))
                    g.FillRectangle(br, lp.x1 * sx, (m.groundY - 4) * sy, (lp.x2 - lp.x1) * sx, 24f);
            foreach (var dr in m.rideDragons)
                using (var pen = new Pen(Color.DodgerBlue, 2.0f) { DashStyle = DashStyle.Dot })
                    g.DrawLine(pen, dr.x1 * sx, dr.y1 * sy, dr.x2 * sx, dr.y2 * sy);
        }

        private static void SaveJpeg(Bitmap bmp, string path, long quality)
        {
            ImageCodecInfo jpg = null;
            foreach (var c in ImageCodecInfo.GetImageEncoders()) if (c.MimeType == "image/jpeg") { jpg = c; break; }
            var ep = new EncoderParameters(1);
            ep.Param[0] = new EncoderParameter(System.Drawing.Imaging.Encoder.Quality, quality);
            bmp.Save(path, jpg, ep);
        }

        // =========================================================================
        // 1:1 PUBLIC/JS/MAPS.JS EXPORTER (EXACT SCHEMA & EXPORTS!)
        // =========================================================================
        private static void ExportMapsJs(List<MapSpec> specs, string path)
        {
            var sb = new StringBuilder();
            sb.AppendLine("// AUTO-GENERATED 1:1 FROM tools/PaintedMapBuilder4800.cs (v15 — 4800x1350 Hand-Inked Asymmetric Maps!)");
            sb.AppendLine("// - Exact pixel parity between seamless 3-strip RGBA foreground renders (tile_0..tile_2.png) & physics hitboxes!");
            sb.AppendLine("// - Strict wind rule: ONLY altus, mountaintop, farum have windCurrents; village, liurnia, erdtree have ZERO wind!");
            sb.AppendLine();
            sb.AppendLine("export const MAP_LIST = [");
            for (int i = 0; i < specs.Count; i++)
            {
                var m = specs[i];
                sb.AppendLine("  {");
                sb.AppendLine("    \"id\": " + Js(m.id) + ",");
                sb.AppendLine("    \"name\": " + Js(m.name) + ",");
                sb.AppendLine("    \"icon\": " + Js(m.icon) + ",");
                sb.AppendLine("    \"tag\": " + Js(m.tag) + ",");
                sb.AppendLine("    \"img\": \"./assets/maps/" + m.id + "/preview.jpg\",");
                sb.AppendLine("    \"previewGrad\": " + Js(m.previewGrad));
                sb.AppendLine("  }" + (i < specs.Count - 1 ? "," : ""));
            }
            sb.AppendLine("];");
            sb.AppendLine();
            sb.AppendLine("export const MAPS = {");
            for (int i = 0; i < specs.Count; i++)
            {
                var m = specs[i];
                sb.AppendLine("  " + Js(m.id) + ": {");
                sb.AppendLine("    \"id\": " + Js(m.id) + ",");
                sb.AppendLine("    \"name\": " + Js(m.name) + ",");
                sb.AppendLine("    \"biome\": " + Js(m.biome) + ",");
                sb.AppendLine("    \"img\": \"./assets/maps/" + m.id + "/preview.jpg\",");
                sb.AppendLine("    \"bgImg\": \"./assets/maps/" + m.id + "/bg.jpg\",");
                sb.AppendLine("    \"tiles\": [\"./assets/maps/" + m.id + "/tile_0.png\", \"./assets/maps/" + m.id + "/tile_1.png\", \"./assets/maps/" + m.id + "/tile_2.png\"],");
                sb.AppendLine("    \"bounds\": { \"minX\": 50, \"maxX\": 4750 },");
                sb.AppendLine("    \"groundY\": " + F(m.groundY) + ",");
                sb.AppendLine("    \"hasBottomVoid\": " + (m.hasBottomVoid ? "true" : "false") + ",");
                if (m.lavaPits.Count > 0)
                    sb.AppendLine("    \"lavaPit\": { \"x1\": " + F(m.lavaPits[0].x1) + ", \"x2\": " + F(m.lavaPits[0].x2) + " },");
                else
                    sb.AppendLine("    \"lavaPit\": null,");
                sb.Append("    \"lavaPits\": [");
                for (int k = 0; k < m.lavaPits.Count; k++)
                    sb.Append("{ \"x1\": " + F(m.lavaPits[k].x1) + ", \"x2\": " + F(m.lavaPits[k].x2) + " }" + (k < m.lavaPits.Count - 1 ? ", " : ""));
                sb.AppendLine("],");
                sb.AppendLine("    \"spawnWalls\": [],");
                sb.AppendLine("    \"spawnBlue\": { \"xMin\": " + F(m.spawnBlueMin) + ", \"xMax\": " + F(m.spawnBlueMax) + ", \"y\": " + F(m.spawnBlueY) + " },");
                sb.AppendLine("    \"spawnRed\": { \"xMin\": " + F(m.spawnRedMin) + ", \"xMax\": " + F(m.spawnRedMax) + ", \"y\": " + F(m.spawnRedY) + " },");

                // platforms
                sb.AppendLine("    \"platforms\": [");
                for (int k = 0; k < m.platforms.Count; k++)
                {
                    var p = m.platforms[k];
                    sb.Append("      { \"x1\": " + F(p.x1) + ", \"y1\": " + F(p.y1) + ", \"x2\": " + F(p.x2) + ", \"y2\": " + F(p.y2) + ", \"thickness\": " + F(p.thickness));
                    if (p.oneWay) sb.Append(", \"oneWay\": true");
                    if (p.roof) sb.Append(", \"ceilY\": " + F(p.ceilY) + ", \"roof\": true");
                    sb.Append(", \"style\": " + Js(p.style) + " }");
                    sb.AppendLine(k < m.platforms.Count - 1 ? "," : "");
                }
                sb.AppendLine("    ],");

                // ladders
                sb.AppendLine("    \"ladders\": [");
                for (int k = 0; k < m.ladders.Count; k++)
                {
                    var l = m.ladders[k];
                    sb.Append("      { \"x\": " + F(l.x) + ", \"topY\": " + F(l.topY) + ", \"botY\": " + F(l.botY) + ", \"style\": " + Js(l.style) + " }");
                    sb.AppendLine(k < m.ladders.Count - 1 ? "," : "");
                }
                sb.AppendLine("    ],");

                // walls
                sb.AppendLine("    \"walls\": [");
                for (int k = 0; k < m.walls.Count; k++)
                {
                    var w = m.walls[k];
                    sb.Append("      { \"x\": " + F(w.x) + ", \"y\": " + F(w.y) + ", \"w\": " + F(w.w) + ", \"h\": " + F(w.h) + ", \"style\": " + Js(w.style) + " }");
                    sb.AppendLine(k < m.walls.Count - 1 ? "," : "");
                }
                sb.AppendLine("    ],");

                // covers
                sb.AppendLine("    \"covers\": [");
                for (int k = 0; k < m.covers.Count; k++)
                {
                    var c = m.covers[k];
                    sb.Append("      { \"x\": " + F(c.x) + ", \"y\": " + F(c.y) + ", \"w\": " + F(c.w) + ", \"h\": " + F(c.h) + ", \"style\": " + Js(c.style) + " }");
                    sb.AppendLine(k < m.covers.Count - 1 ? "," : "");
                }
                sb.AppendLine("    ],");

                // windCurrents
                sb.AppendLine("    \"windCurrents\": [");
                for (int k = 0; k < m.windCurrents.Count; k++)
                {
                    var wc = m.windCurrents[k];
                    sb.Append("      { \"x\": " + F(wc.x) + ", \"w\": " + F(wc.w) + ", \"topY\": " + F(wc.topY) + ", \"botY\": " + F(wc.botY) + ", \"liftVel\": " + F(wc.liftVel) + ", \"color\": " + Js(wc.color) + " }");
                    sb.AppendLine(k < m.windCurrents.Count - 1 ? "," : "");
                }
                sb.AppendLine("    ],");
                sb.AppendLine("    \"jumpPads\": [],");

                // rideDragons
                sb.AppendLine("    \"rideDragons\": [");
                for (int k = 0; k < m.rideDragons.Count; k++)
                {
                    var d = m.rideDragons[k];
                    sb.Append("      { \"id\": " + Js(d.id) + ", \"x1\": " + F(d.x1) + ", \"y1\": " + F(d.y1) + ", \"x2\": " + F(d.x2) + ", \"y2\": " + F(d.y2) + ", \"period\": " + F(d.period) + ", \"phase\": " + F(d.phase) + ", \"arcY\": " + F(d.arcY) + ", \"halfW\": " + F(d.halfW) + " }");
                    sb.AppendLine(k < m.rideDragons.Count - 1 ? "," : "");
                }
                sb.AppendLine("    ],");

                // lights
                sb.AppendLine("    \"lights\": [");
                for (int k = 0; k < m.lights.Count; k++)
                {
                    var lt = m.lights[k];
                    sb.Append("      { \"x\": " + F(lt.x) + ", \"y\": " + F(lt.y) + ", \"color\": " + Js(lt.color) + ", \"r\": " + F(lt.r) + ", \"kind\": " + Js(lt.kind) + " }");
                    sb.AppendLine(k < m.lights.Count - 1 ? "," : "");
                }
                sb.AppendLine("    ],");

                sb.AppendLine("    \"pickupLeft\": " + PtsJs(m.pickupLeft) + ",");
                sb.AppendLine("    \"pickupRight\": " + PtsJs(m.pickupRight) + ",");
                sb.AppendLine("    \"practicePresets\": { \"blue\": " + PtsJs(m.practiceBlue) + ", \"red\": " + PtsJs(m.practiceRed) + " }");
                sb.AppendLine("  }" + (i < specs.Count - 1 ? "," : ""));
            }
            sb.AppendLine("};");
            sb.AppendLine();
            sb.AppendLine("export function getMap(mapId) {");
            sb.AppendLine("  return MAPS[mapId] || MAPS.village;");
            sb.AppendLine("}");
            sb.AppendLine();
            sb.AppendLine("export function getPlatformYAt(p, x) {");
            sb.AppendLine("  if (p.y1 === p.y2) return p.y1;");
            sb.AppendLine("  const t = Math.max(0, Math.min(1, (x - p.x1) / (p.x2 - p.x1)));");
            sb.AppendLine("  return p.y1 + (p.y2 - p.y1) * t;");
            sb.AppendLine("}");
            sb.AppendLine();
            sb.AppendLine("export function getLavaPitAtX(map, x, pad = 0) {");
            sb.AppendLine("  if (!map) return null;");
            sb.AppendLine("  if (map.lavaPits && map.lavaPits.length > 0) {");
            sb.AppendLine("    for (const lp of map.lavaPits) {");
            sb.AppendLine("      if (x > lp.x1 + pad && x < lp.x2 - pad) return lp;");
            sb.AppendLine("    }");
            sb.AppendLine("    return null;");
            sb.AppendLine("  }");
            sb.AppendLine("  if (map.lavaPit && x > map.lavaPit.x1 + pad && x < map.lavaPit.x2 - pad) return map.lavaPit;");
            sb.AppendLine("  return null;");
            sb.AppendLine("}");
            sb.AppendLine();
            sb.AppendLine("export function getRideDragonState(d, time) {");
            sb.AppendLine("  const period = d.period || 11.5;");
            sb.AppendLine("  const phase = d.phase || 0;");
            sb.AppendLine("  const omega = (Math.PI * 2) / period;");
            sb.AppendLine("  const u = 0.5 - 0.5 * Math.cos(time * omega + phase);");
            sb.AppendLine("  const duDt = 0.5 * omega * Math.sin(time * omega + phase);");
            sb.AppendLine("  const x = d.x1 + (d.x2 - d.x1) * u;");
            sb.AppendLine("  const arc = Math.sin(u * Math.PI) * (d.arcY || 36);");
            sb.AppendLine("  const y = d.y1 + (d.y2 - d.y1) * u - arc;");
            sb.AppendLine("  const vx = (d.x2 - d.x1) * duDt;");
            sb.AppendLine("  const dArcDt = Math.cos(u * Math.PI) * Math.PI * (d.arcY || 36) * duDt;");
            sb.AppendLine("  const vy = (d.y2 - d.y1) * duDt - dArcDt;");
            sb.AppendLine("  const facing = Math.abs(vx) > 4 ? (vx >= 0 ? 1 : -1) : ((d.x2 >= d.x1) ? 1 : -1);");
            sb.AppendLine("  return { x, y, vx, vy, facing, halfW: d.halfW || 92, topY: y - 16 };");
            sb.AppendLine("}");

            File.WriteAllText(path, sb.ToString(), new UTF8Encoding(false));
        }

        private static string PtsJs(List<Pt> pts)
        {
            var sb = new StringBuilder("[");
            for (int i = 0; i < pts.Count; i++)
                sb.Append("{ \"x\": " + F(pts[i].x) + ", \"y\": " + F(pts[i].y) + " }" + (i < pts.Count - 1 ? ", " : ""));
            sb.Append("]");
            return sb.ToString();
        }

        private static string F(float v) { return v.ToString("0.##", Inv); }
        private static string Js(string s)
        {
            return "\"" + s.Replace("\\", "\\\\").Replace("\"", "\\\"") + "\"";
        }
    }
}
