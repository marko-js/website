---
type: unclear
impact: low
effort: low
site: docs/reference/core-tag.md › ### `@catch`
---

# Say how to retry a `<try>` after `@catch`, or drop the cheat sheet's pointer to it

The marko cheat sheet's further-reading line, "Recovering from `@catch` by re-keying a wrapping `<for>`", links to `docs/reference/core-tag.md` › ### `@catch`, but that section never mentions re-keying or any other way to retry, so an agent following the link lands on a page without the answer. Either document the retry there (bumping the key of a `<for>` that wraps the `<try>` re-creates it) or have the cheat sheet state the recipe inline and drop the link.

Check: `grep -n -i "key\|retry\|recover" docs/reference/core-tag.md` finds nothing in the `<try>` / `@catch` sections, while marko `packages/runtime-tags/cheatsheet.md` › ## Further reading links there for exactly that.
