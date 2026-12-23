# Arquitectura de la aplicación

**Estado:** propuesta inicial para construir la primera versión real.

## 1. Qué vamos a construir

Una aplicación web sencilla para que un negocio de limpieza pueda recibir solicitudes, aprobar citas, organizar su equipo, hablar con clientes y controlar materiales y compras. Cada negocio tendrá sus propios datos, su marca y la opción de trabajar en solitario o con un equipo.

El prototipo de `outputs/limpieza-app-prototipo.html` ayuda a decidir cómo se ve y se usa. La aplicación real necesita además cuentas, permisos, almacenamiento central y conexiones seguras con otros servicios.

## 2. Plano general

```mermaid
flowchart LR
  C[Cliente desde móvil u ordenador] --> WEB[Web: formulario de reserva]
  U[Dueño o equipo] --> APP[Panel de gestión]
  WEB --> API[Aplicación y API]
  APP --> API
  API --> MOD[Reservas · agenda · inventario · compras · marca · mensajes]
  MOD --> DB[(PostgreSQL)]
  MOD --> FILES[Almacenamiento de logos y archivos]
  MOD --> JOBS[Cola y procesador de recordatorios]
  JOBS --> WA[WhatsApp]
  MOD --> SUP[Distribuidoras]
  MOD --> PAY[Registro de pagos]
```

La primera versión será un **monolito modular**: una sola aplicación, dividida por áreas claras. Así cada pieza se puede mejorar sin empezar con varios servidores difíciles de coordinar.

## 3. Herramientas propuestas

| Pieza | Elección inicial | Para qué sirve |
|---|---|---|
| Aplicación | Next.js App Router + TypeScript | Pantallas del negocio, página del cliente y API en el mismo proyecto. |
| Entorno | Node.js 26 LTS | Ejecutar la aplicación con una versión de soporte largo. |
| Base de datos real | PostgreSQL | Guardar negocios, citas, clientes, compras y movimientos financieros. |
| Acceso a datos | Prisma ORM 7.10.1 | Definir tablas, crear cambios de base de datos y trabajar con tipos de TypeScript. |
| Cuentas y acceso | Better Auth | Crear cuenta, entrar, salir y recuperar la contraseña. Se añadirá en la etapa 1A. |
| Correos de la cuenta | Resend (propuesto) | Enviar los correos de verificación y de recuperación de contraseña en la etapa 1A. |
| Desarrollo local | PostgreSQL, instalado en el ordenador o con Docker Compose (opcional) | Usar en el ordenador la misma clase de base que usará la app. |
| Navegador | Playwright | Más adelante, recorrer automáticamente los pasos importantes de cliente y dueño. |
| Revisión manual | Postman y TablePlus | Ver peticiones de la API y consultar datos durante el desarrollo. |
| Cambios de código | Git, GitHub Desktop y GitHub | Guardar versiones y revisar cambios sin perder el trabajo anterior. |

**SQLite** quedará disponible para experimentos pequeños y el prototipo local. La base principal será PostgreSQL desde el inicio de la app real; así el modo equipo y el modo varios negocios se comportan igual en el ordenador y en producción. La documentación actual de Prisma indica que la versión 7 sigue soportada y que Prisma 8 aún figura como candidata a versión estable, por eso comenzamos con Prisma 7 estable. [Node.js LTS](https://nodejs.org/en/about/previous-releases) · [Prisma 7](https://www.prisma.io/docs/orm/v7) · [Prisma: PostgreSQL y SQLite](https://www.prisma.io/docs/orm/v7/core-concepts/supported-databases)

Next.js permite organizar las pantallas con App Router y crear endpoints mediante Route Handlers. [App Router](https://nextjs.org/docs/app) · [Route Handlers](https://nextjs.org/docs/app/getting-started/route-handlers)

## 4. Áreas de la aplicación

1. **Negocio y equipo:** crear un espacio por negocio, elegir “solo yo” o “tengo equipo”, invitar personas y asignar permisos.
2. **Marca:** editar nombre, logo y colores; crear una dirección pública para que los clientes pidan citas.
3. **Clientes y solicitudes:** guardar datos de contacto y recibir solicitudes puntuales o recurrentes.
4. **Citas y calendario:** ver semana o mes, asignar una persona y evitar conflictos de horario según la disponibilidad de cada persona.
5. **Mensajes:** abrir WhatsApp desde la ficha del cliente con un texto preparado y, en una etapa posterior, conectar WhatsApp Business para guardar el estado de los mensajes.
6. **Inventario y finanzas:** controlar cantidad, coste de compra, valor aproximado de existencias, compras y pagos pendientes o recibidos.
7. **Distribuidoras y compras:** elegir proveedor, guardar el enlace a su catálogo, seguir el pedido y recibir los productos en el inventario al confirmar la entrega.
8. **Avisos:** mostrar el punto rojo cuando haya solicitudes nuevas y preparar recordatorios.

## 5. Recorrido de una solicitud

Se construye en tres partes: **2A**, recibir solicitudes puntuales; **2B**, aprobarlas o rechazarlas; y **2C**, añadir las recurrentes. El alcance y los criterios de cada una están en el [plan de trabajo](plan-de-trabajo.md).

1. El cliente abre la página publicada del negocio y rellena el formulario, sin crear una cuenta. En la 2A la limpieza es puntual; la 2C añade la frecuencia y la fecha final, y la 3A2, la dirección completa. El código postal se valida según el país del negocio.
2. La app muestra un chulito y “Solicitud recibida”, e indica que está pendiente. Eso confirma que el formulario llegó; **no significa que la cita ya esté aprobada**.
3. La solicitud aparece en la bandeja del propietario y el panel enseña un punto rojo mientras quede alguna pendiente. En este punto no existe ninguna cita ni ningún pago.
4. El propietario (2B) la rechaza o la aprueba. Al aprobar, confirma la fecha, la hora y la duración, elige quién la hace e indica el precio por visita y el método acordado: efectivo o tarjeta. La cita y su pago pendiente se crean juntos o no se crea ninguno, y en la misma operación se crea o se vincula la ficha del cliente. Desde la 3A2 no se puede aprobar sin la dirección, que se guarda en la solicitud y vale para todas sus visitas.
5. Si es recurrente (2C), se comprueban todas las fechas antes de crear nada. Sin conflictos, se crea la serie completa, con todas sus visitas y sus pagos pendientes hasta la fecha final, que no puede superar los 12 meses desde la primera visita. Si alguna tiene conflicto, no se crea ninguna. Los calendarios semanal y mensual llegan en la etapa 3. Desde ellos (3B) el propietario mueve, reasigna o cancela una visita cada vez; las canceladas se conservan, pero no ocupan horario.
6. La app prepara un texto con el resultado y el precio acordado para que el propietario lo envíe: puede copiarlo, o abrir WhatsApp o su programa de correo con el mensaje ya escrito (2B). El historial de conversaciones llega en la etapa 4.

Las solicitudes pendientes no bloquean la agenda como citas aprobadas. La aprobación comprueba la disponibilidad de todas las visitas, también las de una serie, para no crear solapamientos:

- **Modo individual:** el negocio tiene un único calendario; dos visitas aprobadas no pueden ocupar el mismo horario.
- **Modo equipo:** la disponibilidad es por persona. Dos visitas pueden coincidir si las hacen personas distintas, pero no si las hace la misma.
- En modo equipo, una visita puntual puede aprobarse sin asignar; su comprobación queda pendiente hasta que se le asigne una persona. Una serie recurrente, en cambio, exige una persona asignada antes de aprobarse, para comprobar todas sus fechas.
- **Si hay conflicto en una visita puntual:** no se crea la cita ni el pago, y la solicitud sigue pendiente.
- **Si hay conflictos en una serie:** la solicitud sigue pendiente y se muestran todas las fechas afectadas para poder ajustarla. Nunca se crea solo una parte de las citas.
- **Aprobaciones simultáneas:** la comprobación y la creación van en la misma transacción, con un bloqueo por negocio, para que dos aprobaciones a la vez no ocupen el mismo hueco ni dupliquen una cita.

## 6. Datos principales

Todas las tablas de negocio llevarán `businessId` para separar los datos de cada empresa. Cada consulta debe comprobar en el servidor que la persona tiene acceso a ese negocio.

```text
Business ──< Membership >── User
Business ──< BookingRequest ──< Appointment ── Payment
BookingRequest ── AppointmentSeries ──< Appointment   (solo recurrentes)
Business ──< Customer ──< Appointment
Business ──< Service
Business ──< InventoryProduct ──< StockMovement
Business ──< Supplier ──< PurchaseOrder ──< PurchaseOrderLine
PurchaseOrder ──< PurchaseEvent / Receipt
Business ──< Message
Business ──< AuditEvent
```

- **Business / Membership:** negocio, ajustes, logo, colores, zona horaria y quién puede entrar.
- **Customer / Service:** clientes y tipos de limpieza. La ficha del cliente se crea o se vincula al aprobar (2B), para que un formulario público no pueda crear ni cambiar clientes. Hasta que haya servicios propios por negocio, los tipos de limpieza son una lista fija.
- **BookingRequest:** lo que el cliente pidió, con sus datos de contacto; guarda estado pendiente, aceptada o rechazada y, desde la 2C, los detalles de repetición.
- **AppointmentSeries / Appointment:** regla recurrente acordada al aprobar, una por solicitud (2C), y cada visita concreta (2B). Una visita puntual no tiene serie. Cada visita guarda su duración, necesaria para comprobar los conflictos. El precio acordado se guarda por visita, aunque se proponga igual para toda la serie.
- **Payment:** cobro vinculado a cada visita, con método (efectivo o tarjeta), importe y estado (pendiente o cobrado). Se crea como pendiente al aprobar la visita.
- **InventoryProduct / StockMovement:** producto y cada entrada, salida, corrección o recepción de compra. No se borra el historial para ocultar cambios.
- **Supplier / PurchaseOrder / PurchaseOrderLine / Receipt:** proveedor, artículos, estado del pedido y recepción.
- **Message / AuditEvent:** mensajes enviados y registro de cambios importantes.

El dinero se guardará en céntimos (por ejemplo, 12,50 € como 1250), evitando errores de redondeo. La tabla `Payment` registrará si se acordó efectivo o tarjeta y si el pago está pendiente o cobrado. No guardará números de tarjeta; el cobro online, si se quiere, se añadirá usando un proveedor de pago.

Las horas se mostrarán en la zona horaria del negocio —por ejemplo, `Europe/Madrid`— y se guardarán de forma que el cambio de hora de verano no mueva las citas.

## 7. Conexiones externas

### WhatsApp

- **Primera etapa:** botón “Escribir por WhatsApp” desde el mensaje o cliente, con el teléfono y un texto que la persona puede revisar antes de enviar.
- **Etapa posterior:** conexión de WhatsApp Business para recibir y enviar mensajes desde la app y guardar su estado. Se añade detrás de una pieza llamada “adaptador”, para que el resto de la app no dependa de un proveedor concreto.

### Distribuidoras

- **Primera etapa:** guardar distribuidora, catálogo, contacto, artículos, precio y estado del pedido; registrar manualmente cuándo se confirma o llega.
- **Etapa posterior:** conectar automáticamente solo las distribuidoras que ofrezcan una integración disponible. Cada una tendrá su propio adaptador; si no tiene API, se mantiene el flujo con enlace y seguimiento manual.
- La recepción se registrará en una sola operación: confirmar entrega crea un movimiento positivo de inventario y evita sumar dos veces el mismo pedido.

### Pagos

Al principio se registran en `Payment` el importe, si se acordó efectivo o tarjeta, y si se ha cobrado. El cobro de tarjeta por internet será una conexión separada y nunca se guardarán datos completos de tarjeta en la app.

## 8. Organización del código

```text
src/
  app/
    (panel)/                 # pantallas del dueño y equipo
    reservar/[negocio]/      # formulario público del cliente
    api/v1/                  # API para las pantallas e integraciones
  modules/
    identity/ bookings/ calendar/ clients/
    inventory/ purchasing/ finance/ brand/ messaging/
  components/               # botones, formularios y elementos reutilizables
  server/
    database/ integrations/ jobs/ security/
prisma/
  schema.prisma
  migrations/
e2e/                         # recorridos completos con Playwright
docs/
outputs/                     # prototipo visual existente
```

Dentro de cada módulo separamos las reglas del negocio, las operaciones y el acceso a la base. Al principio no necesitamos microservicios.

## 9. Seguridad y cuidado de datos

- Revisar permisos en el servidor para cada negocio y cada rol; ocultar un botón no basta.
- Validar datos tanto al recibirlos como antes de guardarlos.
- Guardar contraseñas, claves de WhatsApp y Resend, y conexiones en secretos del entorno, nunca en el código ni en GitHub.
- Guardar logo y archivos en almacenamiento privado; guardar en la base solo su referencia.
- Mantener registro de quién aprobó una cita, cambió un precio o recibió un pedido.
- Preparar copias de seguridad antes de lanzar la app y ensayar cómo recuperarlas.
- Revisar privacidad, textos para clientes y obligaciones aplicables en España antes de publicar.

### Incidencia temporal conocida: `effect` en la herramienta de Prisma

De los 4 avisos altos que muestra `npm audit`, 3 tienen este origen: Prisma 7.10.1 instala `effect` 3.20.0 a través de `@prisma/config`, y el fallo se corrige en `effect` 3.22.1. Llega por la dependencia de desarrollo `prisma`, la herramienta que genera el cliente y aplica migraciones.

- Mantener Prisma 7.10.1 y **no** ejecutar `npm audit fix --force`, porque bajaría a Prisma 6.
- Revisar la incidencia antes de publicar la app y retirar esta nota cuando una versión estable de Prisma 7 incluya la corrección.
- Seguimiento: [incidencia de Prisma](https://github.com/prisma/orm/issues/31125) · [aviso de seguridad GHSA-7589-6fvf-x4pw](https://github.com/advisories/GHSA-7589-6fvf-x4pw)

### Incidencia temporal conocida: `mysql2` en la herramienta de Prisma

El cuarto aviso alto es de `mysql2`. El lockfile incluye `mysql2@3.24.4` porque Prisma 7.10.1 lo instala; el fallo afecta hasta la versión 3.24.6 y se corrige en la 3.25.0. Llega por la misma herramienta de desarrollo `prisma`. El proyecto usa PostgreSQL y no se conecta a ninguna base MySQL.

- Mantener Prisma 7.10.1 y **no** ejecutar `npm audit fix --force`, porque bajaría a Prisma 6.
- Revisar la incidencia antes de publicar la app y retirar esta nota cuando una versión estable de Prisma 7 incluya `mysql2` 3.25.0 o posterior.
- Seguimiento: [aviso de seguridad GHSA-f763-mv98-7rv9](https://github.com/advisories/GHSA-f763-mv98-7rv9)

## 10. Cómo saber que la base técnica está lista

- La app arranca desde VS Code en el ordenador.
- La app se conecta a PostgreSQL local, instalado en el ordenador o arrancado con Docker Compose.
- Existe una primera migración que crea los modelos básicos de negocio y usuario.
- Git conserva los cambios en ramas y el repositorio ya está conectado a GitHub, con `main` como rama principal.
- Se puede crear un negocio de prueba y sus datos no se mezclan con los de otro.
- Los recorridos de Playwright se añaden al construir cada etapa y pueden ejecutarse en GitHub Actions. [Playwright en CI](https://playwright.dev/docs/ci)
