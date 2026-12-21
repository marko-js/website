// Not `/`: resolve-sync never probes the filesystem root's node_modules.
export const rootDir = "/app/";

export class FileSystem {
  constructor(public files: Record<string, string>) {}
  statSync(entry: string) {
    if (!(entry in this.files)) {
      const dir = toDirname(entry);
      for (const file in this.files) {
        if (file.startsWith(dir)) {
          return new Stat(false);
        }
      }

      throw new Error();
    }
    return new Stat(true);
  }
  readFileSync(file: string) {
    if (!(file in this.files)) throw new Error();
    return this.files[file];
  }
  readdirSync(dirname: string) {
    const dir = toDirname(dirname);
    const entries = new Set<string>();
    for (const file in this.files) {
      if (file.startsWith(dir)) {
        const rel = file.slice(dir.length);
        const sep = rel.indexOf("/");
        entries.add(sep === -1 ? rel : rel.slice(0, sep));
      }
    }

    return [...entries];
  }
}

/** `request` joined to the directory of the file `from`, as a bundler resolves it. */
export function resolveRelative(from: string, request: string) {
  const parts = from.split("/");
  parts.pop();
  for (const part of request.split("/")) {
    if (part === "..") parts.pop();
    else if (part && part !== ".") parts.push(part);
  }
  return parts.join("/");
}

class Stat {
  #isFile: boolean;
  mtimeMs = 1;
  ctimeMs = 1;
  constructor(isFile: boolean) {
    this.#isFile = isFile;
  }

  isFile() {
    return this.#isFile;
  }
  isDirectory() {
    return !this.#isFile;
  }
}

function toDirname(filePath: string) {
  return filePath.endsWith("/") ? filePath : filePath + "/";
}
