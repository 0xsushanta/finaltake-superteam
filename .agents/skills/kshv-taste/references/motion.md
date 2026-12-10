# Motion

Springs, not tweens. Things have mass, pour out of what they came from, and never bounce on a control.

## Springs have weight

Controls (sliders, knobs, switches, thumbs) use a critically damped spring: **stiffness k 120–420, damping c = 2√k**. No visible overshoot. Why: "too bouncy though need a little mass to it."

```ts
// assets/ink.ts exports this; integrate at 240 Hz substeps.
spring(p, to, k, 2 * Math.sqrt(k), dt)
```

Typical values: knob edge leading 420, trailing 170, resting 300. Slider thumbs 420/41. Row highlight 520/40. Panel body 260/30.

For CSS transitions, bake the same curve into `linear()` with `assets/spring-ease.ts`:

```ts
const springEase = (w: number) => {
  const pts: string[] = []
  for (let i = 0; i <= 48; i++) {
    const t = i / 48
    pts.push(i === 48 ? "1" : (1 - (1 + w * t) * Math.exp(-w * t)).toFixed(4))
  }
  return `linear(${pts.join(", ")})`
}
const SPRING = springEase(8.5) // boxes, colour, radius
const SNAPPY = springEase(10)  // digits, glides
```

Durations: structure changes 1100ms, content 860ms, colour 720ms, type 620ms, small glides 480ms. Hover colour 150–160ms `ease`. Press: `translate: 0 1px`, 120ms.

The one place a little give is right is the digit roll (`bounce: 0.22` in Flow): a number is not a control.

## Liquid continuity

- Things pour out of what they came from: a panel hangs off its trigger on a neck, drains back into it to close.
- A knob moving between options stretches: its leading edge runs ahead on a stiffer spring, the trailing edge catches up on a softer one, so it elongates on the way and gathers when it lands.
- Touching parts sit flush with an engraved seam. Neighbours join on fine threads that thin as they stretch.
- One highlight slides between rows; rows don't each light up on their own.
- Rows settle in staggered as a pour finishes.

## Every number rolls

Every number that changes — counters, stats, prices, hover readouts, timers, remaining counts — uses **`Flow`** from `assets/flow.tsx`: each changed digit slides out blurring while the next slides in, in the direction the number moved; columns are keyed from the right so units stay units, and a column that comes or goes opens its own width. Never a text swap, never a one-off count-up.

```tsx
<Flow value={ms} className="text-[44px] font-semibold tracking-[-0.035em] tabular-nums" />
<Flow value={seconds} format={(s) => `${Math.floor(s / 60)}m ${s % 60}s`} />
```

Use ` ` (non-breaking space) for spaces inside formatted strings. Set `tabular-nums`. It needs `motion` (`motion/react`) and respects reduced motion.

