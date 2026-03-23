#!/usr/bin/env bun

/**
 * pptx-builder.ts — PPTX Presentation Builder with AI Image Generation
 *
 * Creates branded PowerPoint presentations with auto-generated background images.
 * Supports restyling: swap all images to a new visual style in one command.
 *
 * Usage:
 *   # Generate from JSON definition
 *   bun run pptx-builder.ts --input slides.json --output MyDeck.pptx
 *
 *   # Generate with auto images
 *   bun run pptx-builder.ts --input slides.json --output MyDeck.pptx --images
 *
 *   # Generate with specific style
 *   bun run pptx-builder.ts --input slides.json --output MyDeck.pptx --images --style "watercolor illustration"
 *
 *   # Restyle existing presentation images
 *   bun run pptx-builder.ts --restyle manifest.json --style "watercolor illustration"
 *
 *   # Read from stdin (pipe JSON)
 *   echo '{"title":"...","slides":[...]}' | bun run pptx-builder.ts --output MyDeck.pptx --images
 */

import PptxGenJS from "pptxgenjs";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { resolve, dirname, basename, join } from "node:path";
import { execSync } from "node:child_process";

// ============================================================================
// Types
// ============================================================================

interface SlideDefinition {
  headline: string;
  body: string;
  imagePrompt?: string;
  imagePath?: string;
  type?: "hero" | "content" | "metrics" | "quote" | "cta";
}

interface PresentationDefinition {
  title: string;
  subtitle?: string;
  slides: SlideDefinition[];
  style?: string; // Image style prefix, e.g. "photorealistic modern tech"
  brand?: {
    bg?: string;
    accent?: string;
    text?: string;
    muted?: string;
    headingFont?: string;
    bodyFont?: string;
  };
}

interface ImageManifest {
  title: string;
  style: string;
  generatedAt: string;
  imageDir: string;
  outputPptx: string;
  slides: Array<{
    index: number;
    headline: string;
    imagePrompt: string;
    imagePath: string;
  }>;
}

// ============================================================================
// Design Tokens (Autonomee defaults — customize via brand object in JSON)
// ============================================================================

const DEFAULT_COLORS = {
  bg: "0A0A0A",
  card: "111111",
  accent: "7B8FA8",
  accentLight: "9BB0C9",
  success: "7B9A7B",
  warning: "C9A85B",
  error: "C97B7B",
  text: "F5F4F0",
  muted: "A8A8A8",
  border: "2A2A2A",
};

const DEFAULT_FONTS = {
  heading: "Playfair Display",
  body: "Inter",
  mono: "JetBrains Mono",
};

// ============================================================================
// CLI Argument Parsing
// ============================================================================

interface CLIArgs {
  input?: string;
  output?: string;
  images: boolean;
  restyle?: string;
  style?: string;
  help: boolean;
}

function parseArgs(): CLIArgs {
  const args = process.argv.slice(2);
  const result: CLIArgs = { images: false, help: false };

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case "--input":
      case "-i":
        result.input = args[++i];
        break;
      case "--output":
      case "-o":
        result.output = args[++i];
        break;
      case "--images":
        result.images = true;
        break;
      case "--restyle":
        result.restyle = args[++i];
        break;
      case "--style":
        result.style = args[++i];
        break;
      case "--help":
      case "-h":
        result.help = true;
        break;
    }
  }

  return result;
}

// ============================================================================
// Image Generation
// ============================================================================

// Resolve Generate.ts relative to this file (sibling in Tools/)
const GENERATE_SCRIPT = resolve(import.meta.dir, "generate-image.ts");

function generateImage(prompt: string, outputPath: string): void {
  console.log(`  Generating: ${basename(outputPath)}...`);

  const cmd = [
    "bun",
    "run",
    GENERATE_SCRIPT,
    "--model",
    "nano-banana-pro",
    "--prompt",
    JSON.stringify(prompt),
    "--size",
    "2K",
    "--aspect-ratio",
    "16:9",
    "--output",
    outputPath,
  ].join(" ");

  try {
    execSync(cmd, {
      stdio: ["pipe", "pipe", "pipe"],
      timeout: 120_000,
    });
    console.log(`  Done: ${basename(outputPath)}`);
  } catch (error: any) {
    console.error(`  Failed: ${basename(outputPath)} — ${error.message}`);
  }
}

function buildImagePrompt(
  slide: SlideDefinition,
  style: string,
  index: number
): string {
  // If explicit imagePrompt provided, prefix with style
  if (slide.imagePrompt) {
    return `${style} style: ${slide.imagePrompt}`;
  }

  // Auto-generate prompt from headline and body
  const typeHints: Record<string, string> = {
    hero: "epic wide establishing shot, dramatic lighting, cinematic composition",
    content:
      "clean visual metaphor, professional, centered composition, subtle depth",
    metrics:
      "data visualization aesthetic, glowing charts and numbers, dashboard feel",
    quote:
      "atmospheric background, soft bokeh, elegant minimal, space for text overlay",
    cta: "warm inviting scene, community feel, collaborative energy, professional",
  };

  const typeHint = typeHints[slide.type || "content"] || typeHints.content;
  return `${style}, ${typeHint}. Visual concept for: "${slide.headline}" — ${slide.body}. Dark background, 16:9, high quality, no text in image`;
}

// ============================================================================
// PPTX Builder
// ============================================================================

function buildPPTX(def: PresentationDefinition, imageDir?: string): PptxGenJS {
  const pptx = new PptxGenJS();

  // Brand tokens
  const C = { ...DEFAULT_COLORS, ...def.brand };
  const F = {
    ...DEFAULT_FONTS,
    heading: def.brand?.headingFont || DEFAULT_FONTS.heading,
    body: def.brand?.bodyFont || DEFAULT_FONTS.body,
  };

  // Presentation metadata
  pptx.author = "Autonomee";
  pptx.company = "Autonomee";
  pptx.title = def.title;
  pptx.layout = "LAYOUT_16x9";

  const W = 13.333;
  const H = 7.5;

  for (let i = 0; i < def.slides.length; i++) {
    const s = def.slides[i];
    const slide = pptx.addSlide();
    const slideNum = i + 1;
    const isHero = s.type === "hero" || i === 0;
    const isCTA = s.type === "cta" || i === def.slides.length - 1;
    const isQuote = s.type === "quote";

    // 1. Dark background
    slide.background = { fill: C.bg };

    // 2. Background image (if available)
    const imgPath = s.imagePath
      ? resolve(s.imagePath)
      : imageDir
        ? resolve(imageDir, `slide-${String(slideNum).padStart(2, "0")}.png`)
        : null;

    if (imgPath && existsSync(imgPath)) {
      const imgBuffer = readFileSync(imgPath);
      const imgBase64 = imgBuffer.toString("base64");
      slide.addImage({
        data: `image/png;base64,${imgBase64}`,
        x: 0,
        y: 0,
        w: W,
        h: H,
      });
    }

    // 3. Dark overlay for text readability
    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: H * 0.5,
      w: W,
      h: H * 0.5,
      fill: { color: C.bg, transparency: 20 },
      line: { width: 0 },
    });

    // Text card
    slide.addShape(pptx.ShapeType.rect, {
      x: 0.6,
      y: H * 0.55,
      w: W * 0.65,
      h: H * 0.38,
      fill: { color: C.bg, transparency: 10 },
      rectRadius: 0.15,
      line: { color: C.border, width: 1 },
    });

    // 4. Header badge
    slide.addText(
      [
        {
          text: "\u25C6 Autonomee",
          options: { fontSize: 10, fontFace: F.body, color: C.muted },
        },
      ],
      { x: 0.5, y: 0.3, w: 2, h: 0.35 }
    );

    // 5. Headline
    const headlineSize = isHero ? 36 : isQuote ? 28 : 32;
    slide.addText(
      [
        {
          text: s.headline,
          options: {
            fontSize: headlineSize,
            fontFace: F.heading,
            color: C.text,
            bold: true,
            italic: isQuote,
          },
        },
      ],
      { x: 0.9, y: H * 0.58, w: W * 0.6, h: 0.8, valign: "bottom" }
    );

    // 6. Accent line
    slide.addShape(pptx.ShapeType.rect, {
      x: 0.9,
      y: H * 0.58 + 0.85,
      w: 1.5,
      h: 0.04,
      fill: { color: C.accent },
      line: { width: 0 },
    });

    // 7. Body text
    slide.addText(
      [
        {
          text: s.body,
          options: {
            fontSize: 16,
            fontFace: isCTA ? F.mono : F.body,
            color: C.muted,
          },
        },
      ],
      { x: 0.9, y: H * 0.58 + 1.0, w: W * 0.6, h: 0.5, valign: "top" }
    );

    // 8. Slide number
    slide.addText(
      [
        {
          text: `${String(slideNum).padStart(2, "0")} / ${String(def.slides.length).padStart(2, "0")}`,
          options: { fontSize: 9, fontFace: F.mono, color: C.border },
        },
      ],
      { x: W - 1.5, y: H - 0.5, w: 1, h: 0.3, align: "right" }
    );
  }

  return pptx;
}

// ============================================================================
// Restyle Workflow
// ============================================================================

async function restylePresentation(
  manifestPath: string,
  newStyle: string
): Promise<void> {
  const manifest: ImageManifest = JSON.parse(
    readFileSync(manifestPath, "utf-8")
  );
  const projectDir = dirname(manifestPath);
  const newImageDir = join(projectDir, `images-${slugify(newStyle)}`);
  mkdirSync(newImageDir, { recursive: true });

  console.log(`\nRestyling "${manifest.title}"`);
  console.log(`  Old style: ${manifest.style}`);
  console.log(`  New style: ${newStyle}`);
  console.log(`  Images: ${manifest.slides.length}`);
  console.log(`  Output: ${newImageDir}/\n`);

  // Regenerate each image with new style
  for (const slide of manifest.slides) {
    // Replace old style prefix with new one
    const basePrompt = slide.imagePrompt.replace(
      new RegExp(`^${escapeRegex(manifest.style)}[,:]?\\s*`, "i"),
      ""
    );
    const newPrompt = `${newStyle}, ${basePrompt}`;
    const newImagePath = join(
      newImageDir,
      `slide-${String(slide.index).padStart(2, "0")}.png`
    );

    generateImage(newPrompt, newImagePath);
  }

  // Load original definition to rebuild PPTX
  const defPath = join(projectDir, "presentation.json");
  if (existsSync(defPath)) {
    const def: PresentationDefinition = JSON.parse(
      readFileSync(defPath, "utf-8")
    );
    def.style = newStyle;

    const pptx = buildPPTX(def, newImageDir);
    const newOutputName = `${basename(manifest.outputPptx, ".pptx")}-${slugify(newStyle)}.pptx`;
    const newOutputPath = join(projectDir, newOutputName);

    await pptx.writeFile({ fileName: newOutputPath });
    console.log(`\nRestyled PPTX saved: ${newOutputPath}`);

    // Save new manifest
    const newManifest: ImageManifest = {
      ...manifest,
      style: newStyle,
      generatedAt: new Date().toISOString(),
      imageDir: newImageDir,
      outputPptx: newOutputPath,
      slides: manifest.slides.map((s) => ({
        ...s,
        imagePrompt: `${newStyle}, ${s.imagePrompt.replace(new RegExp(`^${escapeRegex(manifest.style)}[,:]?\\s*`, "i"), "")}`,
        imagePath: join(
          newImageDir,
          `slide-${String(s.index).padStart(2, "0")}.png`
        ),
      })),
    };
    writeFileSync(
      join(projectDir, `manifest-${slugify(newStyle)}.json`),
      JSON.stringify(newManifest, null, 2)
    );
  }
}

// ============================================================================
// Helpers
// ============================================================================

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function showHelp(): void {
  console.log(`
pptx-builder — PPTX Presentation Builder with AI Image Generation

USAGE:
  bun run pptx-builder.ts --input slides.json --output MyDeck.pptx [--images]
  bun run pptx-builder.ts --restyle manifest.json --style "watercolor"
  echo '{ ... }' | bun run pptx-builder.ts --output MyDeck.pptx --images

BUILD OPTIONS:
  --input, -i <file>     JSON presentation definition (or pipe via stdin)
  --output, -o <file>    Output PPTX path (default: ~/Desktop/presentation.pptx)
  --images               Generate AI background images for each slide
  --style <text>         Image style prefix (default: from JSON or "photorealistic modern tech")

RESTYLE OPTIONS:
  --restyle <manifest>   Path to manifest.json from a previous build
  --style <text>         New image style to apply (required with --restyle)

INPUT JSON FORMAT:
  {
    "title": "Presentation Title",
    "subtitle": "Optional subtitle",
    "style": "photorealistic modern tech",
    "slides": [
      {
        "headline": "Slide Headline",
        "body": "Supporting text",
        "type": "hero|content|metrics|quote|cta",
        "imagePrompt": "Optional custom image prompt"
      }
    ]
  }

EXAMPLES:
  # Build text-only PPTX
  bun run pptx-builder.ts -i deck.json -o MyDeck.pptx

  # Build with auto-generated images
  bun run pptx-builder.ts -i deck.json -o MyDeck.pptx --images

  # Restyle to watercolor
  bun run pptx-builder.ts --restyle project/manifest.json --style "watercolor illustration on cream paper"

  # Restyle to black and white
  bun run pptx-builder.ts --restyle project/manifest.json --style "black and white photography, high contrast"
`);
}

// ============================================================================
// Main
// ============================================================================

async function main() {
  const args = parseArgs();

  if (args.help) {
    showHelp();
    process.exit(0);
  }

  // === RESTYLE MODE ===
  if (args.restyle) {
    if (!args.style) {
      console.error("Error: --style is required with --restyle");
      process.exit(1);
    }
    await restylePresentation(args.restyle, args.style);
    return;
  }

  // === BUILD MODE ===
  // Read input JSON
  let inputJSON: string;

  if (args.input) {
    inputJSON = readFileSync(resolve(args.input), "utf-8");
  } else {
    // Try stdin
    const chunks: Buffer[] = [];
    for await (const chunk of Bun.stdin.stream()) {
      chunks.push(Buffer.from(chunk));
    }
    inputJSON = Buffer.concat(chunks).toString("utf-8");
  }

  if (!inputJSON.trim()) {
    console.error("Error: No input provided. Use --input or pipe JSON via stdin.");
    showHelp();
    process.exit(1);
  }

  const def: PresentationDefinition = JSON.parse(inputJSON);
  const style = args.style || def.style || "photorealistic modern tech";
  def.style = style;

  const outputPath = resolve(
    args.output || `${process.env.HOME}/Desktop/${slugify(def.title)}.pptx`
  );
  const projectDir = dirname(outputPath);
  const imageDir = join(projectDir, `images-${slugify(style)}`);

  console.log(`\nBuilding: ${def.title}`);
  console.log(`  Slides: ${def.slides.length}`);
  console.log(`  Output: ${outputPath}`);

  // Generate images if requested
  if (args.images) {
    mkdirSync(imageDir, { recursive: true });
    console.log(`  Style: ${style}`);
    console.log(`  Images: ${imageDir}/\n`);

    const manifestSlides: ImageManifest["slides"] = [];

    for (let i = 0; i < def.slides.length; i++) {
      const slide = def.slides[i];
      const prompt = buildImagePrompt(slide, style, i);
      const imgPath = join(
        imageDir,
        `slide-${String(i + 1).padStart(2, "0")}.png`
      );

      generateImage(prompt, imgPath);

      manifestSlides.push({
        index: i + 1,
        headline: slide.headline,
        imagePrompt: prompt,
        imagePath: imgPath,
      });
    }

    // Save manifest for future restyling
    const manifest: ImageManifest = {
      title: def.title,
      style,
      generatedAt: new Date().toISOString(),
      imageDir,
      outputPptx: outputPath,
      slides: manifestSlides,
    };
    writeFileSync(
      join(projectDir, "manifest.json"),
      JSON.stringify(manifest, null, 2)
    );

    // Also save the presentation definition for restyle rebuilds
    writeFileSync(
      join(projectDir, "presentation.json"),
      JSON.stringify(def, null, 2)
    );

    console.log(`\n  Manifest saved: ${join(projectDir, "manifest.json")}`);
  }

  // Build PPTX
  const pptx = buildPPTX(def, args.images ? imageDir : undefined);
  await pptx.writeFile({ fileName: outputPath });
  console.log(`\nPPTX saved: ${outputPath}`);
}

main().catch((error) => {
  console.error(`Error: ${error.message}`);
  process.exit(1);
});
