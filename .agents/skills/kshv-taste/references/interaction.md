# Interaction

## Hover never moves

Hover may **reveal**: a breadcrumb step spells out its name, a bar parts on threads, a chevron nudges 2px, a row lifts a shade. Hover must **not push away** what's attached to it (the card or popup hanging underneath) or drag the whole control out of its column.

Why: an invite card slid sideways as hovered steps widened, and pinning made the trail grow left out of its column ("bad ux… as if it's troubling"). Then freezing the bar entirely overcorrected; the user wanted the reveal back: "keep the mail popup where it is but we can ofc open the nested breadcrumb/reveal".

How:
- Anchor attached panels to a stable edge (the column). Only the neck slides to the hovered item.
- Left-aligned content grows to the right.
- Nothing slides out from under the cursor: the item the pointer arrived on is pinned while the pointer stays.
- The hovered thing lifts a shade; anything poured from it shares the tone.
- Never lift one part of a flush bar.

## Switches

```
How many states?
├── 1 (on/off), e.g. "Taste" → ui-sdk Switch, graphite when checked
├── 2–4 visible options → ui-sdk SegmentedControl, indicator drawn as a graphite knob in a light well
└── more → Select or Radio
```

- In another design system, use its segmented control and give the indicator real material (a raised surface that slides, in a recessed well). The graphite knob below is the house style.
- **Never flat black segmented tabs.** They were rejected for "something nicer".
- The knob carries the word and an icon that depicts it. Checked text white; unchecked `--ink3`, hovering it darkens to `--ink2`; the icon fades to 70% when unchecked.
- The knob pours across (leading edge stiffer spring, trailing edge softer) — see [motion.md](motion.md#liquid-continuity).
- Arrow keys move the selection; one tab stop (ui-sdk gives you this).

Reference implementation (from the Unslop design, two options; three works the same with `KW = (TW − IN·2) / n`):

```tsx
const L = sp(at0), R = sp(at0 + KW)
const frame = (now) => {
  const l = IN + target * KW
  const right = l > L.x + 0.5, left = l < L.x - 0.5
  const kl = left ? 420 : right ? 170 : 300
  const kr = right ? 420 : left ? 170 : 300
  let moving = spring(L, l, kl, 2 * Math.sqrt(kl), dt)
  moving = spring(R, l + KW, kr, 2 * Math.sqrt(kr), dt) || moving
  ink.draw({ ink: [rect(PAD + L.x, PAD + IN, R.x - L.x, TH - IN * 2, 9)] })
}
```

