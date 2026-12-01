import markoModules from "@marko/compiler/modules";
import { resolveSync, type ResolveOptions } from "resolve-sync";

import { rootDir, type FileSystem } from "./fs";

let currentFS: FileSystem | undefined;

export function setResolveFileSystem(fs: FileSystem) {
  currentFS = fs;
}

const resolveFS: ResolveOptions["fs"] = {
  isFile(file: string) {
    return !!currentFS && file in currentFS.files;
  },
  readPkg(file: string) {
    return JSON.parse(currentFS!.files[file] || "");
  },
};

function tryResolve(id: string, from = rootDir) {
  if (!currentFS) return undefined;
  // `resolveSync` only understands relative and bare specifiers, so an absolute
  // path -- which is what the taglib records for a discovered tag -- has to be
  // looked up directly or it never resolves.
  if (id.startsWith("/")) {
    return id in currentFS.files ? id : undefined;
  }
  try {
    const resolved = resolveSync(id, {
      from: `${from.endsWith("/") ? from : `${from}/`}_`,
      silent: true,
      fs: resolveFS,
    });
    return typeof resolved === "string" ? resolved : undefined;
  } catch {
    return undefined;
  }
}

markoModules.cwd = rootDir;
markoModules.root = rootDir;
markoModules.tryResolve = tryResolve;
markoModules.resolve = (id, from) => {
  const resolved = tryResolve(id, from);
  if (!resolved) {
    throw new Error(`Cannot resolve module "${id}"`);
  }
  return resolved;
};
markoModules.require = (id) => {
  throw new Error(
    `Loading taglib JS modules is not supported in the playground: "${id}"`,
  );
};

markoModules.readPackage = (dir, fileSystem) => {
  const file = `${dir === "/" ? "" : dir}/package.json`;
  let pkg;
  try {
    pkg = JSON.parse(fileSystem.readFileSync(file, "utf8"));
  } catch {
    return null;
  }

  if (
    pkg &&
    (pkg.name ||
      pkg.version ||
      pkg.dependencies ||
      pkg.devDependencies ||
      pkg.peerDependencies)
  ) {
    pkg.__dirname = dir;
    return pkg;
  }

  return null;
};
