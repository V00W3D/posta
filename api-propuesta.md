# Propuesta de rediseño de la API de Posta

> Base: tus `reglas-api-rest.md` (32 reglas) y los **158 endpoints reales** del Anexo B de la carpeta.
> Cada cambio cita la regla que lo justifica como `R<n>`. Todas las rutas van bajo un prefijo `/v1` (R8); lo omito en las tablas para leer mejor.

## Resumen

* **158 endpoints → 131** (27 menos, sin perder ninguna capacidad). Quedan **35 sin cambios**.
* Casi todo el problema es el mismo: **verbos en la URL** (`/seguir`, `/aceptar`, `/resolver`, `/guardar`, `/enable`…) y **el mismo recurso repartido en varios prefijos** (`/auth`, `/me`, `/cuenta`).
* 8 `POST` responden "200 o 201" según el caso (`/seguir`, `/adherir`, `/guardar`, `/reaccion`, `/seen`, `/reportes`, `/miembros`, `/mensajes/:id/reaccion`). Siete de esos ocho son en realidad "asegurá que exista", que es exactamente la semántica de `PUT` (R3, R4).
* `DELETE` responde 200 en 12 endpoints y 204 en 11: tiene que ser siempre 204 (R5, R31).

## Patrones de conversión (los que explican el 90 %)

| Hoy | Después | Regla |
|---|---|---|
| `POST /x/:id/seguir` y `DELETE /x/:id/seguir` | `PUT /me/seguidos/:id` y `DELETE` (idempotentes) | R1, R4, R15 |
| `POST /x/aceptar` + `POST /x/rechazar` | `PATCH /x { "estado": "aceptada" }` (o `DELETE` si rechazar = borrar) | R20, R21 |
| `PATCH /x/:id/resolver`, `/leida`, `/visibilidad` | `PATCH /x/:id` con el campo en el body | R1, R21 |
| `POST /x/enable` + `POST /x/disable` | un `PATCH` con `{ "activo": true\|false }` | R20, R4 |
| `/cuenta/*`, `/auth/me`, `/me/*` | todo lo propio bajo `/me/*` | R2, R31 |
| `/buscar/personas` | `GET /usuarios?q=` | R7 |
| Segmentos en inglés (`seen`, `suggestions`, `account-recovery`, `phone`, `password`, `users`) | español, como el resto | R27 |
| "mensajes" = comentarios **y** directos | `/comentarios` y `/mensajes` | R28 |

## Tu pregunta de 2FA

**Tenés razón en lo importante**: `enable` y `disable` en la URL son un verbo disfrazado (R1, R20) y tienen que ser un solo endpoint. **Pero no lo haría `toggle`.**

Un toggle depende del estado actual: "invertí lo que haya". Si la respuesta se pierde y el cliente reintenta (R25), o el usuario hace doble click, el 2FA queda **apagado**. Es no idempotente y es justo lo que R4, R15 y R31 piden evitar. Lo correcto es pedir el **estado deseado**:

```http
GET   /v1/me/2fa                      → { "activo": false }
POST  /v1/me/2fa                      → 201 { "secreto": "...", "otpauthUri": "..." }   (alta pendiente)
PATCH /v1/me/2fa  { "activo": true,  "codigo": "123456" }   → 200  (activar)
PATCH /v1/me/2fa  { "activo": false, "codigo": "123456" }   → 200  (desactivar)
POST  /v1/sesiones/2fa { "desafio": "...", "codigo": "123456" } → 201  (2º paso del login)
```

* Repetir el mismo `PATCH` da el mismo resultado: si ya estaba activo, responde 200 sin hacer nada.
* Desactivar exige el código (o la contraseña): es una operación sensible (R17).
* Alternativa más "pura": `DELETE /me/2fa` para desactivar. La descarté porque un `DELETE` con código en el body lo descartan varios proxies (R3); `PATCH` evita ese problema.
* La carpeta dice `POST` porque el Anexo B se genera del registry del backend: se corrige solo al cambiar el contrato.

## Cambios transversales (no son rutas, pero rompen las reglas)

* **Códigos de error (R5, R6).** Tus reglas piden `422` para validación y `application/problem+json`. La app usa `400` y el sobre `{ "error": { "code", "message" } }`. Hay dos salidas válidas: migrar, o escribir en las reglas que el sobre propio es la excepción documentada. En ambos casos agregá `requestId` y el campo afectado (R6, R23).
* **Creación = 201 + `Location` (R5).** Aplica a `POST /usuarios`, `/postas`, `/grupos`, `/sesiones`, `/conversaciones`, `/medios`, `/reportes`, `/admin/sanciones`.
* **Operaciones asíncronas = 202 (R5).** `POST /me/exportaciones`, `POST /me/verificaciones` y `POST /recuperaciones`.
* **Paginación (R19).** Hoy el feed pagina por offset y los directos por cursor. Convención única: `limit` + `cursor` en lo que cambia seguido (feed, notificaciones, mensajes) y `page` solo en listados estáticos de administración.
* **Concurrencia (R13).** `PATCH /postas/:id`, `/me/perfil`, `/me/ajustes` y `/grupos/:slug` deberían aceptar `If-Match` con `ETag` y responder `412` si cambió. No vi evidencia de eso en el contrato.
* **Idempotency-Key (R15).** Ya tenés el mecanismo: aplicalo a `POST /postas`, `/conversaciones/:id/mensajes`, `/comentarios`, `/reportes` y `/medios`. Los `PUT` ya son idempotentes por diseño.
* **Usernames reservados.** Con `/me` como alias (`/grupos/:slug/miembros/me`) hay que prohibir registrarse como `me`, `actual`, `mios`.

## Mapeo completo: endpoint actual → propuesto

Cada fila agrupa los endpoints actuales que se fusionan. Si "Ahora" tiene varias rutas, es el conjunto resultante.

### Sistema y metadatos

| Antes | Ahora | Por qué |
|---|---|---|
| `GET /`<br>`HEAD /` | `GET /health`<br>`HEAD /health` | `/` no nombra ningún recurso (R1, R31). Liveness explícito y predecible. |
| `GET /lista` | `GET /health/ready` | "lista" no dice qué es. Asumo que es readiness (503 si la base no responde); si no, decime (R27). |
| `GET /normas`<br>`GET /privacidad`<br>`GET /terminos` | `GET /legales/normas`<br>`GET /legales/privacidad`<br>`GET /legales/terminos` | Tres documentos del mismo tipo: una colección con identificador (R2, R31). Coincide con tu módulo `legales`. |
| `POST /me/terminos` | `POST /me/aceptaciones` | Aceptar términos crea un registro inmutable (documento + versión): es una creación, 201 (R1, R3). |
| `GET /canales` | = sin cambios | Sin cambios: ya es correcto. |
| `GET /plantillas/:canal` | `GET /canales/:canal/plantilla` | La plantilla es un sub-recurso del canal; la jerarquía Colección → Id → Sub-recurso (R2). |
| `GET /eventos` | = sin cambios | Sin cambios (GET + Upgrade a WebSocket, 101). |
| `GET /compartir/postas/:id` | `GET /postas/:id/tarjeta` | La tarjeta para compartir es otra representación de la posta, no una acción "compartir" (R1, R10). |
| `GET /enlace/vista` | `GET /enlaces/vista-previa?url=` | Plural + sub-recurso; la URL externa viaja como query (R7, R27). |
| `GET /buscar/personas` | `GET /usuarios?q=` | Buscar es filtrar una colección: query param, no un verbo en el path (R7). |
| `GET /buscar/grupos` | `GET /grupos?q=` | Ídem (R7). |
| `GET /suggestions/cuentas` | `GET /me/sugerencias/usuarios` | Único endpoint en inglés (R27) y las sugerencias son personales: cuelgan de `/me`. |

### Sesión, registro y seguridad de acceso

| Antes | Ahora | Por qué |
|---|---|---|
| `POST /auth/ingresar` | `POST /sesiones` | Iniciar sesión crea una sesión: sustantivo + POST + 201 (R1, R20). |
| `POST /logout` | `DELETE /sesiones/actual` | Cerrar sesión elimina la sesión actual. DELETE es idempotente (R3, R4). Hoy es público y 200. |
| `POST /auth/crear-cuenta`<br>`POST /crear-cuenta` | `POST /usuarios` | Duplicado: existen dos rutas para lo mismo (R31). Registrarse = crear un usuario (201 + Location). |
| `GET /auth/me` | `GET /me` | Hay tres "yo": `/auth/me`, `/me/*`, `/cuenta/*`. Todo lo propio vive bajo `/me` (R2, R31). |
| `POST /auth/2fa/desafio` | `POST /sesiones/2fa` | Es el 2º paso del login, así que cuelga de `/sesiones`. Excepción justificada de R20: no hay recurso natural, es un desafío. |
| `GET /auth/2fa/estado` | `GET /me/2fa` | El segundo factor es un sub-recurso de la cuenta, no del módulo auth (R1, R2). |
| `POST /auth/2fa/setup` | `POST /me/2fa` | Crear el factor pendiente (genera el secreto y la URI otpauth): 201. |
| `POST /auth/2fa/enable`<br>`POST /auth/2fa/disable` | `PATCH /me/2fa` | Un solo endpoint declarativo: `{ "activo": true\|false, "codigo": "123456" }`. Ver sección "Tu pregunta de 2FA". |
| `POST /auth/verificar/email/send`<br>`POST /auth/verificar/phone/send` | `POST /me/verificaciones` | Hay 4 rutas (más 4 en `/me`) para verificar contacto. Pedir un código crea una verificación `{ "canal": "email"\|"telefono" }`, 202 (R1, R31). |
| `POST /auth/verificar/email/confirm`<br>`POST /auth/verificar/phone/confirm`<br>`POST /me/email/confirmar`<br>`POST /me/telefono/confirmar` | `PATCH /me/verificaciones/:canal` | Confirmar es cambiar el estado de la verificación con `{ "codigo": "..." }`. Cuatro endpoints → uno. |
| `POST /me/email/cambiar`<br>`POST /me/telefono`<br>`PATCH /me/phone` | `PATCH /me/contacto` | `/me/telefono` y `/me/phone` hacen lo mismo (R31, R27). Cambiar email o teléfono es modificar el contacto; queda sin verificar y dispara el código. |
| `GET /me/contacto` | = sin cambios | Sin cambios. |
| `POST /recuperar` | `POST /recuperaciones` | Inglés + sin plural (R27). Pedir recuperación crea una solicitud; responder siempre 202 para no revelar qué emails existen. |
| `POST /recuperar/reset` | `POST /recuperaciones/restablecer` | Comando genuino sin recurso natural: excepción justificada de R20/R21. El token viaja en el body, no en la URL. |
| `GET /me/sesiones` | `GET /sesiones` | Ya que `POST /sesiones` es el login, la colección es la misma; el servidor devuelve solo las del dueño (R17). |
| `DELETE /me/sesiones/:familia` | `DELETE /sesiones/:familia` | Misma colección (R2). |
| `DELETE /me/sesiones` | `DELETE /sesiones` | Revoca todas las demás; `?excepto=actual` lo hace explícito en la query (R7). |

### Cuenta propia (/me)

| Antes | Ahora | Por qué |
|---|---|---|
| `DELETE /me` | = sin cambios | Sin cambios. Responder 204 (hoy 200/409). |
| `GET /me/ajustes`<br>`PATCH /me/ajustes` | = sin cambios | Sin cambios. |
| `PATCH /me/perfil`<br>`GET /cuenta/nombres`<br>`PATCH /cuenta/nombres`<br>`GET /cuenta/bio`<br>`PATCH /cuenta/bio`<br>`GET /cuenta/foto`<br>`PATCH /cuenta/foto` | `GET /me/perfil`<br>`PATCH /me/perfil` | Siete endpoints para un solo recurso: el perfil. Nombres, bio y foto son campos de `PATCH /me/perfil` (R1, R31). |
| `PATCH /me/password` | `PATCH /me/contrasena` | Idioma consistente con el resto (R27). Exigir `contrasenaActual` en el body. |
| `POST /me/exportar` | `POST /me/exportaciones` | Una exportación es un recurso que se crea y se consulta: 202 + Location (R1, R5). |
| `GET /me/exportar/:id` | `GET /me/exportaciones/:id` | Ídem (R2). |
| `GET /me/push/clave` | `GET /push/clave-publica` | Es config pública (VAPID), no de la cuenta; nombre explícito. |
| `POST /me/push/suscripcion` | `POST /me/suscripciones-push` | Colección en plural; 201 con id. |
| `DELETE /me/push/suscripcion` | `DELETE /me/suscripciones-push/:id` | DELETE sin id obliga a mandar body, que muchos proxies descartan (R3). Con id en la URL es idempotente. |
| `GET /cuenta/atributos` | `GET /me/atributos` | `/cuenta` y `/me` son lo mismo: se unifica en `/me` (R31). |
| `PUT /cuenta/atributos` | `PUT /me/atributos` | Reemplazo completo de la colección: PUT es correcto (R3). |
| `PUT /cuenta/atributos/:clave`<br>`DELETE /cuenta/atributos/:clave` | `PUT /me/atributos/:clave`<br>`DELETE /me/atributos/:clave` | Sin cambios de método. |
| `PATCH /cuenta/atributos/:clave/visibilidad` | `PATCH /me/atributos/:clave` | La visibilidad es un campo del atributo, no un sub-recurso: `{ "visibilidad": "..." }` (R1, R21). |
| `GET /cuenta/bloqueados` | `GET /me/bloqueos` | Mismo nombre que el recurso que se crea con PUT (ver Relaciones). |
| `GET /cuenta/silenciados` | `GET /me/silencios` | Ídem. |
| `GET /cuenta/guardados` | `GET /me/guardados` | Ídem; unifica con `PUT /me/guardados/:id`. |
| `GET /cuenta/memoria` | `GET /me/memoria` | Solo cambia el prefijo. |

### Usuarios y relaciones

| Antes | Ahora | Por qué |
|---|---|---|
| `GET /usuarios/:username/perfil`<br>`GET /usuarios/:username/contadores` | `GET /usuarios/:username` | El usuario ES el recurso; `/perfil` sobra. Los contadores son campos de esa representación, no otro endpoint (R1, R22). |
| `GET /usuarios/:username/atributos` | = sin cambios | Sin cambios. |
| `GET /usuarios/:username/seguidores`<br>`GET /usuarios/:username/seguidos` | = sin cambios | Sin cambios. |
| `GET /usuarios/:username/vinculo` | = sin cambios | Sin cambios de ruta, pero hoy figura como Público y depende de quién mira: debe ser Sesión (R17). |
| `POST /usuarios/:username/seguir`<br>`DELETE /usuarios/:username/seguir` | `PUT /me/seguidos/:username`<br>`DELETE /me/seguidos/:username` | Seguir es crear MI relación con alguien: PUT es idempotente (repetirlo no duplica; R4, R15) y el verbo sale de la URL (R1). 201 si se creó, 200 si ya existía, 202 si queda pendiente de aprobación. |
| `POST /usuarios/:username/cercano`<br>`DELETE /usuarios/:username/cercano` | `PUT /me/cercanos/:username`<br>`DELETE /me/cercanos/:username` | Mismo patrón. |
| `POST /usuarios/:username/bloquear`<br>`DELETE /usuarios/:username/bloquear` | `PUT /me/bloqueos/:username`<br>`DELETE /me/bloqueos/:username` | Mismo patrón, y coincide con `GET /me/bloqueos`. |
| `POST /usuarios/:username/silenciar`<br>`DELETE /usuarios/:username/silenciar` | `PUT /me/silencios/:username`<br>`DELETE /me/silencios/:username` | Mismo patrón. |
| `POST /usuarios/:username/amistad`<br>`DELETE /usuarios/:username/amistad`<br>`POST /usuarios/:username/mejor`<br>`DELETE /usuarios/:username/mejor`<br>`POST /usuarios/:username/pareja`<br>`DELETE /usuarios/:username/pareja` | `PUT /me/vinculos/:tipo/:username`<br>`DELETE /me/vinculos/:tipo/:username` | Seis endpoints idénticos salvo la palabra. `:tipo` ∈ amistad, mejor, pareja. Proponer y aceptar es el mismo PUT (la respuesta dice si quedó pendiente o activo). |
| `GET /solicitudes` | `GET /me/solicitudes` | Las solicitudes son mías: cuelgan de `/me`. |
| `POST /solicitudes/:username/aceptar`<br>`POST /solicitudes/:username/rechazar` | `PATCH /me/solicitudes/:username` | Aceptar/rechazar es cambiar el estado: `{ "estado": "aceptada"\|"rechazada" }` (R20). |

### Grupos

| Antes | Ahora | Por qué |
|---|---|---|
| `GET /grupos/mios` | `GET /me/grupos` | `/grupos/mios` choca con `/grupos/:slug`: un grupo cuyo slug sea "mios" queda inalcanzable (R2, R31). |
| `POST /grupos` | = sin cambios | Sin cambios. |
| `GET /grupos/:slug`<br>`PATCH /grupos/:slug` | = sin cambios | Sin cambios. |
| `DELETE /grupos/:slug` | = sin cambios | Responder 204 (hoy 200; R5). |
| `POST /grupos/:slug/transferir` | `PATCH /grupos/:slug` | Transferir la propiedad es modificar el campo `propietario` (R20, R21): `{ "propietario": "username" }`, solo el dueño. |
| `GET /grupos/:slug/miembros` | = sin cambios | Sin cambios. |
| `POST /grupos/:slug/miembros`<br>`POST /grupos/:slug/invitar`<br>`POST /grupos/:slug/solicitar` | `PUT /grupos/:slug/miembros/:username` | Tres formas de "agregar a alguien" (hoy `POST /miembros` responde 200 o 201 según el caso). La membresía es un recurso con `estado` (invitado, solicitud, activo): el servidor decide el estado según quién llama y si el grupo es privado, y lo devuelve. |
| `POST /grupos/:slug/aceptar` | `PATCH /grupos/:slug/miembros/:username` | Aceptar una invitación o aprobar una solicitud: `{ "estado": "activo" }`. |
| `POST /grupos/:slug/rechazar`<br>`DELETE /grupos/:slug/salir`<br>`DELETE /grupos/:slug/miembros/:username` | `DELETE /grupos/:slug/miembros/:username` | Rechazar, salir y expulsar son lo mismo: eliminar una membresía. Cambia solo quién la ejecuta (R17). |
| `PATCH /grupos/:slug/miembros/:username` | = sin cambios | Sin cambios: cambia `rol` y/o `estado`. |
| `GET /grupos/:slug/membresia` | `GET /grupos/:slug/miembros/me` | Mi membresía es un miembro más; `me` es un alias reservado (hay que prohibir ese username). |

### Postas

| Antes | Ahora | Por qué |
|---|---|---|
| `GET /inicio`<br>`GET /postas` | `GET /postas` | Dos listados de lo mismo (R31, R28). Uno solo, con filtros: `?canal=&q=&autor=&seguidos=true&zona=`. Si sus formas de respuesta hoy difieren, ya es una violación de R28. |
| `POST /postas`<br>`GET /postas/:id`<br>`PATCH /postas/:id` | = sin cambios | Sin cambios (201 + Location al crear). |
| `DELETE /postas/:id` | = sin cambios | Responder 204 (hoy 200). |
| `PATCH /postas/:id/resolver` | `PATCH /postas/:id` | Resolver cambia el estado de la posta: `{ "estado": "resuelta" }` (R20). Cuelga de la misma ruta que editar. |
| `POST /postas/:id/adherir` | `PUT /postas/:id/adhesiones/:tipo` | Adherir con un verbo del canal es MI adhesión de ese tipo: idempotente (R4). |
| `DELETE /postas/:id/adherir/:tipo` | `DELETE /postas/:id/adhesiones/:tipo` | Mismo recurso que el PUT (R2). |
| `POST /postas/:id/guardar`<br>`DELETE /postas/:id/guardar` | `PUT /me/guardados/:id`<br>`DELETE /me/guardados/:id` | Guardar vive en MI colección de guardados, la misma que ya se lista en `/me/guardados`. |
| `POST /postas/:id/reaccion` | `PUT /postas/:id/reacciones/:emoji` | Hoy es `reaccion` (singular, verbo) para crear y `reacciones` (plural) para listar (R27). Idempotente con PUT. |
| `DELETE /postas/:id/reaccion/:emoji` | `DELETE /postas/:id/reacciones/:emoji` | Mismo recurso. |
| `GET /postas/:id/reacciones` | = sin cambios | Sin cambios. |
| `POST /postas/:id/encuentro` | `PUT /postas/:id/encuentro` | Hay un solo encuentro por posta: sub-recurso singleton, PUT idempotente (R4). |
| `GET /postas/:id/encuesta` | = sin cambios | Sin cambios. |
| `POST /postas/:id/encuesta` | `PUT /postas/:id/encuesta/voto` | Votar es crear o reemplazar MI voto: repetirlo no suma otro (R4, R15). |
| `GET /postas/:id/juicio` | = sin cambios | Sin cambios. |
| `GET /postas/:id/seen`<br>`POST /postas/:id/seen` | `GET /postas/:id/vistas`<br>`POST /postas/:id/vistas` | `seen` es el único segmento en inglés (R27). Registrar una vista crea una vista: 202/204. |
| `GET /postas/:id/mensajes`<br>`POST /postas/:id/mensajes` | `GET /postas/:id/comentarios`<br>`POST /postas/:id/comentarios` | "mensajes" significa comentario acá y mensaje directo en `/mensajes`: un mismo término con dos significados (R28). Los comentarios se llaman comentarios. |
| `PATCH /postas/:id/mensajes/:mensajeId`<br>`DELETE /postas/:id/mensajes/:mensajeId` | `PATCH /comentarios/:id`<br>`DELETE /comentarios/:id` | Colección anidada, ítem plano: el id del comentario ya es único, no hace falta repetir la posta (R2: evitar más de 2-3 niveles). |
| `POST /mensajes/:id/reaccion`<br>`DELETE /mensajes/:id/reaccion/:emoji`<br>`GET /mensajes/:id/reacciones` | `PUT /comentarios/:id/reacciones/:emoji`<br>`DELETE /comentarios/:id/reacciones/:emoji`<br>`GET /comentarios/:id/reacciones`<br>`PUT /mensajes/:id/reacciones/:emoji`<br>`DELETE /mensajes/:id/reacciones/:emoji`<br>`GET /mensajes/:id/reacciones` | Hoy un solo juego de rutas sirve a comentarios y directos. Se separan por recurso (R28) y se aplica el mismo patrón de reacciones. |
| `POST /medios`<br>`GET /medios/:id` | = sin cambios | Sin cambios. |

### Conversaciones (mensajes directos)

| Antes | Ahora | Por qué |
|---|---|---|
| `GET /mensajes` | `GET /conversaciones` | La lista de conversaciones es una colección de conversaciones; `?estado=solicitud` filtra las pendientes. |
| `POST /mensajes/directos/:username` | `POST /conversaciones`<br>`POST /conversaciones/:id/mensajes` | Dos pasos claros: abrir (o encontrar) la conversación con `{ "con": "username" }` y enviar un mensaje en ella. Costo: el primer mensaje requiere 2 requests (alternativa: aceptar `mensaje` inicial en el POST). |
| `GET /mensajes/directos/:id` | `GET /conversaciones/:id/mensajes` | Los mensajes son una colección de la conversación; paginación por cursor (R19). |
| `PATCH /mensajes/directos/:id/estado`<br>`POST /mensajes/directos/:id/leido`<br>`POST /mensajes/:conversacion/aceptar`<br>`POST /mensajes/:conversacion/rechazar` | `PATCH /conversaciones/:id` | Cuatro endpoints para cambiar atributos de la misma conversación: `{ "estado": "aceptada"\|"rechazada", "silenciada": bool, "oculta": bool, "leidoHasta": "ISO-8601" }`. "Leído" pasa a ser un marcador, no una acción. |
| `PATCH /mensajes/:id`<br>`DELETE /mensajes/:id` | = sin cambios | Sin cambios, ahora sin ambigüedad: `/mensajes` es solo mensajes directos. |

### Notificaciones, reportes y moderación

| Antes | Ahora | Por qué |
|---|---|---|
| `GET /notificaciones`<br>`GET /notificaciones/contador` | = sin cambios | Sin cambios. |
| `PATCH /notificaciones/:id/leida` | `PATCH /notificaciones/:id` | `leida` es un campo: `{ "leida": true }` (R21). |
| `POST /notificaciones/leer-todas` | = sin cambios | Se conserva como excepción justificada de R20: operación masiva sin recurso natural. Documentarla como tal. |
| `POST /reportes` | = sin cambios | Sin cambios de ruta. Hoy responde "200, 201": crear = 201 siempre; si ya existía un reporte igual, devolver 200 solo si es intencional y documentarlo (R5). |
| `GET /admin/reportes`<br>`PATCH /admin/reportes/:id` | = sin cambios | Sin cambios. |
| `GET /admin/moderacion` | `GET /admin/sanciones` | Asumo que lista las acciones/sanciones vigentes; si es la cola de reportes, ya está cubierta por `/admin/reportes`. |
| `POST /admin/moderacion/actuar` | `POST /admin/sanciones` | Actuar crea una sanción (suspensión, ocultamiento, etc.) con motivo: 201. |
| `POST /admin/moderacion/levantar` | `PATCH /admin/sanciones/:id` | Levantar = `{ "estado": "levantada" }`. No se borra: la auditoría es de solo inserción y conviene conservar la historia. |
| `GET /admin/auditoria`<br>`GET /admin/carpeta` | = sin cambios | Sin cambios. (No sé qué devuelve `/admin/carpeta`; el nombre no describe su contenido.) |
| `GET /admin/users` | `GET /admin/usuarios` | Idioma (R27). |
| `DELETE /admin/users/:id` | `DELETE /admin/usuarios/:id` | Idioma. |
| `PATCH /admin/users/:id/restaurar`<br>`PATCH /admin/users/:id/rol` | `PATCH /admin/usuarios/:id` | Restaurar y cambiar rol son campos del usuario: `{ "rol": "..." }` o `{ "eliminado": false }`. Autorizar por campo en el servidor (R17). |

## Lista nueva completa (131 endpoints)

**Sistema y metadatos** (15)

```http
GET /health
HEAD /health
GET /health/ready
GET /legales/normas
GET /legales/privacidad
GET /legales/terminos
POST /me/aceptaciones
GET /canales
GET /canales/:canal/plantilla
GET /eventos
GET /postas/:id/tarjeta
GET /enlaces/vista-previa?url=
GET /usuarios?q=
GET /grupos?q=
GET /me/sugerencias/usuarios
```

**Sesión, registro y seguridad de acceso** (17)

```http
POST /sesiones
DELETE /sesiones/actual
POST /usuarios
GET /me
POST /sesiones/2fa
GET /me/2fa
POST /me/2fa
PATCH /me/2fa
POST /me/verificaciones
PATCH /me/verificaciones/:canal
PATCH /me/contacto
GET /me/contacto
POST /recuperaciones
POST /recuperaciones/restablecer
GET /sesiones
DELETE /sesiones/:familia
DELETE /sesiones
```

**Cuenta propia (/me)** (20)

```http
DELETE /me
GET /me/ajustes
PATCH /me/ajustes
GET /me/perfil
PATCH /me/perfil
PATCH /me/contrasena
POST /me/exportaciones
GET /me/exportaciones/:id
GET /push/clave-publica
POST /me/suscripciones-push
DELETE /me/suscripciones-push/:id
GET /me/atributos
PUT /me/atributos
PUT /me/atributos/:clave
DELETE /me/atributos/:clave
PATCH /me/atributos/:clave
GET /me/bloqueos
GET /me/silencios
GET /me/guardados
GET /me/memoria
```

**Usuarios y relaciones** (17)

```http
GET /usuarios/:username
GET /usuarios/:username/atributos
GET /usuarios/:username/seguidores
GET /usuarios/:username/seguidos
GET /usuarios/:username/vinculo
PUT /me/seguidos/:username
DELETE /me/seguidos/:username
PUT /me/cercanos/:username
DELETE /me/cercanos/:username
PUT /me/bloqueos/:username
DELETE /me/bloqueos/:username
PUT /me/silencios/:username
DELETE /me/silencios/:username
PUT /me/vinculos/:tipo/:username
DELETE /me/vinculos/:tipo/:username
GET /me/solicitudes
PATCH /me/solicitudes/:username
```

**Grupos** (10)

```http
GET /me/grupos
POST /grupos
GET /grupos/:slug
PATCH /grupos/:slug
DELETE /grupos/:slug
GET /grupos/:slug/miembros
PUT /grupos/:slug/miembros/:username
PATCH /grupos/:slug/miembros/:username
DELETE /grupos/:slug/miembros/:username
GET /grupos/:slug/miembros/me
```

**Postas** (30)

```http
GET /postas
POST /postas
GET /postas/:id
PATCH /postas/:id
DELETE /postas/:id
PUT /postas/:id/adhesiones/:tipo
DELETE /postas/:id/adhesiones/:tipo
PUT /me/guardados/:id
DELETE /me/guardados/:id
PUT /postas/:id/reacciones/:emoji
DELETE /postas/:id/reacciones/:emoji
GET /postas/:id/reacciones
PUT /postas/:id/encuentro
GET /postas/:id/encuesta
PUT /postas/:id/encuesta/voto
GET /postas/:id/juicio
GET /postas/:id/vistas
POST /postas/:id/vistas
GET /postas/:id/comentarios
POST /postas/:id/comentarios
PATCH /comentarios/:id
DELETE /comentarios/:id
PUT /comentarios/:id/reacciones/:emoji
DELETE /comentarios/:id/reacciones/:emoji
GET /comentarios/:id/reacciones
PUT /mensajes/:id/reacciones/:emoji
DELETE /mensajes/:id/reacciones/:emoji
GET /mensajes/:id/reacciones
POST /medios
GET /medios/:id
```

**Conversaciones (mensajes directos)** (7)

```http
GET /conversaciones
POST /conversaciones
POST /conversaciones/:id/mensajes
GET /conversaciones/:id/mensajes
PATCH /conversaciones/:id
PATCH /mensajes/:id
DELETE /mensajes/:id
```

**Notificaciones, reportes y moderación** (15)

```http
GET /notificaciones
GET /notificaciones/contador
PATCH /notificaciones/:id
POST /notificaciones/leer-todas
POST /reportes
GET /admin/reportes
PATCH /admin/reportes/:id
GET /admin/sanciones
POST /admin/sanciones
PATCH /admin/sanciones/:id
GET /admin/auditoria
GET /admin/carpeta
GET /admin/usuarios
DELETE /admin/usuarios/:id
PATCH /admin/usuarios/:id
```

## Excepciones que conservo (con la justificación que exige tu regla 20)

* `POST /sesiones/2fa`: segundo paso de un login; no hay recurso natural.
* `POST /recuperaciones/restablecer`: comando de dominio (cambia la contraseña con un token de un solo uso).
* `POST /notificaciones/leer-todas`: operación masiva.
* `GET /eventos`: es un `GET` con `Upgrade` a WebSocket (101), no un recurso JSON.

## Qué decidir antes de implementarlo

* **Es un cambio incompatible (R8).** Si todavía no hay clientes externos, es el mejor momento: cambialo todo de una vez bajo `/v1`. Con clientes, publicá `/v1` como está y las rutas nuevas como `/v2`.
* **Lo que asumí sin ver el código:** que `GET /lista` es readiness, que `GET /admin/moderacion` lista sanciones, y que un mismo `POST /miembros` hoy hace unirse e invitar. Si alguna es distinta, el mapeo de esa fila cambia.
* **Vínculos bilaterales (`/me/vinculos/:tipo/:username`).** Verificá si `amistad`, `mejor` y `pareja` pueden coexistir con la misma persona; si no, el `:tipo` debería ser un campo y no un segmento.
* **Primer mensaje en 2 requests.** `POST /conversaciones` + `POST /conversaciones/:id/mensajes` es más limpio pero más lento para el usuario. Si molesta, aceptá un `mensaje` inicial en el primer `POST` (R22: simple antes que ingenioso).
* **Orden sugerido para migrar:** (1) renombres de idioma y fusiones `/cuenta` → `/me`; (2) `PUT`/`DELETE` de relaciones; (3) conversaciones/comentarios; (4) 2FA y verificaciones; (5) códigos de estado y paginación.
