# Marko in November 2026

> [!TLDR]
>
> - Selecting a row in a keyed list updates 2 rows regardless of list length or nesting, and multi-root rows mount faster
> - Dev servers hold much less memory, compiles run faster, and caches survive template edits
> - Marko Run deploys to Vercel with one package install and previews the same build locally without a Vercel account
> - Doc comments above `Input` power editor hovers, and `mtc` emits standard `.d.marko.ts` declarations
> - Coming soon: persisted pages before Christmas 🤞, `<draft>` and `<action>` to show results before the server confirms them, and TypeScript 7.1 reading `.marko` files directly

November brings faster browser updates, smaller bundles, and a leaner, more efficient compiler. Projects upgrading should check the [Upgrade Notes](#upgrade-notes) first.

## Faster Rendering

Selecting a row in a large keyed list stays fast no matter where the list lives in a template. A keyed [`<for>`](../reference/core-tag.md#for) whose rows compare their key to a value, such as an active row or selected item, updates only the previously and newly selected rows when that value changes. Previously that optimization applied only when the state was declared right beside the loop; now it also holds inside an `<if>`, `<await>`, `<try>`, another `<for>`, or tag content, where every row used to re-render. Changing the selection of a 10,000-row list inside an `<if>` updates 2 rows instead of 10,000 ([marko#4645](https://github.com/marko-js/marko/pull/4645)).

Branches and list rows with multiple top-level nodes mount faster as well. When mounting a multi-root `<if>` branch, `<for>` row, or dynamic tag body, Marko now clones it straight into a fragment and inserts it with one DOM call instead of moving each node into a staging fragment first. In an isolated benchmark, creating 1,000 such rows takes about 20% less time in both Chrome and Firefox, while rows with a single root element are unchanged ([marko#4575](https://github.com/marko-js/marko/pull/4575)).

A [`style=`](../reference/native-tag.md#style) value built from parts, such as `style=[base, { color: tint }]`, now updates only the CSS property that changed ([marko#4753](https://github.com/marko-js/marko/pull/4753)).

## Faster Builds

- Dev servers hold much less memory over long sessions. When compiling 629 templates 25 times in one process, the heap retained after a full garbage collection drops from 74 MB to 42 MB ([marko#4789](https://github.com/marko-js/marko/pull/4789)).
- When Marko is the only Babel plugin, as in `@marko/vite`, it skips two passes needed only for later plugins, cutting compile time by about a fifth ([marko#4558](https://github.com/marko-js/marko/pull/4558)).
- `@marko/vite` keeps its compiler caches across routine template edits in development, clearing them only for changes that can alter which tags exist, such as adding a template under `tags/` or editing `marko.json` ([vite#322](https://github.com/marko-js/vite/pull/322)).
- [Tag discovery](../reference/custom-tag.md) reads each directory only when a template first needs it. In a project with 1,000 dependencies, the first tag lookup is roughly ten times faster, dropping from about 160 ms to 15 ms ([marko#4677](https://github.com/marko-js/marko/pull/4677)).
- When compiling browser entries in production, the compiler reuses templates it has already analyzed. On markojs.com, a pass over all 62 page entries went from 571 file reads to none in less than half the time, with larger savings on deeper template trees ([marko#4716](https://github.com/marko-js/marko/pull/4716)).

## Vercel Adapter

Marko Run apps now deploy to [Vercel Functions](https://vercel.com/docs/functions) with [`@marko/run-adapter-vercel`](https://github.com/marko-js/run/tree/main/packages/adapters/vercel) ([run#193](https://github.com/marko-js/run/pull/193)). As with the other [adapters](../marko-run/adapters.md#choosing-an-adapter), installing the package is the whole setup. `marko-run build` writes Vercel's Build Output API directory (`.vercel/output`), containing a streaming Node.js function and static files with hashed assets cached for a year. Vercel deploys that output directly through its Git integration (using `marko-run build` as the build command) or with `vercel deploy --prebuilt`. Locally, `marko-run preview` serves the same build using Vercel's routing rules, with no Vercel account or CLI needed.

Route handlers can also push background work past the response with `ctx.platform.waitUntil`. A blog post's handler, for instance, can record the view after responding and cache the page on Vercel's CDN with an `s-maxage` header:

```ts
export const GET = Run.GET(async (ctx, next) => {
  ctx.platform.waitUntil(recordView(ctx.params.slug));
  const response = await next();
  response.headers.set("cache-control", "public, s-maxage=60, stale-while-revalidate=600");
  return response;
});
```

Pass function options such as `regions`, `memory`, and `maxDuration` to the adapter, since `vercel.json` settings do not apply to prebuilt output.

## Template Types

Component documentation now lives right beside the code in TypeScript doc comments instead of `marko.json` metadata. A doc comment above a template's exported `Input` describes the tag, and editors display it on hover wherever the tag is used, whether discovered from a `tags/` directory, registered in `marko.json`, or imported. JSDoc tags such as `@deprecated` and `@see` render directly in the hover ([language-server#621](https://github.com/marko-js/language-server/pull/621)).

```marko
/**
 * A row of buttons that picks one of a few options.
 * @see <radio-group> for longer lists of options
 */
export interface Input<T extends string> {
  /** The options, in display order. */
  options: readonly T[];
  /** The option shown as picked. */
  value: T;
  valueChange(value: T): void;
}

<div role="radiogroup">
  <for|option| of=input.options>
    <button
      role="radio"
      aria-checked=String(option === input.value)
      onClick() { input.valueChange(option) }
    >
      ${option}
    </button>
  </for>
</div>
```

Full details live in [Tag Documentation](../reference/typescript.md#tag-documentation).

Publishing typed Marko component libraries now matches standard TypeScript packages, including generic components. [`mtc`](../reference/typescript.md#ci-type-checking) writes `x.d.marko.ts` declarations that editors and `mtc` read for installed templates, while a project's own templates are always typed from source ([language-server#665](https://github.com/marko-js/language-server/pull/665), [language-server#655](https://github.com/marko-js/language-server/pull/655), [language-server#664](https://github.com/marko-js/language-server/pull/664)). Generated declarations rely only on public types, with the new `Marko.TemplateOf` preserving a [generic](../reference/typescript.md#generic-input) template's signature ([marko#4732](https://github.com/marko-js/marko/pull/4732)).

## Coming Soon

### Persisted Pages

Persisted pages have appeared in this newsletter since [August](august-2026.md#coming-soon), so this update comes with a promise: they are closer than ever, and an experimental release should be ready to try within the next week or two, just in time to unwrap before Christmas.

They keep the live page and its client state across link and form navigations instead of loading a new document. Since October, the [Patch Protocol](../explanation/patch-protocol.md) has grown to cover more everyday flows:

- Patches work under a strict Content Security Policy, carrying the page's [`$global.cspNonce`](../reference/template.md#globalcspnonce) just as resume scripts do.
- Redirects (including after form posts), Back and Forward, and links to handler-only routes such as sign-out all stay on the live page.
- Static sites can persist pages too, since the static adapter writes each page's patch beside its HTML.

Persisted pages have been exercised across markojs.com and several sample apps, and arrive as the experimental `patches` option.

### Drafts and Actions

New `<draft>` and `<action>` core tags show the result of an action before the server confirms it. A `<draft>` follows its source, such as data from the server, until an assignment sets a guess that appears immediately. An `<action>` wraps an event handler, and its `pending` property stays true while that work is in progress, including through a form submission that navigates. A guess made during an action holds until the action ends, and then the draft follows its source again. Consider a follow button:

```marko no-format
<draft/following=input.following/>
<action/toggle() { following = !following }/>
<form method="POST" action="/follow" onSubmit=toggle>
  <button disabled=toggle.pending>${following ? "Following" : "Follow"}</button>
</form>
```

Submitting the form shows "Following" and disables the button right away, while the browser posts the form as usual. Marko applies that update on the next frame, after the browser has read the form, so disabling the button never cancels the submission.

The tags are built and tested with plain links and forms; because they rely on persisted pages, they will follow that release.

### TypeScript 7

Marko is moving template type checking into `tsc` and editor features onto TypeScript's own language server. TypeScript 7.1, now in beta, adds content mappers, and `@marko/language-tools` provides one for `.marko` files. The same mapper works with [tsrs](https://github.com/oxc-project/tsrs), a Rust port of TypeScript 7, for both type checking and editor features. That is a step toward Marko's goal of fully supporting the [Vite+](https://github.com/voidzero-dev/vite-plus) toolchain, whose type checking runs on tsrs. Naming it in a project's `tsconfig.json` lets TypeScript itself read templates:

```json
{
  "contentMappers": [
    { "package": "@marko/language-tools", "extensions": [".marko"] }
  ]
}
```

With the mapper in place:

- `tsc --runExternalCode` type checks templates and emits their declarations, and `.ts` files import templates with their types.
- TypeScript's language server provides hover, completion, definitions, references, rename, and diagnostics inside templates. Marko's language server stops embedding TypeScript and keeps Marko's own features: tags, attributes, formatting, compiler diagnostics, and the HTML and CSS in templates.
- `mtc` becomes a wrapper around `tsc --build`, and the mapper replaces `@marko/ts-plugin`.

The work has been tried on the component libraries in eBay's [evo-web](https://github.com/eBay/evo-web) and waits on a stable TypeScript 7.1 release.

## Improvements

The rest of the month's feature work trimmed bundle sizes, accelerated type checking and formatting, tightened diagnostics, and expanded platform support and documentation.

### Smaller Pages

- A child that only spreads an attribute tag or its input onto an element, or only calls the handlers it receives, no longer rebuilds that object on each update. For a list whose rows spread an attribute tag onto a button, the client bundle drops from about 3.3 KB to 1.6 KB brotli, while a child that only calls its handlers saves less ([marko#4641](https://github.com/marko-js/marko/pull/4641)).
- A `<const>` or property read in only one place, such as a loop item's `item.name`, no longer gets its own client function ([marko#4613](https://github.com/marko-js/marko/pull/4613)).

### Type Checking

- On the two component libraries in eBay's [evo-web](https://github.com/eBay/evo-web), `mtc` spends 12-13% less time type checking, for 5-8% less wall time ([language-server#658](https://github.com/marko-js/language-server/pull/658)).
- Tags named by an expression, such as `<${compact ? Chip : Card}>`, check their attributes against each candidate template's `Input` ([language-server#628](https://github.com/marko-js/language-server/pull/628)).
- Attribute tags that repeat or sit inside `<if>`, `<for>`, or `<while>` are fully type-checked, and a required attribute tag provided only inside control flow is no longer reported as missing ([language-server#627](https://github.com/marko-js/language-server/pull/627)).
- In Marko Run templates, `$global` is typed with each route's own `Run.Context` rather than the deprecated `MarkoRun.Context`, and each project in a workspace now picks up its own Marko Run types ([language-server#661](https://github.com/marko-js/language-server/pull/661)).
- A dozen smaller fixes add source locations to `mtc` errors, prevent crashes on incomplete code, and honor `<!-- use tags -->` and `<!-- use class -->` comments ([language-server#659](https://github.com/marko-js/language-server/pull/659)).

### Tooling

- The Prettier plugin formats about 1.5x faster from the command line by skipping the parser for identifiers and plain strings ([prettier#162](https://github.com/marko-js/prettier/pull/162)). VS Code also reads a project's Prettier config in every format Prettier supports and applies config edits without a restart ([language-server#630](https://github.com/marko-js/language-server/pull/630)).
- Projects on Yarn Plug'n'Play now compile, resolving tag libraries and `.marko` files from packages without a `node_modules` directory ([marko#4678](https://github.com/marko-js/marko/pull/4678), [resolve-sync#16](https://github.com/marko-js/resolve-sync/pull/16), [marko#4720](https://github.com/marko-js/marko/pull/4720)).

### Diagnostics

New compile checks are summarized in the [Upgrade Notes](#upgrade-notes), while several compiler errors now show how to fix common mistakes:

- Giving `<let>` an `onChange`-style handler points to the [controllable `<let>`](../reference/core-tag.md#controllable-let) pattern, and combining `:=` with `??` or `||` shows the explicit `value=` and `valueChange=` form ([marko#4741](https://github.com/marko-js/marko/pull/4741)).
- A `<script>` holding JSON-LD suggests [`<html-script>`](../reference/core-tag.md#html-script--html-style) ([marko#4593](https://github.com/marko-js/marko/pull/4593)).

For teams working with coding agents (so, most of you), the `marko-best-practices` agent skill (installed with `npx skills add marko-js/marko`) adds rules for controllable state, keeping reactions to state out of `<script>`, and verifying changes with `marko-run build` ([marko#4741](https://github.com/marko-js/marko/pull/4741)).

### Web Platform

- When [`$global.cspNonce`](../reference/template.md#globalcspnonce) is set, Marko sends it to the browser automatically so client-rendered `<script>` and `<style>` tags work under a strict Content Security Policy ([marko#4727](https://github.com/marko-js/marko/pull/4727)).
- The native `<selectedcontent>` element, part of the customizable `<select>`, compiles and is typed ([marko#4551](https://github.com/marko-js/marko/pull/4551)).

### Playground

[Playground](/playground) demos can now be shared or generated as plain links: a URL hash of `path=content` pairs opens straight into a playground, and the site's `llms.txt` documents the format for agents ([website#321](https://github.com/marko-js/website/pull/321)).

### Documentation

- The todomvc, color picker, and tic-tac-toe [examples](https://github.com/marko-js/examples) are rewritten for Marko 6 on Marko Run ([examples#66](https://github.com/marko-js/examples/pull/66)).
- The Marko Run docs cover [generated route types](../marko-run/typescript.md#generated-types) and [static adapter](../marko-run/adapters.md#static) output ([website#322](https://github.com/marko-js/website/pull/322), [website#323](https://github.com/marko-js/website/pull/323)).

## Fixes

Reliability work this month centered on Marko Run request handling, resuming, control flow, and lazy loading.

### Marko Run

`@marko/run` 0.11.18 keeps `Run.href` working when an app installs more than one Rolldown version ([run#318](https://github.com/marko-js/run/pull/318)), and 0.11.19 hardens request parsing and tightens static site output:

- Repeated form and query keys no longer take quadratic time to parse ([run#327](https://github.com/marko-js/run/pull/327)).
- Small form posts no longer allocate a buffer the size of the full body limit ([run#332](https://github.com/marko-js/run/pull/332)).
- Error responses that depend on the `Accept` header now include `Vary: Accept` so caches serve the right format ([run#333](https://github.com/marko-js/run/pull/333)).
- The static adapter writes rewritten pages once, skips unnamed `$` and `$$` routes, and keeps redirect pages on the same site ([run#322](https://github.com/marko-js/run/pull/322), [run#324](https://github.com/marko-js/run/pull/324), [run#330](https://github.com/marko-js/run/pull/330)).

### Resume

- Removing content with `<if>` or `<for>` runs its `onDestroy` callbacks, aborts `$signal`, and stops subscriptions even when that content has no resume marker of its own ([marko#4610](https://github.com/marko-js/marko/pull/4610)).
- Text from a component's input stays separate from text the component renders itself, preventing an update from overwriting a label ([marko#4581](https://github.com/marko-js/marko/pull/4581)).

### Control Flow

- A keyed `<for>` now adds and removes items before updating rows, so a row no longer renders against a removed item ([marko#4617](https://github.com/marko-js/marko/pull/4617)).
- An event handler in a keyed row that reads only the key no longer throws ([marko#4555](https://github.com/marko-js/marko/pull/4555)).
- Binding to a destructured tag parameter, such as `value:=count` on `<define/Counter|{ value }|>`, no longer crashes the server render ([marko#4770](https://github.com/marko-js/marko/pull/4770)).
- [`<show>`](../reference/core-tag.md#show) hides and shows reliably when its body begins or ends with control flow ([marko#4572](https://github.com/marko-js/marko/pull/4572)).
- Recursive tags compile and render when passing content back to themselves ([marko#4599](https://github.com/marko-js/marko/pull/4599), [marko#4640](https://github.com/marko-js/marko/pull/4640), [marko#4647](https://github.com/marko-js/marko/pull/4647)).

### Lazy Loading

- A tag imported with a [`load` trigger](../reference/lazy-loading.md#triggers) waits for that trigger even when rendered through a dynamic tag ([marko#4767](https://github.com/marko-js/marko/pull/4767)).
- When a trigger has already fired on a resumed page, a lazy tag rendered later in the browser loads immediately instead of waiting for a second click or scroll ([marko#4774](https://github.com/marko-js/marko/pull/4774)).
- A lazy tag nested inside another resumes properly when its module finishes loading first ([marko#4672](https://github.com/marko-js/marko/pull/4672)).
- A failed load caught by a `<try>` no longer surfaces an unhandled rejection ([marko#4778](https://github.com/marko-js/marko/pull/4778)).

### Interop

Class API content now renders wherever Tags API content does, including through spreads and `content=`, and updates in place while preserving its component state. Many pages that mix the two APIs are 2-4 KB smaller minified, though a Tags page that passes changing input to a Class API child grows by about 0.5 KB ([marko#4660](https://github.com/marko-js/marko/pull/4660)).

### In Brief

- Streamed pages keep their event handlers even when a third-party tag manager or browser extension appends to `<body>` mid-stream ([marko#4685](https://github.com/marko-js/marko/pull/4685)).
- In development, `@marko/vite` recompiles every template affected by an edit, so changing a grandchild's `<return>` updates the page above it ([vite#326](https://github.com/marko-js/vite/pull/326)).
- `$global` works inside `class` and `style` objects ([marko#4561](https://github.com/marko-js/marko/pull/4561)), and `$signal` read in a native tag's attribute aborts when that attribute re-runs or the tag is removed ([marko#4761](https://github.com/marko-js/marko/pull/4761)).

Full details for every change are in the release notes of each package on [GitHub](https://github.com/marko-js).

## Upgrade Notes

### Templates

- A class name may appear only once across a [`class=`](../reference/native-tag.md#class) value, a CSS property only once across a `style=` value, and names in a toggled class key must be separated by one space ([marko#4768](https://github.com/marko-js/marko/pull/4768), [marko#4753](https://github.com/marko-js/marko/pull/4753), [marko#4764](https://github.com/marko-js/marko/pull/4764)).
- The compiler rejects an array or object as a native event handler, a non-function `valueChange=` on `<let>`, a handler that can never be a function, and a dynamic tag name that can never be a tag. It also rejects assigning a tag variable while rendering, even from a function called immediately ([marko#4772](https://github.com/marko-js/marko/pull/4772), [marko#4765](https://github.com/marko-js/marko/pull/4765), [marko#4750](https://github.com/marko-js/marko/pull/4750), [marko#4766](https://github.com/marko-js/marko/pull/4766)).
- The compiler also rejects `<@content>`, attribute tags under a native tag, parameters on a `<try>`'s `@placeholder`, and rest parameters on `<for>` and `@catch` ([marko#4671](https://github.com/marko-js/marko/pull/4671), [marko#4676](https://github.com/marko-js/marko/pull/4676), [marko#4742](https://github.com/marko-js/marko/pull/4742)).
- An HTML comment ends only at `-->`, so one closed with `->` runs on to the next `-->` ([htmljs-parser#266](https://github.com/marko-js/htmljs-parser/pull/266)). In concise mode, a line starting with `;` is ignored, and only comments may follow an HTML comment on a `;` line ([htmljs-parser#261](https://github.com/marko-js/htmljs-parser/pull/261), [htmljs-parser#263](https://github.com/marko-js/htmljs-parser/pull/263)).

### TypeScript and Editors

- Checking more attribute tags and dynamic tags can surface type errors that were already present ([language-server#627](https://github.com/marko-js/language-server/pull/627), [language-server#628](https://github.com/marko-js/language-server/pull/628)).
- Editors no longer read tag and attribute descriptions, snippets, or deprecation marks from `marko.json` or `marko-tag.json`. Move them to a doc comment above `Input` ([language-server#622](https://github.com/marko-js/language-server/pull/622)).
- `mtc` emits `.d.marko.ts` instead of `.d.marko`, and declarations for generic templates need `marko` 5.41 or 6.5 or later in the consuming project ([language-server#665](https://github.com/marko-js/language-server/pull/665)).

### Marko Run Apps

- In `@marko/run` 0.11.19, when no `origin` option or `ORIGIN` variable is set, the Node middleware responds with a 400 for any request with a missing or invalid `Host` header (or, behind a trusted proxy, `X-Forwarded-Host` or `X-Forwarded-Proto` header) ([3ed6f75](https://github.com/marko-js/run/commit/3ed6f75)).
- `Run.href` throws for an empty, `.`, `..`, `undefined`, or `null` param, and fails the client build when an invalid param is known at compile time ([run#329](https://github.com/marko-js/run/pull/329), [run#334](https://github.com/marko-js/run/pull/334)).

## Community

[vwong](https://github.com/vwong) updated `Run.href` to serialize an array `search` value as repeated keys, so `{ tag: ["a", "b"] }` produces `?tag=a&tag=b` just as `ctx.search` reads it ([run#336](https://github.com/marko-js/run/pull/336)). Their reports also led to this month's `Run.href` fixes and to the streaming fix for tag managers. [IngeniozIT](https://github.com/IngeniozIT) reported and fixed the `css.devSourcemap` deprecation warning Marko Run printed on Vite 8.4 ([run#338](https://github.com/marko-js/run/pull/338)). Both changes ship in the next `@marko/run` release.

[NUAAwqy](https://github.com/NUAAwqy) co-authored three compiler fixes, including the clearer error for tags named like JavaScript built-ins ([marko#4635](https://github.com/marko-js/marko/pull/4635), [marko#4636](https://github.com/marko-js/marko/pull/4636), [marko#4638](https://github.com/marko-js/marko/pull/4638)), as well as the interop rework ([marko#4660](https://github.com/marko-js/marko/pull/4660)). [joshuakeel](https://github.com/joshuakeel) restored the basic starter's `backdrop-filter`, which production builds had dropped ([examples#67](https://github.com/marko-js/examples/pull/67)), and updated the [installation guide](../introduction/installation.md) to install `marko` rather than `marko@next` ([website#325](https://github.com/marko-js/website/pull/325)).

## Further Reading

- [October 2026](october-2026.md)
