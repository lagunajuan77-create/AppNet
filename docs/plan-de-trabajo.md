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

Se divide en tres partes, que se terminan y revisan por separado.

### Etapa 2A — Solicitudes puntuales

- Activar el formulario en la página pública de los negocios publicados. Sustituye al aviso de que las solicitudes online aún no están disponibles.
- Pedir solo los datos mínimos: nombre, teléfono, tipo de limpieza, zona o código postal, fecha y hora preferidas y, si el cliente quiere, correo y detalles. No se pide crear una cuenta.
- Tipos de limpieza iniciales, iguales para todos los negocios: hogar, oficina y limpieza profunda.
- Mostrar una confirmación con chulito que diga que la solicitud se ha recibido y está **pendiente**, claramente separada de una cita aprobada.
- Mostrar al propietario una bandeja con sus solicitudes y un punto rojo mientras tenga alguna pendiente. En la 2A el punto sigue encendido, porque resolver solicitudes llega en la 2B. Los miembros no ven la bandeja ni los datos de los clientes.
- Proteger el formulario, porque cualquiera puede usarlo: validar los datos y limitar los envíos en el servidor, y no duplicar una solicitud por un doble clic. Antes de publicar la app, ese límite debe funcionar entre todas sus instancias (etapa 6).
- Explicar junto al formulario para qué se usan los datos.
- No crear citas ni pagos. Todavía no se puede aprobar, rechazar ni pedir repetición.

**Lista para avanzar cuando:**

- Un cliente sin cuenta envía una solicitud desde un negocio publicado y ve el chulito con el texto de pendiente.
- Un borrador o una página retirada no aceptan solicitudes, aunque el formulario ya estuviera abierto.
- El servidor rechaza datos incompletos, no válidos o con una fecha pasada, y el cliente no pierde lo que escribió.
- La solicitud aparece una sola vez, únicamente en la bandeja del negocio elegido, y activa su punto rojo.
- Ni los miembros, ni otros propietarios, ni quien no ha entrado pueden ver las solicitudes o los datos de los clientes.
- El límite de envíos frena los abusos sin impedir una solicitud normal.
- Enviar una solicitud no crea ninguna cita ni ningún pago.

### Etapa 2B — Aprobación puntual

- El propietario aprueba o rechaza una solicitud puntual pendiente.
- Para aprobar debe confirmar la fecha, la hora y la duración, y poner el precio por visita y el método acordado: efectivo o tarjeta.
- Asignar la visita al propietario o a alguien del equipo. En modo equipo, una visita puntual también puede quedar sin asignar; en modo individual corresponde al propietario.
- Comprobar los conflictos de horario al aprobar: por persona en modo equipo y con un único calendario en modo individual. Una visita sin asignar se comprueba al asignarla.
- Al aprobar, crear la cita y su `Payment` pendiente en una sola operación: se guardan los dos o ninguno.
- Crear o vincular la ficha del cliente en esa misma operación, nunca al enviar la solicitud. Rechazar no crea ninguna ficha.
- Si hay conflicto, no crear nada: la solicitud sigue pendiente, se indica el motivo y se puede cambiar la fecha, la hora, la duración o la persona.
- Preparar un texto de aceptación o rechazo para que el propietario se lo envíe al cliente: puede copiarlo, o abrir WhatsApp o su programa de correo con el mensaje ya escrito y enviarlo desde allí. El correo solo está disponible si el cliente lo indicó. El enlace a WhatsApp se adelanta de la etapa 4 a petición del propietario; el historial de conversaciones sigue en ella.

**Lista para avanzar cuando:**

- No se puede aprobar sin duración, precio válido y método de pago.
- Aprobar crea exactamente una cita y un pago pendiente, con el precio y el método acordados. Si algo falla a mitad, no queda ninguno de los dos.
- Enviar o rechazar una solicitud no crea ninguna ficha de cliente. Aprobarla crea la ficha o la vincula a una que ya existe en ese negocio, sin duplicarla ni usar la de otro.
- Un conflicto deja la solicitud pendiente, sin cita ni pago, y al corregirlo se puede aprobar.
- Dos personas distintas pueden trabajar a la misma hora en modo equipo; la misma persona no. En modo individual no se solapan dos visitas.
- Aprobar dos veces a la vez no duplica la cita, y dos aprobaciones simultáneas no pueden ocupar el mismo hueco.
- Rechazar no crea cita ni pago, y una solicitud ya resuelta no se puede volver a resolver.
- El punto rojo desaparece al resolver la última solicitud pendiente.
- Solo el propietario puede aprobar, rechazar y asignar, y solo a personas de su negocio.

### Etapa 2C — Solicitudes recurrentes

- En el formulario, el cliente elige si la limpieza es puntual o recurrente. Si es recurrente, elige hasta qué fecha y cada cuánto:
  - Diaria: uno o varios días de la semana.
  - Semanal o quincenal: un día de la semana.
  - Mensual: un día del mes.
- La primera visita es el primer día elegido a partir de la fecha preferida.
- El cliente solo puede pedir horas de inicio de 08:00 a 20:00, cada media hora, también en las puntuales. El propietario puede poner otra al aprobar.
- En modo equipo, exigir una persona asignada antes de aprobar una serie: sin ella no se pueden comprobar los conflictos. En modo individual corresponde al propietario.
- Antes de aprobar, mostrar al propietario todas las fechas que se van a crear.
- Aplicar a cada visita de la serie el precio, el método, la duración y la persona acordados.
- Comprobar todas las fechas antes de crear nada. Si no hay conflictos, crear en una sola operación la serie, todas sus citas y un `Payment` pendiente por cita.
- Si hay algún conflicto, no crear ninguna cita ni ningún pago: la solicitud sigue pendiente y se muestran todas las fechas afectadas para poder ajustarla.
- Si un mes no tiene el día elegido, usar el último día de ese mes y retomar después el día original. Por ejemplo, el 31 de enero pasa al 28 o 29 de febrero y vuelve al 31 en marzo.
- La fecha final no puede superar los 12 meses desde la primera visita.
- El propietario puede ajustar los días, la fecha de inicio, la hora y la fecha final; la frecuencia es la que pidió el cliente. Si cambia los días o las fechas, el servidor no aprueba hasta que haya visto la lista nueva.
- Si la hora no existe en alguna fecha porque se adelanta el reloj, no crear nada y pedir otra hora.
- Las visitas de una serie que se queden sin persona al quitar a alguien del equipo se muestran como sin asignar. Reasignarlas es de la etapa 3.

**Lista para avanzar cuando:**

- Las cuatro frecuencias crean las fechas correctas, incluida la última si coincide con la fecha final, sin pasarse de ella.
- El servidor rechaza una fecha final anterior a la primera visita o a más de 12 meses de ella.
- En modo equipo no se puede aprobar una serie sin una persona asignada.
- La hora local se mantiene al cambiar entre horario de invierno y de verano, y los meses cortos siguen la regla acordada.
- Aprobar crea exactamente una cita y un pago pendiente por fecha, sin duplicados aunque se apruebe dos veces a la vez.
- Con un solo conflicto no se crea nada, la solicitud sigue pendiente y se muestran todas las fechas afectadas, no solo la primera.
- Después de ajustar la solicitud se puede aprobar la serie completa.
- Las solicitudes puntuales siguen funcionando igual.

Quedan fuera de la etapa 2 cambiar o cancelar visitas de una serie ya creada, que es de la etapa 3, y el historial de conversaciones, que es de la etapa 4.

## Etapa 3 — Agenda y equipo

Se divide en tres partes, que se terminan y revisan por separado.

### Etapa 3A — Ver la agenda

- Vistas semanal y mensual de las visitas aprobadas, puntuales y de series. Se puede avanzar, retroceder y volver al día actual.
- Cada repetición aparece como una visita independiente que indica que es de una serie. Las visitas sin asignar se identifican claramente.
- Al seleccionar una visita se abre un detalle de solo lectura.
- El propietario ve todas las visitas y sus datos, incluidos el precio y el estado del pago.
- Cada miembro ve solo las visitas que tiene asignadas y lo necesario para hacerlas: fecha, hora, duración, servicio, nombre y teléfono del cliente, zona y notas. No ve precios, pagos ni visitas de otras personas.
- Las fechas y horas son las de la zona horaria del negocio. Si una hora se repite al atrasar el reloj, se indica cuál de las dos es.
- Se puede usar en pantallas de 360 px.

**Lista para avanzar cuando:**

- El propietario puede consultar sus visitas por semana y por mes y abrir sus detalles.
- Cada miembro solo ve sus propias visitas, también al pedir directamente una página o un detalle.
- Las visitas sin asignar se distinguen y solo las ve el propietario.
- Las visitas de series aparecen como fechas individuales e indican que pertenecen a una serie.
- Las horas se muestran bien en la zona del negocio, incluidos los cambios de hora.
- La agenda se puede usar a 360 px y no permite modificar ni crear visitas.

### Etapa 3A2 — Dirección de la limpieza

- El formulario de solicitud pide calle y número, código postal y municipio; piso y puerta son opcionales. Se explica que la dirección se usa para organizar la limpieza.
- El negocio tiene un país (`ES` o `PT`) que decide el formato del código postal: cinco cifras en España; cuatro cifras, guion y tres cifras en Portugal. España es el valor predeterminado y Portugal se elige en Ajustes. No se comprueba que el código exista.
- La dirección se guarda en la solicitud, no en la ficha del cliente. Todas las visitas de una serie usan la de su solicitud.
- El propietario puede verla y añadirla o corregirla, antes o después de aprobar. El servidor no aprueba una solicitud si falta alguno de los campos obligatorios.
- El propietario la ve en la solicitud y en la agenda. Cada miembro solo la ve en las visitas que tiene asignadas.
- Las solicitudes y visitas anteriores se conservan: muestran «Sin dirección» y su zona hasta que el propietario la añada.
- El mensaje de aceptación incluye la dirección completa. Si el propietario la cambia después de aprobar, la app prepara un mensaje para avisar al cliente. Lo envía el propietario; la app no lo manda ni guarda un historial.
- Quedan fuera los mapas, el autocompletado, el cálculo de rutas y guardar varias direcciones por cliente.

**Lista para avanzar cuando:**

- El formulario pide los campos obligatorios, explica su uso y permite completar una solicitud sin JavaScript y en una pantalla de 360 px.
- El código postal se valida según el país del negocio, sin consultar si existe.
- El servidor impide aprobar solicitudes puntuales o recurrentes incompletas, aunque se envíe una petición modificada.
- El propietario puede añadir y corregir la dirección antes y después de aprobar, y los mensajes preparados incluyen la dirección correspondiente.
- Cambiar la dirección de una solicitud actualiza todas las visitas de su serie, sin crear una dirección en la ficha del cliente.
- El propietario ve la dirección en sus solicitudes y en la agenda. Un miembro solo la ve en sus visitas asignadas, también al abrir directamente una visita.
- Los registros anteriores no se pierden y muestran «Sin dirección» y su zona hasta que el propietario la complete.
- Las pruebas cubren permisos, solicitudes puntuales y recurrentes, actualización posterior, los dos formatos de código postal, datos antiguos y uso móvil.

### Etapa 3B — Cambiar la agenda

- El propietario puede mover una visita, cambiar quién la hace o cancelarla. Un solo formulario, con fecha, hora y persona, guarda todo o nada. También sirve para las visitas de series que se quedaron sin persona. Cada acción afecta solo a esa visita: «esta y las siguientes» queda para otra etapa.
- Antes de guardar, el servidor comprueba los conflictos con las demás visitas activas: por persona en modo equipo y contra la agenda del propietario en modo individual. Si hay conflicto o la persona ya no está en el equipo, no se guarda nada. Dos visitas activas de una misma serie no pueden empezar a la vez, aunque las hagan personas distintas; la hora de una cancelada sí se puede volver a usar.
- La nueva hora debe estar en el futuro y como máximo a un año, según la zona horaria del negocio, igual que al aprobar. Una visita que ya ha empezado no se puede mover ni reasignar, pero sí cancelar si no se hizo.
- Mover o reasignar no cambia la duración, el precio ni el pago. Una visita movida sigue siendo de su serie y no cambia la regla de repetición ni las demás visitas.
- Cancelar pide confirmación y no se puede deshacer: para recuperar la cita hace falta una nueva solicitud y aprobación. La visita se conserva como `CANCELLED`, con su fecha de cancelación, y libera su horario.
- Las canceladas no se ven por defecto. El propietario puede incluirlas en su agenda; los miembros no pueden verlas ni abrirlas.
- Al cancelar, y en la misma operación, el pago pendiente pasa a `CANCELLED`. Si ya estaba cobrado, sigue como cobrado: no se devuelve dinero ni se borra el registro.
- Al cambiar la fecha o la hora, y al cancelar, la app prepara un mensaje que el propietario copia o envía por WhatsApp o correo. Si la visita es de una serie, aclara que solo afecta a esa visita. Cambiar solo la persona no prepara mensaje. La app no envía nada ni guarda un historial.

**Lista para avanzar cuando:**

- Solo el propietario puede mover, reasignar o cancelar, y lo comprueba el servidor.
- Un conflicto, o una persona que ya no está en el equipo, impide guardar cualquier parte del cambio.
- Las visitas pasadas no se pueden mover ni reasignar, pero sí cancelar.
- Cancelar conserva la visita, libera el horario, pide confirmación y no ofrece deshacer.
- Las canceladas se ocultan por defecto; el propietario puede incluirlas y los miembros no pueden verlas ni abrirlas.
- Se guardan el estado y la fecha de cancelación. Los pagos pendientes pasan a cancelados y los cobrados siguen cobrados.
- Mover o reasignar no cambia la duración ni el precio.
- Reasignar sin cambiar la fecha ni la hora no prepara mensaje. Los demás mensajes los envía el propietario y no se guardan.
- Una visita movida sigue identificada como parte de su serie y no altera las demás visitas ni la regla de repetición.
- Las acciones funcionan sin JavaScript y en pantalla pequeña.
- Las pruebas cubren permisos, conflictos en modo individual y de equipo, fechas pasadas y futuras, cancelación, pagos, acceso de miembros, visitas sin asignar, y visitas puntuales y de series.
- Antes de validar la etapa, se ha vuelto a comprobar a mano la aprobación de una solicitud puntual y de otra recurrente.

## Etapa 4 — Clientes y WhatsApp

- Ficha de cliente con contacto e historial de servicios.
- Área de mensajes vinculada a cada cliente, con el historial de conversaciones.
- Usar también desde la ficha del cliente el enlace a WhatsApp con texto preparado, que ya existe al resolver una solicitud (2B).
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
- Antes de publicar, configurar un límite de intentos y de envío de solicitudes compartido entre todos los servidores (ahora se guarda en la memoria de cada uno) y confiar solo en la dirección IP que proporcione el proxy configurado.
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

Con la **Etapa 0** construida, seguir con la **1A** y después la **1B**. La primera función del prototipo que se moverá a la app real será el recorrido de solicitud y aprobación (**Etapa 2**, dividida en **2A**, **2B** y **2C**), porque conecta al cliente con la agenda y define el precio de cada servicio. Después añadiremos el inventario sin rehacer la base.
