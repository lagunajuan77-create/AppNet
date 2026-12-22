# Plan de trabajo

La app se construirá por partes pequeñas. En cada parte terminaremos una tarea completa que una persona pueda usar, antes de añadir la siguiente.

## Etapa 0 — Preparar el proyecto

- Crear la aplicación Next.js con TypeScript.
- Preparar Node.js 26 LTS y PostgreSQL para desarrollo local; Docker Compose es opcional.
- Crear el esquema de base de datos y la forma de guardar migraciones.
- Preparar `.env.example` sin claves privadas, `.gitignore` y las primeras ramas de Git.
- Dejar el prototipo HTML como referencia visual, sin tratarlo como base de datos.

**Lista para avanzar cuando:** se puede abrir una página de la app localmente, conectar con la base y guardar datos de ejemplo.

## Etapa 1 — Negocio, acceso y marca

### Etapa 1A — Cuenta, acceso y primer negocio

- Crear cuenta, entrar, salir y recuperar la contraseña, con correo y contraseña mediante Better Auth.
- Enviar los correos de verificación y de recuperación de contraseña. Proveedor propuesto: Resend.
- Crear el primer negocio con un nombre obligatorio; quien lo crea queda como propietario. Empieza con EUR y `Europe/Madrid` como valores iniciales.
- Comprobar en el servidor que cada persona solo accede a sus negocios.

**Lista para avanzar cuando:** dos cuentas de prueba crean cada una su negocio, quedan como propietarias, ninguna puede ver los datos de la otra y se puede recuperar una contraseña por correo.

### Etapa 1B — Marca, equipo y página pública

Se divide en tres partes, que se terminan y revisan por separado.

#### Etapa 1B1 — Marca y ajustes del negocio

- Editar la marca: nombre, logo y colores.
- Elegir modo “solo yo” o “tengo equipo”.
- Guardar el teléfono y poder cambiar la moneda y la zona horaria iniciales.

**Lista para avanzar cuando:** dos negocios de prueba conservan su propia marca y sus propios ajustes.

#### Etapa 1B2 — Invitaciones y permisos

- Invitar personas al negocio.
- Asignar permisos básicos y comprobarlos en el servidor.

**Lista para avanzar cuando:** una persona invitada entra solo en el negocio que la invitó y solo puede hacer lo que permite su papel.

**Condición antes de activar Resend para invitaciones:** implementar un límite de envíos por tiempo que cuente también los reenvíos. El máximo de 20 invitaciones pendientes no los limita. Puede hacerse en una etapa posterior, pero hasta entonces las invitaciones solo usan el correo local de pruebas.

#### Etapa 1B3 — Dirección pública y vista previa

- Usar como dirección pública el identificador ya generado al crear el negocio. En esta etapa no se puede cambiar.
- Empezar siempre como borrador. Solo el propietario puede ver la vista previa del borrador, publicar la página y retirar la publicación.
- Mostrar en la página publicada el nombre, el logo y los colores, también a quien no tiene cuenta.
- Mostrar el teléfono solo si el propietario activa expresamente esa opción, desactivada por defecto.
- No mostrar el correo ni información interna del negocio.
- No aceptar solicitudes. Hasta la etapa 2, la página indica que las solicitudes online aún no están disponibles y no incluye el formulario.

**Lista para avanzar cuando:**

- Cada negocio de prueba tiene su propia dirección pública y muestra solo su marca.
- Un borrador solo lo ve su propietario: ni los miembros, ni otras cuentas, ni quien no ha entrado pueden abrirlo, y tampoco su logo desde la ruta pública.
- El servidor impide que alguien que no sea el propietario publique, retire la publicación o cambie la opción del teléfono.
- Al publicar, cualquiera puede abrir la página; al retirarla, deja de estar disponible.
- El teléfono no aparece por defecto, aparece al activar la opción y desaparece al desactivarla.
- La página publicada no contiene el correo ni información interna, no incluye el formulario y avisa de que las solicitudes online aún no están disponibles.

## Etapa 2 — Solicitudes y aprobación

- Activar en la página de reservas el formulario para que los clientes envíen solicitudes de limpieza puntual o recurrente.
- Pantalla de confirmación con chulito, claramente separada de una cita aprobada.
- Bandeja de solicitudes pendientes con punto rojo.
- Aprobación que obliga a poner el precio por visita y elegir efectivo o tarjeta, y crea un `Payment` pendiente por visita.
- Repetición semanal, quincenal o mensual: al aprobar se crea la serie completa, con todas sus visitas hasta la fecha elegida.
- Comprobación de conflictos de horario al aprobar: por persona en modo equipo y con un único calendario en modo individual.
- Si alguna visita tiene conflicto, no se crea ninguna: la solicitud sigue pendiente y se muestran las fechas afectadas para poder ajustarla.
- Asignación al dueño o a alguien del equipo.
- Mensaje de aceptación o rechazo para el cliente.

**Lista para avanzar cuando:** la solicitud queda pendiente hasta que el dueño la revise, el precio y el método aparecen en la cita aprobada, y aprobar una solicitud recurrente crea todas sus visitas sin duplicados ni solapamientos o, si hay conflictos, no crea ninguna y muestra las fechas afectadas.

## Etapa 3 — Agenda y equipo

- Vistas semanal y mensual del calendario.
- Cambiar la persona asignada a una visita, comprobando de nuevo su disponibilidad.
- Editar las citas de una serie: cambiar o cancelar una visita concreta sin alterar por accidente el resto.

**Lista para avanzar cuando:** las visitas aprobadas se ven en semana y mes, y se puede cambiar o cancelar una sin alterar el resto de la serie ni crear solapamientos.

## Etapa 4 — Clientes y WhatsApp

- Ficha de cliente con contacto e historial de servicios.
- Área de mensajes vinculada a cada cliente.
- Primer envío mediante enlace a WhatsApp con texto preparado.
- Después, conexión de WhatsApp Business y recepción de estados cuando estén disponibles las credenciales e integración.

**Lista para avanzar cuando:** desde una solicitud aprobada se puede abrir la conversación correcta y localizar los mensajes del cliente.

## Etapa 5 — Inventario, finanzas y compras

- Productos, cantidad mínima y coste de compra.
- Historial de entradas, salidas y ajustes.
- Aviso de poco stock y valor estimado de existencias.
- Proveedores españoles, catálogo, contacto y artículos por proveedor.
- Pedidos con estados: preparar, solicitado, confirmado, enviado, entregado o cancelado.
- Confirmación de entrega que incorpora cantidades al inventario una sola vez.
- Resumen sencillo de ingresos acordados, cobros pendientes/recibidos y gasto de compras.

**Lista para avanzar cuando:** el saldo de existencias se puede explicar siguiendo los movimientos y cada recepción está ligada a un pedido.

## Etapa 6 — Preparar el lanzamiento

- Comprobar roles, aislamiento de datos y copias de seguridad, y que la recuperación de contraseña creada en la etapa 1A funciona.
- Añadir recorridos principales de Playwright: enviar solicitud, aprobarla, verla en la agenda, recibir pedido y actualizar stock.
- Revisar textos, privacidad y uso desde teléfono.
- Elegir alojamiento, dominio, proveedor de base de datos y almacenamiento de logos.
- Antes de activar Resend para invitaciones, comprobar que se cumple la condición de la etapa 1B2: un límite de envíos que cuente los reenvíos.
- Antes de publicar, configurar un límite de intentos compartido entre todos los servidores (ahora se guarda en la memoria de cada uno) y confiar solo en la dirección IP que proporcione el proxy configurado.
- Publicar una versión piloto para un negocio y corregir los problemas antes de invitar más personas.

**Lista para lanzar cuando:** se puede recuperar una copia, usar la app desde fuera del ordenador y completar los recorridos principales sin ayuda del desarrollador.

## Forma de trabajar con las herramientas

1. **ChatGPT Work:** arquitecto y supervisor con acceso de solo lectura. Ordena ideas, decide qué significa “terminado” para cada tarea, revisa el repositorio después de cada avance y prepara las correcciones para Claude Code.
2. **VS Code:** abrir y editar el proyecto.
3. **Claude Code:** implementar una tarea pequeña cada vez, cuando el usuario lo pida, y explicar los cambios. No hace commits ni fusiona ramas.
4. **Codex:** hacer auditorías externas independientes cuando el usuario las solicite; no poner dos asistentes a editar los mismos archivos a la vez.
5. **Git y GitHub Desktop:** el usuario revisa los cambios y hace los commits en ramas claras, por ejemplo `feat/aprobar-solicitudes` o `fix/nombre-negocio`.
6. **GitHub:** conservar el repositorio y revisar cambios; el usuario decide cuándo incorporarlos a `main`.
7. **PostgreSQL:** base de datos local, instalada en el ordenador o ejecutada con Docker Compose (opcional).
8. **TablePlus y Postman:** mirar datos y peticiones durante el desarrollo.
9. **Playwright:** automatizar los recorridos de usuario cuando empecemos a construir pantallas reales.

## Primer paso al terminar este plano

Con la **Etapa 0** construida, seguir con la **1A** y después la **1B**. La primera función del prototipo que se moverá a la app real será el recorrido de solicitud y aprobación (**Etapa 2**), porque conecta al cliente con la agenda y define el precio de cada servicio. Después añadiremos el inventario sin rehacer la base.
