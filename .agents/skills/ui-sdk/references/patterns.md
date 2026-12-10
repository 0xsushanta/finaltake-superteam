# Patterns the blocks leave to you

Each snippet comes from a component that passes its tests. Adapt the names. When a block grows to cover one of these, delete the pattern.

## Grid arrows with `createRovingFocus` and `move`

A set of choices in two dimensions, like emoji, colors or dates, is a `grid` of `row`s and `gridcell`s, and the root has a name. Use `createGridFocus` only when every row has the same columns, like a calendar. A spreadsheet adds `createCellRange` for a block of cells, and copies and pastes it with `range.text`, `cellsToText` and `textToCells` rather than its own tab-separated parser. Emoji, swatches and other lists that wrap into rows are a flowing grid: `createRovingFocus` with the `move` below. A set in one dimension is a `listbox` of `option`s. Don't use plain buttons for the cells.

For a grid whose rows and columns are in state. Keys find cells by id, not by index. Past an edge, return `from.key` so the arrow is handled and the page doesn't scroll.

```ts
type CellProps = { value: string; row: string; column: string }
const cellKey = (row: string, column: string) => `${row}\u001f${column}`

const roving = createRovingFocus<State, CellProps>(context, {
  slot: "cell",
  key: "focused",
  move: (event, { from, rtl }) => {
    const { rows, columns } = store.get()
    const row = rows.findIndex((r) => r.id === from.props.row)
    const column = columns.findIndex((c) => c.id === from.props.column)
    const corner = event.ctrlKey || event.metaKey
    const lastRow = rows.length - 1
    const lastColumn = columns.length - 1
    const to = (
      {
        ArrowRight: [row, column + (rtl ? -1 : 1)],
        ArrowLeft: [row, column + (rtl ? 1 : -1)],
        ArrowDown: [row + 1, column],
        ArrowUp: [row - 1, column],
        Home: corner ? [0, 0] : [row, 0],
        End: corner ? [lastRow, lastColumn] : [row, lastColumn],
      } as Record<string, [number, number]>
    )[event.key]
    if (!to) return undefined
    return rows[to[0]] && columns[to[1]]
      ? cellKey(rows[to[0]].id, columns[to[1]].id)
      : from.key
  },
})
```

For a grid that flows items into rows, like an emoji or swatch grid, work from the index in `items` and a `columns` count instead. Down from a column the short last row lacks should land on its last item.

Shift is never swallowed, so a grid that selects rows extends from what `roving.keydown` returns:

```ts
const moved = roving.keydown(event, el)
if (moved?.shift && rowOf(moved.key) !== rowOf(moved.from)) {
  selection.extend(rowOf(moved.key), {
    from: rowOf(moved.from),
    reason: "list-navigation",
    event,
  })
}
```

## `createRovingFocus`: `remember: false`

With `remember: false`, the stop stays on the `preferred` item even while focus moves elsewhere in the group, so the focused item can have `tabindex="-1"`. That's right for a radio group, where selection follows focus. Anywhere else, keep the default and move focus explicitly with `roving.focus(key)`.

## State derived from options and state

`sync` sees only options. When derived state depends on both, like lists split by an option (`items`) and a value that may be controlled, recompute in a store subscription that compares references. That covers every way either input changes:

```ts
let derivedFrom = { items: store.get().items, value: store.get().value }
context.onDestroy(
  store.subscribe(() => {
    const { items, value } = store.get()
    if (items === derivedFrom.items && value === derivedFrom.value) return
    derivedFrom = { items, value }
    store.set(split(items, value))
  })
)
```

Storing the derived arrays, rather than computing them in a slot's `state`, is the safe choice: whether a part compares arrays by value isn't documented.

## Selection in internal state

`createSelection` infers its reasons from an `on<Key>Change` option. Internal state has none, so spell out the generics, and write with `store.set`:

```ts
type SelectionReason = "item-press" | "list-navigation" | "select-all"
const selection = createSelection<Options, State, "selected", SelectionReason>(
  context,
  {
    key: "selected",
    set: (selected) => (store.set({ selected }), true),
    order: () => store.get().ids,
    multiple: () => true,
    selectable: (id) => !itemById(id)?.disabled,
  }
)
```

Clicks map to it like this. `press` gets the click, so read its modifiers:

```ts
const mouse = event as MouseEvent | undefined
if (mouse?.shiftKey)
  selection.extend(id, {
    from: store.get().focused,
    reason: "item-press",
    event: mouse,
  })
else if (mouse?.ctrlKey || mouse?.metaKey)
  selection.toggle(id, { reason: "item-press", event: mouse })
else selection.choose(id, { reason: "item-press", event: mouse })
```

`selects` on an array key takes an array of values: `selects({ selected: ({ key }) => [key] })`. On a scalar key, a value or a pair: `selects({ focused: ({ key }) => [key, null] })`.

