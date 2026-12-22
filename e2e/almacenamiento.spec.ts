import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { expect, test } from "@playwright/test";

// "server-only" solo existe dentro de Next; aquí se sustituye por un módulo vacío.
const script = `
  import { registerHooks } from "node:module";
  registerHooks({
    resolve: (name, context, next) =>
      name === "server-only"
        ? { url: "data:text/javascript,", shortCircuit: true }
        : next(name, context),
  });
  const { createLocalStorage } = await import(
    "./src/server/integrations/storage/local.ts"
  );
  const accepts = (folder) => {
    try {
      createLocalStorage(folder);
      return true;
    } catch (error) {
      if (!error.message.includes("carpeta pública")) throw error;
      return false;
    }
  };
  const folders = JSON.parse(process.argv[1]);
  console.log(JSON.stringify(folders.filter(accepts)));
`;

/** Devuelve las carpetas que acepta el almacenamiento real, sin crearlas. */
async function acceptedFolders(folders: string[]): Promise<string[]> {
  const { stdout } = await promisify(execFile)(process.execPath, [
    "--input-type=module",
    "--eval",
    script,
    JSON.stringify(folders),
  ]);
  return JSON.parse(stdout);
}

test("no guarda logos dentro de la carpeta pública", async () => {
  const inside = ["public", "public/logos", "./otra/../public/logos"];
  // En Windows, PUBLIC y public son la misma carpeta.
  if (process.platform === "win32") {
    inside.push(
      "PUBLIC",
      "PUBLIC/logos",
      "Public\\logos",
      `${process.cwd().toUpperCase()}\\public\\logos`,
    );
  }
  expect(await acceptedFolders(inside)).toEqual([]);
});

test("acepta carpetas privadas, incluida la predeterminada", async () => {
  const outside = [
    "../archivos-privados",
    "public-privado",
    "..privado",
    "../public",
  ];
  expect(await acceptedFolders(outside)).toEqual(outside);
});
