---
type: unclear
impact: med
effort: low
site: docs/reference/core-tag.md › ## `<let>`
---

# Document how to start a `<let>` over when the input it belongs to changes

`docs/reference/core-tag.md` › ## `<let>` says a `<let>` ignores later changes to its `value=` unless it is controllable, but no page says what to do when state should start over for a new input, such as a quantity picker returning to 1 when `input.product` changes. Without a stated idiom, the first attempt is a `<script>` that reads the input only to re-run and assigns the initial value back, which renders the stale state for one update before the reset lands (in a client render the reset arrives in a later update than the new input). Per-item state inside a `<for ... by=>` resets for free because each key gets its own scope, and the marko cheat sheet's further-reading line points readers at re-keying a wrapping `<for>` to recover a `<try>`, but `docs/reference/core-tag.md` › ### `@catch` never mentions re-keying, so that pointer lands on a page without the answer. State the idiom under `<let>` (keyed scope via `<for|item| of=[value] by=…>`, or whichever form the maintainers intend), and either document re-keying under `@catch` or drop the cheat sheet pointer.

Check: `grep -rn -i "re-key\|rekey\|reset" docs/reference/core-tag.md docs/explanation` finds nothing about resetting state; a template with `<let/expandedIndex=-1>`, a `<script>void input.productId; expandedIndex = -1;</script>` and a keyed `<for>` over `input.reviews`, given `{ productId: "p1", … }`, a click that sets the index, then `{ productId: "p2", … }`, shows the second product's first review expanded in the update for the new input and collapsed only in a later one.
