# Compiler API

The `@marko/compiler/core` entry compiles Marko templates into server and browser JavaScript modules, runnable entries, and virtual files.

[Bundler integrations](../introduction/integrations.md#bundlers) handle compilation for applications, while `@marko/compiler/core` targets bundler plugins, test runners, and custom build tools that coordinate asset linking and file watching. Install `@marko/compiler` alongside the matching Marko runtime package.

For standalone tag discovery, directory lookups, and file-change tracking without loading the transform pipeline, use [`@marko/compiler/project`](./compiler-project.md).

```js
import { Compiler } from "@marko/compiler/core";

const compiler = new Compiler();
const html = await compiler.compile("src/pages/catalog.marko");
const dom = await compiler.compile("src/pages/catalog.marko", {
  output: "dom",
});
```

## `new Compiler()`

Construct a `Compiler` directly with combined options for a standalone build, or attach one to an existing [`Project`](./compiler-project.md) to share tag discovery and invalidation across compilers.

```js
import { Project } from "@marko/compiler/project";
import { Compiler } from "@marko/compiler/core";

// Standalone compiler with its own project available as `standalone.project`.
const standalone = new Compiler({ sourceMaps: true });

// Multiple compilers sharing one project for discovery and watch invalidation.
const project = new Project();
const devCompiler = new Compiler(project, {
  optimize: false,
  sourceMaps: true,
});
const prodCompiler = new Compiler(project, {
  optimize: true,
});
```

| Signature                               | Details                                                                                                                                          |
| :-------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------- |
| `new Compiler(options?)`                | Creates a standalone compiler with its own [`Project`](./compiler-project.md), exposed as `compiler.project`. Accepts output and project options |
| `new Compiler(project, outputOptions?)` | Attaches a compiler to an existing [`Project`](./compiler-project.md). Accepts [output options](#compiler-options) only                          |

Construct `Project` and `Compiler` from the same installation of `@marko/compiler`. A single `Compiler` reuses template analysis across HTML, DOM, entry, and module-format outputs, while separate compilers sharing a `Project` keep their own analysis caches and generated files.

## Compilation Methods

### `compile()`

Compiles a template asynchronously and returns a `Promise` resolving to a [`CompileResult`](#compile-result).

| Parameter  | Details                                                                                                              |
| :--------- | :------------------------------------------------------------------------------------------------------------------- |
| `filename` | Path to the template, resolved from `compiler.project.root`. Used for tag discovery, relative imports, and module ID |
| `options`  | Optional [compile options](#modules-and-entries) for this call                                                       |

Unless `source` is provided in `options`, `compile()` reads `filename` through the project's [`fileSystem`](./compiler-project.md#custom-filesystem). Template errors reject with a [`CompileError`](#compileerror), while filesystem and invalid-option errors propagate directly.

Prefer `compile()` whenever the host can await it, since features requiring asynchronous host work use the asynchronous method.

```js
import { Compiler } from "@marko/compiler/core";

const compiler = new Compiler({ root: "/srv/storefront" });
const result = await compiler.compile("src/pages/invoices.marko");
```

### `compileSync()`

Runs the same compilation synchronously on the calling thread and returns a [`CompileResult`](#compile-result) directly. Use `compileSync()` in synchronous hosts such as a CommonJS require hook.

```js
import { Compiler } from "@marko/compiler/core";

const compiler = new Compiler({ root: "/srv/storefront" });
const { code } = compiler.compileSync("src/tags/weather-banner.marko", {
  modules: "cjs",
});
```

### `getRuntimeEntryFiles()`

Returns the array of runtime entry module paths that compiled `"html"` or `"dom"` outputs import for this compiler's [`optimize`](#compiler-options) setting. Bundlers can pass these paths to dependency prebundling.

| Parameter | Details                                 |
| :-------- | :-------------------------------------- |
| `output`  | Target environment, `"html"` or `"dom"` |

```js
const browserRuntimeFiles = compiler.getRuntimeEntryFiles("dom");
```

## Source Tools

Editors, type checkers, and migration tools read and rewrite template source without producing JavaScript. Each of these methods is asynchronous and accepts `source` to work on unsaved text in place of the file on disk.

### `analyze()`

Runs every phase before translation and resolves with an object whose `diagnostics` array holds each problem found, errors included. A template that `compile()` would reject with a [`CompileError`](#compileerror) resolves here with that error's diagnostics.

| Parameter  | Details                                              |
| :--------- | :--------------------------------------------------- |
| `filename` | Template path, resolved from `compiler.project.root` |
| `options`  | Optional `{ source }` overriding the template text   |

```js
import { Compiler } from "@marko/compiler/core";

const compiler = new Compiler();

async function checkBuffer(filename, unsavedText) {
  const { diagnostics } = await compiler.analyze(filename, {
    source: unsavedText,
  });
  return diagnostics.map(({ type, label, file, loc }) => ({
    severity: type,
    message: label,
    file,
    line: loc?.start.line,
  }));
}
```

The compiler keeps each analysis until the template text or a file it read changes, so analyzing an unchanged template again is inexpensive. Report changed files to [`compiler.project.invalidate()`](./compiler-project.md#invalidate) as with compiles.

### `migrate()`

Prints a template as Marko source with its migrations applied, resolving with `{ code, diagnostics }`. Sections that fail to parse print as written.

| Parameter  | Details                                                                                                         |
| :--------- | :-------------------------------------------------------------------------------------------------------------- |
| `filename` | Template path, resolved from `compiler.project.root`                                                            |
| `options`  | Optional `{ source, applyFixes }`. `applyFixes` is a `Map` from a diagnostic's index to the value its fix takes |

Without `applyFixes`, every automatic fix is applied. With it, only the listed fixes are applied, each keyed by the index of its diagnostic. Those indexes match the `diagnostics` that `analyze()` and `migrate()` return for the same source.

```js
async function applyAutomaticFixes(filename, source) {
  const { diagnostics } = await compiler.migrate(filename, { source });
  const applyFixes = new Map();
  diagnostics.forEach((diagnostic, index) => {
    if (diagnostic.fix === true) applyFixes.set(index, undefined);
  });
  return (await compiler.migrate(filename, { source, applyFixes })).code;
}
```

### `stripTypes()`

Prints a template as Marko source with its TypeScript removed and nothing migrated, resolving with `{ code, diagnostics }`. It rejects with a [`CompileError`](#compileerror) when a section fails to parse.

| Parameter  | Details                                                              |
| :--------- | :------------------------------------------------------------------- |
| `filename` | Template path, resolved from `compiler.project.root`                 |
| `options`  | Optional `{ source, rewriteRelativeImportExtensions }` for this call |

Setting `rewriteRelativeImportExtensions` points each relative import of a `.ts`, `.mts`, or `.cts` file at the `.js`, `.mjs`, or `.cjs` file TypeScript emits for it, matching the TypeScript compiler option of the same name.

```js
const { code } = await compiler.stripTypes("src/tags/seat-map.marko", {
  rewriteRelativeImportExtensions: true,
});
```

## Modules and Entries

Per-call compile options select whether `compile()` or `compileSync()` emits a template module or a runnable entry, choose the module format, or override template source text.

| Option    | Default     | Details                                                                                                                     |
| :-------- | :---------- | :-------------------------------------------------------------------------------------------------------------------------- |
| `output`  | `"html"`    | Compiles a template module for the server (`"html"`) or browser (`"dom"`). Mutually exclusive with `entry`                  |
| `entry`   | `undefined` | Compiles an entry point (`"server"`, `"client"`, or `"load"`). Mutually exclusive with `output`                             |
| `modules` | `"esm"`     | Module format for this output and its generated scripts (`"esm"` or `"cjs"`). Subsequent calls default to `"esm"` again     |
| `source`  | `undefined` | Overrides template source text for this single call. Imported templates continue reading through the project's `fileSystem` |

Each `output` and `entry` value produces a distinct artifact for [targeted compilation](../explanation/targeted-compilation.md).

| Mode              | Purpose                                                                                                                                                             |
| :---------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `output: "html"`  | Server module exporting a template with [`render()`](./template.md#templaterenderinput). Also reports lazily imported child entries when `linkAssets` is set        |
| `output: "dom"`   | Browser module exporting a template with [`mount()`](./template.md#templatemountinput-node-position) and client update logic                                        |
| `entry: "server"` | Server page entry wrapping the template with [`linkAssets`](#linking-assets) flushing and recording its `"client"` entry in `result.entries`. Requires `linkAssets` |
| `entry: "client"` | Browser page entry collecting interactive client modules and [assets](#built-in-assets) reachable from the page                                                     |
| `entry: "load"`   | Browser entry for a [lazily loaded](./lazy-loading.md) template. Requires `linkAssets`                                                                              |

```js
import { Compiler } from "@marko/compiler/core";

const compiler = new Compiler({
  root: "/srv/storefront",
  linkAssets: "virtual:marko-assets",
});

const serverEntry = await compiler.compile("src/pages/catalog.marko", {
  entry: "server",
});
const serverModule = await compiler.compile("src/pages/catalog.marko");
const clientEntry = await compiler.compile("src/pages/catalog.marko", {
  entry: "client",
});
```

Passing `source` overrides only the root template for that single call. To share unsaved edits across imported templates and multiple compiles, supply a custom [`fileSystem`](./compiler-project.md#custom-filesystem) reflecting those edits and report changed paths to [`project.invalidate()`](./compiler-project.md#invalidate).

## Linking Assets

The `linkAssets` option connects server rendering with browser bundles and [lazy loading](./lazy-loading.md). Set `linkAssets` to the module specifier (typically an absolute or virtual module ID) that server entries and lazy-loading server modules import.

That module must export `flush($global, type, id)`.

| Parameter | Type                      | Details                                                                                                                        |
| :-------- | :------------------------ | :----------------------------------------------------------------------------------------------------------------------------- |
| `$global` | `Record<string, unknown>` | The active render's [`$global`](./template.md#inputglobal) object                                                              |
| `type`    | `"block" \| "defer"`      | `"block"` requests render-blocking HTML tags such as stylesheets. `"defer"` requests deferred HTML tags such as module scripts |
| `id`      | `string`                  | Asset identifier matching `entry.id` from [`result.entries`](#compile-result)                                                  |

`flush()` returns an HTML string containing the tags for that entry and type, or an empty string when none apply. Server renders flush blocking tags before deferred tags inside `<head>` or ahead of the first streamed chunk, and write lazy-loaded trigger scripts when a lazily imported tag renders.

Compiling server outputs discovers every browser entry required by the build.

1. Compiling a page with `{ entry: "server" }` emits `{ kind: "client", file, id }` in `result.entries`.
2. Compiling a template as a server module emits `{ kind: "load", file, id }` in `result.entries` for each template imported with `with { load }`.
3. For each recorded entry, compile `entry.file` with `{ entry: entry.kind }`, bundle the browser output, and store its blocking and deferred HTML tags in a manifest keyed by `entry.id`.

When `linkAssets` is omitted, `result.entries` is empty and `with { load }` imports compile as eager imports. With `linkAssets` enabled, templates without `html`, `head`, or `body` elements also generate a fresh [`$global.renderId`](./template.md#globalrenderid) per render so multiple embeds can coexist in one document.

```js
/* build-assets.js */
import path from "node:path";
import { Compiler } from "@marko/compiler/core";

const compiler = new Compiler({
  linkAssets: path.resolve("asset-runtime.js"),
});

const pendingEntries = new Map();
const page = "src/pages/dashboard.marko";

const serverEntry = await compiler.compile(page, { entry: "server" });
const serverModule = await compiler.compile(page);

for (const item of [...serverEntry.entries, ...serverModule.entries]) {
  pendingEntries.set(item.id, item);
}

for (const { kind, file, id } of pendingEntries.values()) {
  const browserEntry = await compiler.compile(file, { entry: kind });
  // Bundle `browserEntry.code` and write its `<link>` and `<script>` tags
  // into `dist/asset-manifest.json` under `id`.
}
```

```js
/* asset-runtime.js */
import manifest from "./dist/asset-manifest.json" with { type: "json" };

export function flush($global, type, id) {
  return manifest[id]?.[type] ?? "";
}
```

## Compiler Options

Output options configure `new Compiler(project, outputOptions)` and standalone `new Compiler(options)`. Standalone `new Compiler(options)` also accepts every [project option](./compiler-project.md#project-options) (`root`, `translator`, `fileSystem`, `taglibs`, and `immutablePackages`).

| Option       | Type                                                | Default     | Details                                                                                                       |
| :----------- | :-------------------------------------------------- | :---------- | :------------------------------------------------------------------------------------------------------------ |
| `optimize`   | `boolean \| { knownTemplates?: readonly string[] }` | Environment | Compiles for production with the production runtime and shortened identifiers                                 |
| `runtimeId`  | `string`                                            | `undefined` | Namespaces the page runtime global when multiple Marko runtimes share one document                            |
| `sourceMaps` | `boolean`                                           | `false`     | Populates `result.map` on template module compiles and `file.map` on extracted files                          |
| `linkAssets` | `string`                                            | `undefined` | Module specifier exporting [`flush($global, type, id)`](#linking-assets) for server entries and lazy loading  |

When `optimize` is omitted, `new Compiler()` reads the environment once at construction time. In browsers it defaults to `false`. In Node.js, a nonempty `MARKO_DEBUG` takes precedence (`"false"` or `"0"` enables `optimize`, while any other nonempty value disables it). When `MARKO_DEBUG` is unset or empty, `optimize` is enabled if `NODE_ENV` is nonempty and set to any value other than `"development"`, and defaults to `false` otherwise.

`runtimeId` must start with a letter or underscore and contain only letters, numbers, and underscores. Server and browser builds must share the same `runtimeId`. See [`$global.runtimeId`](./template.md#globalruntimeid).

### Production IDs

Use `optimize: true` for independent builds, worker processes, and persistent caches, where deterministic hashed IDs let each process compile templates in any order.

For shorter IDs, pass a fixed list of absolute template paths in `optimize.knownTemplates`. Use one compiler for the server and browser outputs so they share template analysis.

```js
import path from "node:path";
import { Compiler } from "@marko/compiler/core";

const knownTemplates = [
  path.resolve("src/pages/catalog.marko"),
  path.resolve("src/pages/dashboard.marko"),
];
const compiler = new Compiler({ optimize: { knownTemplates } });

const page = knownTemplates[0];
const html = await compiler.compile(page);
const dom = await compiler.compile(page, { output: "dom" });
```

Each template's position in the list determines its ID. Templates outside the list use hashed IDs. Include the ordered list in persistent cache keys.

### Built-in Assets

When compiling `{ entry: "client" }`, Marko automatically carries side-effect imports from server-only templates whose extensions match standard stylesheets (`.css`, `.css.js`, `.css.mjs`, `.css.cjs`, `.css.ts`, `.css.mts`, `.css.cts`, `.less`, `.sass`, `.scss`, `.styl`, `.stylus`, `.pcss`, `.postcss`, `.sss`), images (`.png`, `.jpg`, `.jpeg`, `.gif`, `.svg`, `.ico`, `.webp`, `.avif`), media (`.mp4`, `.webm`, `.ogg`, `.mp3`, `.wav`, `.flac`, `.aac`), and fonts (`.woff`, `.woff2`, `.eot`, `.ttf`, `.otf`).

## Compile Result

Every successful `compile()` and `compileSync()` call returns a `CompileResult` object.

| Property            | Type                                                                | Details                                                                                                            |
| :------------------ | :------------------------------------------------------------------ | :----------------------------------------------------------------------------------------------------------------- |
| `code`              | `string`                                                            | Compiled JavaScript output                                                                                         |
| `map`               | `SourceMap \| string \| null`                                       | Source map object or JSON string when `sourceMaps: true` on template module compiles. Entries always return `null` |
| `api`               | `"tags" \| "class"`                                                 | Component API used by the compiled template                                                                        |
| `diagnostics`       | `readonly Diagnostic[]`                                             | Warnings, deprecations, and suggestions reported during compilation                                                |
| `dependencies`      | `Dependencies`                                                      | Opaque read record for file watching, visited with [`forEachDependency()`](#dependency-tracking)                   |
| `files`             | `readonly VirtualFile[]`                                            | Every generated module imported directly or transitively by `code`                                                 |
| `sideEffectImports` | `readonly string[]`                                                 | Requests imported for side effects alone, to preserve during tree shaking                                          |
| `entries`           | `readonly { kind: "client" \| "load"; file: string; id: string }[]` | Browser entries required by this compile when [`linkAssets`](#linking-assets) is configured                        |

When `sourceMaps: true`, a `SourceMap` object includes `version`, `sources`, `names`, `mappings`, and optional `file`, `sourceRoot`, and `sourcesContent` fields.

## Diagnostics and Errors

### `Diagnostic`

Non-fatal messages appear in `result.diagnostics`, while fatal template errors appear in [`CompileError.diagnostics`](#compileerror).

| Property | Type                                                                                         | Details                                                                                    |
| :------- | :------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------- |
| `type`   | `"error" \| "warning" \| "deprecation" \| "suggestion"`                                      | Severity classification. Match programmatically on `type` since message wording can change |
| `label`  | `string`                                                                                     | Human-readable description of the diagnostic                                               |
| `file`   | `string`                                                                                     | Absolute path of the template where the diagnostic originated                              |
| `loc`    | `{ start: { line: number; column: number }; end: { line: number; column: number } } \| null` | 1-based line numbers and 0-based UTF-16 code-unit columns                                  |
| `fix`    | `boolean \| DiagnosticFix`                                                                   | `true` when [`migrate()`](#migrate) fixes it automatically, or the choice its fix asks for |

A `DiagnosticFix` describes the choice a fix needs before `migrate()` applies it. It is either `{ type: "confirm", message, initialValue? }` for a yes or no answer, or `{ type: "select", message, options, initialValue? }` for one of several `options`, each a `{ value, label? }` object.

### `CompileError`

When a template fails to parse, analyze, or translate, `compile()` rejects with (and `compileSync()` throws) a `CompileError` carrying fields aligned with bundler error reporting.

| Property       | Type                                                          | Details                                                                                                                                          |
| :------------- | :------------------------------------------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`         | `"CompileError"`                                              | Error class name                                                                                                                                 |
| `message`      | `string`                                                      | Single-line summary naming the first error, its file position, and the count of any additional errors                                            |
| `id`           | `string`                                                      | Absolute path of the compiled template                                                                                                           |
| `loc`          | `{ file: string; line: number; column: number } \| undefined` | Start location of the first error (1-based `line`, 0-based UTF-16 `column`), which can point to an imported template analyzed during compilation |
| `frame`        | `string \| undefined`                                         | Formatted code frame around the first error                                                                                                      |
| `stack`        | `string`                                                      | Equal to `"CompileError: <message>"` so tools printing `frame` and `stack` avoid duplicate traces                                                |
| `diagnostics`  | `readonly Diagnostic[]`                                       | Every error found during the compile                                                                                                             |
| `dependencies` | `Dependencies \| undefined`                                   | Paths read before the compile failed, enabling watchers to recompile once a missing tag or broken file is fixed                                  |
| `cause`        | `unknown`                                                     | Underlying error when wrapping a resolver or plugin failure                                                                                      |

```js
import {
  Compiler,
  CompileError,
  forEachDependency,
} from "@marko/compiler/core";

const compiler = new Compiler();
const watched = new Map();

try {
  await compiler.compile("src/pages/report.marko", { output: "dom" });
} catch (err) {
  if (err instanceof CompileError) {
    if (err.dependencies) {
      forEachDependency(err.dependencies, (file, kind) => {
        watched.set(file, kind);
      });
    }
    console.error(err.frame ?? err.message);
  } else {
    throw err;
  }
}
```

## Generated Files

Compiling a template can emit companion virtual modules such as extracted `<style>` stylesheets, lazy-loading split chunks, and helper scripts. Compiled code imports each generated file relative to the importer using the query format `<relative template path>?marko-virtual=<suffix>` (for example `./catalog.marko?marko-virtual=.module.css`).

Every generated module imported by `result.code`, including modules imported through other generated modules, is returned in `result.files`. Ordinary `.marko` imports produce their own compile results.

| Property            | Type                             | Details                                                                           |
| :------------------ | :------------------------------- | :-------------------------------------------------------------------------------- |
| `id`                | `string`                         | Absolute path of the owning template plus `?marko-virtual=<suffix>`               |
| `code`              | `string`                         | Generated module source code                                                      |
| `map`               | `SourceMap \| string \| null`    | Source map when `sourceMaps: true`, otherwise `null`                              |
| `sideEffectImports` | `readonly string[] \| undefined` | Side-effect import requests relative to this generated module, omitted when empty |

Within a single compiler configuration and source revision, every producer emitting the same virtual ID agrees on its contents. A page compile can generate lazy modules anchored beside a child template whose own standalone compile has no imports for them.

### `resolveVirtualFile()`

Resolves a generated module import request into its canonical virtual ID, owning template path, and logical filename for bundler loader rules.

| Parameter  | Details                                                                                           |
| :--------- | :------------------------------------------------------------------------------------------------ |
| `request`  | Relative virtual import request or absolute virtual module ID. Extra query parameters are ignored |
| `importer` | Absolute path of the importing module. Optional when `request` is already an absolute ID          |

Returns `{ id, owner, filename }`, or `undefined` when `request` is unresolvable or omits the virtual query.

| Field      | Details                                                                         |
| :--------- | :------------------------------------------------------------------------------ |
| `id`       | Key matching `VirtualFile.id` in `result.files`                                 |
| `owner`    | Absolute path of the declaring `.marko` template where relative imports resolve |
| `filename` | `owner` concatenated with the virtual suffix (such as `/app/catalog.marko.css`) |

### `isVirtualFile()`

Returns `true` when `id` matches a Marko virtual file request, accepting either a full module ID or a bare resource query such as `"?marko-virtual=.css"`.

```js
import {
  Compiler,
  isVirtualFile,
  resolveVirtualFile,
} from "@marko/compiler/core";

const compiler = new Compiler({ sourceMaps: true });
const virtualFiles = new Map();

const dom = await compiler.compile("src/pages/catalog.marko", {
  output: "dom",
});
for (const file of dom.files) {
  virtualFiles.set(file.id, file);
}

function loadModule(request, importer) {
  if (!isVirtualFile(request)) return;
  const resolved = resolveVirtualFile(request, importer);
  if (!resolved) return;
  const file = virtualFiles.get(resolved.id);
  if (!file) throw new Error(`Missing generated module ${resolved.id}`);
  return file;
}
```

### Caching Modules

Bundler integrations should manage virtual modules with a few invariants in mind.

- Cache `result.files` alongside `result.code` and restore both together on cache hits.
- Scope virtual module stores to a single compiler configuration. When replacing a cached compile result, retain generated files still referenced by other active results.
- When caching generated modules individually, attach the producing transform's dependencies to each generated module, since a change to a descendant template can alter generated code while keeping the same ID.
- Bundlers that assign custom virtual IDs should keep relative imports and asset URLs anchored at `owner`.
- Handle missing generated modules explicitly before falling back to reading the `.marko` file as CSS or JavaScript. A dependency optimizer that externalizes inline styles from a DOM build can recover them by recompiling `owner` with the same DOM options and source. For generated scripts, rerun the producing transform with the same input and options or report the missing module.
- Preserve every request listed in `result.sideEffectImports` and each virtual file's `sideEffectImports` during tree shaking, resolving each request from the module that imports it.

## Dependency Tracking

A `Compiler` caches each template's analysis and reuses it across `"html"`, `"dom"`, entry compiles, and module formats until a change invalidates that template or one of its dependencies. Failed compiles leave no cached analysis entry.

Both `CompileResult.dependencies` and `CompileError.dependencies` carry an opaque dependency record covering every file, missing path, and directory read during compilation, including reads of transitively loaded templates even on cache hits. Visit them with `forEachDependency()`, which is exported from both `@marko/compiler/core` and [`@marko/compiler/project`](./compiler-project.md#foreachdependency).

```js
import { Compiler, forEachDependency } from "@marko/compiler/core";

const compiler = new Compiler();
const seen = new WeakSet();
const watched = new Set();

const result = await compiler.compile("src/pages/catalog.marko", {
  output: "dom",
});
forEachDependency(
  result.dependencies,
  (filePath, kind) => {
    watched.add(`${kind}:${filePath}`);
  },
  seen,
);

// When a file watcher reports edits, additions, or removals
const affectedTemplates = await compiler.project.invalidate([
  "src/tags/inventory-badge.marko",
]);
```

Pass a shared `WeakSet` as the third argument to `forEachDependency()` across calls so shared ancestor layers are visited once. See [`Project` change tracking](./compiler-project.md#watching-changes) for watcher invalidation, disk revalidation, and package installs.
