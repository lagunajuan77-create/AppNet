import "server-only";
import { createLocalStorage } from "./local";
import type { FileStorage } from "./types";

/** Único punto que hay que cambiar para usar almacenamiento en la nube. */
export function getStorage(): FileStorage {
  const folder = process.env.LOCAL_STORAGE_DIR;
  if (!folder) throw new Error("Falta LOCAL_STORAGE_DIR en .env");
  return createLocalStorage(folder);
}
