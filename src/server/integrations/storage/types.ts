/** Cualquier almacenamiento (carpeta local o nube) debe cumplir esto. */
export interface FileStorage {
  save(key: string, content: Uint8Array): Promise<void>;
  /** Devuelve `null` si el archivo no existe. */
  read(key: string): Promise<Uint8Array<ArrayBuffer> | null>;
  remove(key: string): Promise<void>;
}
