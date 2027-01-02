# Tooling Integrations

In addition to Marko itself, the core team maintains a variety of integrations and other tooling for the language.

## Editor Tooling

[Marko VSCode](https://marketplace.visualstudio.com/items?itemName=Marko-JS.marko-vscode) includes _all_ Marko editor tooling, and offers to install the [TypeScript 7 extension](https://marketplace.visualstudio.com/items?itemName=TypeScriptTeam.native-preview) that type checks templates.

The [Language Server](https://github.com/marko-js/language-server) provides IntelliSense, formatting, and accessibility hints for Marko files in any editor that supports the Language Server Protocol. Type checking comes from [TypeScript's own language server](https://github.com/marko-js/language-server/tree/main/packages/language-tools#editors), running alongside it.

> [!TIP]
> For more information about type checking in Marko, check out [the TypeScript reference](../reference/typescript.md).

If [Prettier](https://prettier.io/) is installed, the official plugin will also provide code formatting out of the box through [`prettier-plugin-marko`](https://github.com/marko-js/prettier).

## Bundlers

The official recommendation for using Marko in a project is [Marko Run](../marko-run/getting-started.md), which uses [Vite](https://github.com/marko-js/vite) and requires no configuration.

For projects that _aren't_ using Marko Run, the following options are available.

- [Vite](https://github.com/marko-js/vite)
- [Webpack](https://github.com/marko-js/webpack)
- [Rollup](https://github.com/marko-js/rollup)
- [Lasso](https://github.com/lasso-js/lasso-marko)

Custom build tools and plugins can integrate directly through the [Compiler API](../reference/compiler.md).

## Testing

[`@marko/vitest`](https://github.com/marko-js/vitest-browser-marko) is the recommended way to test templates in projects that use [Vite](https://github.com/marko-js/vite), including [Marko Run](../marko-run/getting-started.md). It mounts a template in a real browser through [Vitest Browser Mode](https://vitest.dev/guide/browser/), where [locators](https://vitest.dev/api/browser/locators) find elements and interact with them as a user would.

```ts
import { render } from "@marko/vitest";
import { expect, test } from "vitest";

import QuantityPicker from "./quantity-picker.marko";

test("adds an item", async () => {
  const screen = await render(QuantityPicker, { quantity: 1 });

  await screen.getByRole("button", { name: "Add one" }).click();

  await expect.element(screen.getByRole("spinbutton")).toHaveValue(2);
});
```

Server output is tested in Node with `render` from `@marko/vitest/server`, which returns the rendered HTML as both a string and a parsed DOM element.

The [`@marko/vitest` documentation](https://github.com/marko-js/vitest-browser-marko#readme) covers installation and configuration. The `app` and `library` [examples](https://github.com/marko-js/examples) include a complete setup.

Other test runners, such as [Jest](https://jestjs.io/) and [Mocha](https://mochajs.org/), are supported through [`@marko/testing-library`](https://github.com/marko-js/testing-library).

## Development

[Storybook](https://storybook.js.org/) can be used to preview components using [`@storybook/marko`](https://github.com/marko-js/storybook).
