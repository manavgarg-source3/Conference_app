# Admin Web design system

## Direction

The foundation uses a restrained institutional SaaS style: deep navy for identity and primary actions, warm gold as a small accent, white surfaces, cool neutral canvas, compact labels, and clear content hierarchy. The overview contains empty states and placeholders only; it does not invent participant counts, schedule entries, account details, or conference metrics.

## Central tokens

Tokens live in `apps/admin-web/src/app/globals.css` and are exposed to Tailwind through its theme block:

- **Colour:** navy brand ramp, gold accent, canvas/surface, text, muted text, border, and danger.
- **Typography:** system sans-serif stack, restrained sizes, semibold headings, uppercase eyebrow labels.
- **Spacing:** shared page padding and Tailwind's consistent spacing scale.
- **Radius:** card and control radii.
- **Shadow:** subtle card elevation.
- **States:** visible keyboard focus ring, hover treatment, disabled controls, field validation, and `prefers-reduced-motion` support.

Use tokens or existing utility classes; do not add arbitrary per-component brand colours. Lucide React provides icons. Small primitives in `components/ui` follow shadcn/ui's composable, local-source convention; shadcn's CLI and generated component catalogue have not been added.

## Accessibility

Navigation landmarks and accessible names are provided; the active route uses `aria-current="page"`. Forms associate labels, describe invalid fields, and announce authentication failures. All interactive elements have keyboard focus styles, mobile drawer controls have explicit labels, and reduced-motion preferences are respected. Keep text and controls at accessible contrast as new tokens are introduced.
