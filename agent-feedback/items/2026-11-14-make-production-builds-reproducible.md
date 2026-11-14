---
type: dx
impact: low
effort: med
site: vite.config.ts › css.modules.generateScopedName
---

# Make production builds reproducible

Two `marko-run build`s of the same tree differ: production CSS-module class names are numbered in the order modules are transformed (`__CSS_MODULE_INDEXES__`), which varies run to run, and page-entry chunks with identical content race for the same hashed file names. Diffing two builds (to review a dependency or compiler change, or for cache-friendly deploys) then shows unrelated changes on most pages. Derive the short names from something stable (eg a hash of the file path and class name, or indexes sorted after the build), and give identical chunks a deterministic name.

Check: run `pnpm run build` twice and `diff -r` the two `dist/public` copies: CSS class names and some asset file names differ.
