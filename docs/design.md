# Going™ — Style Reference
> Sun-bleached travel journal with electric ink

**Theme:** light

Source measurements are normalized; roles and recommendations are interpreted. Font summary lists are independent, not paired by position. HTML examples are reconstructions, not source components.

Going is a warm-paper travel companion: a parchment canvas (#fffef0, never pure white) carries deep lagoon teal body text and pill-shaped electric iris CTAs, with soft mint wash bands organizing content sections. PP Mori's slightly off-axis 475 weight gives paragraphs a friendlier gravity than standard 400, while display sizes push tracking outward (up to 0.10em at 80px) for an editorial-poster feel. Surfaces stack: parchment base → mint wash content bands → ink-bordered cards with a whisper shadow. The design refuses cold SaaS conventions — black is used sparingly as a hairline border accent, not as primary type, and the single violet CTA carries all interactive weight across the page.

## Tokens — Colors

| Name | Value | Token | Role |
|------|-------|-------|------|
| Deep Lagoon | `#004449` | `--color-deep-lagoon` | Primary text, body copy, icon strokes, navigation — deep teal replaces black for all running text and primary iconography, lending a warm printed feel rather than digital harshness |
| Electric Iris | `#483cff` | `--color-electric-iris` | Violet action color for filled buttons, selected navigation states, and focused conversion moments. |
| Parchment | `#fffef0` | `--color-parchment` | Page canvas, card surfaces on mint sections, inverted text on dark elements — warm off-white background replaces clinical #ffffff, reducing glare and adding editorial softness |
| Ink Black | `#000000` | `--color-ink-black` | Hairline borders, card outlines, structural dividers, footer strokes — used as 1px boundary lines rather than as primary type, creating crispness against the cream base |
| Mint Wash | `#d7ffc2` | `--color-mint-wash` | Section backgrounds, testimonial card surfaces, soft highlight bands — pale green wash separates content zones without the heaviness of gray or color blocks |
| Lime Pulse | `#0bff80` | `--color-lime-pulse` | Display headline emphasis, accent strokes on key words, decorative highlight — neon green appears in sparing two-to-five-word bursts to amplify specific display phrases |

## Tokens — Typography

### PP Mori / Plus Jakarta Sans — All text across the system.
- **Substitute:** Plus Jakarta Sans / Inter
- **Weights:** 400, 475/500, 600, 700
- **Sizes:** 14px, 16px, 18px, 24px, 28px, 40px, 48px, 80px
- **Line height:** 1.10, 1.14, 1.15, 1.17, 1.33, 1.40, 1.50
- **Letter spacing:** 0.28px at 14px, 0.32px at 16px, 0.36px at 18px, 0.48px at 24px, 1.68px at 28px, 2.4px at 40px, 4.8px at 48px, 8.0px at 80px

## Tokens — Spacing & Shapes

**Base unit:** 8px
**Border Radius:** cards: 24px, badges: 900px, inputs: 16px, buttons: 900px
**Shadows:** sm: `rgba(0, 0, 0, 0.04) 0px 2px 8px 0px`

## CSS Custom Properties

```css
:root {
  /* Colors */
  --color-deep-lagoon: #004449;
  --color-electric-iris: #483cff;
  --color-parchment: #fffef0;
  --color-ink-black: #000000;
  --color-mint-wash: #d7ffc2;
  --color-lime-pulse: #0bff80;

  /* Typography — Font Families */
  --font-sans: 'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif;

  /* Spacing */
  --spacing-8: 8px;
  --spacing-16: 16px;
  --spacing-24: 24px;
  --spacing-32: 32px;
  --spacing-40: 40px;
  --spacing-48: 48px;
  --spacing-64: 64px;
  --spacing-80: 80px;

  /* Border Radius */
  --radius-cards: 24px;
  --radius-badges: 900px;
  --radius-inputs: 16px;
  --radius-buttons: 900px;

  /* Surfaces */
  --surface-parchment-canvas: #fffef0;
  --surface-mint-wash-band: #d7ffc2;
  --surface-parchment-card: #fffef0;
  --surface-ink-card: #004449;
}
```
