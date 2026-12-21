# Compiler Project API

The `@marko/compiler/project` entry provides tag discovery, directory lookups, API detection, and change tracking for Marko tooling.

It resolves [custom tags](./custom-tag.md) and tracks workspace files without loading the compiler transform pipeline. Language servers, type checkers, linters, and build tools can construct a `Project` directly and share it across multiple [`Compiler`](./compiler.md) instances.

```js
import { Project, forEachDependency } from "@marko/compiler/project";

const project = new Project();
const lookup = project.lookup("src/routes");
const toggle = lookup.get("plan-toggle");
const typeRequest = lookup.importFor(
  "src/routes/pricing.marko",
  "plan-toggle",
  "type",
);
const digest = lookup.digest;
const watched = new Map();

forEachDependency(lookup.dependencies, (filePath, kind) => {
  watched.set(filePath, kind);
});
```

## `new Project()`

Creates a discovery and change-tracking scope rooted at a project directory.

```js
import { Project } from "@marko/compiler/project";

const project = new Project({
  root: "/srv/billing-app",
  immutablePackages: true,
});
```

When `root` is omitted, relative paths passed to `Project` and its attached compilers resolve from the working directory captured when `@marko/compiler` loads, while template IDs resolve relative to the nearest enclosing `package.json` directory (falling back to that working directory). Passing `new Project({ root })` uses `root` for path resolution, `package.json` discovery, and template IDs alike. Server and browser builds must share the same `root` so generated template IDs agree.

A constructed `Project` exposes two read-only properties.

| Property         | Type                | Details                                                                                                     |
| :--------------- | :------------------ | :---------------------------------------------------------------------------------------------------------- |
| `root`           | `string`            | Resolved absolute root directory for this project                                                           |
| `discoveryNames` | `readonly string[]` | Entry names (`"package.json"`, `"marko.json"`, and the translator's `tagDiscoveryDirs`) that affect lookups |

### Project Options

| Option              | Type                                                                            | Default       | Details                                                                                                                                   |
| :------------------ | :------------------------------------------------------------------------------ | :------------ | :---------------------------------------------------------------------------------------------------------------------------------------- |
| `root`              | `string`                                                                        | Process `cwd` | Base directory for path resolution, template IDs, and `package.json` discovery                                                            |
| `translator`        | `string \| Translator`                                                          | Detected      | Translator module request or loaded translator object. Defaults to the Marko runtime listed in `package.json` at or above `root`          |
| `fileSystem`        | [`FileSystem`](#custom-filesystem)                                              | Node `fs`     | Synchronous filesystem implementation for virtual or in-memory files                                                                      |
| `taglibs`           | `readonly (string \| readonly [id: string, taglib: Record<string, unknown>])[]` | `[]`          | Additional tag libraries scoped only to this project, given as package names, paths from `root`, or inline `[id, taglib]` pairs           |
| `immutablePackages` | `boolean`                                                                       | `false`       | Fingerprints versioned `node_modules` packages by version, install path, and taglib config during [`lookup.digest`](#tree-fingerprinting) |

When passing an inline `[id, taglib]` tuple in `taglibs`, `id` serves as the file path from which relative paths inside `taglib` resolve.

When running in an environment where module loading is unavailable (such as a browser), pass a loaded `Translator` object directly (for example from `@marko/runtime-tags/translator` or `marko/translator` matching the `@marko/compiler` release).

### Custom FileSystem

Passing `fileSystem` redirects every filesystem read for the project and its attached compilers through a synchronous `fs`-compatible object.

| Method         | Required | Signature                                                                                           | Details                                                                              |
| :------------- | :------- | :-------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------- |
| `statSync`     | Yes      | `(path: string) => { isFile(): boolean; isDirectory(): boolean; mtimeMs: number; ctimeMs: number }` | Returns file metadata and throws for missing paths                                   |
| `readFileSync` | Yes      | `(path: string, encoding: "utf8") => string`                                                        | Returns UTF-8 file contents                                                          |
| `readdirSync`  | Yes      | `(path: string) => string[]`                                                                        | Returns entry names in a directory                                                   |
| `realpathSync` | No       | `(path: string) => string`                                                                          | Resolves symlinks in installed package paths. When omitted, paths stay as discovered |

The compiler may call `fileSystem` methods synchronously any number of times in arbitrary order, so results must remain consistent regardless of which compile requested them.

## Tag Lookups

`project.lookup(dir)` returns a read-only `Lookup` describing every tag visible to templates in `dir` (resolved from `project.root`).

Discovery is lazy. Read `lookup.tags` or `lookup.digest` before enumerating `lookup.dependencies` so all relevant paths are recorded. Obtain a fresh lookup by calling `project.lookup(dir)` again after reporting file changes.

| Member                         | Type                  | Details                                                                                              |
| :----------------------------- | :-------------------- | :--------------------------------------------------------------------------------------------------- |
| `tags`                         | `readonly Tag[]`      | Sorted list of all discovered tags in scope                                                          |
| `get(name)`                    | `Tag \| undefined`    | Returns the [`Tag`](#tag-records) record for `name`, or `undefined`                                  |
| `importFor(from, name, kind?)` | `string \| undefined` | Returns an import specifier relative to `from`. The default `kind` is `"value"`                      |
| `digest`                       | `number`              | Numeric fingerprint for this lookup's resolved discovery within a fixed project configuration        |
| `error`                        | `string \| undefined` | Error message when a `marko.json` or tag library configuration fails to load                         |
| `forceAPI`                     | `"tags" \| undefined` | Component API enforced by the translator or directory                                                |
| `fallbackAPI`                  | `"tags" \| "class"`   | Default component API when template syntax is ambiguous                                              |
| `dependencies`                 | `Dependencies`        | Opaque record of reads made by this lookup, visited with [`forEachDependency()`](#foreachdependency) |

`importFor()` resolves the tag in the lookup’s directory and returns the runtime import relative to the file emitting it. The file path `from` resolves from `project.root` and can be in a different directory. Pass `"type"` as the third argument to prefer `tag.types` when present.

```js
import { Project } from "@marko/compiler/project";

const project = new Project();
const lookup = project.lookup("src/pages");

if (lookup.error) {
  console.error(lookup.error);
}

const picker = lookup.get("currency-picker");
const runtimeImport = lookup.importFor("src/pages/billing.marko", "currency-picker");
```

### Tag Records

Each `Tag` returned by `lookup.tags` or `lookup.get(name)` is a read-only record.

| Property         | Type                                            | Details                                                                             |
| :--------------- | :---------------------------------------------- | :---------------------------------------------------------------------------------- |
| `name`           | `string`                                        | Tag name                                                                            |
| `filePath`       | `string`                                        | Path to the file declaring the tag                                                  |
| `taglibId`       | `string`                                        | Identifier of the owning tag library                                                |
| `packageName`    | `string \| undefined`                           | Package name when discovered from an installed package                              |
| `template`       | `string \| undefined`                           | Absolute path to the `.marko` template file                                         |
| `types`          | `string \| undefined`                           | Absolute path to a `.d.marko` or `.d.ts` type definition file                       |
| `native`         | `boolean`                                       | `true` for native HTML, SVG, and MathML elements                                    |
| `hasHooks`       | `boolean`                                       | `true` when compiler hooks compile the tag, which importing its file directly skips |
| `parseOptions`   | `object \| undefined`                           | Parser flags (`text`, `statement`, `openTagOnly`, `rawOpenTag`)                     |

### Supporting Files

`matchSupportingFiles(filename, entries, kinds, api)` matches adjacent [supporting files](./custom-tag.md#supporting-files) against an existing directory listing without additional filesystem calls.

| Parameter  | Type                | Details                                             |
| :--------- | :------------------ | :-------------------------------------------------- |
| `filename` | `string`            | Template filename or path                           |
| `entries`  | `readonly string[]` | Directory entry names from the template's folder    |
| `kinds`    | `readonly K[]`      | Supporting file kinds to match, such as `["style"]` |
| `api`      | `"tags" \| "class"` | Template API (`"tags"` for Marko 6)                 |

Returns an object mapping each matched kind to its filename. For `index.marko`, both prefixed names (`index.style.css`) and bare names (`style.css`) match.

```js
import { matchSupportingFiles } from "@marko/compiler/project";

const matched = matchSupportingFiles(
  "src/tags/plan-toggle/index.marko",
  ["index.marko", "style.css", "notes.md"],
  ["style"],
  "tags",
);
// { style: "style.css" }
```

## API Detection

Tools that already parse templates can determine a template's component API by combining its directory lookup with host-supplied syntax inspection (shown below as `detectSyntax(parsed)` pseudocode).

```js
const lookup = project.lookup("src/routes");
// `detectSyntax(parsed)` is host pseudocode inspecting the parsed template for API-specific syntax.
const api = lookup.forceAPI ?? detectSyntax(parsed) ?? lookup.fallbackAPI;
```

In Marko 6 projects using `@marko/runtime-tags/translator`, `forceAPI` and `fallbackAPI` are both `"tags"`. In multi-version projects using [Marko 5 interoperability](../guide/marko-5-interop.md), `forceAPI` is `"tags"` inside discovered `tags/` trees and `undefined` elsewhere, while `fallbackAPI` supplies the directory's default when template syntax is ambiguous.

Neither property reads or parses template source files. The compiler still checks for conflicting syntax when the directory requires the Tags API.

## Tree Fingerprinting

`lookup.digest` produces a numeric fingerprint of resolved tag discovery within a fixed project configuration. It stays stable when the project directory moves as a unit and ignores unrelated edits such as template body changes.

When scanning a workspace tree, start at `project.root` and look up directories containing any entry listed in `project.discoveryNames`. All other directories inherit their parent directory's lookup. To fingerprint multiple folders together, pair each directory path relative to `project.root` with its `lookup.digest` in a stable sorted order.

```js
import fs from "node:fs";
import path from "node:path";
import { Project } from "@marko/compiler/project";

const project = new Project();
const names = new Set(project.discoveryNames);
const ignoredDirs = new Set(["node_modules", ".git"]);
const fingerprints = [];

function walk(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  if (dir === project.root || entries.some((entry) => names.has(entry.name))) {
    const rel =
      path.relative(project.root, dir).replaceAll(path.sep, "/") || ".";
    fingerprints.push([rel, project.lookup(dir).digest]);
  }
  for (const entry of entries) {
    if (entry.isDirectory() && !ignoredDirs.has(entry.name)) {
      walk(path.join(dir, entry.name));
    }
  }
}

walk(project.root);
fingerprints.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
```

A persistent cache should also include the target directory, tool version, inline `taglibs` configuration, and any directly provided `Translator` module in its cache key.

## Watching Changes

### `forEachDependency()`

Visits every filesystem read recorded on a `Lookup` or [`CompileResult`](./compiler.md#compile-result), including transitively loaded templates even on cache hits.

```js
forEachDependency(
  dependencies,
  (filePath, kind) => {
    // Register watch targets for files, missing paths, and directories.
  },
  seen,
);
```

| Parameter      | Type                                                               | Details                                                                      |
| :------------- | :----------------------------------------------------------------- | :--------------------------------------------------------------------------- |
| `dependencies` | `Dependencies`                                                     | Opaque dependency object from a `Lookup`, `CompileResult`, or `CompileError` |
| `visit`        | `(path: string, kind: "file" \| "missing" \| "directory") => void` | Callback invoked for each recorded dependency                                |
| `seen`         | `WeakSet<Dependencies>`                                            | Optional shared set so common ancestor layers are visited once across calls  |

Each visited `kind` specifies how a watcher monitors `path`.

| Kind          | Meaning                                                                              |
| :------------ | :----------------------------------------------------------------------------------- |
| `"file"`      | Existing file read during discovery or compilation                                   |
| `"missing"`   | Path checked and absent, where creating the file alters discovery or compilation     |
| `"directory"` | Directory listed for tags or supporting files, where added or removed entries matter |

A single path may appear across multiple templates. Share one `WeakSet` across calls to `forEachDependency()` when walking several lookups or compiles to visit common ancestors once.

### `invalidate()`

Reports filesystem additions, edits, removals, or directory renames to the project and returns a `Promise<string[]>` listing the affected template paths.

| Parameter | Type                         | Details                                                           |
| :-------- | :--------------------------- | :---------------------------------------------------------------- |
| `paths`   | `string \| Iterable<string>` | One or more changed paths, absolute or relative to `project.root` |

`invalidate()` takes effect synchronously for the project and every attached [`Compiler`](./compiler.md) before the returned promise settles. Report each change once per `Project` and share the returned template list across consumers. Call `project.lookup(dir)` again after invalidation to read updated discovery state.

For symlinked workspace packages, report changes using the real paths reported by `forEachDependency()`.

```js
import { Project, forEachDependency } from "@marko/compiler/project";

const project = new Project();
const seen = new WeakSet();
const watched = new Map();

const lookup = project.lookup("src/routes");
void lookup.digest;
forEachDependency(
  lookup.dependencies,
  (filePath, kind) => {
    watched.set(filePath, kind);
  },
  seen,
);

async function onFilesChanged(changedPaths) {
  const affectedTemplates = await project.invalidate(changedPaths);
  const nextLookup = project.lookup("src/routes");
  return { affectedTemplates, digest: nextLookup.digest };
}
```

### `revalidate()`

Checks all tracked files, missing paths, and directories through `fileSystem` when no file watcher is running, along with the lockfiles and package manager state that an [install](#installs) writes, returning a `Promise<string[]>` of affected template paths. Like `invalidate()`, changes take effect synchronously before the returned promise settles.

```js
import { Project } from "@marko/compiler/project";

const project = new Project();
let lookup = project.lookup("src/routes");
void lookup.digest;

async function refreshFromDisk() {
  const affectedTemplates = await project.revalidate();
  lookup = project.lookup("src/routes");
  return { affectedTemplates, digest: lookup.digest };
}
```

## Installed Packages

`Project` tracks workspace files and linked packages outside `node_modules` while skipping per-file watches inside `node_modules`. An install is reported as a single change instead, after which every lookup and compiled template analysis is read again across the project and each attached [`Compiler`](./compiler.md).

### Installs

Passing a lockfile, a package manager state file, or any path inside an installed package to [`invalidate()`](#invalidate) reports an install, and the returned list holds every template compiled so far. Paths in a tool's own directory under `node_modules`, such as `node_modules/.cache`, are treated as ordinary files.

[`revalidate()`](#revalidate) detects an install on its own by comparing the paths from [`getInstallStatePaths()`](#getinstallstatepaths) with their state when the project was created or last installed.

```js
import { Project } from "@marko/compiler/project";

const project = new Project();

// With a file watcher that covers the lockfile.
async function onLockfileChanged(lockfilePath) {
  return project.invalidate(lockfilePath);
}

// Between builds, with no watcher running.
async function beforeBuild() {
  return project.revalidate();
}
```

When switching to a different translator, construct a new `Project`.

### `immutablePackages`

By default, `lookup.digest` scans tag directories inside installed packages. Setting `immutablePackages: true` on `new Project()` fingerprints versioned packages in `node_modules` by package version, installation path, and taglib configuration, skipping directory listings inside those packages. Project tags, unversioned packages, and linked packages outside `node_modules` continue to be scanned.

Enable `immutablePackages: true` only when the host's cache key already tracks installed tag changes, since a patch that adds a tag without changing the package version leaves `lookup.digest` unchanged.

### `getInstallStatePaths()`

Returns an array of candidate lockfile and package manager state paths (covering pnpm, npm, Yarn, and Bun) from `root` upward to the repository root (`.git`) or user home directory, without reading file contents.

| Parameter | Type     | Details                                   |
| :-------- | :------- | :---------------------------------------- |
| `root`    | `string` | Project directory to start searching from |

Returned paths include files that may be absent on disk. Persistent hosts hash the contents of existing files, watch missing paths for creation, include any patch inputs outside the lockfile in their cache key, and pass a changed path to `project.invalidate()`.

```js
import crypto from "node:crypto";
import fs from "node:fs";
import { Project, getInstallStatePaths } from "@marko/compiler/project";

const project = new Project({ immutablePackages: true });

function hashInstallState() {
  const hash = crypto.createHash("sha256");
  for (const filePath of getInstallStatePaths(project.root)) {
    if (fs.existsSync(filePath)) {
      hash.update(filePath);
      hash.update(fs.readFileSync(filePath));
    }
  }
  return hash.digest("hex");
}

async function onInstallChanged(changedPath) {
  await project.invalidate(changedPath);
  return hashInstallState();
}
```
