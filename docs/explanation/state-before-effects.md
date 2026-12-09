# State Before Effects

> [!TLDR]
>
> - Try state, then the platform, then the event handler, before a `<script>`
> - A `<script>` belongs beside the element it acts on
> - Each `<let>` lives in the lowest tag that reads it

Interactive behavior such as moving focus, opening a popup or marking the current choice often looks like imperative work that has to happen after a render. In Marko, most of it is state rendered into attributes, something the browser already does, or one line in the event handler that changed the state. Taking those in order keeps [`<script>`](../reference/core-tag.md#script) effects rare, and the few that remain sit next to the element they act on.

## Derived Attributes

State rendered into attributes covers most visual and accessibility changes: `aria-*`, `tabindex`, `class`, `hidden`, and which branch of an [`<if>`](../reference/core-tag.md#if--else) renders.

```marko
static const ALIGNMENTS = ["start", "center", "end"];

<let/align="start">

<div role="toolbar" aria-label="Alignment">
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

The pressed button and the single tab stop both follow `align`. No effect toggles them, so they are also correct in the server-rendered HTML, before any JavaScript loads.

## Local State

A [`<let>`](../reference/core-tag.md#let) belongs in the lowest tag that reads it. State that belongs to each item of a list goes inside the [`<for>`](../reference/core-tag.md#for) body, where every item gets its own.

```marko
export interface Input {
  snippets: { id: string; code: string }[];
}

<for|snippet| of=input.snippets by="id">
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

Keyed with `by=`, each `copied` stays with its snippet when the list is reordered.

> [!WARNING]
> A single `<let/copiedId>` at the top of the template, compared against each item, works but adds bookkeeping: an index or id to keep in sync, and a value and callback to pass down through every tag in between. Lift state only as far as the nearest parent that shares it.

## Platform Features

Many behaviors are built into HTML. A button with `popovertarget` opens a [popover](https://developer.mozilla.org/en-US/docs/Web/API/Popover_API) without JavaScript, an element with `autofocus` inside it takes focus as it opens, and when it closes with focus inside, focus returns to the button that opened it.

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

The popover is shown, focused and dismissed by the browser. The template only tracks which reaction was chosen. The same applies to `<dialog>` opened with [`commandfor`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/button#commandfor), and to CSS such as `:focus-within` and `:has()` for anything visual.

## Event Handlers

When an element is already on the page, the handler that changes the state can act on it directly. Extending the toolbar from [Derived Attributes](#derived-attributes) with arrow keys:

```marko
static const ALIGNMENTS = ["start", "center", "end"];

<let/align="start">

<div role="toolbar" aria-label="Alignment" onKeyDown(e, el) {
  const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
  if (!step) return;
  const i = (ALIGNMENTS.indexOf(align) + step + ALIGNMENTS.length) % ALIGNMENTS.length;
  align = ALIGNMENTS[i];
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

The next button exists before the update, so it is focused in the handler, and its `tabindex` follows once the update is applied. Waiting for the update with `setTimeout` or `requestAnimationFrame` before focusing is never needed: an element already on the page can be focused immediately, and one the update adds focuses itself, as in [Mount Effects](#mount-effects). Values derived from `align` are [stale](../reference/reactivity.md#stale-derived-values) for the rest of the handler, so the index is computed from `align` itself.

> [!WARNING]
> Setting a flag in the handler and reading it in a `<script>` after the next render (often with a `void align;` line so the script re-runs) delays work the handler could do itself. It also re-runs whenever anything else the script reads changes.

## Mount Effects

An element that is not on the page yet cannot be focused by the handler that adds it. The `<script>` goes beside that element, inside the same branch, so it runs when the element appears.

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

The script reads only the element reference, which does not make it re-run, so it runs once each time the textarea is added.

> [!WARNING]
> The `<if>` around the script is what adds the textarea. Wrapping a script in an `<if>` on a "focus this" value, beside an element that is already on the page, is the handler's work done late: focus that element in the handler instead.

<!---->

> [!NOTE]
> The `autofocus` attribute only applies to elements present when the page loads, or inside a dialog or popover as it opens. An element added later needs a mount effect like this one.

## Remaining Effects

A `<script>` that reads state and re-runs when it changes is the right tool for keeping something outside the template in sync, such as the document title, a canvas, or a third-party widget (see [`<lifecycle>`](../reference/core-tag.md#lifecycle) for the latter).

```marko
export interface Input {
  messages: { id: string; read: boolean }[];
}

<const/unread=input.messages.filter((message) => !message.read).length>

<script>
  document.title = unread ? `(${unread}) Inbox` : "Inbox";
</script>
```

React's [You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect) walks through the same distinction in depth, and most of it applies to Marko's `<script>` unchanged.
