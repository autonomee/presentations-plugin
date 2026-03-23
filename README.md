# Presentations Plugin for Claude Code

Generate elegant presentations in two formats with one-pass image restyling.

## Three Modes

| Mode | What | How |
|------|------|-----|
| **HTML** | Interactive Reveal.js slides | `/presentation [topic]` |
| **PPTX** | PowerPoint with AI background images | `--images` flag |
| **Restyle** | Swap every image to a new visual style | `--restyle manifest.json --style "..."` |

## Installation

```bash
claude /plugin install autonomee/presentations-plugin
```

Or from local:

```bash
git clone https://github.com/autonomee/presentations-plugin.git
cd presentations-plugin
bun install
claude /plugin install ./presentations-plugin
```

## Quick Start

### HTML Presentation

```
/presentation AI Productivity Tools for Solopreneurs
```

Generates a complete Reveal.js deck — keyboard navigation, transitions, responsive, works offline.

### PPTX with AI Images

Ask Claude Code to create a PPTX presentation with images:

```
Create a PPTX presentation about "Building Your AI Second Brain" with AI-generated images
```

Or run the builder directly:

```bash
bun run skills/presentations/Tools/pptx-builder.ts \
  --input slides.json --output MyDeck.pptx --images --style "photorealistic modern tech"
```

### One-Pass Restyle

After building with `--images`, a `manifest.json` is saved. Restyle everything:

```bash
# Watercolor
bun run skills/presentations/Tools/pptx-builder.ts \
  --restyle manifest.json --style "watercolor illustration on cream paper"

# Black and white photography
bun run skills/presentations/Tools/pptx-builder.ts \
  --restyle manifest.json --style "black and white photography, high contrast"

# Minimalist line art
bun run skills/presentations/Tools/pptx-builder.ts \
  --restyle manifest.json --style "minimalist line art, single color"
```

Same slides, same text, same branding. Entirely different visual identity.

## Input JSON Format

```json
{
  "title": "My Presentation",
  "subtitle": "Optional subtitle",
  "style": "photorealistic modern tech",
  "slides": [
    {
      "headline": "The Future of Work",
      "body": "AI is reshaping how professionals operate",
      "type": "hero",
      "imagePrompt": "Optional custom prompt for this slide's background image"
    },
    {
      "headline": "The Problem",
      "body": "10 tools, none talk to each other, $200/month",
      "type": "content"
    }
  ]
}
```

### Slide Types

| Type | Best For |
|------|----------|
| `hero` | Opening slides — dramatic, cinematic |
| `content` | Standard information — clean metaphors |
| `metrics` | Stats and numbers — dashboard aesthetic |
| `quote` | Key insights — atmospheric, minimal |
| `cta` | Closing — warm, inviting |

## Design System

Dark editorial aesthetic with two CSS themes:

- **autonomee.css** — Serif headlines (Playfair Display), muted steel blue accent, editorial feel
- **dark-tech.css** — Sans-serif (Inter), purple accent, modern startup aesthetic

### Brand Customization (PPTX)

Override defaults in your JSON:

```json
{
  "brand": {
    "bg": "1A1A2E",
    "accent": "8B5CF6",
    "text": "FFFFFF",
    "headingFont": "Georgia",
    "bodyFont": "Arial"
  }
}
```

## API Keys (for Image Generation)

Set in `~/.claude/.env`:

```
GOOGLE_API_KEY=your-key      # Gemini 3 Pro (default, recommended)
REPLICATE_API_TOKEN=token    # Flux 1.1 Pro
OPENAI_API_KEY=key           # GPT-image-1
```

Only needed for PPTX with `--images`. HTML mode and text-only PPTX work without any API keys.

## HTML Slide Templates (12+)

Title, Section Divider, Split Layout, Feature Cards, Metrics, Comparison, Numbered List, Timeline, Pricing, Testimonials, Checklist, CTA — all documented in `skills/presentations/Templates/slides.md`.

## Keyboard Shortcuts (Reveal.js)

| Key | Action |
|-----|--------|
| `Space` / `Arrow` | Next slide |
| `F` | Fullscreen |
| `O` | Overview mode |
| `S` | Speaker notes |
| `B` | Black screen |

## Output Structure (PPTX with Images)

```
project-dir/
  MyDeck.pptx                          # The presentation
  manifest.json                        # For restyling later
  presentation.json                    # Full slide definition
  images-photorealistic-modern-tech/   # Generated images
    slide-01.png
    slide-02.png
```

## License

MIT License — Use freely, modify, share.

---

Created by [Goda Go](https://youtube.com/@godago) | [Autonomee](https://autonomee.ai)
