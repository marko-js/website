# Marko in December 2026

> [!TLDR]
>
> - Experimental persisted pages let links and forms update the page in place without losing client state
> - TypeScript 7 reads `.marko` files directly and checks markojs.com about 5x faster
> - A new `@marko/vitest` package tests components in a real browser
> - Vite, webpack, Rollup, and Jest plugins share a new compiler API and support Marko 6
> - Coming in 2027: optimistic updates, patch prefetching, and preval

Happy New Year! 🎉 Persisted pages missed Christmas by a week but made it out in the last hours of 2026. TypeScript 7 support, a Vitest package, and new major versions of most Marko integrations shipped with them, so the [Upgrade Notes](#upgrade-notes) are longer than usual.

## Persisted Pages

Apps built with plain links and forms can now keep the page alive between routes. With Marko Run's experimental [`patches`](../marko-run/vite-plugin.md#patches) option on, the server answers navigations with a patch for the current page instead of a new document ([marko#4881](https://github.com/marko-js/marko/pull/4881), [run#357](https://github.com/marko-js/run/pull/357), [vite#341](https://github.com/marko-js/vite/pull/341)).

```marko
/* src/routes/+layout.marko */
<let/expanded=false/>

<!doctype html>
<html lang="en">
  <body>
    <nav>
      <a href="/">Schedule</a>
      <a href="/shows">Shows</a>
    </nav>
    <main><${input.content}/></main>
    <aside>
      <button aria-expanded=String(expanded) onClick() { expanded = !expanded }>
        On air
      </button>
      <audio src="/live.mp3" controls hidden=!expanded/>
    </aside>
  </body>
</html>
```

```ts
/* vite.config.ts */
import { defineConfig } from "vite";
import marko from "@marko/run/vite";

export default defineConfig({
  plugins: [marko({ patches: true })],
});
```

Following a link replaces the content inside `<main>` while the audio keeps playing and the panel stays open. Back and Forward restore recent pages without resubmitting a form, and the static adapter writes each page's patch beside its HTML.

Navigating this way keeps the client state in everything both pages share, such as `<let>` values, text typed into fields, and open panels. It also downloads less: on markojs.com with `patches` on, a page's patch is a median 41% smaller than its HTML, both with Brotli. There is a small extra upfront cost in JavaScript, which later pages reuse.

Patches require the Tags API on every page, and the patch format may change in a minor release. [Patch Protocol](../explanation/patch-protocol.md) covers forms, caching, and the cookie and proxy rules to check first.

## TypeScript 7

TypeScript 7.1 is stable, and `@marko/language-tools` 4 lets it read `.marko` files directly ([language-server#682](https://github.com/marko-js/language-server/pull/682)). `tsc --runExternalCode` type checks templates alongside the rest of a project, and `.ts` files import them with their types. In VS Code, the TypeScript 7 extension provides hover, completion, and rename in templates. A project opts in from its `tsconfig.json`:

```json
{
  "include": ["src/**/*", ".marko-run/*"],
  "contentMappers": [
    { "package": "@marko/language-tools", "extensions": [".marko", ".module.css"] }
  ]
}
```

A full type check of markojs.com runs about 5x faster than with `mtc` 3.4 on TypeScript 6, using 60% less memory. Listing `.module.css` also types [CSS modules](../reference/typescript.md#css-modules). `mtc` remains for [building packages](../reference/typescript.md#building-packages) of tags and runs on TypeScript 7 or [tsrs](https://github.com/oxc-project/tsrs).

## Vitest

[`@marko/vitest`](https://github.com/marko-js/vitest-browser-marko) is a new package that renders templates in [Vitest Browser Mode](https://vitest.dev/guide/browser/), so tests click real buttons in a real browser. Assertions retry until the page updates, without timers or `waitFor`.

```ts
import { render } from "@marko/vitest";
import { expect, test } from "vitest";

import QuantityPicker from "./quantity-picker.marko";

test("stops at the stock limit", async () => {
  const screen = await render(QuantityPicker, { max: 2 });
  const add = screen.getByRole("button", { name: "Add one" });

  await add.click();

  await expect.element(screen.getByRole("status")).toHaveTextContent("2");
  await expect.element(add).toBeDisabled();
});
```

`@marko/vitest/server` renders templates to HTML in Node, and both entry points clean up generated IDs and resume data in snapshots. The package supports Marko 5 and 6 and renders Storybook stories. The [examples](https://github.com/marko-js/examples) already use it for tests ([examples#70](https://github.com/marko-js/examples/pull/70)).

## Shared Compiler

Marko's build tools now share a new compiler API that finds tags, tracks what each template depends on, and hands the generated files straight to the bundler ([marko#4848](https://github.com/marko-js/marko/pull/4848)). `@marko/vite` 7, `@marko/webpack` 11, `@marko/rollup` 5, and `@marko/jest` 7 all use it, bringing Marko 6 to webpack and Rollup ([vite#337](https://github.com/marko-js/vite/pull/337), [webpack#94](https://github.com/marko-js/webpack/pull/94), [rollup#39](https://github.com/marko-js/rollup/pull/39), [jest#29](https://github.com/marko-js/jest/pull/29)). Watch builds also pick up tags and style files as they are added.

Marko Run 0.12 builds server and browser together, so custom server entries and Vite environments work without extra config ([run#346](https://github.com/marko-js/run/pull/346)). Tool authors can use the same [project](../reference/compiler-project.md) and [compiler](../reference/compiler.md) APIs.

## Improvements

### Migration Errors

- Marko 5 syntax in a Marko 6 template reports an error naming the replacement, covering tags such as `<while>` and `<include>`, `$` scriptlets, `<for>` arguments, and `on-click("save")` ([marko#4856](https://github.com/marko-js/marko/pull/4856), [marko#4857](https://github.com/marko-js/marko/pull/4857), [marko#4858](https://github.com/marko-js/marko/pull/4858), [marko#4859](https://github.com/marko-js/marko/pull/4859)).
- Reading `input.renderBody`, which used to render nothing, now errors and points to `input.content` ([marko#4819](https://github.com/marko-js/marko/pull/4819)).
- Errors for Vue's `@click` and `:title` shorthands suggest `onClick` and `title` ([marko#4861](https://github.com/marko-js/marko/pull/4861)).

### Integrations

- Storybook 11 works with Marko, and its newer CSF Next format types each story from the component's `Input` ([storybook#17](https://github.com/marko-js/storybook/pull/17)).
- Storybook with webpack now supports Marko 6 ([storybook#12](https://github.com/marko-js/storybook/pull/12)).
- `@marko/fastify` 2 supports Marko 6 on Fastify 5 and 6 ([fastify#10](https://github.com/marko-js/fastify/pull/10)).

### Performance

- A keyed [`<for>`](../reference/core-tag.md#for) that highlights a selected row skips selection work when creating rows with nothing selected, and updates only the matching row on the first selection ([marko#4833](https://github.com/marko-js/marko/pull/4833)).
- Pages omit data used only by a hidden `<if>` or empty `<for>` that the browser can never open ([marko#4832](https://github.com/marko-js/marko/pull/4832)).
- Attaching click handlers to 10,000 new elements takes 38.5% less CPU time in an isolated Chromium benchmark ([marko#4830](https://github.com/marko-js/marko/pull/4830)).
- Looking up tags by name during builds takes about half as long in apps with large component libraries ([marko#4877](https://github.com/marko-js/marko/pull/4877)).

### Coding Agents

- The cheat sheet shipped with `marko` is under 9 KB, so agents read it all instead of skipping parts ([marko#4853](https://github.com/marko-js/marko/pull/4853)).
- [`playground.md`](https://markojs.com/playground.md) explains how to build a playground link by hand, so agents can share runnable Marko code ([website#330](https://github.com/marko-js/website/pull/330)).

## Fixes

### Values

- A nested `<for>` or callback reusing a variable name no longer reads the wrong variable ([marko#4868](https://github.com/marko-js/marko/pull/4868)).
- A `<const>` read inside a callback is computed once per update, even when the callback runs for every item in a list ([marko#4873](https://github.com/marko-js/marko/pull/4873)).
- Text no longer goes blank when a value is aliased, as in `<const/draft=title/>`, or when text combines a child tag's return value with that child's input ([marko#4866](https://github.com/marko-js/marko/pull/4866), [marko#4864](https://github.com/marko-js/marko/pull/4864), [marko#4867](https://github.com/marko-js/marko/pull/4867)).
- Rest variables such as `...rest` read the same values on the server and in the browser ([marko#4790](https://github.com/marko-js/marko/pull/4790), [marko#4870](https://github.com/marko-js/marko/pull/4870), [marko#4871](https://github.com/marko-js/marko/pull/4871)).

### Async Content

- An [`<await>`](../reference/core-tag.md#await) whose promise is replaced while pending renders once, with the latest value ([marko#4803](https://github.com/marko-js/marko/pull/4803)).
- A `@placeholder` no longer stays visible after a lazy tag is removed before loading or after a promise rejects inside a nested `<try>` ([marko#4809](https://github.com/marko-js/marko/pull/4809), [marko#4828](https://github.com/marko-js/marko/pull/4828)).

### Marko Run

- A page that throws before sending a response now returns a 500 instead of closing the connection, which could cause browsers to resubmit a form ([run#355](https://github.com/marko-js/run/pull/355)).
- The static adapter ignores query strings when following links, so `/users/1?tab=posts` writes `users/1.html` ([run#359](https://github.com/marko-js/run/pull/359)).
- The dev server no longer hangs when the root layout is restored or many routes change at once, as in a `git checkout` ([run#361](https://github.com/marko-js/run/pull/361)).

### Marko 5

- Two `<await>` tags rejecting on the same page no longer crash the server ([marko#4882](https://github.com/marko-js/marko/pull/4882)).
- Removing keyed content no longer destroys a live component beside it ([marko#4798](https://github.com/marko-js/marko/pull/4798)).

### In Brief

- Pages release the DOM nodes and data they resumed from, so removed content can be garbage collected ([marko#4837](https://github.com/marko-js/marko/pull/4837), [marko#4839](https://github.com/marko-js/marko/pull/4839)).
- Event handlers and dynamic attributes on `<html>` and `<body>` work on server-rendered pages ([marko#4792](https://github.com/marko-js/marko/pull/4792)).
- A radio group keeps the checked option when its default changes ([marko#4849](https://github.com/marko-js/marko/pull/4849)).
- CSS module class names stay the same across dev server restarts ([vite#335](https://github.com/marko-js/vite/pull/335)).
- Vitest's watch mode picks up edits to child tags ([vite#332](https://github.com/marko-js/vite/pull/332)).
- Types such as `Map<string, { a: number }>` parse on tag variables ([htmljs-parser#275](https://github.com/marko-js/htmljs-parser/pull/275)).

Full details for every change are in the release notes of each package on [GitHub](https://github.com/marko-js).

## Upgrade Notes

Most of the new major versions require Marko 5.44 or 6.6 and Node 22.12 (Node 22.15 for Marko Run).

### Vite

- `@marko/vite` 7 and Marko Run 0.12 require Vite 8.4.5.
- Remove the `linked` option, and run custom builds with `vite build --app`.
- Options that depended on `isSsrBuild` or `build.ssr` move to `environments.ssr` and `environments.client`.
- The Cloudflare adapter writes client files to `dist/public` instead of `dist/client`.
- The static adapter no longer renders query-string URLs such as `/posts?page=2`, so any page linked only from one must be listed in the adapter's `urls` option.

### TypeScript

- The new language tools require TypeScript 7.1.
- In `tsconfig.json`, replace `@marko/ts-plugin` with the [content mapper](#typescript-7) and add `.marko-run/*` to `include` for Marko Run apps.
- Projects using tools that do not support TypeScript 7 yet, such as `typescript-eslint`, can keep [an older TypeScript version beside it](https://github.com/marko-js/language-server/tree/main/packages/type-check#installation).
- `mtc` drops `--watch` and no longer sets options such as `skipLibCheck`.
- TypeScript 7 does not support Yarn Plug'n'Play, so projects using it require `nodeLinker: node-modules` for type checking.
- Editors using Open VSX stay on version 3 of the extension for now.

### Templates

- In a native tag's `style` object, camelCase keys never had an effect and now cause a compile error, so use kebab-case such as `"background-color"` instead of `backgroundColor` ([marko#4820](https://github.com/marko-js/marko/pull/4820)).
- A `marko-tag.json` whose `name` differs from its directory is an error, so rename the directory to match ([marko#4877](https://github.com/marko-js/marko/pull/4877)).

### Testing

- Server tests with `@marko/testing-library` 7 require `jsdom` installed in the project ([testing-library#47](https://github.com/marko-js/testing-library/pull/47)).

The [webpack](https://github.com/marko-js/webpack#upgrading-from-version-10), [Jest](https://github.com/marko-js/jest#readme), and [Storybook](https://github.com/marko-js/storybook#upgrading) READMEs list their own changes.

## Coming Soon

### Drafts and Actions

With persisted pages out, the optimistic update tags [previewed in November](november-2026.md#drafts-and-actions) are next. An `<action>` now exposes its pending state as a separate variable, and a `<draft>` restores what was typed if a request fails.

```marko no-format
<draft/note=input.draftNote/>
<action/[add, adding]() { note = "" }/>

<form method="post" onSubmit=add>
  <input name="note" value:=note>
  <button disabled=adding>${adding ? "Adding" : "Add note"}</button>
</form>
```

Submitting clears the field right away. If the request fails, the note comes back unless a newer one has been typed.

### Into 2027

Persisted pages come first in 2027. Feedback from real apps will decide when the option is no longer experimental, and patch prefetching before a click is planned for Marko Run ([run#347](https://github.com/marko-js/run/issues/347)). Drafts and actions follow, and [preval](october-2026.md#preval) (template code that runs at build time) is still on the way.

Thanks to everyone who built with Marko, filed an issue, or sent a pull request in 2026, and best wishes for the year ahead.

## Community

[briancarbone](https://github.com/briancarbone) tried persisted pages before the release and asked for prefetching, now on the list for 2027. [kuitos](https://github.com/kuitos) tracked down inline scripts running too early in `writable-dom`, and [IgorMinar](https://github.com/IgorMinar) noticed the fix had never reached npm. It is out in 1.0.7 ([writable-dom#19](https://github.com/marko-js/writable-dom/pull/19)). [andrewdowis](https://github.com/andrewdowis) and [caseycarroll](https://github.com/caseycarroll) reported issues that led to December's fixes for keyed-content removal ([marko#4798](https://github.com/marko-js/marko/pull/4798)) and type checking templates from `node_modules` ([language-server#667](https://github.com/marko-js/language-server/pull/667)).

## Further Reading

- [November 2026](november-2026.md)
