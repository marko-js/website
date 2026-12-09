# State Before Effects

> [!TLDR]
>
> - Try state, then the platform, then the event handler, before a `<script>`
> - A `<script>` belongs beside the element it acts on
> - Each `<let>` lives in the lowest tag that reads it

When something should happen after the user acts, such as results updating, focus moving or a menu opening, the first instinct is often an effect that runs after the next render. In Marko, most of that work is already covered by something simpler: a derived value, a feature the browser provides, or one line in the event handler.

Working through those in order keeps [`<script>`](../reference/core-tag.md#script) effects rare, and the few that remain are small and sit next to the element they act on.

## Derived Values

Consider a search box that filters a list. The results depend on the query, so it is natural to keep them in state and update them whenever the query changes.

```marko
export interface Input {
  query: string;
  items: string[];
}

<let/query=input.query>
<let/results=input.items>

// ❌ BAD: derived state updated by an effect
<script>
  results = input.items.filter((item) => item.includes(query));
</script>

<input type="search" value:=query>
<ul><for|item| of=results><li>${item}</li></for></ul>
```

The effect never runs on the server, so a page loaded with a query shows every item until JavaScript loads. After that, each keystroke takes two updates: one for `query`, then a second for `results`.

A [`<const>`](../reference/core-tag.md#const) states the relationship instead of maintaining it.

```marko
export interface Input {
  query: string;
  items: string[];
}

<let/query=input.query>
// ✅ GOOD: derived from `query`, on the server too
<const/results=input.items.filter((item) => item.includes(query))>

<input type="search" value:=query>
<ul><for|item| of=results><li>${item}</li></for></ul>
```

The same goes for attributes. `class`, `disabled`, `aria-*`, `tabindex` and which branch of an [`<if>`](../reference/core-tag.md#if--else) renders can all follow state directly.

## Local State

A [`<let>`](../reference/core-tag.md#let) belongs in the lowest tag that reads it. Kept higher than that, state often ends up needing an effect to put it right.

Consider a page builder with a "+" button above each block that opens an insert menu. Tracking the open menu by position works until blocks are added, removed or reordered: the position then points at a different block. The usual fix is an effect that closes the menu whenever the blocks change.

```marko
export interface Input {
  blocks: { id: string; text: string }[];
}

<let/openAt=-1>

// ❌ BAD: closing the menu whenever the blocks change
<script>
  void input.blocks;
  openAt = -1;
</script>

<for|block, i| of=input.blocks by="id">
  <button onClick() { openAt = i }>+</button>
  <if=openAt === i><insert-menu at=i/></if>
  <p>${block.text}</p>
</for>
```

The `void input.blocks;` line is only there to make the effect re-run, and it closes the menu on any change, even an edit to another block's text.

The open menu belongs to one block, so its state goes inside the [`<for>`](../reference/core-tag.md#for) body.

```marko
export interface Input {
  blocks: { id: string; text: string }[];
}

<for|block, i| of=input.blocks by="id">
  // ✅ GOOD: each block keeps its own `menuOpen`
  <let/menuOpen=false>
  <button onClick() { menuOpen = !menuOpen }>+</button>
  <if=menuOpen><insert-menu at=i/></if>
  <p>${block.text}</p>
</for>
```

Keyed with `by=`, each `menuOpen` moves with its block, so changes elsewhere leave an open menu where it is and there is nothing to reset.

## Platform Features

A menu that opens from a button is usually built by hand, with an effect that closes it on a click anywhere else.

```marko
<let/open=false>

<div/menu>
  <button onClick() { open = !open }>Share</button>
  <if=open>
    <share-options/>
    // ❌ BAD: rebuilding light dismiss in an effect
    <script>
      document.addEventListener("pointerdown", (e) => {
        if (!menu().contains(e.target as Node)) open = false;
      }, { signal: $signal });
    </script>
  </if>
</div>
```

It works, but it is still unfinished: Escape doesn't close it, focus doesn't move into it or back, and it can end up underneath other content.

A button with `popovertarget` opens a [popover](https://developer.mozilla.org/en-US/docs/Web/API/Popover_API) with no JavaScript, and the browser handles all of that. The popover sits above the page, closes on Escape or a click outside, gives focus to an `autofocus` element inside it, and returns focus to the button when it closes.

```marko
<id/menuId>

<button popovertarget=menuId>Share</button>
// ✅ GOOD: the browser opens, focuses and dismisses it
<div id=menuId popover>
  <share-options/>
</div>
```

The same goes for a `<dialog>` opened with [`commandfor`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/button#commandfor), and for CSS such as `:focus-within` and `:has()` for anything visual.

## Event Handlers

Consider a [toolbar](https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/) where the arrow key moves to the next button. The buttons only update after the handler returns, so a common approach waits a frame and then looks the button up.

```marko
export interface Input {
  tools: string[];
}

<let/active=0>

<div role="toolbar" onKeyDown(e) {
  if (e.key !== "ArrowRight") return;
  active = Math.min(active + 1, input.tools.length - 1);
  // ❌ BAD: guessing when the update lands, then searching the whole page
  requestAnimationFrame(() => document.querySelector<HTMLElement>('[tabindex="0"]')?.focus());
}>
  <for|tool, i| of=input.tools>
    <button tabindex=(i === active ? 0 : -1)>${tool}</button>
  </for>
</div>
```

This relies on the update having landed by the next frame, and the query can match an element anywhere on the page. But the next button is already there before the update, so the handler can focus it directly.

```marko
export interface Input {
  tools: string[];
}

<let/active=0>

<div role="toolbar" onKeyDown(e, el) {
  if (e.key !== "ArrowRight") return;
  active = Math.min(active + 1, input.tools.length - 1);
  // ✅ GOOD: the button is already on the page
  (el.children[active] as HTMLElement).focus();
}>
  <for|tool, i| of=input.tools>
    <button tabindex=(i === active ? 0 : -1)>${tool}</button>
  </for>
</div>
```

`active` already holds the new value on the next line, and the `tabindex` catches up once the update is applied. (Values [derived](../reference/reactivity.md#stale-derived-values) from `active` would still be stale there.)

> [!WARNING]
> Keeping a "focus this" flag in state for a `<script>` to act on after the update has the same problem in a different shape: it delays work the handler could do itself.

## Mount Effects

Focusing an element that the update adds is different, because it doesn't exist yet when the handler runs. The obvious answer is the `autofocus` attribute.

```marko
<let/replying=false>

<if=replying>
  // ❌ BAD: autofocus does nothing on an element added later
  <textarea aria-label="Reply" autofocus/>
</if>
<else><button onClick() { replying = true }>Reply</button></else>
```

Browsers apply `autofocus` as the page loads, or as a dialog or popover opens, so it can't be relied on for a textarea added afterwards. Instead, a `<script>` goes beside the element, inside the same branch, so it runs when the element appears.

```marko
<let/replying=false>

<if=replying>
  <textarea/reply aria-label="Reply"/>
  // ✅ GOOD: runs each time the textarea is added
  <script>reply().focus()</script>
</if>
<else><button onClick() { replying = true }>Reply</button></else>
```

The script reads only the element reference, which does not make it re-run.

> [!WARNING]
> The `<if>` around the script is what adds the textarea. Wrapping a script in an `<if>` on a "focus this" value, beside an element that is already on the page, is the flag from [Event Handlers](#event-handlers) again.

## Remaining Effects

So what is a `<script>` for? Keeping something outside the template in sync with state: the document title, a canvas, or a third-party widget (see [`<lifecycle>`](../reference/core-tag.md#lifecycle) for the last one).

```marko
export interface Input {
  messages: { read: boolean }[];
}

<const/unread=input.messages.filter((message) => !message.read).length>

<script>
  document.title = unread ? `(${unread}) Inbox` : "Inbox";
</script>
```

Nothing in the template can set the title, and it should follow `unread` however `unread` changes. That is exactly what an effect is for.

React's [You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect) covers the same distinction in more depth, and most of it applies to Marko's `<script>` unchanged.

## Further Reading

- [Reactivity](../reference/reactivity.md)
- [`<let>` vs `<const>`](./let-vs-const.md)
- [Controllable Components](./controllable-components.md)
