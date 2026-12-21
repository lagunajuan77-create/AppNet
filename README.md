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

### Comprobaciones

```powershell
npm run lint
npm run typecheck
npm run build
```

Documentación: [arquitectura](docs/arquitectura.md) y [plan de trabajo](docs/plan-de-trabajo.md).
