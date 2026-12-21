import type { Plugin } from "@rollup/browser";
import {
  Compiler,
  type CompileResult,
  isVirtualFile,
  resolveVirtualFile,
  type VirtualFile,
} from "@marko/compiler/core";
import * as translator from "marko/translator";
import runtimeFiles from "virtual:marko-runtime-files";

import type { Workspace } from "../workspace";
import { resolveRelative, rootDir } from "./fs";

declare module "../workspace" {
  interface Workspace {
    markoCompiled?: {
      dom?: Record<string, Pick<CompileResult, "code" | "map">>;
      html?: Record<string, Pick<CompileResult, "code" | "map">>;
    };
  }
}

// One compiler per workspace: its server and browser builds share the analysis.
const compilers = new WeakMap<
  Workspace,
  { compiler: Compiler; templates: string[] }
>();

// Map a runtime import onto the captured dist files: a bare specifier like
// `marko/dom` or `marko/dom/controllable-input.feat` gets its `.mjs`
// appended, and a chunk import (`./dom-Cj4HQ7T_.mjs`) is joined against the
// importing runtime module's id.
export function resolveRuntimeModule(id: string, importer?: string) {
  if (id[0] === ".") {
    if (!(importer && importer in runtimeFiles)) return;
    id = resolveRelative(importer, id);
  } else if (!id.startsWith("marko/")) {
    return;
  }
  if (id in runtimeFiles) return id;
  const withExtension = `${id}.mjs`;
  if (withExtension in runtimeFiles) return withExtension;
}

function getCompiler(ws: Workspace) {
  let entry = compilers.get(ws);
  if (!entry) {
    const { fs } = ws;
    const templates = Object.keys(fs.files).filter(isMarkoFile);
    entry = {
      templates,
      compiler: new Compiler({
        root: rootDir,
        translator,
        optimize: ws.optimize && { knownTemplates: templates },
        sourceMaps: true,
        fileSystem: fs,
      }),
    };
    compilers.set(ws, entry);
  }
  return entry;
}

export interface MarkoPluginOptions {
  ws: Workspace;
  browser: boolean;
}
export function markoPlugin({ ws, browser }: MarkoPluginOptions): Plugin {
  const { fs } = ws;
  const { compiler, templates } = getCompiler(ws);
  const output = browser ? "dom" : "html";
  const compiled = ((ws.markoCompiled ??= {})[output] ??= {});
  // Each build has its own file set, even when the workspace builds the
  // server and browser in parallel with the same compiler.
  const files = new Map<string, VirtualFile>();
  async function compileFile(file: string, source: string, hydrate = false) {
    const {
      code,
      map,
      files: generated,
    } = await compiler.compile(
      file,
      hydrate ? { source, entry: "client" } : { source, output },
    );
    for (const part of generated) files.set(part.id, part);
    const result = { code, map };
    if (!hydrate) compiled[file] = result;
    return result;
  }

  return {
    name: "marko",
    async buildStart() {
      // Every template up front, so the playground shows each one's output.
      for (const file of templates) {
        if (!file.includes("/node_modules/")) {
          await compileFile(file, fs.files[file]);
        }
      }
    },
    resolveId(id, importer) {
      const tagName = importer && /^<([^>]+)>$/.exec(id)?.[1];
      if (tagName) {
        // The tag the importing template finds, by its template or renderer.
        const tag = compiler.project
          .lookup(resolveRelative(importer, "."))
          .get(tagName);
        return tag && (tag.template || tag.renderer);
      }
      return resolveRuntimeModule(id, importer);
    },
    load: {
      // Before the workspace's own load, which would serve the template for an
      // id it extracted a file under (`page.marko?marko-virtual=.css`).
      order: "pre",
      handler(id) {
        const virtual = resolveVirtualFile(id);
        if (virtual) {
          const file = files.get(virtual.id);
          if (!file) this.error(`Missing generated file ${id}`);
          return { code: file.code, map: file.map };
        }
        return runtimeFiles[id];
      },
    },
    async transform(code, id) {
      // A file the template extracted (its css), for the style plugins.
      if (isVirtualFile(id)) return;
      const suffix = /\?.*$/.exec(id)?.[0];
      if (suffix) id = id.slice(0, -suffix.length);

      if (isMarkoFile(id)) {
        if (suffix === "?hydrate") return compileFile(id, code, true);
        return compiled[id] || compileFile(id, code);
      }
    },
  };
}

function isMarkoFile(file: string) {
  return file.endsWith(".marko");
}
