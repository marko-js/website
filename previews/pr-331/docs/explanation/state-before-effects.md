# State Before Effects

> [!TLDR]
>
> - Try state, then the platform, then the event handler, before a `<script>`
> - A `<script>` belongs beside the element it acts on
> - Each `<let>` lives in the lowest tag that reads it

When something should happen after the user acts, such as a count updating, focus moving or a menu opening, the first instinct is often an effect that runs after the next render. In Marko, most of that work is already covered by something simpler: a derived value, a feature the browser provides, or one line in the event handler.

Working through those in order keeps [`<script>`](../reference/core-tag.md#script) effects rare, and the few that remain are small and sit next to the element they act on.

## Derived Values

Consider a comment box with a character limit. The count of characters left depends on the text, so it is natural to keep it in state and update it whenever the text changes.

```marko
export interface Input {
  draft: string;
}

static const LIMIT = 500;

<let/text=input.draft>
<let/remaining=LIMIT>

// ❌ BAD: updating derived state in an effect
<script>
  remaining = LIMIT - text.length;
</script>

<textarea aria-label="Comment" value:=text/>
<output class={ over: remaining < 0 }>${remaining}</output>
<button disabled=(remaining < 0)>Post</button>
```

This works once the page is interactive, but the effect never runs on the server, so a saved draft renders with the full limit left until JavaScript loads. After that, every keystroke takes two updates: one for `text`, then a second for `remaining` once the effect has run.

A [`<const>`](../reference/core-tag.md#const) states the relationship instead of maintaining it.

```marko
export interface Input {
  draft: string;
}

static const LIMIT = 500;

<let/text=input.draft>
// ✅ GOOD: derived from `text`, on the server too
<const/remaining=LIMIT - text.length>

<textarea aria-label="Comment" value:=text/>
<output class={ over: remaining < 0 }>${remaining}</output>
<button disabled=(remaining < 0)>Post</button>
```

The same goes for attributes. `class`, `disabled`, `aria-*`, `tabindex` and which branch of an [`<if>`](../reference/core-tag.md#if--else) renders can all follow state directly, with nothing to update by hand.

## Local State

A [`<let>`](../reference/core-tag.md#let) belongs in the lowest tag that reads it. For state that belongs to each item of a list, that means inside the [`<for>`](../reference/core-tag.md#for) body.

Consider a list of reviews, each clamped to a few lines with a "Show more" button. Tracking which review is expanded with one value at the top is a common first attempt.

```marko
export interface Input {
  reviews: { id: string; author: string; text: string }[];
}

// ❌ BAD: one value at the top, compared against every item
<let/expandedId=(null as string | null)>

<for|review| of=input.reviews by="id">
  <article>
    <h3>${review.author}</h3>
    <p class={ clamped: expandedId !== review.id }>${review.text}</p>
    <button onClick() { expandedId = expandedId === review.id ? null : review.id }>
      ${expandedId === review.id ? "Show less" : "Show more"}
    </button>
  </article>
</for>
```

Besides the bookkeeping, this changes the behavior: expanding one review collapses whichever one was open. And once the review is its own tag, that value and a callback to change it must be passed down too. With the state inside the loop, each review simply has its own.

```marko
export interface Input {
  reviews: { id: string; author: string; text: string }[];
}

<for|review| of=input.reviews by="id">
  // ✅ GOOD: each review keeps its own `showFull`
  <let/showFull=false>
  <article>
    <h3>${review.author}</h3>
    <p class={ clamped: !showFull }>${review.text}</p>
    <button onClick() { showFull = !showFull }>
      ${showFull ? "Show less" : "Show more"}
    </button>
  </article>
</for>
```

Keyed with `by=`, each `showFull` stays with its review when the list is reordered. State only needs to move up when a parent actually shares it.

## Platform Features

A menu that opens from a button is usually built by hand: a `<let>` for whether it's open, an `<if>` around the menu, and an effect that closes it on a click anywhere else.

```marko
<let/reaction="👍">
<let/open=false>

<div/picker class="picker">
  <button aria-expanded=(open ? "true" : "false") onClick() { open = !open }>
    ${reaction}
  </button>
  <if=open>
    <div role="dialog" aria-label="Reactions" onKeyDown(e) { if (e.key === "Escape") open = false }>
      <for|emoji| of=["👍", "🎉", "❤️"]>
        <button onClick() { reaction = emoji; open = false }>${emoji}</button>
      </for>
    </div>
    // ❌ BAD: rebuilding light dismiss in an effect
    <script>
      document.addEventListener("pointerdown", (e) => {
        if (!picker().contains(e.target as Node)) open = false;
      }, { signal: $signal });
    </script>
  </if>
</div>
```

It works, but it is still unfinished: focus doesn't move into the menu or back to the button, Escape only works while focus is inside it, and the menu can end up underneath other content.

HTML already has this behavior. A button with `popovertarget` opens a [popover](https://developer.mozilla.org/en-US/docs/Web/API/Popover_API) without any JavaScript. The popover sits above the page, closes on Escape or a click outside, gives focus to an `autofocus` element inside it as it opens, and returns focus to the button when it closes.

```marko
<id/pickerId>
<let/reaction="👍">

<button popovertarget=pickerId aria-label="Reaction">${reaction}</button>
// ✅ GOOD: the browser opens, focuses and dismisses it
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

The template only tracks which reaction was chosen. The same goes for a `<dialog>` opened with [`commandfor`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/button#commandfor), and for CSS such as `:focus-within` and `:has()` for anything visual.

## Event Handlers

Consider a toolbar where one button is pressed at a time and arrow keys move between them, as in the [toolbar pattern](https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/). After an arrow key changes the state, focus has to follow. Since the buttons update only after the handler returns, a common approach waits a frame and then looks the button up.

```marko
static const ALIGNMENTS = ["start", "center", "end"];

<let/align="start">

<div role="toolbar" aria-label="Alignment" onKeyDown(e) {
  const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
  if (!step) return;
  align = ALIGNMENTS[(ALIGNMENTS.indexOf(align) + step + ALIGNMENTS.length) % ALIGNMENTS.length];
  // ❌ BAD: guessing when the update lands, then searching the whole page
  requestAnimationFrame(() => {
    document.querySelector<HTMLElement>(`[data-align="${align}"]`)?.focus();
  });
}>
  <for|option| of=ALIGNMENTS>
    <button
      data-align=option
      aria-pressed=(option === align ? "true" : "false")
      tabindex=(option === align ? 0 : -1)
      onClick() { align = option }
    >
      ${option}
    </button>
  </for>
</div>
```

This relies on the update having landed by the next frame, and with two toolbars on the page it can focus a button in the wrong one. But the button to focus is already on the page before the update, so the handler can focus it right away.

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
> Keeping a "focus this" flag in state for a `<script>` to act on after the update has the same problem in a different shape: it delays work the handler could do itself.

## Mount Effects

Focusing an element that the update adds is different, because it doesn't exist yet when the handler runs. The obvious answer is the `autofocus` attribute.

```marko
<let/replying=false>

<if=replying>
  // ❌ BAD: autofocus does nothing on an element added later
  <textarea aria-label="Reply" autofocus/>
</if>
<else>
  <button onClick() { replying = true }>Reply</button>
</else>
```

Browsers apply `autofocus` as the page loads, or as a dialog or popover opens, so it can't be relied on for a textarea added afterwards. For this case, a `<script>` goes beside the element, inside the same branch, so it runs when the element appears.

```marko
<let/replying=false>

<if=replying>
  <textarea/reply aria-label="Reply"/>
  // ✅ GOOD: runs each time the textarea is added
  <script>reply().focus()</script>
</if>
<else>
  <button onClick() { replying = true }>Reply</button>
</else>
```

The script reads only the element reference, which does not make it re-run, so it runs once each time the textarea is added.

> [!WARNING]
> The `<if>` around the script is what adds the textarea. Wrapping a script in an `<if>` on a "focus this" value, beside an element that is already on the page, is the flag from [Event Handlers](#event-handlers) again.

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
- [`<let>` vs `<const>`](./let-vs-const.md)
- [Controllable Components](./controllable-components.md)
