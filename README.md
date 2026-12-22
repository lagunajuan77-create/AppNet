# AppNet
Aplicacion de gestor de negocio creada apartir de IA

## Desarrollo local

Requiere Node.js 26 LTS.

```powershell
npm install
npm run dev
```

La aplicación se abre en <http://localhost:3000>. Sin base de datos también arranca, y la página indica que falta configurarla.

### Conectar PostgreSQL

1. Copia `.env.example` como `.env` y cambia la clave en las dos líneas.
2. Arranca PostgreSQL, instalado en el ordenador o con `docker compose up -d` (opcional).
3. Crea las tablas con `npm run db:migrate`.
4. Añade los datos de ejemplo con `npm run db:seed`.

### Cuentas y correos de prueba

1. Genera un secreto y ponlo en `BETTER_AUTH_SECRET`, dentro de `.env`:

   ```powershell
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

2. Añade también `BETTER_AUTH_URL=http://localhost:3000` y `EMAIL_PROVIDER=local`.

Con `EMAIL_PROVIDER=local` no se envía ningún correo: cada uno se guarda como una página en `correos-prueba/`. Ábrela en el navegador y pulsa el enlace.

Resend está preparado, pero sin probar. Cuando haya un dominio verificado, usa `EMAIL_PROVIDER=resend` y rellena `RESEND_API_KEY` y `EMAIL_FROM`.

### Logos

Los logos se guardan en una carpeta privada, fuera del proyecto y de Git. Indícala en `.env`:

```text
LOCAL_STORAGE_DIR=../archivos-privados
```

La base de datos guarda solo la clave de cada archivo. El almacenamiento en la nube se añadirá en `src/server/integrations/storage` al elegir alojamiento.

### Comprobaciones

```powershell
npm run lint
npm run typecheck
npm run build
npm run test:e2e
```

`test:e2e` recorre la aplicación con Microsoft Edge. Necesita PostgreSQL en marcha y usa una base aparte, `appnet_test`, que debe existir antes de que empiecen las pruebas:

- Si el usuario de `DATABASE_URL` puede crear bases de datos, no hay que hacer nada: el propio comando la crea la primera vez.
- Si no puede, créala antes con un usuario administrador de PostgreSQL. Cambia `appnet` si tu usuario de `DATABASE_URL` es otro:

  ```sql
  CREATE DATABASE appnet_test OWNER appnet;
  ```

Documentación: [arquitectura](docs/arquitectura.md) y [plan de trabajo](docs/plan-de-trabajo.md).
