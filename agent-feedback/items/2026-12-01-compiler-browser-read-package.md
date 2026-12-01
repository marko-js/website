---
type: dx
impact: med
effort: low
site: src/util/workspace/modules-shim.ts › markoModules.readPackage
---

# Upstream `@marko/compiler` should read packages itself in the browser

`readPackage` in `@marko/compiler/modules` only needs `path` and the file system it is passed, but browser builds export it as null, so the playground keeps its own copy. `readOwnPackage` in the compiler also catches the resulting `TypeError`, so a missing hook looks like a missing `package.json` and tags from installed packages silently go undiscovered. Upstream should share one `readPackage` between both modes, limit that catch to read and parse errors, and use `process.versions?.pnp` in `findNodeModules`. The playground's `readPackage` and empty `process.versions` can then be removed.

Check: `BUNDLE=true node -p 'require("@marko/compiler/modules").readPackage'` prints `null`.
