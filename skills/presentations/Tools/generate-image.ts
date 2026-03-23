#!/usr/bin/env bun

/**
 * generate-image.ts — AI Image Generator for Presentations
 *
 * Generates images using Gemini (nano-banana-pro), Flux, or GPT-image-1.
 * Bundled with the Presentations plugin for portability.
 *
 * Required API keys (set in ~/.claude/.env or environment):
 *   GOOGLE_API_KEY       — for nano-banana-pro (default, recommended)
 *   REPLICATE_API_TOKEN  — for flux, nano-banana
 *   OPENAI_API_KEY       — for gpt-image-1
 *
 * Usage:
 *   bun run generate-image.ts --model nano-banana-pro --prompt "..." --size 2K --output /tmp/image.png
 */

import { writeFile, readFile } from "node:fs/promises";
import { extname, resolve } from "node:path";

// ============================================================================
// Environment Loading
// ============================================================================

async function loadEnv(): Promise<void> {
  const envPaths = [
    resolve(process.env.HOME!, ".config/pai/.env"),
    resolve(process.env.HOME!, ".claude/.env"),
  ];

  for (const envPath of envPaths) {
    try {
      const envContent = await readFile(envPath, "utf-8");
      for (const line of envContent.split("\n")) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;
        const eqIndex = trimmed.indexOf("=");
        if (eqIndex === -1) continue;
        const key = trimmed.slice(0, eqIndex).trim();
        let value = trimmed.slice(eqIndex + 1).trim();
        if (
          (value.startsWith('"') && value.endsWith('"')) ||
          (value.startsWith("'") && value.endsWith("'"))
        ) {
          value = value.slice(1, -1);
        }
        if (!process.env[key]) {
          process.env[key] = value;
        }
      }
      break;
    } catch {
      // Continue to next path
    }
  }
}

// ============================================================================
// Types
// ============================================================================

type Model = "flux" | "nano-banana" | "nano-banana-pro" | "gpt-image-1";
type AspectRatio = "1:1" | "16:9" | "3:2" | "2:3" | "3:4" | "4:3" | "4:5" | "5:4" | "9:16" | "21:9";

interface CLIArgs {
  model: Model;
  prompt: string;
  size: string;
  output: string;
  aspectRatio: AspectRatio;
}

// ============================================================================
// Argument Parsing
// ============================================================================

function parseArgs(): CLIArgs {
  const args = process.argv.slice(2);
  const parsed: Partial<CLIArgs> = {
    model: "nano-banana-pro",
    size: "2K",
    aspectRatio: "16:9",
    output: `${process.env.HOME}/Downloads/art-output.png`,
  };

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case "--model":
        parsed.model = args[++i] as Model;
        break;
      case "--prompt":
        parsed.prompt = args[++i];
        break;
      case "--size":
        parsed.size = args[++i];
        break;
      case "--aspect-ratio":
        parsed.aspectRatio = args[++i] as AspectRatio;
        break;
      case "--output":
        parsed.output = args[++i];
        break;
      case "--help":
      case "-h":
        console.log(`
generate-image — AI Image Generator

USAGE:
  bun run generate-image.ts --model <model> --prompt "..." [OPTIONS]

MODELS:
  nano-banana-pro  Gemini 3 Pro (default, best quality, needs GOOGLE_API_KEY)
  flux             Flux 1.1 Pro (needs REPLICATE_API_TOKEN)
  nano-banana      Google Nano Banana (needs REPLICATE_API_TOKEN)
  gpt-image-1      OpenAI (needs OPENAI_API_KEY)

OPTIONS:
  --size <size>          1K, 2K, 4K (Gemini) or aspect ratio for others
  --aspect-ratio <r>     16:9, 1:1, 3:2, etc. (Gemini only)
  --output <path>        Output file path
`);
        process.exit(0);
    }
  }

  if (!parsed.prompt) {
    console.error("Error: --prompt is required");
    process.exit(1);
  }

  return parsed as CLIArgs;
}

// ============================================================================
// Image Generation
// ============================================================================

async function generateWithGemini(
  prompt: string,
  size: string,
  aspectRatio: string,
  output: string
): Promise<void> {
  const apiKey = process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    console.error("Error: GOOGLE_API_KEY not set. Add it to ~/.claude/.env");
    process.exit(1);
  }

  const { GoogleGenAI } = await import("@google/genai");
  const ai = new GoogleGenAI({ apiKey });

  console.log(`Generating with Gemini 3 Pro at ${size} ${aspectRatio}...`);

  const response = await ai.models.generateContent({
    model: "gemini-3-pro-image-preview",
    contents: [{ parts: [{ text: prompt }] }],
    config: {
      responseModalities: ["TEXT", "IMAGE"],
      imageConfig: { aspectRatio, imageSize: size },
    },
  });

  let imageData: string | undefined;
  if (response.candidates && response.candidates.length > 0) {
    for (const part of (response.candidates[0] as any).content.parts) {
      if (part.inlineData?.data) {
        imageData = part.inlineData.data;
        break;
      }
    }
  }

  if (!imageData) {
    console.error("Error: No image returned from Gemini");
    process.exit(1);
  }

  await writeFile(output, Buffer.from(imageData, "base64"));
  console.log(`Saved: ${output}`);
}

async function generateWithReplicate(
  model: string,
  prompt: string,
  size: string,
  output: string
): Promise<void> {
  const token = process.env.REPLICATE_API_TOKEN;
  if (!token) {
    console.error("Error: REPLICATE_API_TOKEN not set. Add it to ~/.claude/.env");
    process.exit(1);
  }

  const Replicate = (await import("replicate")).default;
  const replicate = new Replicate({ auth: token });

  const modelId =
    model === "flux"
      ? "black-forest-labs/flux-1.1-pro"
      : "google/nano-banana";

  console.log(`Generating with ${model}...`);

  const result = await replicate.run(modelId, {
    input: {
      prompt,
      aspect_ratio: size,
      output_format: "png",
      ...(model === "flux" ? { output_quality: 95, prompt_upsampling: false } : {}),
    },
  });

  await writeFile(output, result as any);
  console.log(`Saved: ${output}`);
}

async function generateWithOpenAI(
  prompt: string,
  size: string,
  output: string
): Promise<void> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    console.error("Error: OPENAI_API_KEY not set. Add it to ~/.claude/.env");
    process.exit(1);
  }

  const OpenAI = (await import("openai")).default;
  const openai = new OpenAI({ apiKey });

  console.log("Generating with GPT-image-1...");

  const sizeMap: Record<string, string> = {
    "2K": "1536x1024",
    "1K": "1024x1024",
    "16:9": "1536x1024",
    "1:1": "1024x1024",
  };

  const response = await openai.images.generate({
    model: "gpt-image-1",
    prompt,
    size: (sizeMap[size] || "1536x1024") as any,
    n: 1,
  });

  const imageData = (response.data[0] as any).b64_json;
  if (!imageData) {
    console.error("Error: No image returned from OpenAI");
    process.exit(1);
  }

  await writeFile(output, Buffer.from(imageData, "base64"));
  console.log(`Saved: ${output}`);
}

// ============================================================================
// Main
// ============================================================================

async function main(): Promise<void> {
  await loadEnv();
  const args = parseArgs();

  switch (args.model) {
    case "nano-banana-pro":
      await generateWithGemini(args.prompt, args.size, args.aspectRatio, args.output);
      break;
    case "flux":
    case "nano-banana":
      await generateWithReplicate(args.model, args.prompt, args.size, args.output);
      break;
    case "gpt-image-1":
      await generateWithOpenAI(args.prompt, args.size, args.output);
      break;
    default:
      console.error(`Unknown model: ${args.model}`);
      process.exit(1);
  }
}

main().catch((error) => {
  console.error(`Error: ${error.message}`);
  process.exit(1);
});
