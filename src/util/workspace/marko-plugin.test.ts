import { describe, expect, it } from "vitest";
import { Compiler } from "@marko/compiler/core";
import * as translator from "marko/translator";
import runtimeFiles from "virtual:marko-runtime-files";

import type { Workspace } from "../workspace";
import { cssPlugin } from "./css-plugin";
import { markoPlugin, resolveRuntimeModule } from "./marko-plugin";
import { FileSystem, resolveRelative, rootDir } from "./fs";

describe("marko runtime files", () => {
  it("captures the runtime entries", () => {
    for (const entry of [
      "marko/dom",
      "marko/html",
      "marko/debug/dom",
      "marko/debug/html",
    ]) {
      const resolved = resolveRuntimeModule(entry);
      expect(resolved, entry).toBeDefined();
      expect(runtimeFiles[resolved!]).toBeTypeOf("string");
    }
  });

  it("resolves every relative and bare import within the captured files", () => {
    for (const id in runtimeFiles) {
      for (const [, ...specs] of runtimeFiles[id].matchAll(
        /\bfrom\s*"([^"]+)"|\bimport\s*"([^"]+)"|\bimport\("([^"]+)"\)/g,
      )) {
        const spec = specs.find(Boolean);
        if (!(spec && /^\.\.?\/|^marko\//.test(spec))) continue;
        expect(
          resolveRuntimeModule(spec, id),
          `${spec} from ${id}`,
        ).toBeDefined();
      }
    }
  });

  it("leaves out the patch entries", () => {
    expect(Object.keys(runtimeFiles).filter((id) => /patch/.test(id))).toEqual(
      [],
    );
  });

  it("resolves translator feature imports", () => {
    expect(resolveRuntimeModule("marko/dom/controllable-input.feat")).toBe(
      "marko/dom/controllable-input.feat.mjs",
    );
    expect(resolveRuntimeModule("marko/debug/dom/catch.feat")).toBe(
      "marko/debug/dom/catch.feat.mjs",
    );
  });
});

describe("marko compiler", () => {
  it("discovers tags from an installed component library", async () => {
    const fs = new FileSystem({
      [`${rootDir}marko.json`]: JSON.stringify({ "tags-dir": "." }),
      [`${rootDir}package.json`]: JSON.stringify({
        dependencies: { "ui-lib": "1.0.0" },
      }),
      [`${rootDir}index.marko`]: "<ui-badge/>",
      [`${rootDir}node_modules/ui-lib/package.json`]: JSON.stringify({
        name: "ui-lib",
        version: "1.0.0",
      }),
      [`${rootDir}node_modules/ui-lib/marko.json`]: JSON.stringify({
        "tags-dir": "./tags",
      }),
      [`${rootDir}node_modules/ui-lib/tags/ui-badge/index.marko`]:
        "<span>badge</span>",
    });
    const compiler = new Compiler({
      root: rootDir,
      translator,
      fileSystem: fs,
    });
    const { code } = await compiler.compile(`${rootDir}index.marko`);
    expect(code).toContain("badge");
  });

  it("loads a generated style from the browser build's in-memory result", async () => {
    const page = `${rootDir}page.marko`;
    const fs = new FileSystem({
      [page]: "<style>\n  p { color: teal }\n</style>\n<p/>",
    });
    const ws = { fs, optimize: false } as Workspace;
    const plugin = markoPlugin({ ws, browser: true });
    const start = plugin.buildStart as () => Promise<void>;
    const load = plugin.load as { handler(id: string): { code: string } };
    await start();
    const id = page + "?marko-virtual=.css";
    expect(load.handler(id + "&v=1").code).toContain("teal");
    expect(ws.markoCompiled?.dom?.[page].code).toContain("marko-virtual=.css");
  });

  it.each([true, false])(
    "transforms generated CSS with extra query parameters (browser %s)",
    async (browser) => {
      const plugin = cssPlugin({ browser });
      const transform = plugin.transform as (
        code: string,
        id: string,
      ) => Promise<unknown>;
      const context = { getCombinedSourcemap: () => ({}) };
      const css = '@import "./other.css"; p { color: teal }';
      const id = `${rootDir}page.marko?marko-virtual=.css`;
      const result = await transform.call(context, css, id + "&v=1");
      expect(result).toMatchObject({ code: 'import "./other.css";\n' });
      expect(result).toEqual(await transform.call(context, css, id));
    },
  );

  it("extracts a style block where its template imports it", async () => {
    const page = `${rootDir}page.marko`;
    const compiler = new Compiler({
      root: rootDir,
      translator,
      sourceMaps: true,
      fileSystem: new FileSystem({
        [page]: "<style>\n  .note { color: teal }\n</style>\n<p.note/>\n",
      }),
    });
    const { code, files } = await compiler.compile(page, { output: "dom" });
    expect(files).toHaveLength(1);
    const [css] = files;
    // Imported as the template with a query, which resolves to the file's id.
    const request = "./page.marko?marko-virtual=.css";
    expect(code).toContain(`import "${request}"`);
    expect(resolveRelative(page, request)).toBe(css.id);
    expect(css.code).toContain("teal");
    expect(css.map).toBeTruthy();
  });
});

describe("resolveRelative", () => {
  it("joins a request to its importer's directory", () => {
    expect(resolveRelative(`${rootDir}page.marko`, "./page.marko.css")).toBe(
      `${rootDir}page.marko.css`,
    );
    expect(resolveRelative(`${rootDir}tags/a/index.marko`, "../b.js")).toBe(
      `${rootDir}tags/b.js`,
    );
    expect(resolveRelative("marko/debug/dom.mjs", "../dom-x.mjs")).toBe(
      "marko/dom-x.mjs",
    );
  });
});
