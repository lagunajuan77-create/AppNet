import "server-only";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { FileStorage } from "./types";

const KEY_PATTERN = /^[a-z0-9-]+(\/[a-z0-9-]+)*\.[a-z]+$/;

/** `path.relative` ya ignora las mayúsculas en Windows, igual que el disco. */
function isInside(parent: string, folder: string) {
  const relative = path.relative(parent, folder);
  return (
    relative !== ".." &&
    !relative.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(relative)
  );
}

export function createLocalStorage(folder: string): FileStorage {
  const root = path.resolve(/* turbopackIgnore: true */ process.cwd(), folder);
  const publicFolder = path.join(process.cwd(), "public");
  if (isInside(publicFolder, root)) {
    throw new Error("LOCAL_STORAGE_DIR no puede estar en la carpeta pública");
  }

  function resolveKey(key: string) {
    if (!KEY_PATTERN.test(key)) throw new Error("Clave de archivo no válida");
    return path.join(root, key);
  }

  return {
    async save(key, content) {
      const file = resolveKey(key);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, content, { flag: "wx" });
    },
    async read(key) {
      try {
        return new Uint8Array(await readFile(resolveKey(key)));
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
        throw error;
      }
    },
    async remove(key) {
      await rm(resolveKey(key), { force: true });
    },
  };
}
