# Adapters

Adapters change the development, build, and preview process to fit different deployment platforms and runtimes. Application code stays written in [web standard APIs](./runtime.md#context). By swapping the adapter, the same routes can be served by a Node process, deployed to an edge platform, or rendered to static files.

## Choosing an Adapter

[Marko Run's Vite plugin](./vite-plugin.md) resolves the adapter in this order:

1. The `adapter` specified in the plugin options
2. The first dependency in `package.json` whose name starts with `@marko/run-adapter` or contains `marko-run-adapter`
3. The default Node-based adapter that ships with `@marko/run`

For most applications, installing an adapter package is all that is needed. To configure an adapter (or choose between several installed ones), pass it to the plugin explicitly:

```ts
import { defineConfig } from "vite";
import marko from "@marko/run/vite";
import netlify from "@marko/run-adapter-netlify"; // Import the adapter

export default defineConfig({
  plugins: [
    marko({
      adapter: netlify({ edge: true }), // Configure and apply the adapter
    }),
  ],
});
```

## Node

[`@marko/run-adapter-node`](https://github.com/marko-js/run/tree/main/packages/adapters/node) previews and deploys apps on Connect-style servers such as Express.

```sh
npm install @marko/run-adapter-node
```

The adapter's middleware mounts an application's routes in an existing server. It converts Connect-style requests into [WHATWG requests](https://developer.mozilla.org/en-US/docs/Web/API/Request) and writes [WHATWG responses](https://developer.mozilla.org/en-US/docs/Web/API/Response) back. In development it also serves the application's browser files and applies route edits without restarting the server.

The **router middleware** fully handles requests that match a route:

```ts
import path from "node:path";
import express from "express";
import { routerMiddleware } from "@marko/run-adapter-node/middleware";

express()
  .use(express.static(path.join(import.meta.dirname, "public")))
  .use(routerMiddleware()) // register the router middleware
  .listen(process.env.PORT);
```

The path of this file is passed to each [CLI command](./cli.md#server-entry):

```sh
npm exec marko-run dev src/index.ts
npm exec marko-run build src/index.ts
npm exec marko-run preview src/index.ts
```

`dev` and `preview` set the `PORT` env variable to the port the server should listen on. The build writes the server to `dist` and the browser files to `dist/public`, which the static middleware above serves in production.

The **match middleware** instead attaches the matched route to `req.route`, and the **invoke middleware** runs that route to create the response. This is useful when other middleware needs to run between the two steps:

```ts
import path from "node:path";
import express from "express";
import {
  invokeMiddleware,
  matchMiddleware,
} from "@marko/run-adapter-node/middleware";

express()
  .use(express.static(path.join(import.meta.dirname, "public")))
  .use(matchMiddleware()) // register the match middleware
  .use((req, res, next) => {
    if (req.route) {
      // `req.route.config` contains the route's metadata
    }
    next();
  })
  .use(invokeMiddleware()) // finally invoke the matched route
  .listen(process.env.PORT);
```

The router and invoke middleware both accept a `createPlatform` option. It is called with the default [`platform`](./runtime.md#context), which holds the Node.js `request` and `response`, and returns the one that routes receive:

```ts
routerMiddleware({
  createPlatform: (platform) => ({ ...platform, db }),
});
```

## Static

[`@marko/run-adapter-static`](https://github.com/marko-js/run/tree/main/packages/adapters/static) builds the application into static files that can be served from any file server or CDN.

```sh
npm install @marko/run-adapter-static
```

At build time, the adapter renders every statically known route and crawls relative anchor links in the rendered pages to discover more. The `urls` option provides additional entry points beyond those discovered automatically:

```ts
import { defineConfig } from "vite";
import marko from "@marko/run/vite";
import staticAdapter from "@marko/run-adapter-static";

export default defineConfig({
  plugins: [
    marko({
      adapter: staticAdapter({
        urls: ["/products/lamp", "/products/chair"],
      }),
    }),
  ],
});
```

> [!NOTE]
> The `urls` option can also be an async function that receives the discovered routes and returns URL strings.

Each crawled page is written to an HTML file named after its path. The [`trailingSlashes`](./vite-plugin.md#trailingslashes) option, `RedirectWithout` by default, decides which file answers each form of a path. For a page at `/about`:

| Value             | Path without trailing slash                              | Path with trailing slash                                                    |
| ----------------- | -------------------------------------------------------- | --------------------------------------------------------------------------- |
| `RedirectWithout` | `about.html`                                             | `about/index.html`, redirecting to `/about`, when a page links to `/about/` |
| `RedirectWith`    | `about.html`, redirecting to `/about/`                   | `about/index.html`                                                          |
| `RewriteWithout`  | `about.html`                                             | `about.html`, when the host serves it for `/about/`                         |
| `RewriteWith`     | `about/index.html`, when the host serves it for `/about` | `about/index.html`                                                          |

File servers resolve `/about/` to `about/index.html`, but not every host resolves `/about` to `about.html`, so `RedirectWith` or `RewriteWith` suits hosts that do not.

## Netlify

[`@marko/run-adapter-netlify`](https://github.com/marko-js/run/tree/main/packages/adapters/netlify) deploys apps to Netlify Functions or Edge Functions.

```sh
npm install @marko/run-adapter-netlify
```

Netlify applications require a [`netlify.toml`](https://docs.netlify.com/configure-builds/file-based-configuration/) configuration. This example is a starting point for apps deployed to Netlify Functions:

```toml
[build]
  command = "marko-run build"
  publish = "dist/public"
  functions = "dist"
```

To build for [Edge Functions](https://docs.netlify.com/edge-functions/overview/) instead, configure the adapter with `edge: true`:

```ts
import { defineConfig } from "vite";
import marko from "@marko/run/vite";
import netlifyAdapter from "@marko/run-adapter-netlify";

export default defineConfig({
  plugins: [
    marko({
      adapter: netlifyAdapter({ edge: true }),
    }),
  ],
});
```

and specify the `edge_functions` directory in `netlify.toml` instead of `functions`:

```toml
[build]
  command = "marko-run build"
  publish = "dist/public"
  edge_functions = "dist"
```

## Custom Adapters

An adapter is an object implementing the `Adapter` interface from `@marko/run/vite`, with hooks into the dev server, build, and preview lifecycle. The [official adapters](https://github.com/marko-js/run/tree/main/packages/adapters) serve as reference implementations.

## Next Steps

- [Vite Plugin](./vite-plugin.md)
- [Runtime](./runtime.md#embedding)
- [CLI](./cli.md)
