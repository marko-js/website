# State Before Effects

> [!TLDR]
>
> - Try state, then the platform, then the event handler, before a `<script>`
> - A `<script>` belongs beside the element it acts on
> - Each `<let>` lives in the lowest tag that reads it

When something should happen after the user acts, such as focus moving or a menu opening, the first instinct is often an effect that runs after the next render. In Marko, most of that work is already covered by something simpler: state rendered into attributes, a feature the browser provides, or one line in the event handler.

Working through those in order keeps [`<script>`](../reference/core-tag.md#script) effects rare, and the few that remain are small and sit next to the element they act on.

## Derived Attributes

Most visual and accessibility changes are attributes: `aria-*`, `tabindex`, `class`, `hidden`. When they follow state, there is nothing to update by hand.

Consider a toolbar where one button is pressed at a time. Setting its attributes from an effect works, but it repeats what rendering already does.

```marko
static const ALIGNMENTS = ["start", "center", "end"];

<let/align="start">

<div/toolbar role="toolbar" aria-label="Alignment">
  <for|option| of=ALIGNMENTS>
    <button data-option=option onClick() { align = option }>${option}</button>
  </for>
</div>

// ❌ BAD: copying state into the DOM after each render
<script>
  for (const button of toolbar().querySelectorAll("button")) {
    const pressed = button.dataset.option === align;
    button.setAttribute("aria-pressed", String(pressed));
    button.tabIndex = pressed ? 0 : -1;
  }
</script>
```

Rendering the attributes from `align` does the same work with no effect at all.

```marko
static const ALIGNMENTS = ["start", "center", "end"];

<let/align="start">

<div role="toolbar" aria-label="Alignment">
  <for|option| of=ALIGNMENTS>
    // ✅ GOOD: the attributes follow `align`
    <button
      aria-pressed=(option === align ? "true" : "false")
      tabindex=(option === align ? 0 : -1)
      onClick() { align = option }
    >
      ${option}
    </button>
  </for>
</div>
```

This version is also correct in the server-rendered HTML, before any JavaScript loads.

## Local State

A [`<let>`](../reference/core-tag.md#let) belongs in the lowest tag that reads it. For state that belongs to each item of a list, that means inside the [`<for>`](../reference/core-tag.md#for) body.

```marko
export interface Input {
  snippets: { id: string; code: string }[];
}

// ❌ BAD: one value at the top, compared against every item
<let/copiedId=(null as string | null)>

<for|snippet| of=input.snippets by="id">
  <pre>${snippet.code}</pre>
  <button onClick() {
    navigator.clipboard.writeText(snippet.code);
    copiedId = snippet.id;
  }>
    ${copiedId === snippet.id ? "Copied" : "Copy"}
  </button>
</for>
```

This works, but every item now depends on shared bookkeeping. Once the item is its own tag, that value and a callback to change it must also be passed down. With the state inside the loop, each item simply has its own.

```marko
export interface Input {
  snippets: { id: string; code: string }[];
}

<for|snippet| of=input.snippets by="id">
  // ✅ GOOD: each snippet keeps its own `copied`
  <let/copied=false>
  <pre>${snippet.code}</pre>
  <button onClick() {
    navigator.clipboard.writeText(snippet.code);
    copied = true;
  }>
    ${copied ? "Copied" : "Copy"}
  </button>
</for>
```

Keyed with `by=`, each `copied` stays with its snippet when the list is reordered. State only needs to move up when a parent actually shares it.

## Platform Features

Many behaviors are built into HTML. A button with `popovertarget` opens a [popover](https://developer.mozilla.org/en-US/docs/Web/API/Popover_API) without any JavaScript. An element with `autofocus` inside the popover takes focus as it opens, and when the popover closes, focus returns to the button that opened it.

```marko
<id/pickerId>
<let/reaction="👍">

<button popovertarget=pickerId aria-label="Reaction">${reaction}</button>
<div id=pickerId popover>
  <for|emoji| of=["👍", "🎉", "❤️"]>
    <button
      popovertarget=pickerId
      popovertargetaction="hide"
      autofocus=(emoji === reaction)
      onClick() { reaction = emoji }
    >
      ${emoji}
    </button>
  </for>
</div>
```

The browser shows the popover, moves focus into it and dismisses it. The template only tracks which reaction was chosen.

The same goes for a `<dialog>` opened with [`commandfor`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/button#commandfor), and for CSS such as `:focus-within` and `:has()` for anything visual.

## Event Handlers

When the element is already on the page, the handler that changes the state can act on it directly.

Adding arrow keys to the toolbar is a good example. A common approach records which button should be focused, then waits for the next render to focus it.

```marko
static const ALIGNMENTS = ["start", "center", "end"];

<let/align="start">
<let/focusNext=false>

<div/toolbar role="toolbar" aria-label="Alignment" onKeyDown(e) {
  const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
  if (!step) return;
  align = ALIGNMENTS[(ALIGNMENTS.indexOf(align) + step + ALIGNMENTS.length) % ALIGNMENTS.length];
  focusNext = true;
}>
  <for|option| of=ALIGNMENTS>
    <button
      aria-pressed=(option === align ? "true" : "false")
      tabindex=(option === align ? 0 : -1)
      onClick() { align = option }
    >
      ${option}
    </button>
  </for>
</div>

// ❌ BAD: a flag for an effect to act on after the update
<script>
  if (focusNext) {
    focusNext = false;
    toolbar().querySelector<HTMLElement>("[tabindex='0']")?.focus();
  }
</script>
```

The flag exists only to carry work from the handler to the effect. But the next button is already on the page, so the handler can focus it right away.

```marko
static const ALIGNMENTS = ["start", "center", "end"];

<let/align="start">

<div role="toolbar" aria-label="Alignment" onKeyDown(e, el) {
  const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
  if (!step) return;
  const i = (ALIGNMENTS.indexOf(align) + step + ALIGNMENTS.length) % ALIGNMENTS.length;
  align = ALIGNMENTS[i];
  // ✅ GOOD: the button exists, so focus it now
  (el.children[i] as HTMLElement).focus();
}>
  <for|option| of=ALIGNMENTS>
    <button
      aria-pressed=(option === align ? "true" : "false")
      tabindex=(option === align ? 0 : -1)
      onClick() { align = option }
    >
      ${option}
    </button>
  </for>
</div>
```

Its `tabindex` catches up once the update is applied. Values derived from `align` are [stale](../reference/reactivity.md#stale-derived-values) for the rest of the handler, which is why the index is computed from `align` itself.

> [!WARNING]
> Waiting with `setTimeout` or `requestAnimationFrame` before focusing is never needed. An element already on the page can be focused immediately, and one the update adds can focus itself, as shown in [Mount Effects](#mount-effects).

## Mount Effects

An element that isn't on the page yet can't be focused by the handler that adds it. For that case, the `<script>` goes beside the element, inside the same branch, so it runs when the element appears.

```marko
<let/replying=false>

<if=replying>
  <textarea/reply aria-label="Reply"/>
  <script>reply().focus()</script>
</if>
<else>
  <button onClick() { replying = true }>Reply</button>
</else>
```

The script reads only the element reference, which does not make it re-run, so it runs once each time the textarea is added. (An `autofocus` attribute would not help here: it only applies when the page loads, or inside a dialog or popover as it opens.)

> [!WARNING]
> The `<if>` around the script is what adds the textarea. Wrapping a script in an `<if>` on a "focus this" value, beside an element that is already on the page, is the [Event Handlers](#event-handlers) flag again.

## Remaining Effects

So what is a `<script>` for? Keeping something outside the template in sync with state: the document title, a canvas, or a third-party widget (see [`<lifecycle>`](../reference/core-tag.md#lifecycle) for the last one).

```marko
export interface Input {
  messages: { id: string; read: boolean }[];
}

<const/unread=input.messages.filter((message) => !message.read).length>

<script>
  document.title = unread ? `(${unread}) Inbox` : "Inbox";
</script>
```

Nothing in the template can set the title, and it should follow `unread` whichever way `unread` changes. That is exactly what an effect is for.

React's [You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect) covers the same distinction in more depth, and most of it applies to Marko's `<script>` unchanged.

## Further Reading

- [Reactivity](../reference/reactivity.md)
- [Controllable Components](./controllable-components.md)
- [`<let>` vs `<const>`](./let-vs-const.md)
