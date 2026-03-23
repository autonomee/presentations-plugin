---
name: Presentations
description: Generate presentations in HTML (Reveal.js) or PPTX with AI-generated images. One-pass restyle swaps every image to a completely different visual style.
---

# Presentations Skill

Generate elegant, minimal presentations using a dark editorial design system — dark background, serif headlines, muted accents. Three modes:

| Mode | What It Does | Command |
|------|-------------|---------|
| **HTML** | Interactive Reveal.js presentation for web/screen sharing | `/presentation [topic]` |
| **PPTX** | PowerPoint with optional AI-generated background images | `--images` flag |
| **Restyle** | Swap every image to a new visual style in one command | `--restyle manifest.json` |

## Triggers

| User Says | Action |
|-----------|--------|
| "create presentation", "make slides", "pitch deck" | Generate HTML presentation |
| "PPTX presentation", "PowerPoint", "build pptx" | Generate PPTX with `pptx-builder.ts` |
| "presentation with images" | Generate PPTX with AI images (`--images` flag) |
| "restyle presentation", "change image style" | Restyle existing PPTX via manifest |
| "add slide for X" | Add single slide to existing |
| "preview presentation" | Open in browser |

---

## Output Location

```
~/Documents/Presentations/{project-name}/
```

---

## Mode 1: HTML (Reveal.js)

### Workflow

1. **Parse content** into slide types
2. **Select templates** from `Templates/slides.md`
3. **Assemble HTML** using `Templates/base.html`
4. **Inject CSS** from `Styles/autonomee.css` (or `dark-tech.css`)
5. **Save and open** in browser

### Slide Templates (12+)

| # | Template | Best For |
|---|----------|----------|
| 1 | Title/Cover | Hero slide with gradient |
| 2 | Section Divider | Transitions between sections |
| 3 | Split Layout | Text + image side by side |
| 4 | Feature Cards | 2x2 or 3x3 grid |
| 5 | Metrics | Big numbers row |
| 6 | Comparison | 3-column options |
| 7 | Numbered List | Problems/steps |
| 8 | Timeline | Roadmap milestones |
| 9 | Pricing | 3-tier pricing table |
| 10 | Testimonials | Quote cards |
| 11 | Checklist | Awards/recognition |
| 12 | CTA | Closing with contact info |

### Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `Space` / `Arrow` | Next slide |
| `Shift+Space` | Previous slide |
| `F` | Fullscreen |
| `S` | Speaker notes |
| `O` | Overview mode |
| `B` | Black screen |

---

## Mode 2: PPTX with AI Images

### Quick Start

```bash
# Text-only PPTX
bun run Tools/pptx-builder.ts --input slides.json --output MyDeck.pptx

# With AI-generated images
bun run Tools/pptx-builder.ts --input slides.json --output MyDeck.pptx --images

# With specific image style
bun run Tools/pptx-builder.ts --input slides.json --output MyDeck.pptx --images --style "watercolor illustration"
```

### Input JSON Format

```json
{
  "title": "My Presentation",
  "subtitle": "Optional subtitle",
  "style": "photorealistic modern tech",
  "slides": [
    {
      "headline": "Slide Title",
      "body": "Supporting text",
      "type": "hero",
      "imagePrompt": "Optional custom prompt for this slide's image"
    }
  ]
}
```

### Slide Types

| Type | Best For | Image Style Hint |
|------|----------|-----------------|
| `hero` | Opening/title slides | Dramatic, cinematic, wide shot |
| `content` | Standard information | Clean metaphor, professional |
| `metrics` | Stats and numbers | Dashboard, data visualization |
| `quote` | Key insights | Atmospheric, soft, minimal |
| `cta` | Closing/call-to-action | Warm, community, collaborative |

### Image Generation

When `--images` is used:
1. Each slide gets an AI-generated background via Gemini 3 Pro
2. Images are 2K resolution, 16:9 aspect ratio
3. A `manifest.json` is saved for future restyling
4. Custom `imagePrompt` in slide definition overrides auto-generation

### Output Structure

```
project-dir/
  MyDeck.pptx                     # The presentation
  manifest.json                   # Image prompts for restyling
  presentation.json               # Full slide definition
  images-photorealistic-modern-tech/
    slide-01.png
    slide-02.png
```

---

## Mode 3: One-Pass Restyle

The killer feature. After building with `--images`, swap every image to a completely different visual style:

```bash
# Change to watercolor
bun run Tools/pptx-builder.ts --restyle manifest.json --style "watercolor illustration on cream paper"

# Change to black and white
bun run Tools/pptx-builder.ts --restyle manifest.json --style "black and white photography, high contrast"

# Change to minimalist
bun run Tools/pptx-builder.ts --restyle manifest.json --style "minimalist line art, single color, clean"
```

**How it works:**
1. Reads `manifest.json` (has original image prompts)
2. Strips old style prefix from each prompt
3. Applies new style prefix
4. Regenerates all images via AI
5. Rebuilds PPTX with new images
6. Saves new manifest for further restyles

Same content, completely different visual identity.

---

## Design System

### Colors (CSS Variables)

| Variable | Hex | Usage |
|----------|-----|-------|
| `--bg-dark` | `#0a0a0a` | Main background |
| `--bg-card` | `#111111` | Card backgrounds |
| `--accent` | `#7b8fa8` | Primary accent (muted steel blue) |
| `--text-primary` | `#f5f4f0` | Headlines (warm white) |
| `--text-secondary` | `#a8a8a8` | Body text |
| `--text-muted` | `#666666` | Subtle text |

### Typography

- **Headlines:** Playfair Display (serif, italic for h1)
- **Body:** Inter (sans-serif)
- **Code:** JetBrains Mono (monospace)

### Style Principles

1. No gradients — solid colors only
2. No rounded corners — sharp edges
3. Transparent cards — border outlines, fill on hover
4. Outlined buttons — no filled buttons
5. Dash markers — use "—" instead of dots in lists
6. Section numbers — format as `01 // SECTION NAME`

### Customization

Override brand colors in your JSON input:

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

Or switch CSS themes for HTML mode: `autonomee.css` (editorial) or `dark-tech.css` (startup).

---

## Choosing HTML vs PPTX

| Need | Use |
|------|-----|
| Web presentation, interactive | HTML (Reveal.js) |
| Client deliverable, email attachment | PPTX |
| Custom animations, code snippets | HTML |
| AI-generated background images | PPTX with `--images` |
| Quick restyle/rebrand | PPTX with `--restyle` |
| Print or PDF export | Either (PPTX more reliable) |

---

## Setup (for PPTX + Image Generation)

```bash
cd /path/to/presentations-plugin
bun install
```

Set at least one API key in `~/.claude/.env`:

```
GOOGLE_API_KEY=your-key-here     # For Gemini (default, recommended)
REPLICATE_API_TOKEN=your-token   # For Flux
OPENAI_API_KEY=your-key          # For GPT-image-1
```

---

## Files

| File | Purpose |
|------|---------|
| `SKILL.md` | This documentation |
| `Templates/base.html` | Base HTML structure (Reveal.js) |
| `Templates/slides.md` | All HTML slide templates |
| `Styles/autonomee.css` | Autonomee editorial theme |
| `Styles/dark-tech.css` | Dark tech startup theme |
| `Tools/pptx-builder.ts` | PPTX builder with AI images + restyle |
| `Tools/generate-image.ts` | AI image generator (Gemini/Flux/OpenAI) |
