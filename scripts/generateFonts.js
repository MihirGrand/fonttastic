import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import AdmZip from "adm-zip";
import * as fontkit from "fontkit";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const FONTS_DIR = path.join(__dirname, "../fonts");
const OUTPUT_DIR = path.join(__dirname, "../public");
const OUTPUT_FILE = path.join(OUTPUT_DIR, "fonts.json");

// Tokens to strip from family names to find the "Real" family
const VARIANT_TOKENS = [
  "thin",
  "hairline",
  "extra light",
  "extralight",
  "light",
  "regular",
  "normal",
  "medium",
  "semi bold",
  "semibold",
  "bold",
  "extra bold",
  "extrabold",
  "ultra bold",
  "ultrabold",
  "black",
  "heavy",
  "italic",
  "oblique",
  "condensed",
  "expanded",
  "narrow",
  "wide",
  "book",
  "demi",
  "ultra",
  "extrude",
  "outline",
  "slanted",
  "outline slanted",
  "gradient",
  "laser",
];

// Your Custom Keywords (Preserved)
const categoryKeywords = {
  serif: [
    "serif",
    "times",
    "georgia",
    "garamond",
    "palatino",
    "bodoni",
    "didot",
    "caslon",
    "baskerville",
  ],
  "sans-serif": [
    "sans",
    "helvetica",
    "arial",
    "roboto",
    "open sans",
    "lato",
    "montserrat",
    "poppins",
    "inter",
    "proxima",
    "avenir",
    "futura",
    "gotham",
    "nextra",
    "flink",
    "avantt",
    "galmine",
    "zona",
  ],
  monospace: [
    "mono",
    "code",
    "consolas",
    "courier",
    "menlo",
    "fira code",
    "source code",
    "jetbrains",
  ],
  display: [
    "display",
    "poster",
    "headline",
    "title",
    "decorative",
    "ornament",
    "fancy",
    "magilio",
    "plaisir",
    "talesha",
    "mountain",
    "daisy",
    "brolimo",
    "rolisand",
    "cherie",
    "verwalter",
  ],
  handwriting: [
    "script",
    "hand",
    "cursive",
    "signature",
    "brush",
    "calligraphy",
    "written",
    "handwritten",
  ],
};

/**
 * intelligently extracts family and variant.
 * Fixes issues where Family="Roboto Bold" and Variant="Regular"
 */
function normalizeFontData(font, filename) {
  // Try to get the preferred family (typographic family), fallback to standard family
  let rawFamily =
    font.preferredFamily || font.familyName || path.basename(filename, path.extname(filename));
  let rawVariant = font.preferredSubfamily || font.subfamilyName || "Regular";

  // Clean up the family name
  let cleanFamily = rawFamily.replace(/[-_]/g, " ").replace(/\s+/g, " ").trim();

  // Check if family name contains variant tokens (e.g. "Open Sans Bold")
  const familyTokens = cleanFamily.split(" ");
  const detectedVariants = [];

  const filteredFamilyTokens = familyTokens.filter((token) => {
    const lowerToken = token.toLowerCase();
    if (VARIANT_TOKENS.includes(lowerToken)) {
      detectedVariants.push(token);
      return false; // Remove from family name
    }
    return true;
  });

  cleanFamily = filteredFamilyTokens.join(" ");

  // If the font said it was "Regular" but the name had "Bold", use "Bold"
  let finalVariant = rawVariant;
  if (
    detectedVariants.length > 0 &&
    (rawVariant.toLowerCase() === "regular" || rawVariant.toLowerCase() === "normal")
  ) {
    finalVariant = detectedVariants.join(" ");
  }

  // Capitalize nicely
  finalVariant = finalVariant.replace(/\b\w/g, (l) => l.toUpperCase());

  return {
    family: cleanFamily,
    variant: finalVariant,
  };
}

function detectCategory(familyName, font) {
  const nameLower = familyName.toLowerCase();

  // 1. Keyword Matching (Your lists)
  for (const [category, keywords] of Object.entries(categoryKeywords)) {
    if (keywords.some((keyword) => nameLower.includes(keyword))) {
      return category;
    }
  }

  // 2. PostScript Name Check (Crucial for generic Sans-Serif detection)
  if (font.postscriptName) {
    const psName = font.postscriptName.toLowerCase();
    if (psName.includes("sans")) return "sans-serif";
    if (psName.includes("gothic")) return "sans-serif";
    if (psName.includes("grotesk")) return "sans-serif";
    if (psName.includes("serif")) return "serif";
    if (psName.includes("mono")) return "monospace";
    if (psName.includes("script")) return "handwriting";
  }

  // 3. OS/2 Table Classification
  try {
    if (font["OS/2"]) {
      const os2 = font["OS/2"];
      // IBM Class
      if (os2.sFamilyClass) {
        const classId = os2.sFamilyClass >> 8;
        if ([1, 2, 3, 4, 5, 7].includes(classId)) return "serif";
        if (classId === 8) return "sans-serif";
        if (classId === 10) return "handwriting";
        if (classId === 12) return "display";
      }
      // Panose
      if (os2.panose && os2.panose.length > 1) {
        const [type, serifStyle] = os2.panose;
        if (type === 2) {
          // Latin Text
          if (serifStyle >= 11 && serifStyle <= 15) return "sans-serif";
          if (serifStyle >= 2 && serifStyle <= 10) return "serif";
        }
        if (type === 3) return "handwriting";
        if (type === 4) return "display";
      }
    }
  } catch (e) {}

  // 4. Geometry Check (Monospace)
  try {
    if (font.glyphForCodePoint) {
      const testChars = ["i", "m", "w", "l"];
      const widths = testChars
        .map((c) => {
          try {
            return font.glyphForCodePoint(c.charCodeAt(0)).advanceWidth;
          } catch {
            return null;
          }
        })
        .filter(Boolean);

      if (widths.length >= 2 && widths.every((w) => w === widths[0])) {
        return "monospace";
      }
    }
  } catch (e) {}

  // 5. Default Fallback
  return "other";
}

async function extractFontsFromZip(zipPath) {
  const zip = new AdmZip(zipPath);
  const zipEntries = zip.getEntries();
  const fonts = [];

  for (const entry of zipEntries) {
    if (entry.entryName.startsWith("__MACOSX") || entry.entryName.includes("/.")) continue;

    if (!entry.isDirectory && /\.(ttf|otf)$/i.test(entry.entryName)) {
      const buffer = entry.getData();
      try {
        const font = fontkit.create(buffer);

        // Use NORMALIZER to fix variant/family issues
        const { family, variant } = normalizeFontData(font, entry.entryName);
        const category = detectCategory(family, font);

        // Generate clean filename
        const safeFamily = family.replace(/[^a-zA-Z0-9]/g, "-");
        const safeVariant = variant.replace(/[^a-zA-Z0-9]/g, "-");
        const ext = path.extname(entry.entryName);

        const fontFileName = `${safeFamily}-${safeVariant}${ext}`;
        const fontPath = path.join(OUTPUT_DIR, "fonts", fontFileName);

        fs.mkdirSync(path.dirname(fontPath), { recursive: true });
        fs.writeFileSync(fontPath, buffer);

        fonts.push({
          family,
          variant,
          file: `/fonts/${fontFileName}`,
          format: ext.slice(1),
          category,
        });
      } catch (error) {
        console.error(`  ⚠ Error parsing font ${entry.entryName}:`, error.message);
      }
    }
  }
  return fonts;
}

async function parseFontFile(filePath) {
  const buffer = fs.readFileSync(filePath);
  try {
    const font = fontkit.create(buffer);

    // Use NORMALIZER to fix variant/family issues
    const { family, variant } = normalizeFontData(font, path.basename(filePath));
    const category = detectCategory(family, font);

    const safeFamily = family.replace(/[^a-zA-Z0-9]/g, "-");
    const safeVariant = variant.replace(/[^a-zA-Z0-9]/g, "-");
    const ext = path.extname(filePath);

    const fontFileName = `${safeFamily}-${safeVariant}${ext}`;
    const fontPath = path.join(OUTPUT_DIR, "fonts", fontFileName);

    fs.mkdirSync(path.dirname(fontPath), { recursive: true });
    fs.copyFileSync(filePath, fontPath);

    return {
      family,
      variant,
      file: `/fonts/${fontFileName}`,
      format: ext.slice(1),
      category,
    };
  } catch (error) {
    console.error(`  ⚠ Error parsing font ${filePath}:`, error.message);
    return null;
  }
}

async function generateFontsJson() {
  console.log("🔍 Scanning fonts directory...\n");

  if (!fs.existsSync(FONTS_DIR)) {
    console.error(
      '❌ Fonts directory not found. Please create a "fonts" folder in the project root.'
    );
    process.exit(1);
  }

  const publicFontsDir = path.join(OUTPUT_DIR, "fonts");
  if (fs.existsSync(publicFontsDir)) {
    fs.rmSync(publicFontsDir, { recursive: true });
  }

  const allFonts = [];
  const files = fs.readdirSync(FONTS_DIR);

  for (const file of files) {
    const filePath = path.join(FONTS_DIR, file);
    const stat = fs.statSync(filePath);

    if (stat.isFile()) {
      if (/\.zip$/i.test(file)) {
        console.log(`📦 Extracting ${file}...`);
        const fonts = await extractFontsFromZip(filePath);
        allFonts.push(...fonts);
      } else if (/\.(ttf|otf)$/i.test(file)) {
        console.log(`📝 Parsing ${file}...`);
        const font = await parseFontFile(filePath);
        if (font) allFonts.push(font);
      }
    }
  }

  // Group fonts by family
  const groupedFonts = allFonts.reduce((acc, font) => {
    const existing = acc.find((f) => f.family === font.family);
    if (existing) {
      // Prevent duplicate variants
      if (!existing.variants.some((v) => v.name === font.variant)) {
        existing.variants.push({
          name: font.variant,
          file: font.file,
          format: font.format,
        });
      }
    } else {
      acc.push({
        family: font.family,
        category: font.category,
        variants: [
          {
            name: font.variant,
            file: font.file,
            format: font.format,
          },
        ],
      });
    }
    return acc;
  }, []);

  // Sort variants (Thin -> Black)
  const sortOrder = [
    "thin",
    "hairline",
    "extra light",
    "light",
    "regular",
    "normal",
    "book",
    "medium",
    "semi bold",
    "semibold",
    "demi",
    "bold",
    "extra bold",
    "extrabold",
    "black",
    "heavy",
    "ultra",
  ];

  groupedFonts.forEach((font) => {
    font.variants.sort((a, b) => {
      const aName = a.name.toLowerCase();
      const bName = b.name.toLowerCase();

      const aIdx = sortOrder.findIndex((k) => aName.includes(k));
      const bIdx = sortOrder.findIndex((k) => bName.includes(k));

      if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;

      return aName.localeCompare(bName);
    });
  });

  // Sort Families Alphabetically
  groupedFonts.sort((a, b) => a.family.localeCompare(b.family));

  // Write JSON
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(groupedFonts, null, 2));

  // Summary
  const categoryCounts = groupedFonts.reduce((acc, font) => {
    acc[font.category] = (acc[font.category] || 0) + 1;
    return acc;
  }, {});

  console.log(
    `\n✅ Generated fonts.json with ${groupedFonts.length} font families (${allFonts.length} total variants)`
  );
  console.log("\n📊 Categories:");
  for (const [cat, count] of Object.entries(categoryCounts)) {
    console.log(`   ${cat}: ${count}`);
  }
}

generateFontsJson().catch((error) => {
  console.error("❌ Error generating fonts:", error);
  process.exit(1);
});
