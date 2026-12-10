# Surfaces and colour

Detail lives in the material, not in extra elements. "Super clean, minimal, professional."

## Principles (any design system)

Apply these through whatever tokens the project uses.

- **The page background is its plain base colour.** No gradients, tints, grids, dots, blobs or noise behind content.
- **A card's edge is a hairline ring in the shadow stack, plus one soft shadow.** Not a `border` with a hard `shadow-sm`, not a floating `shadow-xl`. If the system's own card has a border, keep the system's card and drop the extra shadow.
- **Nested radii nest:** inner radius = outer radius − the gap between them.
- **One primary control per view**, visibly the strongest thing on it, in the system's primary colour. Everything else is quieter: a secondary surface, or a link.
- **Colour is spent, not sprayed:** neutral ink for text and chrome; colour on icons, on one accent element, and on values by meaning (good, bad, urgent). Never a gradient, never a glow.
- **Colour by meaning, not by sign.** A review time going down is good, so it's green.
- **Every colour has a dark value.** Check every component in dark mode.
- **Textures, if any, stay at a few percent of contrast.**

Everything below is **House style**: use it only when the user chose Keshav's house style in step 0.

## House style: page background

Always plain white in light mode and the plain dark base in dark mode. Never a gradient, a tint, a dotted or lined grid, a radial mask, a blurred blob, or a noise layer behind content.

Why: a light-blue gradient frame was "tacky… never do that please", and the flat blue that replaced it got the same verdict. The faint grid with a radial mask sits behind every generated hero; it reads as template.

Surfaces *inside* the page (a code block, a well, a card) may have their own colour.

## House style: cards

```
background: var(--card)            /* #fff · dark #18191c */
border-radius: 16px                /* 14–16 on cards, 12 on panels, 10 on 34–40px controls */
box-shadow:
  0 0 0 1px var(--hair),           /* rgb(9 9 11 / .08) · dark rgb(255 255 255 / .08) */
  0 1px 2px rgb(0 0 0 / .04),
  0 12px 32px -16px rgb(0 0 0 / .22);
```

- The edge is a 1px **ring** in the shadow stack, never a `border` with a hex grey. A ring doesn't change layout and interpolates when the card morphs.
- Never `border` + `shadow-sm` (that's shadcn's Card, the 2026 default). Never `shadow-xl` drop shadows that read as floating paper.
- Nested radius: inner = outer − padding.
- Cards sharing a row are tightened to their content. See [layout.md](layout.md#no-dead-bands).

