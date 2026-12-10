# ui-sdk is the primitive layer

**First check what the project already uses.** If it has a primitive library (Radix, Base UI, React Aria, or ui-sdk), or a component set built on one (shadcn/ui), build with that: it's part of their design system, and step 0 decided whether to follow it. Apply the taste through their components. Use ui-sdk when you're starting fresh, when the project has no primitives, or when a control it needs isn't covered.

For new work, build on ui-sdk (`@ui-sdk/react`, `@ui-sdk/core`) rather than stock shadcn components. ui-sdk ships the behaviour — keyboard, focus, ARIA, dismissal, forms, server rendering, right to left — and renders no styles. That is exactly the split this taste needs: the behaviour is solved and accessible, and every pixel is still yours to decide.

**Why not shadcn:** a shadcn component arrives with a look already decided (bordered card, `shadow-sm`, `rounded-md`, zinc, muted description). That look is the 2026 default slop in [slop-catalogue.md](slop-catalogue.md). Starting from it means every taste decision is an edit against someone else's defaults, and the defaults leak. Starting from an unstyled ui-sdk part means nothing is on screen you didn't put there. Tailwind, `cn()` and the shadcn CLI for non-behaviour pieces (utilities, tokens) are fine; the controls come from ui-sdk.

Everything below is taken from the ui-sdk docs that ship in the package (`node_modules/@ui-sdk/react/docs/`). It's beta: APIs may change. When this file and the installed docs disagree, the installed docs win.

## Setup

1. React 19 and React DOM 19 or newer. With TypeScript, `@types/react` 19.2.10 or newer.
2. Install both packages so they share one core:

   ```bash
   pnpm add @ui-sdk/react @ui-sdk/core
   ```

3. Declare the ui-sdk cascade layer at the very top of the global stylesheet, above Tailwind. ui-sdk adds a little CSS (keeping closed popups hidden, dimming behind a sheet) into this layer, and declaring it first means your styles always win:

   ```css
   @layer ui-sdk;

   @import "tailwindcss";
   ```

   A CSS Module loads too late to declare it. Keep it in the global stylesheet.

4. **Don't import `@ui-sdk/core/web.css`** unless the user wants ui-sdk's default look. It's someone else's decisions; the chosen design system should style the parts. (If a project already uses it, the docs say to import it after Tailwind with `@import "@ui-sdk/core/web.css" layer(components);`.)
5. Add to the project's `AGENTS.md`: *before using ui-sdk, read `node_modules/@ui-sdk/react/docs/llms.txt`. To build a new component, also search `core.md` by heading, and read `rendering.md` next to it.* Read only the component pages you use; `core.md` is over 300 KB, so search it by heading.
6. No provider. Components that hold state need `"use client"` in Next.js.

## Rules from the docs

- **Import from entries.** `@ui-sdk/react/switch`, `@ui-sdk/react/segmented-control`. There is no root import. Never import `@ui-sdk/core/internal/*`.
- **Nest parts as the component page's Composition shows.** Change a part's element with `render`, never an `as` prop: `<MenuItem render={<a href="/settings" />}>`.
- **Default or controlled.** `defaultValue` / `defaultChecked` / `defaultPressed` / `defaultOpen` to start; `value` + `onValueChange(value, details)` to control. `details` has `reason`, `source` (`keyboard`, `mouse`, `touch`, `pen`, `virtual`, `programmatic`, `agent`), `event`, and `cancel()`. `event.preventDefault()` alone does not cancel.
- **Name every control** with its label part (`FieldLabel`, `DialogTitle`) or `aria-label`.
- **Style from state**: `data-slot` plus state attributes (`data-checked`, `data-pressed`, `data-open`, `data-disabled`, `data-highlighted`, `data-pending`, `data-starting-style`, `data-ending-style`…) and the CSS variables each component lists. Never generated ids, never inline styles for state.
- **Don't hand-roll what ships.** A `div` with `role="listbox" | "menu" | "dialog" | "tablist" | "switch" | "slider" | "radiogroup" | "toolbar" | "tree"` next to an installed ui-sdk package is a bug.
- **Key lists by value or id**, never index.

## Pick the component

| The person needs to                         | Use                                         | Taste note |
| ------------------------------------------- | ------------------------------------------- | ---------- |
| Run an action                               | `Button` (`@ui-sdk/react/button`)           | Graphite ink primary. Return a Promise from `onClick` and it stays `data-pending` until it settles — use that instead of a hand-made loading flag. |
| Turn one setting on or off                  | `Switch` + `SwitchThumb`                    | A single toggle like "Taste on/off" is a plain switch, not tabs. |
| Choose one of 2–4 options, all visible      | `SegmentedControl` + `SegmentedControlIndicator` + items | The indicator becomes the graphite ink knob (see interaction.md). Never flat black tabs. |
| Choose one of a few with descriptions       | `Radio` group                               | Description says the outcome, not the mechanism. |
| Keep a button pressed                       | `Toggle`                                    | Keep the label the same in both states; `aria-pressed` carries it. |
| Pick from a popup list                      | `Select`                                    | Popup hangs off its trigger, stays small. |
| Search and choose                           | `Combobox`; commands → `Command`            | |
| Enter text                                  | `Input` / `Textarea` inside `Field`         | Put the action inside the field's end, not a separate big button. |
| Edit or explore beside a trigger            | `Popover`                                   | Pours out of the trigger; never a big panel elsewhere. |
| Confirm before acting                       | `AlertDialog`                               | |
| Notifications                               | `Toast`                                     | No success chime. |
| A measurement in a range                    | `Meter`; task progress → `Progress`         | Value on the bar, rolled with Flow. |
| Pick a number/range by dragging             | `Slider`                                    | Thumb carries its value; heavy spring. |
| Name a control / short hint                 | `Tooltip`                                   | Secondary labels become icons with a tooltip. |
| Show dated events                           | `Timeline`                                  | |
| Anything else                               | Read `llms.txt`; if nothing fits, define a primitive (below) | |

