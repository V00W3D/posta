# Posta — Tareas

Backlog → To-do → Doing → Done · Horas estimadas · Alcance: `TFI` (entrega, ≤ 95 h) o `Ext` (red social completa, después)

---

# ÉPICA FUND — Fundaciones

### FUND-01 — Tabla única `tokens` (sesión, verificación y recuperación)

**Estado:** Done · **Alcance:** TFI · **Horas:** 5 · **Depende de:** —
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29

**En el repo hoy:** tres tablas separadas: `sessions` (con `token_hash`, `refresh_token_hash` y `device_id`), `refresh_tokens` (familia, `usado_at`) y `user_tokens` (kind, `token_hash`, payload, `expires_at`, `used_at`), más `devices` y `device_types`. El refresh está duplicado (columna en `sessions` y tabla `refresh_tokens`).

**Historia:** Como desarrollador quiero un único lugar donde vivan todos los tokens, para escribir una sola vez cómo se emiten, validan, consumen y revocan.

**Decisión de diseño:** un token de sesión y un código de verificación son lo mismo: un secreto aleatorio que se guarda con hash y tiene vencimiento. Solo cambian `kind` y duración. Una sola tabla no tiene ningún problema de seguridad; la seguridad la dan el hash, el vencimiento y la revocación, no la cantidad de tablas. La sesión es **un único token opaco guardado en una cookie HttpOnly**; se elimina el par access/refresh.

**Datos — tabla `tokens`:**

1. `id` uuid, `user_id` (FK, cascade).
2. `kind`: `session` | `verify_email` | `verify_phone` | `recovery` | `email_change`.
3. `token_hash` único. Tokens largos (sesión, recuperación): 32 bytes aleatorios en base64url, guardados con SHA-256. Códigos de 6 dígitos: `HMAC-SHA256(secreto, user_id|kind|código)`. Incluir `user_id` y `kind` evita que dos usuarios con el mismo código choquen contra el índice único; el código se busca por `(user_id, kind)` y se compara en tiempo constante.
4. `family_id` (uuid, nullable): agrupa la cadena de rotación de una sesión.
5. `persistente` (boolean): si la cookie sobrevive al cierre del navegador.
6. `payload` (texto, nullable): dato asociado, p. ej. el email nuevo en `email_change`.
7. `intentos` (smallint, default 0): fallos de un código.
8. `ip`, `user_agent`, `created_at`, `last_seen_at`, `expires_at`, `used_at`, `revoked_at`.
9. Índices: `(user_id, kind)`, `(family_id)`, único `(token_hash)`.

**El desarrollador puede:**

1. Emitir un token de cualquier tipo con una sola llamada `tokens.emitir({userId, kind, ttl, payload?})`.
2. Buscar un token por su valor en claro (se hashea internamente) y verificar vigencia.
3. Consumir un token de un solo uso (marca `used_at`; un segundo uso falla).
4. Revocar un token, una familia entera o todos los tokens de un usuario (opcionalmente por `kind`).
5. Limpiar tokens vencidos con una función que después llama un job.

**El sistema:**

1. Al emitir un token de un `kind` de un solo uso, invalida los vigentes del mismo `(user, kind)`.
2. Nunca guarda ni loguea un token en claro (excepción: el canal simulado de códigos escribe el código al log).
3. Devuelve el mismo error para token inexistente, vencido, usado o revocado.
4. Corta un código tras 5 intentos fallidos.

**Migración `0010_tokens` (reversible):**

1. Crea `tokens`. Elimina `sessions`, `refresh_tokens` y `user_tokens`.
2. Es destructiva: hay que leer qué pisa antes de correrla. Las sesiones vigentes se pierden (todos vuelven a loguearse); es aceptable.
3. `devices` y `device_types`: decidir si se eliminan (`ip` y `user_agent` pasan a `tokens`).
4. `schema.ts` queda espejo de la migración.

**Se envía al usuario:** Nada nuevo a la vista. Las sesiones abiertas se cierran una sola vez y cada usuario vuelve a iniciar sesión; el resto de los flujos se comporta igual.

**Criterios de aceptación:**

- [ ] Existe `tokens` y las tres tablas viejas ya no existen.
- [ ] Ningún servicio de auth toca la base de tokens salvo a través de `tokens.*`.
- [ ] Test: emitir, consumir dos veces (el segundo falla), vencido, revocado y revocar familia.
- [ ] Test: código con 5 intentos fallidos queda bloqueado.
- [ ] Test: un token nunca aparece en claro en la base.

---

### FUND-02 — Contratos y límites únicos en `shared`

**Estado:** Done · **Alcance:** TFI · **Horas:** 3 · **Depende de:** —
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29

**En el repo hoy:** `shared/src/` tiene `limites.ts`, `esquemas.ts`, `errores.ts`, `posta.ts`. Hay reglas duplicadas: `validarFotoUrl` y `validarBio` se declaran "espejo del frontend"; los atributos se validan dos veces (Valibot en el controlador y `validarSet` a mano); el 30/160/20/500 aparece suelto.

**Historia:** Como desarrollador quiero que cada regla exista una sola vez, para que backend y frontend no se contradigan.

**El desarrollador puede:**

1. Importar de `posta-shared` los esquemas de username, email, clave, bio, foto, atributos, coordenadas y paginación.
2. Importar los enums únicos: `tipo_cuenta`, `sexo`, `rol`, `visibilidad`, `tipo_vinculo`, `estado_vinculo`, `tipo_ocupante`, `contexto_mensaje`, `tipo_objeto`, `tipo_notificacion`, `motivo_reporte`.

**El sistema:**

1. Rechaza en backend y frontend exactamente las mismas entradas, con el mismo mensaje.
2. Elimina `validarSet`, `validarBio` y `validarFotoUrl` manuales a favor del esquema compartido.

**Se envía al usuario:** El mismo mensaje de error, con el mismo campo, en el formulario y en la API para una misma regla.

**Criterios de aceptación:**

- [ ] Un grep de CI no encuentra los límites de estas reglas fuera de `limites.ts`.
- [ ] Test en `shared`: cada esquema acepta lo válido y rechaza lo inválido con el campo indicado.
- [ ] El frontend valida con el mismo esquema que el backend.

---

### FUND-03 — Handler único con params, query y body, y paginación común

**Estado:** Done · **Alcance:** TFI · **Horas:** 3 · **Depende de:** FUND-02
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29

**En el repo hoy:** `utils/handlers.ts` valida params (404 sin oráculo) y body (400 con campo) con cuatro sobrecargas; la query se parsea a mano (`Number(...) || 20` en el feed, `c.req.query('clave')` en el mapa). La paginación del feed pone `X-Total-Count` y `X-Has-More`.

**Historia:** Como desarrollador quiero declarar params, query y body en un solo lugar, para que todo endpoint valide igual.

**El desarrollador puede:**

1. Declarar `handler({params, query, body, handler})` y recibir los tres ya validados y tipados.
2. Usar `paginacion(c)` que devuelve `{limit, offset}` acotados y setea los headers.
3. Envolver un endpoint con `idempotente(c, fn)`: un reintento con la misma `Idempotency-Key` devuelve la misma respuesta. Hoy solo existe en el alta de postas (`idempotencia.ts`, en memoria, 24 h, por instancia).

**El sistema:**

1. Responde 404 (sin distinguir "inválido" de "no existe") ante un `:id` mal formado.
2. Responde 400 `{code, message, field}` ante query o body inválidos.
3. Acota `limit` a un máximo y `offset` a mayor o igual a 0.

**Se envía al usuario:** Respuestas uniformes: 404 para un `:id` mal formado, 400 `{code, message, field}` para query o body inválido y encabezados de paginación en todos los listados.

**Criterios de aceptación:**

- [ ] Feed, mapa, guardados y admin usan `paginacion(c)`.
- [ ] Ningún controlador lee `c.req.query` directamente.
- [ ] Test: `limit` fuera de rango, `offset` negativo y query con basura.

---

### FUND-04 — Guards únicos: sesión, rol, dueño y origen

**Estado:** Done · **Alcance:** TFI · **Horas:** 3 · **Depende de:** FUND-01
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29

**En el repo hoy:** `auth/guard.ts` con `requerirSesion`, `usuarioOpcional` y `usuarioDe(c)`. La regla "solo el autor" (403 ajeno) está repetida en cada servicio de postas.

**Historia:** Como desarrollador quiero un guard por cada tipo de permiso, para no repetir comparaciones en cada servicio.

**El desarrollador puede:**

1. Proteger una ruta con `requerirSesion`, `requerirRol('admin')` o `requerirDueño(resolver)`.
2. Aplicar `exigirOrigen` a toda ruta que muta (POST, PUT, PATCH, DELETE).

**El sistema:**

1. `requerirSesion` valida la cookie contra `tokens`, carga `c.user` y rechaza cuentas borradas (y suspendidas, cuando MOD-02 las introduzca).
2. `requerirDueño` devuelve 404 si el recurso no existe y 403 si es de otro. **Decisión:** 403 solo para recursos públicos (postas, grupos), cuya existencia ya es visible; para recursos privados (mensajes directos, borradores, sesiones) devuelve 404 en ambos casos, sin oráculo.
3. `exigirOrigen` compara `Origin` con la lista permitida y devuelve 403 si no coincide o falta. Reemplaza a los chequeos de `Origin` que hoy solo tienen `/auth/refresh` y `/logout`: al dejar de usar Bearer, **toda** mutación depende de la cookie.

**Se envía al usuario:** 401 sin sesión, 403 ante rol, dueño u `Origin` incorrecto, y 404 ante un recurso inexistente o privado.

**Criterios de aceptación:**

- [ ] Todas las rutas de `/admin/*` pasan por el mismo guard de rol.
- [ ] Editar, borrar, resolver y mover una posta ajena da 403 por un solo guard.
- [ ] Test: mutación sin `Origin` o con `Origin` ajeno da 403.

---

### FUND-05 — Rate-limit por políticas

**Estado:** Done · **Alcance:** TFI · **Horas:** 2 · **Depende de:** FUND-04
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29

**En el repo hoy:** contadores en memoria por instancia en `auth/services/limites.ts` (ADR 0004), solo login, verify y recovery.

**Historia:** Como desarrollador quiero declarar los límites de uso en un solo archivo, para que ninguna ruta tenga reglas propias.

**El desarrollador puede:** declarar en un único archivo las políticas (`login`, `register`, `verify`, `recovery`, `posta_crear`, `mapa_buscar`, `reportar`, `mensaje`, `seguir`) y aplicar `limitar('politica')` a una ruta.

**El sistema:**

1. Cuenta por IP, por usuario o por identificador según la política.
2. Responde 429 con `Retry-After` y el mismo cuerpo de error uniforme.

**Se envía al usuario:** 429 con `Retry-After` y el cuerpo de error uniforme; en pantalla, "esperá e intentá de nuevo".

**Criterios de aceptación:**

- [ ] Una tabla de políticas; ninguna ruta define límites propios.
- [ ] Test: excedida la política, 429 con `Retry-After`; pasada la ventana vuelve a permitir.

---

### FUND-06 — Helpers de test y suite de conformidad

**Estado:** Done · **Alcance:** TFI · **Horas:** 2 · **Depende de:** FUND-03
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29

**En el repo hoy:** 13 archivos de test; `req()` se redefine en cada uno; el aislamiento es un sufijo aleatorio por archivo; `contrato-db` salta sin `TEST_PG_DB`.

**Historia:** Como desarrollador quiero helpers y una suite de conformidad, para que una ruta nueva no pueda saltarse las reglas comunes sin que un test falle.

**El desarrollador puede:**

1. Usar `tests/helpers.ts` con `req()`, `registrar()`, `loguear()` (devuelve un cliente con cookie), `postaDe()`.
2. Correr una suite parametrizada sobre el registro de rutas.

**El sistema (suite de conformidad):**

1. Toda ruta que muta exige sesión, salvo las declaradas públicas.
2. Todo `:id` malformado da 404.
3. Toda respuesta omite `pass_hash` y `token_hash`.
4. Toda mutación sin `Origin` válido da 403.

**Se envía al usuario:** Nada directo; el efecto es que una ruta que filtre datos sensibles o no exija sesión hace fallar la suite antes de llegar a producción.

**Criterios de aceptación:**

- [ ] Ningún test redefine `req()`.
- [ ] Una ruta nueva que no esté en el registro hace fallar la suite.
- [ ] Solo corre contra `TEST_PG_DB=posta_test`.

---

### FUND-07 — Migraciones y snapshots saneados

**Estado:** Done · **Alcance:** TFI · **Horas:** 3 · **Depende de:** FUND-01
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29

**En el repo hoy:** el journal llega a `0009_flex_disponible`, pero los snapshots de drizzle-kit solo existen hasta `0002`; `drizzle-kit generate` partiría de un estado viejo. Tablas `posta_borradores` y `posta_borrador_mensajes` reservadas sin uso; se eliminan con una migración reversible. `postas.pos_x/pos_y` y `PATCH /postas/:id/posicion` son legado del tablero dado de baja.

**Historia:** Como desarrollador quiero migraciones y snapshots que coincidan con el schema, para crear la base desde cero y generar cambios nuevos sin sorpresas.

**El desarrollador puede:** generar migraciones nuevas sin que drizzle-kit proponga recrear tablas existentes, y correr todas las migraciones sobre una base vacía.

**El sistema:** el snapshot y el journal coinciden con `schema.ts` y con las migraciones SQL.

**Semilla:** los catálogos (`roles`, `sexes`, `categorias`, `plantillas`, `zones`, `device_types`) hoy se cargan copiándolos de la base de desarrollo con `pg_dump` (README, smoke E2E); no hay semilla versionada. Se agrega `bun run db:seed`, idempotente, que deja la base lista para cualquier entorno.

**Decisiones a tomar:** las tablas de borradores se eliminan (ya no hay asistente de IA en el proyecto); borrar o conservar el endpoint de posición y sus columnas.

**Se envía al usuario:** Nada directo; una base nueva queda lista con sus catálogos y una migración con drift falla en CI.

**Criterios de aceptación:**

- [ ] Las migraciones corren limpias sobre `posta_test` desde cero.
- [ ] Un chequeo de CI detecta drift entre `schema.ts` y las migraciones.
- [ ] Test: `db:seed` corrido dos veces deja los mismos datos y una base vacía queda funcional.
- [ ] `posta_borradores` y `posta_borrador_mensajes` ya no existen en el schema ni en las migraciones nuevas.
- [ ] Lo eliminado se elimina con migración reversible y sin dejar código muerto.

---

### FUND-08 — Interacciones unificadas (guardar, adherir, reaccionar)

**Estado:** Done · **Alcance:** Ext · **Horas:** 3 · **Depende de:** FUND-02
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** `posta_guardados` (user, posta) y `posta_adhesiones` (user, posta, tipo, monto) son la misma relación usuario–posta con distinto tipo.

**Historia:** Como desarrollador quiero una sola tabla de interacciones, para que guardar, adherir y reaccionar compartan lógica y endpoints.

**Datos — tabla `posta_interacciones`:** `id`, `posta_id`, `user_id`, `tipo` (`guardado` | `adhesion:<tipo>` | `reaccion:<tipo>`), `monto` nullable, `created_at`; único `(posta_id, user_id, tipo)`.

**El desarrollador puede:**

1. Llamar `interactuar(posta, usuario, tipo)` y `desinteractuar(...)` para guardar, adherir o reaccionar, sin escribir cada caso.
2. Obtener los conteos de una lista de postas con una sola consulta agrupada.

**El sistema:**

1. Un solo servicio `interactuar(posta, usuario, tipo)` idempotente y `desinteractuar`.
2. Los conteos por posta salen de una sola consulta agrupada por `tipo`.
3. Los endpoints actuales (`/postas/:id/guardar`, `/adherir`) siguen respondiendo igual.

**Migración `0011_interacciones` (reversible):** copia `posta_guardados` y `posta_adhesiones` a la tabla nueva y luego las elimina; leer qué pisa antes de correrla.

**Se envía al usuario:** Los mismos contratos HTTP de hoy: 201 o 200 al guardar o adherir, con los conteos actualizados.

**Criterios de aceptación:**

- [ ] Los contratos HTTP existentes no cambian.
- [ ] Test: idempotencia, conteos, único por tipo, la migración preserva los datos.

---

# ÉPICA AUTH — Cuentas y sesión

### AUTH-01 — Registrarse (API)

**Estado:** Done · **Alcance:** TFI · **Horas:** 2 · **Depende de:** FUND-01, FUND-02, FUND-03, FUND-05
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29

**En el repo hoy:** `POST /register` devuelve 201 solo con `{user_id}`; `users` tiene `vemail` y `vphone` (dato verificado), `tipo_cuenta`, `sex_id`, `user_names` (kind, name, position). La idempotencia existe hoy solo en el alta de postas; el registro no la tiene.

**Historia:** Como visitante quiero crear una cuenta para tener mi caja en la ciudad.

**El usuario puede enviar:** username, email, contraseña, nombre, segundos nombres (opcional), apellidos (arreglo), sexo, tipo de cuenta (`persona` por defecto o `empresa`) y teléfono (opcional).

**El sistema:**

1. Valida cada campo con el esquema compartido (FUND-02).
2. Verifica unicidad de username y email sin distinguir mayúsculas; una carrera entre dos altas iguales termina en 409, no en 500.
3. Guarda la contraseña con Argon2 (`Bun.password`), asigna el rol por defecto y `deleted=false`.
4. Guarda nombres en `user_names` con su posición.
5. En la misma transacción, asigna la parcela del usuario (MAPA-01) cuando exista.
6. Si llega `Idempotency-Key`, un reintento devuelve el mismo resultado sin crear otro usuario.
7. No emite token, no setea cookie, no inicia sesión.

**Se envía al usuario:**

- 201 con `{user_id}` y nada más.
- 409 con `{code, field}` indicando si choca el username o el email.
- 400 con `{code, field, message}` indicando el campo inválido.
- 429 si excede la política `register`.

**Reglas de negocio:** username 3–30, email válido, clave de 8+ con mayúscula, minúscula, número y símbolo, al menos un apellido, sexo existente.

**Criterios de aceptación:**

- [ ] Test 201 con hash Argon2 en la base.
- [ ] Test 409 por username (con otra capitalización) y por email.
- [ ] Test 400 por cada regla de clave incumplida.
- [ ] Test de idempotencia y de carrera.
- [ ] La respuesta no trae `Set-Cookie` ni `token`.

---

### AUTH-02 — Registrarse (pantalla `/register`)

**Estado:** Done · **Alcance:** TFI · **Horas:** 2 · **Depende de:** AUTH-01
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29

**En el repo hoy:** `routes/register/+page.svelte` (14.8K) con formulario propio.

**Historia:** Como visitante quiero un formulario claro y validado, para crear mi cuenta sin errores confusos.

**El usuario puede:**

1. Completar un formulario en dos columnas, **Cuenta** (usuario, email, teléfono opcional con prefijo +54, contraseña, repetir contraseña) y **Persona** (nombre, segundos nombres, apellidos separados por coma, sexo, tipo de cuenta).
2. Mostrar u ocultar cada contraseña con el ojo.
3. Elegir sexo con iconos y tipo de cuenta con la ayuda "Empresa es para negocios, clubes e instituciones".

**El sistema:**

1. Valida cada campo al salir de él y al enviar, con el esquema compartido.
2. Muestra los criterios de la clave y cuáles cumple.
3. Deshabilita **Crear cuenta** con spinner mientras envía y evita el doble envío.
4. Convierte los apellidos separados por coma en un arreglo sin vacíos.

**Se envía al usuario:**

- Éxito: toast y redirección a `/login` (no entra directo).
- Error 409: mensaje junto al campo que choca; el formulario conserva lo escrito.
- Error 429: "esperá e intentá de nuevo".

**Criterios de aceptación:**

- [ ] Test de cada regla inline.
- [ ] Test del payload (apellidos como arreglo).
- [ ] Test: un 409 conserva el formulario.
- [ ] Labels asociados, foco visible y navegable por teclado.

---

### AUTH-03 — Iniciar sesión (API y emisión de la cookie)

**Estado:** Done · **Alcance:** TFI · **Horas:** 3 · **Depende de:** FUND-01, FUND-04, FUND-05
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29

**En el repo hoy:** `POST /login` devuelve `{token, user_id, username}`, access de 15 min por Bearer y refresh en cookie `posta_rt`. **Este cambio es incompatible:** el body deja de traer `token`; la sesión viaja solo en la cookie.

**Historia:** Como usuario registrado quiero entrar con mi usuario o mi email para usar mi cuenta.

**El usuario puede enviar:** un único campo `identifier` (username o email), la contraseña y la opción `recordarme`.

**El sistema:**

1. Busca por username o por email, sin distinguir mayúsculas.
2. Verifica la clave con Argon2. Si el usuario no existe, verifica igual contra un hash dummy para igualar el tiempo.
3. Rechaza las cuentas borradas con el mismo error genérico. La suspensión llega con MOD-02: una cuenta suspendida, **solo si la contraseña es correcta**, recibe 403 `{code: 'suspendida', hasta}`; con contraseña incorrecta sigue el 401 genérico, así que no se revela nada a un tercero.
4. Emite un token `session` (FUND-01) con `family_id` nuevo y `persistente = recordarme`.
5. Setea la cookie `posta_sid`: HttpOnly, Path `/`, `SameSite` y `Secure` según entorno. Con `recordarme` lleva `Max-Age` de 30 días; sin él es cookie de sesión (muere al cerrar el navegador).
6. Vencimiento en el servidor: 30 días con recordarme, 24 horas sin él.
7. Limita intentos con la política `login`.

**Se envía al usuario:**

- 200 con `{user_id, username, tipo_cuenta, rol}` y `Set-Cookie`.
- 401 genérico e idéntico ante usuario inexistente, clave errónea y cuenta borrada (mismo cuerpo, mismo status, tiempo similar).
- 429 con `Retry-After`.

**Notas de despliegue:** si la SPA y la API viven en sitios distintos, la cookie necesita `SameSite=None; Secure`; si comparten dominio registrable (`app.` y `api.`), alcanza con `Lax`.

**Criterios de aceptación:**

- [ ] Test login por username y por email.
- [ ] Test: el 401 es idéntico en los tres casos.
- [ ] Test: la cookie lleva los flags esperados y `Max-Age` solo con `recordarme`.
- [ ] El body no contiene ningún token.

---

### AUTH-04 — Iniciar sesión (pantalla `/login`)

**Estado:** Done · **Alcance:** TFI · **Horas:** 2 · **Depende de:** AUTH-03, AUTH-06
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29

**En el repo hoy:** `routes/login/+page.svelte`.

**Historia:** Como usuario registrado quiero una pantalla de acceso simple, para entrar rápido y volver a lo que estaba haciendo.

**El usuario puede:**

1. Escribir usuario o email y contraseña (con ojo).
2. Tildar **Recuérdame** (activo por defecto).
3. Ver el aviso "Tenés Bloq Mayús activado" (icono de flecha) mientras escribe la clave.
4. Ir a **¿Olvidaste tu contraseña?** (`/account-recovery`) o a **Registrate**.

**El sistema:**

1. Muestra el icono de entrar en el encabezado y el botón **Entrar** con estado "Entrando…".
2. Ante el éxito, actualiza el store de sesión y redirige a `?redirect=` (solo rutas internas) o a `/mapa`.
3. Redirige lejos de `/login` a quien ya tiene sesión.

**Se envía al usuario:**

- Ante 401, un mensaje genérico que no dice qué falló.
- Ante 429, "esperá e intentá de nuevo".

**Criterios de aceptación:**

- [ ] Test de redirección a la vista pedida y a `/mapa` por defecto.
- [ ] Test: `redirect` externo se ignora.
- [ ] Test del aviso de Bloq Mayús.
- [ ] Test: 401 muestra el mensaje genérico.

---

### AUTH-05 — Validar la sesión en cada request, `GET /auth/me` y rotación con detección de robo

**Estado:** Done · **Alcance:** TFI · **Horas:** 3 · **Depende de:** FUND-01, AUTH-03
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** `POST /auth/refresh` con rotación por familia y reuso que revoca la familia. Con el token único, esa protección pasa al propio token de sesión y `/auth/refresh` desaparece.

**Historia:** Como usuario quiero que mi sesión siga viva sin pedirme la clave a cada rato y que se cierre sola ante un robo, para usar la app cómodo y seguro.

**El sistema:**

1. En cada request con cookie: busca el token `session`, valida que no esté vencido ni revocado y que el usuario esté activo, y carga `c.user`.
2. Actualiza `last_seen_at` como máximo una vez por minuto.
3. **Rotación:** si el token tiene más de 15 minutos, emite uno nuevo de la misma familia, marca el viejo con `used_at` y setea la cookie nueva.
4. El token viejo sigue valiendo 30 segundos (para pestañas que mandaron requests en paralelo).
5. **Detección de robo:** si llega un token ya usado pasada esa gracia, revoca la familia entera, borra la cookie y responde 401.
6. `GET /auth/me` devuelve el usuario de la sesión o 401 sin más detalle.

**El usuario puede:** cerrar y reabrir la pestaña, o abrir varias a la vez, sin que se le pida entrar de nuevo mientras la sesión sea válida.

**Se envía al usuario:**

- `GET /auth/me`: `{user_id, username, tipo_cuenta, rol}` o 401.
- Cookie renovada de forma transparente cuando rota.
- 401 uniforme (sin oráculo) ante cookie ausente, inválida, vencida o revocada.

**Criterios de aceptación:**

- [ ] Test: rotación tras 15 minutos usando el reloj inyectable.
- [ ] Test: el token viejo funciona dentro de la gracia y no después.
- [ ] Test: reuso fuera de la gracia revoca la familia y el token nuevo también deja de valer.
- [ ] Test: cuenta borrada o suspendida da 401.
- [ ] Se elimina `POST /auth/refresh`, con su ruta, handler y tests.

---

### AUTH-06 — Estado de sesión en el cliente, "recuérdame" y pestañas sincronizadas

**Estado:** Done · **Alcance:** TFI · **Horas:** 2 · **Depende de:** AUTH-05
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** `stores/session.svelte.ts` guarda el access en memoria y `posta.user_id`, `posta.username` y `posta.remember` en localStorage. **Bug:** con `remember=false` igual escribe user_id y username (las dos ramas hacen lo mismo), y `esAutor()` puede dar `true` sin sesión real. El cliente HTTP hace refresh silencioso y manda Bearer.

**Historia:** Como usuario quiero que la app sepa quién soy al abrirla, para no ver pantallas equivocadas ni perder mi sesión entre pestañas.

**El usuario puede:** recargar la página y seguir dentro; abrir otra pestaña y estar logueado; cerrar sesión en una pestaña y que las demás salgan solas.

**El sistema:**

1. El cliente HTTP manda `credentials: 'include'`; no hay Bearer ni refresh silencioso.
2. Al arrancar, `session.iniciar()` llama a `GET /auth/me`; mientras responde, `session.cargando` es `true` y la interfaz no parpadea a "anónimo".
3. `session.usuario` guarda `{id, username, tipo_cuenta, rol}` solo en memoria.
4. `session.esAutor(id)` es `true` solo si hay usuario cargado y el id coincide.
5. **No se escribe nada en localStorage ni sessionStorage.** "Recuérdame" solo se envía al login.
6. Ante un 401 en una acción o en una ruta protegida, limpia la sesión y navega a `/login?redirect=`, una sola vez y sin bucles. El 401 de `GET /auth/me` al arrancar **no** redirige: significa "visitante" y las vistas públicas (feed, mapa, perfiles) siguen abiertas.
7. Login y logout se anuncian a las demás pestañas por `BroadcastChannel('posta-auth')`.

**Se envía al usuario:** Sin parpadeo a "anónimo" al recargar; sesión compartida entre pestañas; redirección a `/login?redirect=` solo ante un 401 en algo protegido.

**Criterios de aceptación:**

- [ ] Test: tras login y logout no quedan claves `posta.*` en storage.
- [ ] Test: `esAutor` es `false` sin sesión.
- [ ] Test: un 401 limpia el estado y redirige una sola vez.
- [ ] Test: el evento de logout llega a otra instancia del canal.
- [ ] Se eliminan `refresh-coord`, la clave de logout en storage y el código de Bearer.

---

### AUTH-07 — Cerrar sesión

**Estado:** Done · **Alcance:** TFI · **Horas:** 1 · **Depende de:** AUTH-05, AUTH-06
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29

**En el repo hoy:** `POST /logout` revoca access y familia y limpia la cookie.

**Historia:** Como usuario quiero cerrar mi sesión, para que nadie más use mi cuenta en este dispositivo.

**El usuario puede:** tocar **Cerrar sesión** en la barra lateral.

**El sistema:**

1. Revoca la familia del token `session` y borra la cookie (mismos atributos con los que se creó).
2. Es idempotente: sin cookie, vencida o ya revocada también responde 200.
3. En el cliente: limpia el estado, anuncia el logout a las demás pestañas y navega a `/feed` como visitante.

**Se envía al usuario:** 200; toast "Sesión cerrada"; la barra lateral muestra **Iniciar sesión** y **Regístrate**.

**Criterios de aceptación:**

- [ ] Test: tras el logout, el mismo token da 401.
- [ ] Test: logout repetido devuelve 200.
- [ ] Test: las otras pestañas salen al recibir el evento.

---

### AUTH-08 — Verificar teléfono y email (API y pantalla `/verify`)

**Estado:** Done · **Alcance:** TFI · **Horas:** 4 · **Depende de:** FUND-01, FUND-05, AUTH-05
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29

**En el repo hoy:** cuatro rutas `POST /verify/{email|phone}/{request|confirm}` con código de 6 dígitos y 15 minutos; canal de mentira al log (sin SMTP ni SMS); `routes/verify/+page.svelte`. `users.vemail` y `users.vphone` guardan el dato verificado.

**Historia:** Como usuario logueado quiero confirmar mi teléfono y mi email para que mi cuenta sea de confianza.

**El usuario puede:**

1. Pedir un código para su email o su teléfono.
2. Escribir los 6 dígitos en celdas separadas (con pegado del código completo).
3. Pedir un reenvío cuando termina la cuenta regresiva.

**El sistema:**

1. Un solo conjunto de rutas y un solo servicio parametrizados por canal (`email` | `phone`); no hay dos implementaciones.
2. `request`: exige sesión, rechaza si el usuario no cargó ese dato o ya está verificado, genera 6 dígitos con generador criptográfico, emite un token `verify_*` de 15 minutos (invalida el anterior) y "envía" el mensaje escribiéndolo al log.
3. `confirm`: consume el código en un solo uso, copia el dato a `vemail` o `vphone` y bloquea tras 5 intentos fallidos.
4. Rate-limit en `request` y en `confirm`.

**Se envía al usuario:**

- `request`: 200 (el código va al log en desarrollo) o 429 con `Retry-After`.
- `confirm`: 200; 400 con el mismo mensaje para inválido, vencido o reutilizado.
- Pantalla: contador de vencimiento, botón **Reenviar** con cooldown visible, error 429 "esperá e intentá de nuevo", toast al verificar y la insignia de verificado en el perfil.

**Criterios de aceptación:**

- [ ] Tests por canal: camino feliz, vencido, reutilizado, nuevo código invalida el anterior, 429 y bloqueo por intentos.
- [ ] Un único componente de pantalla para ambos canales.
- [ ] Test: pegar 6 dígitos completa las celdas; el cooldown y el vencimiento cuentan bien.
- [ ] Insignia de verificado visible en el perfil (confirmar que el componente existe).

---

### AUTH-09 — Recuperar la cuenta (API y pantallas)

**Estado:** Done · **Alcance:** TFI · **Horas:** 3 · **Depende de:** FUND-01, FUND-05
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** `POST /recovery/request` y `POST /recovery/reset` funcionan en el backend (token hasheado, 60 minutos). El frontend `/account-recovery` es un placeholder honesto **sin conectar** (`AGENTS.md`). Al conectarlo hay que actualizar esa afirmación en README, carpeta y AGENTS.

**Historia:** Como usuario que olvidó su contraseña quiero recuperar mi cuenta por email, para volver a entrar sin ayuda de nadie.

**El usuario puede:**

1. Escribir su email en `/account-recovery` y pedir el enlace.
2. Abrir el enlace `/account-recovery/reset?token=…` y elegir una contraseña nueva.

**El sistema:**

1. `request`: valida el formato del email y responde siempre 200 con el mismo cuerpo y tiempo similar, exista o no. Si existe y no está borrado, emite un token `recovery` (60 minutos, un solo uso, invalida los anteriores) y escribe el enlace al log.
2. `reset`: consume el token, valida la clave con el esquema compartido, actualiza el hash Argon2 y **revoca todas las sesiones** del usuario (`tokens` con `kind=session`).
3. Rate-limit por IP y por email.

**Se envía al usuario:**

- Tras pedir el enlace, siempre el mismo mensaje: "Si el email existe, te enviamos un enlace".
- `reset`: 200 y redirección a `/login` con toast; 400 con el mismo mensaje para token inválido, vencido o reutilizado; 400 con el campo si la clave es débil.

**Criterios de aceptación:**

- [ ] Test: 200 uniforme (mismo body) exista o no el email.
- [ ] Test: reset feliz, reuso, vencido y clave débil.
- [ ] Test: las sesiones previas quedan revocadas y el login con la clave nueva funciona.
- [ ] README, carpeta y AGENTS dejan de decir que la pantalla es placeholder.

---

### AUTH-10 — Ver y cerrar mis sesiones activas

**Estado:** Done · **Alcance:** Ext · **Horas:** 3 · **Depende de:** AUTH-05
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29

**En el repo hoy:** no existe. `sessions` guarda `ip`, `user_agent` y `last_seen_at` por dispositivo (`devices`), pero no hay endpoint ni pantalla para verlas. Con la tabla `tokens` (FUND-01) el dato sale de los tokens `session` agrupados por `family_id`.

**Historia:** Como usuario quiero ver en qué dispositivos está abierta mi cuenta, para cerrar los que no reconozco.

**El usuario puede:**

1. Ver la lista de dispositivos con sesión abierta: navegador y sistema (del `user_agent`), IP aproximada, último uso y cuál es la actual.
2. Cerrar una sesión puntual.
3. Cerrar todas las demás con un botón.

**El sistema:**

1. `GET /me/sesiones` agrupa por `family_id` los tokens `session` vigentes del usuario.
2. `DELETE /me/sesiones/:familia` revoca esa familia (solo del dueño; 404 si es de otro).
3. `DELETE /me/sesiones` revoca todas menos la actual.
4. Confirmación antes de cerrar todas.

**Se envía al usuario:** la lista; toast "Sesión cerrada"; si cierra la actual, sale como en el logout.

**Criterios de aceptación:**

- [ ] Test: la lista solo incluye las propias.
- [ ] Test: cerrar una sesión ajena da 404.
- [ ] Test: "cerrar las demás" conserva la actual.

---

### AUTH-11 — Cambiar contraseña, email y teléfono

**Estado:** Done · **Alcance:** Ext · **Horas:** 3 · **Depende de:** AUTH-08, AUTH-10
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29

**En el repo hoy:** no existe. El email y el teléfono se cargan al registrarse (o se verifican en `/verify`) y no hay ninguna ruta para cambiar la contraseña, el email ni el teléfono.

**Historia:** Como usuario quiero cambiar mi contraseña, mi email y mi teléfono, para mantener mi cuenta al día y segura.

**El usuario puede:**

1. Cambiar la contraseña indicando la actual y la nueva.
2. Cambiar el email: pide el nuevo, recibe un código en el email nuevo y lo confirma.
3. Cambiar el teléfono (queda sin verificar hasta confirmarlo).

**El sistema:**

1. `PATCH /me/password`: verifica la actual con Argon2, valida la nueva con el esquema compartido y revoca todas las sesiones menos la actual.
2. `POST /me/email/cambiar` pide la contraseña actual, exige email único y emite un token `email_change` con el email nuevo en `payload`.
3. `POST /me/email/confirmar` consume el token, aplica el cambio, limpia `vemail` y avisa al email anterior (log).
4. `PATCH /me/phone` guarda el teléfono y limpia `vphone`.

**Se envía al usuario:** 200; 400 con el campo (clave actual incorrecta, clave débil); 409 si el email ya existe; toast de confirmación.

**Criterios de aceptación:**

- [ ] Test: cambiar clave revoca las otras sesiones y conserva la actual.
- [ ] Test: email duplicado da 409; código vencido da 400.
- [ ] Test: cambiar email o teléfono deja el dato sin verificar.

---

### AUTH-12 — Dar de baja mi cuenta

**Estado:** Done · **Alcance:** Ext · **Horas:** 2 · **Depende de:** AUTH-05, MAPA-01
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** `users.deleted` y `deleted_at`; el admin da de baja con `DELETE /admin/users/:id` (baja lógica).

**Historia:** Como usuario quiero darme de baja, para irme de la plataforma cuando quiera y poder arrepentirme durante un plazo.

**El usuario puede:** pedir la baja de su cuenta confirmando con su contraseña.

**El sistema:**

1. `DELETE /me` verifica la clave, marca `deleted=true` y `deleted_at`, y revoca todas las sesiones.
2. Distingue baja voluntaria de baja por admin (`baja_motivo`); solo la voluntaria puede restaurarse.
3. Sus postas y su perfil dejan de mostrarse; su parcela pasa a "reservada" durante 30 días.
4. Si inicia sesión dentro de los 30 días, la cuenta se restaura y se le avisa. Pasado ese plazo, un job libera la parcela y purga los datos.

**Se envía al usuario:** 200; sale de la sesión; aviso "Tu cuenta se elimina en 30 días. Si volvés a entrar, se restaura".

**Criterios de aceptación:**

- [ ] Test: baja, login dentro del plazo la restaura, pasado el plazo no.
- [ ] Test: una baja de admin no se restaura sola.
- [ ] Test: la baja no mueve a nadie de caja.

---

# ÉPICA PERF — Perfil

### PERF-01 — Ver el perfil público de un usuario

**Estado:** Done · **Alcance:** TFI · **Horas:** 2 · **Depende de:** FUND-03
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** `GET /usuarios/:username/perfil` devuelve `{username, foto_url, bio, tipo_cuenta, atributos}`; `routes/user/[username]/+page.svelte`. El select del perfil está en el controlador y otra copia en `ciudad()`.

**Historia:** Como visitante quiero ver el perfil de una persona o empresa, para saber quién es antes de interactuar.

**El usuario puede (incluso sin sesión):** abrir `/user/:username` y ver la foto, el nombre de usuario, la bio, la insignia de empresa si corresponde, los atributos visibles y las postas del usuario.

**El sistema:**

1. Un solo `perfilPublicoDe(username)` alimenta el perfil, la tarjeta del mapa y el listado.
2. Busca el username sin distinguir mayúsculas y excluye cuentas borradas.
3. Nunca expone email, teléfono, sexo ni atributos con `visible=false`.
4. Aplica la visibilidad del perfil (PRIV-01) cuando exista.

**Se envía al usuario:** el perfil; 404 si no existe o está borrado; estado de carga con `Skeleton` y error con reintento.

**Criterios de aceptación:**

- [ ] Test: los campos privados no aparecen en la respuesta.
- [ ] Test: cuenta borrada da 404.
- [ ] Test: username en otra capitalización resuelve al mismo perfil.

---

### PERF-02 — Editar mi foto, bio y nombres

**Estado:** Done · **Alcance:** TFI · **Horas:** 2 · **Depende de:** FUND-02, FUND-04
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** `PATCH/GET /cuenta/foto` y `PATCH/GET /cuenta/bio` (cuatro handlers casi idénticos). La foto es una URL http/https de hasta 500 caracteres; la bio, hasta 160.

**Historia:** Como usuario quiero personalizar mi foto, mi bio y mis nombres, para que mi caja y mi perfil me representen.

**El usuario puede:** cambiar o quitar su foto (pegando una URL), cambiar o quitar su bio y editar sus nombres; ver una vista previa antes de guardar.

**El sistema:**

1. Un solo generador de handlers de campo (`campoPerfil`) produce el GET y el PATCH de foto y de bio.
2. Valida con los esquemas compartidos: foto con esquema http/https sin `javascript:`, `data:` ni `vbscript:`; bio hasta 160.
3. Vaciar el campo lo borra.

**Se envía al usuario:** el valor guardado; 400 con el campo y motivo; toast al guardar.

**Decisión abierta:** subir un archivo en lugar de pegar una URL (ver MED-01). Hoy la foto se dibuja en el canvas del mapa con `crossOrigin`, y si el sitio de origen no manda CORS la caja queda con tinta plena.

**Criterios de aceptación:**

- [ ] Test: foto inválida da 400; vaciar borra; bio de 161 caracteres da 400.
- [ ] Un solo generador de handlers; los cuatro anteriores desaparecen.
- [ ] Contador de caracteres en la bio.

---

### PERF-03 — Atributos del perfil (claves libres con visibilidad por dato)

**Estado:** Done · **Alcance:** TFI · **Horas:** 2 · **Depende de:** FUND-02
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** tabla `user_atributos` (clave, valor, visible; único por usuario y clave); `PUT/GET /cuenta/atributos`; `GET /usuarios/:username/atributos`; `MisDatos.svelte`; máximo 20; 1–30 caracteres; claves normalizadas (trim y minúsculas). `reemplazarAtributos` borra e inserta en dos consultas sueltas.

**Historia:** Como usuario quiero publicar datos sobre mí con la privacidad que yo elija, para que me encuentren por eso en el mapa.

**El usuario puede:** definir hasta 20 pares clave–valor ("guiso: milanesa"), marcar cada uno como visible u oculto, editarlos y borrarlos. Los visibles alimentan los filtros del mapa.

**El sistema:**

1. `PUT /cuenta/atributos` reemplaza el conjunto **en una transacción** (si falla el insert, no se pierde lo anterior).
2. Normaliza la clave y rechaza duplicados tras normalizar.
3. Los atributos ocultos solo los ve su dueño.
4. Los atributos de un ocupante pasan a asociarse por `owner_tipo` y `owner_id` para que los grupos usen la misma tabla (GRUP-01).

**Se envía al usuario:** el conjunto guardado; 400 con el índice y campo inválidos ("atributos[3].clave").

**Criterios de aceptación:**

- [ ] Test: un fallo a mitad del reemplazo no borra lo anterior.
- [ ] Test: 21 atributos, duplicado tras normalizar y valor de 31 caracteres dan 400.
- [ ] Test: un atributo oculto no aparece en el perfil público ni en el mapa.
- [ ] `MisDatos` valida con el esquema compartido y muestra el contador.

---

### PERF-04 — Cuentas de empresa

**Estado:** Done · **Alcance:** Ext · **Horas:** 2 · **Depende de:** PERF-01
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done ____
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** `users.tipo_cuenta` (`persona` | `empresa`), `EmpresaBadge.svelte`, `TiendaCard.svelte`, migración `0008_reportes_tipo_cuenta`.

**Historia:** Como empresa, club o institución quiero mostrar mi rubro, dirección y horario, para que me encuentren y me contacten.

**El usuario (empresa) puede:** cargar rubro, dirección, horario y contacto en su perfil; mostrar la insignia de empresa; que una tarjeta de tienda aparezca en su perfil y en el mapa.

**El sistema:**

1. Guarda esos datos como atributos con claves reservadas, sin columnas nuevas.
2. La insignia depende solo de `tipo_cuenta`.
3. Una empresa no puede pasar a persona con postas de venta publicadas — PENDIENTE confirmar.

**Se envía al usuario:** El perfil con la tarjeta de tienda (rubro, dirección, horario, contacto) y la insignia de empresa; 400 con el campo si un dato es inválido.

**Criterios de aceptación:**

- [ ] Test: los datos de empresa solo se aceptan si `tipo_cuenta = empresa`.
- [ ] La insignia se ve en el perfil, la tarjeta del mapa y el feed.

### PERF-05 — Pantalla de ajustes de la cuenta

**Estado:** Done · **Alcance:** Ext · **Horas:** 2 · **Depende de:** PERF-02, PERF-03, AUTH-10
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** los datos de la cuenta se editan repartidos: `MisDatos.svelte` (atributos), la foto y la bio por endpoints sueltos, y la verificación en `/verify`. No hay un lugar único.

**Historia:** Como usuario quiero un solo lugar para ver y cambiar todo lo mío, para no buscar ajustes por toda la app.

**El usuario puede:** entrar a `/ajustes` (solo con sesión) y encontrar, en secciones, todo lo que es suyo: **Perfil** (foto, bio, nombres, atributos), **Seguridad** (contraseña, email, teléfono, sesiones abiertas, verificación), **Privacidad** (PRIV-02, bloqueados y silenciados), **Avisos** (SOC-06) y **Datos** (descargar mis datos, dar de baja mi cuenta).

**El sistema:**

1. Cada sección es un componente que ya existe en su propia tarea; `/ajustes` solo las compone (sin duplicar formularios).
2. Un cambio guardado en una sección no pierde lo escrito en otra sin guardar (aviso al salir).
3. Las acciones peligrosas (baja, cerrar todas las sesiones) piden confirmación con `ConfirmHost`.
4. Un visitante es redirigido a `/login?redirect=/ajustes`.

**Se envía al usuario:** Una pantalla con secciones, con los mismos toasts y errores por campo que ya muestra cada formulario.

**Criterios de aceptación:**

- [ ] Test: sin sesión redirige a login con `redirect`.
- [ ] Test: la sección de atributos usa `MisDatos` y no una copia.
- [ ] Navegación por teclado entre secciones.

---

# ÉPICA MAPA — Ciudad y búsqueda

### MAPA-01 — Parcelas persistentes: cada caja aloja a un usuario o a un grupo

**Estado:** Done · **Alcance:** TFI · **Horas:** 5 · **Depende de:** FUND-07, AUTH-01
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** `ciudad()` ordena usuarios activos por `created_at` y le asigna a cada uno `plotDe(i)`, con 32 columnas fijas. **Problema:** el plot es el índice en la lista, así que dar de baja a un usuario mueve de caja a todos los posteriores.

**Historia:** Como usuario quiero que mi caja sea siempre la misma, para que la gente me encuentre en el mismo lugar.

**Datos — tabla `parcelas`:** `id`, `x`, `y`, `ocupante_tipo` (`usuario` | `grupo`), `ocupante_id`, `estado` (`ocupada` | `reservada` | `libre`), `asignada_at`, `liberada_at`. Único `(x, y)` entre no libres; único por ocupante.

**El usuario puede:**

1. Registrarse y encontrar su caja siempre en el mismo lugar del mapa.
2. Ver que su caja no se mueve cuando otra persona se da de baja.
3. Recuperar su caja si se arrepiente dentro de los 30 días de una baja voluntaria (AUTH-12).

**El sistema:**

1. Asigna la primera celda libre al registrarse un usuario o crearse un grupo, dentro de una transacción con bloqueo (dos altas simultáneas no comparten celda).
2. La baja libera la parcela sin mover a nadie más; la baja voluntaria la deja "reservada" 30 días (AUTH-12).
3. Migración `0012_parcelas` (reversible) con backfill: cada usuario existente recibe el plot que hoy calcula `plotDe`, de modo que nadie cambie de lugar.
4. La grilla deja de tener ancho fijo o el tope se documenta.
5. Política de reutilización de celdas liberadas — PENDIENTE decidir.

**Se envía al usuario:** su caja aparece en el mismo lugar después de cualquier alta o baja ajena.

**Criterios de aceptación:**

- [ ] Test: dos altas concurrentes reciben celdas distintas.
- [ ] Test: dar de baja a un usuario no cambia la parcela de nadie más.
- [ ] Test: el backfill es idempotente y conserva los plots actuales.
- [ ] `plotDe(i)` deja de ser fuente de verdad.

---

### MAPA-02 — API del mapa por rectángulo visible

**Estado:** Done · **Alcance:** TFI · **Horas:** 4 · **Depende de:** MAPA-01, FUND-03
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done 2026-09-29

**En el repo hoy:** `GET /world/plots` devuelve **todos** los usuarios y calcula el `COUNT` de postas de todos con un `GROUP BY` global; no admite rectángulo ni paginación.

**Historia:** Como visitante quiero que el mapa cargue solo lo que estoy mirando, para que funcione fluido aunque haya miles de cajas.

**El visitante puede:** mover el mapa y ver solo las cajas de la zona que mira.

**El sistema:**

1. `GET /world/plots?x0&y0&x1&y1` devuelve las parcelas dentro del rectángulo: `{tipo, username|slug, foto_url, bio, tipo_cuenta, plot, n_postas, atributos[]}`.
2. Valida el rectángulo con esquema compartido; un área mayor al máximo da 400.
3. Calcula `n_postas` solo para las parcelas devueltas, y solo cuenta postas vigentes y no borradas.
4. `GET /world/plots/resumen` devuelve total de parcelas, extensión ocupada y celdas libres.
5. Excluye cuentas borradas y aplica visibilidad (PRIV-01).
6. Índice sobre `(x, y)`; verificar con `EXPLAIN`.

**Se envía al usuario:** la lista de parcelas del rectángulo; 400 con motivo si el rectángulo es inválido o demasiado grande.

**Criterios de aceptación:**

- [ ] Test: rectángulo vacío, en el borde y demasiado grande.
- [ ] Test: una parcela dada de baja no aparece.
- [ ] Test: los atributos ocultos no viajan.
- [ ] El tiempo no depende de la cantidad total de usuarios.

---

### MAPA-03 — Buscar postas y personas desde el mapa

**Estado:** Done · **Alcance:** TFI · **Horas:** 5 · **Depende de:** MAPA-02, POST-09
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done ____
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** `GET /mapa/claves` y `GET /mapa/valores?clave=` alimentan `FiltroMapa`; `CiudadFondo` resalta con `resalto={clave,valor}`; no hay búsqueda por texto en el mapa. El mapa es la vista que reemplaza el buscador clásico.

**Historia:** Como usuario quiero buscar en el mapa en lugar de en una lista, para encontrar postas y personas por su lugar en la ciudad.

**El usuario puede:**

1. Escribir en una barra de búsqueda arriba del mapa y filtrar por texto, categoría, zona y atributo.
2. Ver los resultados agrupados por caja: cuántas coincidencias tiene cada una y las mejores postas.
3. Elegir un resultado y que la cámara viaje hasta esa caja.
4. Buscar directamente a una persona o grupo por su nombre de usuario.

**El sistema:**

1. `GET /mapa/buscar?q&clave&valor&categoria&zona` usa **el mismo** `buscarPostas(filtros)` que el feed y solo agrupa por ocupante.
2. Coincide por título y cuerpo de posta, por nombre y bio del ocupante y por atributos visibles.
3. Solo postas vigentes; excluye borrados y aplica visibilidad (PRIV-01).
4. Resultados paginados con límite máximo; política de rate-limit `mapa_buscar`.
5. El frontend deja las cajas coincidentes plenas y al frente, el resto atenuado, con contador ("12 postas en 5 cajas").

**Se envía al usuario:** lista de resultados con `{plot, ocupante, n_coincidencias, top_postas}`; estado "sin resultados" con sugerencia de quitar filtros.

**Criterios de aceptación:**

- [ ] Test: búsqueda por texto, por atributo, por categoría y sin resultados.
- [ ] Test: contenido no visible para el buscador no aparece.
- [ ] Feed y mapa comparten una sola función de consulta.
- [ ] Test: la cámara termina centrada en la caja elegida.

---

### MAPA-04 — Cámara, carga por zonas y dibujo

**Estado:** Done · **Alcance:** TFI · **Horas:** 5 · **Depende de:** MAPA-02
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** `CiudadFondo.svelte` (671 líneas) concentra cámara, zoom, hit-test, dibujo y caché de fotos; proyección isométrica 2:1 propia en `ciudad.ts` (`isoProyecta` e `isoInversa`); zoom 0.5–2.5 con rueda; extrusión de la caja bajo el cursor. Carga todas las parcelas de una vez.

**Historia:** Como usuario quiero mover y acercar el mapa con fluidez, para explorar la ciudad sin esperas ni tirones.

**El usuario puede:** arrastrar el mapa, hacer zoom y ver siempre las cajas de la zona que está mirando, sin esperas largas.

**El sistema:**

1. Separa `CiudadFondo` en módulos puros y testeables: cámara, zoom, hit-test, dibujo y caché de fotos.
2. Al mover o hacer zoom (con debounce), pide `GET /world/plots` solo del rectángulo visible, cancela la petición anterior y guarda las respuestas por chunk de grilla.
3. Invalida la caché al volver a la pestaña.
4. La caché de fotos tiene tope; una foto que falla no se reintenta en bucle.
5. Hace un solo redibujado por cambio, pausa fuera de pantalla y respeta `prefers-reduced-motion`.
6. A zoom lejano dibuja cajas sin foto ni texto.

**Se envía al usuario:** Cajas que aparecen a medida que se mueve el mapa, `Skeleton` en las zonas que faltan y error con reintento si falla una zona.

**Criterios de aceptación:**

- [ ] Test: `isoProyecta` e `isoInversa` son inversas exactas.
- [ ] Test: el hit-test coincide con lo dibujado en cajas de distinto tamaño (`manzanaCaja`).
- [ ] Test: una petición vieja cancelada no pisa a una nueva.
- [ ] `CiudadFondo` queda como capa fina sobre los módulos.

---

### MAPA-05 — Interacción, teclado, touch y vista de lista

**Estado:** Doing · **Alcance:** TFI · **Horas:** 3 · **Depende de:** MAPA-04
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done ____
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** click abre `CasaCard`; click derecho visita el perfil (no existe en celular); `Esc` cierra la card. El mapa es un canvas, sin alternativa accesible.

**Historia:** Como usuario quiero abrir una caja y recorrer la ciudad con mouse, dedo o teclado, para usar el mapa desde cualquier dispositivo.

**El usuario puede:**

1. Tocar una caja para abrir su tarjeta (foto, bio, atributos visibles, postas recientes) y desde ahí visitar `/user/:username` o `/grupo/:slug`.
2. Mantener presionada una caja (o click derecho) para visitar directamente.
3. Mover el mapa con arrastre o pellizco y hacer zoom con rueda o pellizco.
4. Navegar con teclado: flechas para pasar de caja en caja, Enter para abrir, Esc para cerrar.
5. Cambiar a una **vista de lista** con las mismas parcelas y filtros.

**El sistema:** estados cargando (`Skeleton`), error con reintento, ciudad vacía y sin resultados; insignia de empresa y de grupo visibles en la tarjeta; anuncia la caja seleccionada a lectores de pantalla.

**Se envía al usuario:** La tarjeta de la caja con foto, bio, atributos visibles y postas recientes; la vista de lista; un estado vacío o de error con reintento.

**Criterios de aceptación:**

- [ ] Test: navegación por teclado entre cajas.
- [ ] Test: la vista de lista muestra las mismas parcelas que el canvas.
- [ ] Prueba manual en celular: arrastre, pellizco y mantener presionado.

---

### MAPA-06 — Enlaces directos, minimapa y compartir la vista

**Estado:** Done · **Alcance:** Ext · **Horas:** 3 · **Depende de:** MAPA-04, MAPA-03
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done ____
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** no existe. `routes/mapa/+page.svelte` no lee ni escribe parámetros de la URL: la cámara arranca siempre en el mismo lugar y solo se navega con `goto` al perfil de un usuario.

**Historia:** Como usuario quiero enlaces directos a una caja o a una búsqueda, para compartir un lugar del mapa.

**El usuario puede:**

1. Abrir `/mapa?u=usuario`, `/mapa?g=grupo`, `/mapa?x=&y=` o `/mapa?q=` y caer en esa caja o búsqueda.
2. Copiar el enlace de la vista actual (posición, zoom y filtros).
3. Ver un minimapa con el rectángulo visible y volver a "mi caja" con un botón cuando tiene sesión.

**El sistema:** mantiene la URL sincronizada con el estado del mapa (sin llenar el historial); valida los parámetros con el esquema compartido; un parámetro inválido se ignora y no rompe la vista.

**Se envía al usuario:** La vista ubicada en la caja, posición o búsqueda del enlace; un parámetro inválido se ignora sin mostrar error.

**Criterios de aceptación:**

- [ ] Test: cada parámetro ubica la cámara donde corresponde.
- [ ] Test: parámetros basura no rompen la vista.

### MAPA-07 — Cajas vecinas y exploración

**Estado:** Done · **Alcance:** Ext · **Horas:** 3 · **Depende de:** MAPA-03, SOC-01
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** no existe. Hoy la posición en la grilla se asigna por orden de llegada, sin relación con el contenido.

**Historia:** Como usuario quiero descubrir cajas cercanas y nuevas, para encontrar gente y postas que no sabía que buscaba.

**El usuario puede:**

1. Pulsar **Explorar** y viajar a una caja al azar del mapa (solo entre las que aparecen en la búsqueda).
2. Ver, al abrir una caja, sus vecinas (las ocho celdas de alrededor) y saltar entre ellas.
3. Ver resaltadas en el mapa las cajas de la gente que sigue.
4. Ver una sugerencia de cajas con atributos parecidos a los suyos (por ejemplo, misma `vive_en`).

**El sistema:**

1. `GET /world/plots/vecinas?x&y` devuelve las parcelas del radio pedido con el mismo esquema que `GET /world/plots`, aplicando visibilidad (PRIV-01).
2. Las sugerencias usan solo atributos visibles y cuentas que aparecen en la búsqueda (PRIV-02); nunca cuentas bloqueadas o silenciadas.
3. **Decisión abierta:** que el usuario pueda elegir o mudar su parcela; hoy la asigna el sistema por orden de llegada y es permanente (MAPA-01).

**Se envía al usuario:** La caja a la que viaja la cámara, la lista de vecinas y las sugerencias; un estado vacío si no hay nadie cerca.

**Criterios de aceptación:**

- [ ] Test: las vecinas respetan bordes y celdas libres.
- [ ] Test: las sugerencias excluyen bloqueados y cuentas fuera de la búsqueda.

---

# ÉPICA GRUP — Grupos

### GRUP-01 — Crear, ver, editar y dar de baja un grupo

**Estado:** Done · **Alcance:** TFI · **Horas:** 4 · **Depende de:** MAPA-01, PERF-03
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** no existe (README: "en diseño"). Las cajas de usuarios no tienen nombre (migración `0005_sin_nombre_terreno`).

**Historia:** Como usuario quiero crear un grupo que tenga su propia caja, para que una comunidad tenga presencia en la ciudad.

**Datos:** tabla `grupos` (`id`, `slug` único, `nombre`, `bio`, `foto_url`, `tipo`, `creado_por`, `deleted`, `deleted_at`, timestamps).

**El usuario puede:**

1. Crear un grupo con nombre, slug, bio y foto.
2. Ver la página pública `/grupo/:slug` con datos, atributos visibles y postas.
3. Editar el grupo (dueño o administrador) y darlo de baja (solo el dueño).

**El sistema:**

1. `POST /grupos` crea el grupo, agrega al creador como `owner` y le asigna una parcela en la misma transacción.
2. `GET /grupos/:slug` es público (con visibilidad, PRIV-01) y reutiliza la vista de perfil.
3. La baja es lógica: libera la parcela y oculta las postas del grupo.
4. Reutiliza atributos con `owner_tipo='grupo'` y el servicio de perfil (sin tablas paralelas).
5. **Decisión abierta:** los grupos sí llevan nombre visible, a diferencia de las cajas de usuarios.

**Se envía al usuario:** 201 con `{slug}`; 409 si el slug ya existe; 403 si no tiene permiso; 404 si no existe.

**Criterios de aceptación:**

- [ ] Test: crear grupo asigna parcela y miembro `owner`.
- [ ] Test: permisos por rol para editar y dar de baja.
- [ ] Test: la baja libera la caja sin mover a otros.
- [ ] Migración `0013_grupos` reversible.

---

### GRUP-02 — Miembros, invitaciones y roles

**Estado:** Done · **Alcance:** TFI · **Horas:** 4 · **Depende de:** GRUP-01
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** no existe (los grupos todavía no existen: GRUP-01).

**Historia:** Como miembro quiero unirme a un grupo y participar con el rol que me corresponde, y como administrador gestionar a los miembros, para que la comunidad se organice sola.

**Datos:** tabla `grupo_miembros` (`grupo_id`, `user_id`, `rol` = `owner` | `admin` | `miembro`, `estado` = `activo` | `invitado` | `solicitud`, timestamps); único `(grupo_id, user_id)`.

**El usuario puede:**

1. Solicitar entrar a un grupo o aceptar una invitación.
2. Salir de un grupo.
3. Como administrador: invitar, aceptar o rechazar solicitudes, quitar miembros y cambiar roles.
4. Como dueño: transferir la propiedad.

**El sistema:**

1. Un solo chequeo `puedeActuarComo(usuario, ocupante)` decide permisos para editar el grupo, gestionar miembros y publicar.
2. Nunca deja un grupo sin `owner`; el único dueño no puede irse sin transferir.
3. Un usuario bloqueado (SOC-02) no puede solicitar ni ser invitado.
4. Genera notificaciones de invitación y de solicitud (SOC-06).

**Se envía al usuario:** el estado de su membresía; 403 sin permiso; 409 si ya es miembro.

**Criterios de aceptación:**

- [ ] Test: permisos por rol en cada acción.
- [ ] Test: el último `owner` no puede salir.
- [ ] Test: un bloqueado no puede unirse.

---

### GRUP-03 — Publicar como grupo

**Estado:** Done · **Alcance:** TFI · **Horas:** 3 · **Depende de:** GRUP-02, POST-01
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** `postas.author_id` es siempre un usuario.

**Historia:** Como miembro con permiso quiero publicar en nombre del grupo, para que la comunidad hable con una sola voz.

**El usuario puede:** elegir al crear una posta si la publica a su nombre o en nombre de un grupo del que es miembro con permiso, y verla luego en la página del grupo y en su caja.

**El sistema:**

1. Agrega `postas.grupo_id` (nullable); la posta guarda quién la escribió (`author_id`) y en nombre de quién (`grupo_id`).
2. Editar, resolver o borrar una posta de grupo usa `puedeActuarComo`.
3. La posta de grupo cuenta para `n_postas` de la caja del grupo, no de la del autor.
4. Puede restringirse a los miembros del grupo (PRIV-01).

**Se envía al usuario:** en la tarjeta se ve el nombre del grupo y quién la escribió; 403 si no tiene permiso para publicar por ese grupo.

**Criterios de aceptación:**

- [ ] Test: un miembro sin permiso no puede publicar por el grupo.
- [ ] Test: `n_postas` se cuenta en el grupo y no en el autor.
- [ ] Migración reversible.

---

### GRUP-04 — Grupos en el mapa y en las vistas

**Estado:** Done · **Alcance:** TFI · **Horas:** 2 · **Depende de:** GRUP-01, MAPA-02
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** no existe. `GET /world/plots` devuelve solo usuarios (`ciudad()`), `CasaCard.svelte` dibuja una persona o empresa y el feed muestra siempre a un usuario como autor.

**Historia:** Como visitante quiero ver grupos en el mapa junto a las personas, para encontrar comunidades igual que encuentro gente.

**El usuario puede:** ver en el mapa cajas de grupos junto a las de personas y empresas, distinguirlas por un distintivo, abrir su tarjeta y visitar `/grupo/:slug`; buscar un grupo por nombre desde la barra del mapa.

**El sistema:**

1. `GET /world/plots` devuelve el tipo de ocupante y el frontend dibuja un distintivo distinto para persona, empresa y grupo.
2. La tarjeta y la página de perfil son **el mismo componente** (`PerfilVista`) para usuario y grupo.
3. El feed muestra el grupo como autor cuando corresponde.

**Se envía al usuario:** Cajas de grupos con su distintivo, la tarjeta y la página `/grupo/:slug`; 404 si el grupo no existe o fue dado de baja.

**Criterios de aceptación:**

- [ ] Test: el mapa devuelve usuarios y grupos con el `tipo` correcto.
- [ ] Un solo componente de perfil.

---

# ÉPICA POST — Postas

### POST-01 — Crear una posta (API y formulario)

**Estado:** Done · **Alcance:** TFI · **Horas:** 2 · **Depende de:** FUND-02, FUND-03, FUND-04
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done ____
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** `POST /postas` (`controllers/crear.ts` → `services/store.ts`, 483 líneas) valida y guarda la posta con sus items en `posta_items` (`attribute`, `url`, `image`, `date`, `location`). Ya tiene `Idempotency-Key` (uuid v4, en memoria 24 h), estilo del papelito normalizado en `estilo.ts`, zona resuelta por punto (`decidirZona`), vencimiento a 30 días salvo regla `fija`, y `venta_oferta` exige foto y zona. En el frontend, `PostaForm.svelte` (420 líneas) con `LocationPicker` (Leaflet) y `PostaPapelPreview`. Los límites (título 3–120, cuerpo hasta 2000) están en `shared/limites.ts`, pero la validación de items y de reglas sigue a mano en `store.ts`.

**Historia:** Como usuario quiero publicar una posta para que mi comunidad se entere de lo que vendo, busco, encontré o quiero avisar.

**El usuario puede:**

1. Elegir una categoría; el formulario se adapta a la plantilla de esa categoría (renglones obligatorios y opcionales, con su pista).
2. Escribir título y cuerpo, agregar una etiqueta y una foto (URL http/https, o archivo cuando exista MED-01).
3. Marcar la ubicación haciendo clic en el mapa o escribiendo la dirección; ver a qué zona pertenece.
4. Elegir la regla de resolución (`consenso`, `claim`, `expira`, `fija`) y el estilo del papelito (borde, textura, fuente, tinta).
5. Ver la vista previa del papelito mientras escribe y publicar.
6. Reintentar sin miedo si se corta la conexión: no se duplica la posta.

**El sistema:**

1. Toma el autor de la sesión, nunca del body.
2. Valida con los esquemas compartidos (FUND-02): categoría existente, renglones obligatorios de la plantilla, items bien formados, coordenadas en rango, `lat` y `lng` juntos o ninguno.
3. Si el usuario no escribió zona, la resuelve por el punto; si la escribió, la respeta.
4. Si la categoría es de venta, exige foto y zona, y valida `precio` y `moneda`.
5. Inserta posta e items en una **transacción**; si falla un item no queda una posta a medias.
6. Fija `expires_at` a 30 días, o `null` si la regla es `fija`.
7. Con `Idempotency-Key`, un reintento devuelve el mismo 201 sin crear otra posta.
8. Aplica la política `posta_crear` (FUND-05).

**Se envía al usuario:**

- 201 con la posta completa, header `Location` y el conteo inicial de adhesiones en cero.
- 400 `{code, field, message}` con el campo puntual (`items[1].data.precio`).
- 401 sin sesión, 403 sin `Origin` válido, 429 con `Retry-After`.
- En pantalla: botón **Publicar** con spinner y sin doble envío, toast de éxito y redirección a `/postas/:id`; ante error, el formulario conserva lo escrito.

**Criterios de aceptación:**

- [ ] Test: alta feliz por categoría (una de venta y una sin foto obligatoria).
- [ ] Test: falta un renglón obligatorio, foto ausente en venta, coordenadas fuera de rango y `lat` sin `lng` dan 400 con el campo.
- [ ] Test: dos requests con la misma `Idempotency-Key` crean una sola posta.
- [ ] Test: un fallo al insertar un item no deja la posta.
- [ ] La validación de items sale de `store.ts` y usa el esquema compartido.

---

### POST-02 — Ver el detalle de una posta

**Estado:** Done · **Alcance:** TFI · **Horas:** 1 · **Depende de:** FUND-03
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done ____
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** `GET /postas/:id` (`services/detalle.ts`) devuelve la posta con items, conteos de adhesiones, `mis_adhesiones` y `author_vive_en`; `routes/postas/[id]/+page.svelte`. **Problema:** cada lectura suma una vista con un `UPDATE` (un GET que escribe, y una persona que recarga infla el contador).

**Historia:** Como visitante quiero ver una posta completa, para decidir si me interesa y cómo responder.

**El usuario puede (incluso sin sesión):** abrir `/postas/:id` y ver el papelito completo, la foto, los items, la ubicación en un mapa, la zona, el autor con su caja, cuántas vistas tiene, las adhesiones, y la conversación de la posta.

**El sistema:**

1. Responde 404 igual para una posta inexistente, borrada, vencida o que el visitante no puede ver (PRIV-01).
2. Cuenta la vista **una vez por visitante cada 24 horas** (usuario o IP hasheada) y nunca la del autor; la escritura no bloquea la lectura.
3. Si hay sesión, agrega `mis_adhesiones` y `guardada`; sin sesión, van vacías.
4. Una posta resuelta sigue visible, marcada como resuelta.

**Se envía al usuario:** la posta; 404; en pantalla, `Skeleton` mientras carga y error con reintento.

**Criterios de aceptación:**

- [ ] Test: recargar cinco veces cuenta una sola vista; el autor no suma.
- [ ] Test: borrada, vencida e inexistente dan el mismo 404.
- [ ] Test: sin sesión no hay `mis_adhesiones` ni `guardada`.

---

### POST-03 — Editar y borrar mi posta

**Estado:** Done · **Alcance:** TFI · **Horas:** 1 · **Depende de:** FUND-04, POST-01
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** `PATCH /postas/:id` (`services/editar.ts`) y `DELETE /postas/:id` (`services/borrar.ts`, baja lógica con `deleted` y `deleted_at`). La autoría se comprueba dentro del `UPDATE`, repetida en cada servicio (FUND-04). `PATCH /postas/:id/posicion` es legado del tablero (FUND-07).

**Historia:** Como autor quiero corregir o borrar mi posta, para que la información esté siempre al día.

**El usuario puede:**

1. Editar título, cuerpo, etiqueta, foto, precio, lugar, precio flexible, disponibilidad, estilo y categoría de su posta, con el mismo formulario del alta.
2. Ver una marca "editada" en su posta.
3. Borrarla tras una confirmación.

**El sistema:**

1. Permite editar y borrar solo al autor, o a quien tenga permiso sobre el grupo dueño de la posta (`puedeActuarComo`, GRUP-02); si es de otro devuelve 403 (FUND-04).
2. Valida con el mismo esquema que el alta y exige al menos un campo a cambiar.
3. Actualiza `updated_at` y conserva `created_at` y `expires_at`.
4. El borrado es lógico: la posta desaparece del feed, del mapa, de guardados y de la búsqueda; sus mensajes y adhesiones se conservan ocultos.
5. Borrar una posta ya borrada responde 200 (idempotente).

**Se envía al usuario:** la posta editada; 200 al borrar; 400 con el campo; 403 si es ajena; toast de confirmación.

**Criterios de aceptación:**

- [ ] Test: editar cada campo; sin cambios da 400.
- [ ] Test: ajena da 403 al editar y al borrar.
- [ ] Test: tras borrar no aparece en feed, mapa ni guardados, y borrar dos veces da 200.
- [ ] Se elimina `PATCH /postas/:id/posicion` con su servicio y tests.

---

### POST-04 — Resolver una posta y vencimiento

**Estado:** Done · **Alcance:** TFI · **Horas:** 1 · **Depende de:** POST-03
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done ____
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** `PATCH /postas/:id/resolver` (`services/resolver.ts`) marca `resolved` y `resolved_by`; la regla `expira` responde 400 porque se cierra sola; `resolved` es idempotente. El feed y el mapa filtran por `expires_at`.

**Historia:** Como autor quiero cerrar mi posta cuando ya no aplica, para que nadie pierda tiempo con algo resuelto.

**Reglas:** `consenso` (se resuelve entre las partes), `claim` (el primer interesado se lo lleva), `expira` (se cierra a los 30 días), `fija` (no expira, solo el autor la baja).

**El usuario puede:**

1. Marcar su posta como resuelta ("Vendido", "Recuperado", "Ya está") si su regla lo permite.
2. Ver en el feed y en el detalle que una posta está resuelta o que está por vencer.
3. Marcar una posta como no disponible sin resolverla.

**El sistema:**

1. Solo el autor (o quien actúe por el grupo) resuelve; resolver dos veces responde 200.
2. `expira` devuelve 400 con el motivo; `fija` nunca vence.
3. Una posta vencida sale del feed, del mapa y de la búsqueda, pero el detalle de una resuelta sigue abierto.
4. Al resolver, avisa a quienes adhirieron o guardaron la posta (SOC-06).
5. Un job diario purga las vencidas hace más de N días (INFRA-02).
6. **PENDIENTE confirmar:** con `claim`, `resolved_by` debería ser el interesado que se la lleva, no el autor.

**Se envía al usuario:** la posta con `resolved: true`; 400 si la regla no lo permite; 403 si es ajena; toast "Marcada como resuelta".

**Criterios de aceptación:**

- [ ] Test: resolver por regla (las cuatro), idempotencia y ajena.
- [ ] Test: una posta vencida no aparece en feed, mapa ni búsqueda.
- [ ] Test: `fija` sigue visible pasados los 30 días.

---

### POST-05 — Categorías, plantillas y zonas

**Estado:** Done · **Alcance:** Ext · **Horas:** 2 · **Depende de:** FUND-07
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** `GET /categorias` (7, con color e icono), `GET /plantillas/:categoria`, `GET /zonas` y `GET /zona/verificar?lat&lng` (`services/zona.ts`, punto en polígono por ray-casting, sin PostGIS). Stores `categorias` y `zonas` en el frontend. Los catálogos se cargan sin semilla versionada (FUND-07).

**Historia:** Como usuario quiero categorías y zonas claras, para publicar y filtrar de forma consistente.

**El usuario puede:** filtrar por categoría y por zona en el feed y en el mapa, y ver el color y el icono de cada categoría en el papelito.

**El sistema:**

1. Los catálogos son públicos, de solo lectura y cacheables (`Cache-Control`).
2. `zona/verificar` devuelve `{dentro, zona, code, country}` y, fuera de todo polígono, `dentro: false` sin error.
3. Solo el admin puede agregar o desactivar una categoría (ADM-01); una categoría con postas no se elimina, se desactiva.
4. **PENDIENTE decidir:** pasar a PostGIS si el catálogo de zonas crece.

**Se envía al usuario:** Catálogos con color e icono por categoría y `{dentro, zona, code, country}` para un punto.

**Criterios de aceptación:**

- [ ] Test: punto dentro, fuera y en el borde; polígono malformado no lanza excepción.
- [ ] Test: una categoría desactivada no se ofrece en el alta pero sus postas siguen visibles.

---

### POST-06 — Guardar postas

**Estado:** Done · **Alcance:** Ext · **Horas:** 2 · **Depende de:** FUND-08, POST-09
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** `POST` y `DELETE /postas/:id/guardar`, `GET /cuenta/guardados` (`services/guardados.ts`), `routes/guardados/+page.svelte`; tabla `posta_guardados` (se absorbe en FUND-08).

**Historia:** Como usuario quiero guardar postas, para volver a ellas después.

**El usuario puede:** guardar y quitar una posta desde su tarjeta o su detalle, y ver todas las guardadas en `/guardados`, más nuevas primero, con paginación.

**El sistema:**

1. Guardar es idempotente (201 la primera vez, 200 después) y usa el servicio `interactuar` (FUND-08).
2. El listado omite postas borradas, vencidas o que el usuario ya no puede ver (PRIV-01).
3. Guardar no avisa al autor; el conteo `n_guardados` se muestra solo al autor.

**Se envía al usuario:** 201/200; el listado paginado con headers `X-Total-Count` y `X-Has-More`; estado vacío con enlace al feed.

**Criterios de aceptación:**

- [ ] Test: idempotencia, listado paginado, borrada no aparece.
- [ ] Test: el conteo lo ve solo el autor.

---

### POST-07 — Adherir a una posta (verbos por categoría)

**Estado:** Done · **Alcance:** Ext · **Horas:** 3 · **Depende de:** FUND-08, SOC-06
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done 2026-09-29

**En el repo hoy:** `POST /postas/:id/adherir` y `DELETE /postas/:id/adherir/:tipo` (`services/adhesiones.ts`) con 13 verbos (`me_sumo`, `voy`, `confirmo`, `ya_paso`, `puedo_ayudar`, `difundir`, `lo_vi`, `lo_tengo`, `pedir_turno`, `recomendar`, `ofrecer`, `interesa`, `preguntar`); `monto` solo con `ofrecer`. El servidor acepta cualquiera de los 13 en cualquier categoría; qué verbos se muestran en cada una lo decide `FeedCard.svelte` a mano. No hay "me gusta" a propósito.

**Historia:** Como usuario quiero responder a una posta con un verbo que tenga sentido para su categoría, para expresar lo que quiero hacer sin un "me gusta" vacío.

**El usuario puede:** tocar el verbo que corresponde a la categoría ("Me sumo" en una propuesta, "Pedir turno" en un lugar, "Lo tengo" en un objeto perdido), quitarlo, y ofrecer un monto cuando el verbo es `ofrecer`.

**El sistema:**

1. Una tabla única categoría → verbos en `shared`; backend y frontend la usan y el servidor rechaza con 400 un verbo que no corresponde a la categoría.
2. Adherir es idempotente por `(posta, usuario, tipo)`; el monto se valida como decimal positivo de hasta 2 decimales.
3. Los conteos y "mis adhesiones" salen de una sola consulta agrupada, sin N+1.
4. Notifica al autor (SOC-06), agrupando si hay muchas en poco tiempo.
5. Un usuario bloqueado por el autor no puede adherir (SOC-02).

**Se envía al usuario:** 201/200 con los conteos actualizados; 400 con el verbo inválido; 403 si está bloqueado.

**Criterios de aceptación:**

- [ ] Test: verbo válido e inválido por categoría; monto solo con `ofrecer`.
- [ ] Test: los conteos del feed se calculan en una consulta.
- [ ] `FeedCard` deja de tener la tabla de verbos duplicada.

---

### POST-08 — Conversación de la posta y lector de acuerdos

**Estado:** Done · **Alcance:** Ext · **Horas:** 3 · **Depende de:** FUND-04, SOC-06
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** `GET` y `POST /postas/:id/mensajes` (`services/mensajes.ts`, 1–1000 caracteres) y `POST /postas/:id/encuentro`; `lector.ts` detecta por reglas (palabras clave sin tildes) acuerdos, entregas y cancelaciones, y **solo propone**; `PostaCharla.svelte` (373 líneas). La conversación es pública para quien ve la posta y no tiene edición, borrado ni paginación.

**Historia:** Como usuario quiero conversar en la posta, para coordinar los detalles con el autor y con otros interesados.

**El usuario puede:**

1. Leer y escribir mensajes en la conversación de una posta.
2. Editar (durante 15 minutos) o borrar sus propios mensajes.
3. Ver una sugerencia del lector ("¿Fijan encuentro en X a las Y?") y aceptarla o descartarla.
4. Fijar un encuentro (lugar y horario) que queda visible en la posta.

**El sistema:**

1. Requiere sesión para escribir; aplica la política `mensaje` y respeta bloqueos (SOC-02).
2. Pagina los mensajes (más nuevos al final, carga hacia atrás).
3. Notifica al autor y a quienes participaron (SOC-06), sin notificarse a sí mismo.
4. El lector nunca ejecuta una acción sin confirmación del usuario.
5. Reutiliza la tabla única de mensajes (SOC-05) con `contexto = posta`.
6. El autor de la posta o el admin puede ocultar un mensaje ajeno (MOD-02).

**Se envía al usuario:** el mensaje guardado con las detecciones; 400 con el campo si el cuerpo está vacío o excede el límite; 429 con `Retry-After`.

**Criterios de aceptación:**

- [ ] Test: publicar, listar paginado, editar dentro y fuera de los 15 minutos, borrar ajeno da 403.
- [ ] Test: el lector propone y no cambia nada por sí solo.
- [ ] Test: un bloqueado no puede escribir.

---

### POST-09 — Feed y búsqueda unificada

**Estado:** Done · **Alcance:** TFI · **Horas:** 2 · **Depende de:** FUND-03, POST-02
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** `GET /feed` (`world/feed.ts`) usa `listarFeed`, `extrasDelFeed` y `enriquecerSocial`, filtra por `zona` y `categoria` (slugs separados por coma) y pagina con `limit` (máx 50) y `offset`. `routes/feed/+page.svelte` (9.5K) y `FeedCard.svelte` (409 líneas). La query se lee a mano (FUND-03) y el mapa tiene su propio camino de búsqueda (`/mapa/claves` y `/mapa/valores`).

**Historia:** Como visitante quiero un feed con filtros, para ver lo más reciente y relevante de mi zona.

**El usuario puede (incluso sin sesión):**

1. Ver el feed con las postas vigentes, más nuevas primero, y seguir cargando al llegar al final.
2. Filtrar por categoría y por zona, y ordenar por más nuevas o por vencen pronto.
3. Ver por tarjeta cuántas conversaciones, guardados y adhesiones tiene.

**El sistema:**

1. Una única función `buscarPostas(filtros, visor)` alimenta el feed, la búsqueda del mapa (MAPA-03), los guardados y los perfiles; ninguno arma su propia consulta.
2. Filtros: texto (título y cuerpo), categoría, zona, autor, grupo, rango de fechas y atributo del autor.
3. Solo postas vigentes y no borradas, y solo las que el visor puede ver (PRIV-01).
4. Pagina con `paginacion(c)` (FUND-03) y devuelve `X-Total-Count` y `X-Has-More`.
5. Trae conteos y datos del autor por lote, sin N+1.
6. Con sesión, agrega `mis_adhesiones` y `guardada`.

**Se envía al usuario:** la lista paginada; estado vacío con sugerencia de quitar filtros; error con reintento.

**Criterios de aceptación:**

- [ ] Test: cada filtro por separado y combinados, y sin resultados.
- [ ] Test: una posta que el visor no puede ver no aparece.
- [ ] Feed, mapa, guardados y perfil llaman a `buscarPostas` (un grep de CI no encuentra otra consulta de listado).

---

### POST-10 — Compartir una posta

**Estado:** Done · **Alcance:** Ext · **Horas:** 2 · **Depende de:** POST-02
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done ____
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** no existe. Como el cliente es una SPA estática, las vistas previas de los enlaces no se generan.

**Historia:** Como usuario quiero compartir una posta fuera de la plataforma, para que llegue a más gente.

**El usuario puede:** copiar el enlace de una posta, compartirla por el menú nativo del celular, y ver una vista previa (título, foto, categoría) al pegar el enlace en un chat.

**El sistema:**

1. Un endpoint público `GET /compartir/postas/:id` devuelve HTML mínimo con las etiquetas Open Graph y redirige al cliente; lo usan los rastreadores.
2. Solo se generan vistas previas de postas públicas (PRIV-01); una privada muestra una tarjeta genérica.
3. Compartir no cuenta como vista ni como adhesión `difundir` salvo que el usuario la toque.

**Se envía al usuario:** Un enlace y, al pegarlo, una vista previa con título, foto y categoría; toast "Enlace copiado".

**Criterios de aceptación:**

- [ ] Test: el HTML trae `og:title`, `og:image` y `og:url` de una posta pública.
- [ ] Test: una posta privada no filtra su título.

---

# ÉPICA SOC — Vínculos, mensajes y notificaciones

### SOC-01 — Seguir y dejar de seguir

**Estado:** Done · **Alcance:** Ext · **Horas:** 4 · **Depende de:** FUND-04, PERF-01
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done ____
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** no existe. El README dice que en posta "no hay seguidores", pero también que "los vínculos existen para controlar visibilidad": este vínculo es el que cumple esa función, y es el que habilita PRIV-01 (postas para seguidores y para cercanos).

**Historia:** Como usuario quiero seguir a personas, empresas y grupos que me interesan, para ver lo que publican y que ellos vean lo que yo permito.

**Datos — tabla `vinculos` (una sola para todo tipo de relación entre usuarios, DRY con SOC-02):** `id`, `origen_id`, `destino_id` (FK a `users`, cascade), `tipo` (`sigue` | `cercano` | `bloqueo` | `silencio`), `estado` (`pendiente` | `aceptado`), `created_at`. Único `(origen_id, destino_id, tipo)`; `CHECK origen_id <> destino_id`; índice `(destino_id, tipo, estado)`. Migración `0014_vinculos` (reversible).

**El usuario puede:**

1. Tocar **Seguir** en un perfil o en la tarjeta de una caja del mapa.
2. Si la cuenta es pública, empezar a seguir de inmediato; si es privada (PRIV-02), enviar una solicitud y ver el botón **Solicitado**.
3. Cancelar una solicitud o **Dejar de seguir**.
4. Aceptar o rechazar las solicitudes que le llegan.
5. Marcar a alguien seguido como **cercano** (lista de confianza que solo yo veo) o quitarlo de ahí.

**El sistema:**

1. Un solo servicio `vincular(origen, destino, tipo)` y `desvincular`, idempotentes; los tipos comparten reglas.
2. Nadie puede seguirse a sí mismo (400); seguir a quien te bloqueó devuelve 404 igual que si no existiera (SOC-02).
3. Seguir una cuenta privada crea el vínculo `pendiente`; aceptar lo pasa a `aceptado`.
4. Marcar cercano exige que el destino sea alguien que ya sigo, y el destino no se entera.
5. Notifica al destino de un seguimiento nuevo o una solicitud (SOC-06).
6. Aplica la política `seguir` (FUND-05).
7. Al dar de baja una cuenta, sus vínculos se ocultan (no se borran hasta la purga).

**Se envía al usuario:** 201/200 con el estado del vínculo (`sigue`, `pendiente`, `ninguno`); 404 si el destino no existe o lo bloqueó; 429 con `Retry-After`.

**Criterios de aceptación:**

- [ ] Test: seguir público, seguir privado queda pendiente, aceptar y rechazar.
- [ ] Test: autoseguimiento da 400; seguir a quien me bloqueó da 404.
- [ ] Test: idempotencia y desvincular dos veces.
- [ ] Test: `cercano` sin seguir antes da 400 y no notifica.

---

### SOC-02 — Bloquear y silenciar

**Estado:** Done · **Alcance:** Ext · **Horas:** 3 · **Depende de:** SOC-01
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** no existe. Usa la misma tabla `vinculos` con `tipo = bloqueo` o `silencio`.

**Historia:** Como usuario quiero bloquear o silenciar a alguien, para protegerme del acoso y del ruido.

**El usuario puede:**

1. Bloquear a alguien desde su perfil, su caja o cualquiera de sus mensajes, y ver y deshacer su lista de bloqueados en Ajustes.
2. Silenciar a alguien: dejar de ver sus postas en mi feed y sus avisos, sin que se entere y sin romper el vínculo.

**El sistema:**

1. Al bloquear elimina los vínculos `sigue` y `cercano` en ambos sentidos.
2. Un bloqueado **no puede**: ver mi perfil ni mis postas (le aparecen como inexistentes, 404), seguirme, adherir, escribir en mis postas, mandarme mensajes ni invitarme a grupos.
3. En el mapa, mi caja sigue ocupando su lugar pero el bloqueado no puede abrirla ni encontrarla por búsqueda.
4. Un solo predicado `bloqueadoEntre(a, b)` lo usan todos los servicios; ninguno vuelve a escribir la comparación.
5. Silenciar oculta postas y notificaciones del silenciado solo para quien silencia.
6. No notifica ni al bloqueado ni al silenciado.

**Se envía al usuario:** 200 con el estado; la lista de bloqueados y silenciados; toast "Bloqueaste a @usuario".

**Criterios de aceptación:**

- [ ] Test: tras bloquear, cada acción listada da 404 o 403 según corresponda.
- [ ] Test: bloquear borra los vínculos en ambos sentidos.
- [ ] Test: el silenciado no aparece en mi feed pero sí en el de otros.
- [ ] Test: el bloqueado no encuentra mi caja buscando en el mapa.

---

### SOC-03 — Seguidores, seguidos y contadores

**Estado:** Done · **Alcance:** Ext · **Horas:** 2 · **Depende de:** SOC-01, PRIV-01
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29

**En el repo hoy:** no existe. No hay vínculos entre usuarios (SOC-01) ni contadores.

**Historia:** Como usuario quiero ver quién sigue a quién, para conocer la red de una persona y gestionar mis solicitudes.

**El usuario puede:** ver en un perfil cuántos seguidores y seguidos tiene, abrir la lista paginada de cada uno, y gestionar las solicitudes pendientes en `/solicitudes`.

**El sistema:**

1. `GET /usuarios/:username/seguidores` y `/seguidos` paginados con `paginacion(c)`.
2. Las listas y contadores de una cuenta privada solo los ve quien la sigue (PRIV-01); una cuenta pública los muestra a todos.
3. Excluye cuentas dadas de baja y bloqueadas por el visor.
4. Los contadores salen de una consulta agrupada, no de traer las filas.
5. Reutiliza `perfilPublicoDe` para cada renglón de la lista.

**Se envía al usuario:** Las listas paginadas con el botón Seguir de cada persona y los contadores; 404 si la cuenta es privada y el visor no la sigue.

**Criterios de aceptación:**

- [ ] Test: paginación, contador correcto y bloqueados excluidos.
- [ ] Test: una cuenta privada no muestra sus listas a un desconocido.

---

### SOC-04 — Feed "Siguiendo"

**Estado:** Done · **Alcance:** Ext · **Horas:** 2 · **Depende de:** POST-09, SOC-01, PRIV-01
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** el feed es global; no hay vista personalizada.

**Historia:** Como usuario quiero un feed con lo de mi gente, para no perderme lo que publican.

**El usuario puede:** alternar en `/feed` entre **Todo** y **Siguiendo**; en Siguiendo ve las postas de las personas, empresas y grupos que sigue, y de los grupos de los que es miembro.

**El sistema:**

1. Es un filtro más de `buscarPostas` (`origen: siguiendo`); no hay consulta aparte.
2. Excluye silenciados y bloqueados; incluye las postas de visibilidad `seguidores` o `cercanos` a las que el usuario tiene acceso (PRIV-01).
3. Sin sesión, la pestaña Siguiendo invita a iniciar sesión; sin nadie seguido, sugiere cajas del mapa cercanas (MAPA-07).

**Se envía al usuario:** El feed filtrado con la pestaña activa; un estado vacío con sugerencias si no sigue a nadie.

**Criterios de aceptación:**

- [ ] Test: solo aparecen postas de quienes sigo, sin silenciados.
- [ ] Test: una posta para cercanos aparece solo si estoy en esa lista.

---

### SOC-05 — Mensajes directos (y tabla única de mensajes)

**Estado:** Done · **Alcance:** Ext · **Horas:** 5 · **Depende de:** SOC-02, PRIV-02, SOC-06
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done 2026-09-29

**En el repo hoy:** solo existe la conversación pública de cada posta (`posta_mensajes`). No hay mensajes privados.

**Historia:** Como usuario quiero escribirle en privado a alguien, para coordinar sin exponer la charla en la posta.

**Datos:** tabla única `mensajes` (`id`, `contexto_tipo` = `posta` | `directo` | `grupo`, `contexto_id`, `autor_id`, `cuerpo`, `editado_at`, `deleted_at`, `created_at`) que **absorbe `posta_mensajes`**; tabla `conversaciones` (`id`, `a_id`, `b_id`, `ultimo_mensaje_at`; único por par ordenado) y `conversacion_lecturas` (`conversacion_id`, `user_id`, `leido_hasta`). Migración `0016_mensajes` (reversible, copia y luego elimina `posta_mensajes`).

**El usuario puede:**

1. Abrir un chat desde un perfil o una caja (**Enviar mensaje**), ver su bandeja `/mensajes` con no leídos y escribir.
2. Editar (15 minutos) o borrar sus mensajes; ver "leído".
3. Silenciar una conversación o eliminarla de su bandeja.

**El sistema:**

1. Un solo servicio de mensajes para posta, directo y grupo (POST-08, GRUP-02); cambia el contexto, no la lógica.
2. Respeta `mensajes_de` (PRIV-02): `todos`, `seguidos` o `nadie`; y los bloqueos (SOC-02), sin decir cuál fue la causa del rechazo.
3. Un primer mensaje a alguien que no me sigue queda como **solicitud de mensaje** hasta que responde.
4. Devuelve el contexto de la conversación de forma paginada (cursor por fecha).
5. Notifica un mensaje nuevo (SOC-06) sin repetir el aviso si ya hay uno sin leer de esa conversación.
6. Política `mensaje` (FUND-05); cuerpo de 1 a 1000 caracteres (`MENSAJE_LIMITS`).
7. Un mensaje ajeno es 404, no 403 (FUND-04).

**Se envía al usuario:** el mensaje; la bandeja con último mensaje y cantidad no leída; 404 si la conversación no es suya; 403 si el destinatario no acepta mensajes (mismo texto para bloqueo y para configuración).

**Criterios de aceptación:**

- [ ] Test: enviar, listar paginado, marcar leído, borrar propio y ajeno (404).
- [ ] Test: `mensajes_de = nadie` y bloqueo dan la misma respuesta.
- [ ] Test: la migración conserva los mensajes de las postas.
- [ ] Un solo servicio atiende los tres contextos.

---

### SOC-06 — Notificaciones

**Estado:** Done · **Alcance:** Ext · **Horas:** 4 · **Depende de:** FUND-04, SOC-01
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29

**En el repo hoy:** no existe. El tablero en vivo se dio de baja (CHANGELOG 2026.09.27) y no hay canal de tiempo real; ver INFRA-04.

**Historia:** Como usuario quiero enterarme de lo que pasa con mis postas y mi gente, para volver cuando importa.

**Datos — tabla `notificaciones`:** `id`, `user_id` (destinatario), `tipo` (`seguidor_nuevo`, `solicitud_seguimiento`, `solicitud_aceptada`, `adhesion`, `mensaje_posta`, `mensaje_directo`, `resuelta`, `invitacion_grupo`, `solicitud_grupo`, `moderacion`), `actor_id` (nullable), `objeto_tipo`, `objeto_id`, `agrupa_clave` (para juntar avisos parecidos), `leida_at`, `created_at`. Índice `(user_id, leida_at, created_at)`. Migración `0015_notificaciones` (reversible).

**El usuario puede:**

1. Ver un icono con el número de avisos sin leer y abrir la lista `/notificaciones`.
2. Tocar un aviso para ir directo a lo que lo causó; marcarlo, o todos, como leídos.
3. Elegir de qué tipos quiere recibir aviso, y por qué canal (en la app, email), en Ajustes (PERF-05).

**El sistema:**

1. Un solo servicio `notificar({destinatario, tipo, actor, objeto})` que todos los módulos llaman; nadie inserta en la tabla a mano.
2. No notifica al propio autor de la acción, a los bloqueados ni a los silenciados.
3. Agrupa avisos parecidos en poco tiempo ("3 personas se sumaron a tu posta").
4. Respeta las preferencias guardadas en `user_ajustes` (PRIV-02).
5. Entrega hasta que exista tiempo real (INFRA-04) por consulta periódica del contador cada 30 segundos, solo con la pestaña visible.
6. Retiene 90 días; un job borra lo anterior (INFRA-02).

**Se envía al usuario:** la lista paginada con `{tipo, actor, objeto, leida, created_at}`; `GET /notificaciones/contador` con un entero; 404 si intenta marcar una ajena.

**Criterios de aceptación:**

- [ ] Test: cada evento genera su aviso una sola vez.
- [ ] Test: no se notifica a uno mismo ni a un bloqueado.
- [ ] Test: agrupación, marcar leída y "marcar todas".
- [ ] Test: una preferencia desactivada corta el aviso.

---

# ÉPICA PRIV — Privacidad

### PRIV-01 — Visibilidad de postas, perfiles y grupos

**Estado:** Done · **Alcance:** Ext · **Horas:** 5 · **Depende de:** SOC-01, GRUP-02
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** todo es público (README: privacidad "en diseño"). Toda consulta que muestra contenido asume que cualquiera lo ve.

**Historia:** Como usuario quiero decidir quién ve cada cosa mía, para publicar sin exponerme a todo el mundo.

**Datos:** columna `visibilidad` en `postas` (`publica` | `seguidores` | `cercanos` | `grupo` | `solo_yo`), en `users` (`publico` | `seguidores` | `privado`) y en `grupos` (`publico` | `privado`). Migración `0017_visibilidad` (reversible, todo lo existente queda `publica`).

**El usuario puede:**

1. Elegir la visibilidad al crear o editar una posta; el valor por defecto sale de sus ajustes (PRIV-02).
2. Marcar su perfil como público, solo para seguidores o privado.
3. Ver un candado en lo que no es público, y que sus seguidores/cercanos vean lo que les corresponde.

**El sistema:**

1. **Un único predicado** `visiblePara(visor)` (fragmento SQL) y `puedeVer(visor, recurso)` (para uno solo). Feed, mapa, búsqueda, guardados, perfiles, contadores y notificaciones lo usan; ningún servicio escribe la condición por su cuenta.
2. Reglas: `publica` la ve cualquiera; `seguidores` quien sigue al autor (aceptado); `cercanos` quien está en su lista; `grupo` los miembros activos; `solo_yo` el autor. El autor y el admin siempre ven.
3. Lo que el visor no puede ver responde **404**, igual que lo inexistente.
4. Un perfil privado en el mapa mantiene su caja pero solo muestra un candado y "cuenta privada": sin foto, bio ni atributos ni postas, y no participa de la búsqueda.
5. Un contador (`n_postas`) cuenta solo lo que el visor puede ver.
6. Cambiar de `publica` a algo más restrictivo aplica de inmediato a lo ya publicado.

**Se envía al usuario:** el recurso o 404; en el perfil privado, un estado con el botón **Seguir** o **Solicitar**.

**Criterios de aceptación:**

- [ ] Test por nivel de visibilidad × tipo de visor (anónimo, ajeno, seguidor, cercano, miembro, autor, admin).
- [ ] Test: feed, mapa y búsqueda excluyen lo no visible; los contadores coinciden.
- [ ] Un grep de CI no encuentra comparaciones de visibilidad fuera del predicado.
- [ ] La migración deja todo lo existente público y reversible.

---

### PRIV-02 — Ajustes de privacidad y de la cuenta

**Estado:** Done · **Alcance:** Ext · **Horas:** 3 · **Depende de:** PRIV-01, PERF-05
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** no existe. Los datos de una persona que sí controla hoy son atributos con `visible` (PERF-03).

**Historia:** Como usuario quiero controlar quién me sigue, me escribe y me encuentra, para sentirme seguro en la plataforma.

**Datos:** tabla `user_ajustes` (`user_id` PK, `valores` jsonb validado con un esquema compartido); un solo lugar para privacidad y para preferencias de avisos. Migración `0018_ajustes`.

**El usuario puede:**

1. Hacer su cuenta privada (aprobar a quien lo sigue) o pública.
2. Elegir quién le puede escribir (`todos`, `seguidos`, `nadie`).
3. Elegir si aparece en la búsqueda del mapa y si su caja muestra foto y bio.
4. Elegir la visibilidad por defecto de sus postas nuevas.
5. Elegir qué avisos recibe (SOC-06).

**El sistema:**

1. `GET` y `PATCH /me/ajustes` con validación del esquema compartido (FUND-02); un campo desconocido es 400.
2. Cada ajuste tiene un valor por defecto en `shared`; una fila ausente equivale a los valores por defecto.
3. Pasar de pública a privada convierte los seguidores actuales en aceptados (no los expulsa).
4. Los servicios leen los ajustes por una sola función; no consultan el jsonb por su cuenta.

**Se envía al usuario:** Los ajustes guardados con toast; 400 con el campo si un valor es inválido.

**Criterios de aceptación:**

- [ ] Test: un ajuste inválido da 400 con el campo.
- [ ] Test: `aparece_en_busqueda = false` saca la caja de los resultados sin sacarla del mapa.
- [ ] Test: hacer privada la cuenta conserva a los seguidores actuales.

---

### PRIV-03 — Descargar mis datos

**Estado:** Done · **Alcance:** Ext · **Horas:** 2 · **Depende de:** AUTH-12, PRIV-01
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29

**En el repo hoy:** no existe. No hay exportación de datos de ninguna clase.

**Historia:** Como usuario quiero llevarme una copia de mis datos, para tener control sobre lo que la plataforma guarda de mí.

**El usuario puede:** pedir desde Ajustes una copia de sus datos (perfil, atributos, postas, mensajes que escribió, vínculos, guardados) y descargarla como un archivo JSON.

**El sistema:**

1. Exige la contraseña actual para pedirla.
2. Genera el archivo en un job y avisa cuando está lista (SOC-06); el enlace de descarga vence a las 24 horas y es de un solo usuario.
3. No incluye datos de terceros (mensajes de otros, emails ajenos) ni hashes ni tokens.
4. Máximo una solicitud por día.

**Se envía al usuario:** Un aviso "Tu archivo está listo" con el enlace de descarga por 24 horas; 403 si la contraseña no coincide; 429 si ya pidió uno hoy.

**Criterios de aceptación:**

- [ ] Test: el archivo no contiene `pass_hash`, `token_hash` ni datos de otra cuenta.
- [ ] Test: un segundo pedido el mismo día da 429.

**Decisión (2026-09-29):** generación al momento en vez de job pesado — `POST /me/datos` verifica la clave, arma el JSON y lo guarda en `payload` de un token `datos_export` (tabla única `tokens`, TTL 24 h, lo purga INFRA-02); el enlace `GET /me/datos?token=` exige sesión del mismo usuario (ajeno → 404). Sin terceros/hashes/tokens en la copia; 1/día con 429 + `Retry-After`. Botón en `/ajustes → Datos` (`ExportarDatos.svelte`).

---

# ÉPICA MOD — Moderación

### MOD-01 — Reportar contenido (tabla única)

**Estado:** Done · **Alcance:** Ext · **Horas:** 3 · **Depende de:** FUND-02, FUND-05
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done 2026-09-29

**En el repo hoy:** `POST /postas/:id/reportar` (`services/reportes.ts`) guarda en `posta_reportes` un motivo de texto libre de 1–200 caracteres, con estados `pendiente`, `revisado`, `descartado`, único por `(posta, reportero)`. Solo se puede reportar una posta.

**Historia:** Como usuario quiero reportar contenido o cuentas que rompen las normas, para que la comunidad se mantenga sana.

**El usuario puede:** reportar una posta, un perfil, un grupo o un mensaje, eligiendo un motivo de una lista (`spam`, `estafa`, `acoso`, `contenido_sexual`, `violencia`, `datos_personales`, `otro`) y sumando un detalle opcional de hasta 200 caracteres.

**El sistema:**

1. Una tabla `reportes` (`objeto_tipo`, `objeto_id`, `reportero_id`, `motivo`, `detalle`, `estado`) que **absorbe `posta_reportes`**; único `(objeto_tipo, objeto_id, reportero_id)`. Migración `0019_reportes` reversible.
2. `POST /reportes` reemplaza al endpoint por posta (que sigue respondiendo igual hasta migrar el cliente).
3. Reportar es idempotente; no se puede reportar lo propio.
4. Política `reportar`; el reportero no se entera del resultado más que por su notificación (SOC-06).
5. Cuando un objeto acumula N reportes distintos se oculta preventivamente hasta revisión (**PENDIENTE decidir N**).
6. `motivo_reporte` sale del enum compartido (FUND-02).

**Se envía al usuario:** 201 la primera vez, 200 si ya lo reportó; 400 con el campo; toast "Gracias, lo vamos a revisar".

**Criterios de aceptación:**

- [ ] Test: reportar cada tipo de objeto, idempotencia, autorreporte da 400.
- [ ] Test: la migración conserva los reportes y sus estados.
- [ ] Test: el ocultamiento preventivo se levanta al descartar.

---

### MOD-02 — Cola de moderación y suspensiones

**Estado:** Done · **Alcance:** Ext · **Horas:** 4 · **Depende de:** MOD-01, ADM-01
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29

**En el repo hoy:** `GET /admin/reportes` y `PATCH /admin/reportes/:id` cambian el estado. **No existe suspensión:** `users` solo tiene `deleted`, aunque FUND-04, AUTH-03 y AUTH-05 hablan de cuentas suspendidas.

**Historia:** Como administrador quiero revisar reportes y actuar, para retirar contenido dañino y frenar a quien reincide.

**Datos:** `users.suspendido_hasta` (timestamp, nullable) y `users.suspension_motivo`; `reportes.resuelto_por`, `resuelto_at`, `accion`. Migración `0020_suspension`.

**El administrador puede:**

1. Ver la cola de reportes pendientes agrupados por objeto, con el contenido, el motivo, cuántos reportes tiene y el historial del autor.
2. Elegir una acción: **descartar**, **ocultar el contenido**, **advertir** al autor, **suspender** la cuenta por un plazo o **dar de baja**.
3. Restaurar un contenido oculto o levantar una suspensión.

**El sistema:**

1. Cada acción cierra todos los reportes del objeto y registra quién, cuándo y qué (MOD-03).
2. Suspender revoca las sesiones del usuario (`tokens`), le impide iniciar sesión hasta el plazo y le muestra el motivo al intentar entrar; su caja sigue en el mapa pero sin contenido.
3. Advertir y suspender notifican al afectado (SOC-06, tipo `moderacion`).
4. Solo `admin` accede (guard de rol, FUND-04); un admin no puede actuar sobre sí mismo ni sobre otro admin.

**Se envía al usuario afectado:** el aviso con el motivo; al intentar entrar suspendido, 403 con `{code: 'suspendida', hasta}`.

**Criterios de aceptación:**

- [ ] Test: cada acción cambia el estado del objeto y de los reportes.
- [ ] Test: suspendido no inicia sesión ni conserva sesiones; al vencer la suspensión vuelve a entrar.
- [ ] Test: un admin no puede suspender a otro admin.

---

### MOD-03 — Auditoría de acciones administrativas

**Estado:** Done · **Alcance:** Ext · **Horas:** 2 · **Depende de:** ADM-01
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29

**En el repo hoy:** cambiar rol y dar de baja escriben una línea de log (`console.info` con `evento`, `userId`, `actor`, `ip`) que se pierde con el proceso.

**Historia:** Como administrador quiero un registro inalterable de lo que se hizo, para rendir cuentas y detectar abusos.

**El administrador puede:** ver en `/admin/auditoria` quién hizo qué, sobre quién, cuándo y desde qué IP, filtrando por acción, actor y fecha.

**El sistema:**

1. Tabla `auditoria` (`actor_id`, `accion`, `objeto_tipo`, `objeto_id`, `detalle` jsonb, `ip`, `created_at`), solo de inserción: no hay endpoint para editar ni borrar.
2. Un helper `auditar(c, accion, objeto, detalle)` que llaman todos los servicios administrativos; reemplaza a los `console.info` sueltos.
3. Retención mínima de 1 año.

**Se envía al usuario:** Nada para el usuario común; el administrador ve la lista paginada de acciones con sus filtros.

**Criterios de aceptación:**

- [ ] Test: cambiar rol, baja, suspender y resolver reporte dejan cada uno su registro.
- [ ] Test: ningún endpoint modifica `auditoria`.

---

# ÉPICA ADM — Administración

### ADM-01 — Administrar usuarios y roles

**Estado:** Done · **Alcance:** TFI · **Horas:** 2 · **Depende de:** FUND-04
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** `GET /admin/users` (paginado, sin buscador), `PATCH /admin/users/:id/rol` (`admin` | `user`, con freno al último admin: 409) y `DELETE /admin/users/:id` (baja lógica, 204); `routes/admin/+page.svelte` y `features/admin/api.ts`. El chequeo de rol se repite por ruta y la paginación se lee a mano.

**Historia:** Como administrador quiero gestionar usuarios y roles, para mantener la plataforma en orden.

**El administrador puede:**

1. Entrar a `/admin` (solo con rol `admin`) y ver la lista paginada de usuarios con username, email, rol, tipo de cuenta y fecha de alta.
2. Buscar por username o email, y filtrar por rol y por estado.
3. Cambiar el rol de un usuario.
4. Dar de baja a un usuario tras una confirmación, y restaurarlo.

**El sistema:**

1. Un solo guard `requerirRol('admin')` para todo `/admin/*` (FUND-04) y `paginacion(c)` (FUND-03).
2. Frena con 409 dejar el sistema sin admin, o que un admin se quite el rol a sí mismo por error.
3. Dar de baja revoca las sesiones (`tokens`) y oculta el perfil, las postas y la caja (AUTH-12, MAPA-01).
4. Registra cada acción (MOD-03 cuando exista; hasta entonces, log estructurado).
5. Nunca devuelve `pass_hash`, tokens ni teléfono sin verificar.

**Se envía al administrador:** la lista con `X-Total-Count`; 200 con la fila; 204 en la baja; 403 si no es admin; 409 con el motivo.

**Criterios de aceptación:**

- [ ] Test: un `user` recibe 403 en todas las rutas de `/admin/*` (suite de conformidad, FUND-06).
- [ ] Test: el último admin no puede perder el rol ni darse de baja.
- [ ] Test: buscador y filtros; la respuesta no trae campos sensibles.

---

# ÉPICA MED — Medios

### MED-01 — Subir fotos (perfil, posta y grupo)

**Estado:** Done · **Alcance:** Ext · **Horas:** 5 · **Depende de:** FUND-04, FUND-05
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** las fotos son URLs externas http/https de hasta 500 caracteres (`foto_url`, `postas.foto`, items `image`). La caja del mapa las dibuja en el canvas con `crossOrigin`; si el sitio de origen no manda CORS, la caja queda con tinta plena. Nada garantiza que la imagen siga existiendo.

**Historia:** Como usuario quiero subir mis propias fotos, para no depender de enlaces externos que se rompen.

**El usuario puede:**

1. Elegir una imagen de su dispositivo (o sacar la foto en el celular) para su perfil, su posta o su grupo; recortarla y ver la vista previa.
2. Seguir pegando una URL mientras exista la opción (se descarga y se guarda como propia).
3. Quitar la imagen.

**El sistema:**

1. `POST /medios` recibe `multipart`, exige sesión y política `subir`; acepta JPEG, PNG y WebP hasta 5 MB.
2. Valida el tipo por el contenido (firma del archivo), no por la extensión ni el `Content-Type`.
3. Reencoda a WebP, quita metadatos EXIF (ubicación incluida) y genera dos tamaños (miniatura 256 px y normal 1280 px).
4. Guarda en un almacenamiento detrás de una interfaz `Almacen` (disco local en desarrollo; almacenamiento de objetos en producción) y devuelve una URL propia con CORS abierto para el mapa.
5. Tabla `medios` (`id`, `owner_id`, `hash`, `bytes`, `ancho`, `alto`, `usado_por`, `created_at`); deduplica por hash.
6. Un job borra los medios huérfanos con más de 24 horas (INFRA-02).
7. Los esquemas de foto (FUND-02) pasan a aceptar solo URLs propias.

**Se envía al usuario:** 201 con `{id, url, url_mini}`; 400 con el motivo (tipo, tamaño, imagen corrupta); 413 si excede el límite; 429.

**Criterios de aceptación (MED-01):**

- [ ] Test: JPEG, PNG y WebP válidos; un `.exe` renombrado a `.jpg` da 400.
- [ ] Test: el archivo guardado no conserva EXIF (reencode WebP con sharp).
- [ ] Test: el mismo archivo dos veces guarda un solo objeto.
- [ ] La caja del mapa dibuja la foto sin ensuciar el canvas (CORS `*` + `crossOrigin`).

---

# ÉPICA INFRA — Infraestructura

### INFRA-01 — Envío real de email y SMS

**Estado:** Done · **Alcance:** Ext · **Horas:** 3 · **Depende de:** FUND-01, AUTH-08
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29

**En el repo hoy:** el canal de verificación y de recuperación es de mentira: escribe el código o el enlace al log (sin SMTP ni SMS). Los tokens de un solo uso ya salen de `tokens` (FUND-01).

**Historia:** Como usuario quiero recibir de verdad mis códigos y avisos, para poder verificar y recuperar mi cuenta.

**El usuario puede:** recibir de verdad en su email los códigos de verificación, el enlace de recuperación y los avisos de seguridad (cambio de email, nueva sesión), y en su teléfono el código por SMS.

**El sistema:**

1. Una interfaz `Canal` (`enviar({destino, plantilla, datos})`) con tres implementaciones: `log` (desarrollo y test), `smtp` y `sms`; se elige por entorno.
2. Las plantillas de mensaje viven en un solo lugar, en español, con la misma redacción en todos los canales.
3. Los envíos salen por una cola con reintentos y espera creciente; una falla del proveedor no rompe la petición del usuario.
4. Nunca se loguea el código en producción.
5. Registra rebotes y quejas, y no reenvía a un email que rebotó.
6. **PENDIENTE decidir:** proveedor de email y de SMS, y dominio remitente con SPF/DKIM.

**Se envía al usuario:** Un email o SMS con el código o el enlace, redactado igual en todos los canales; la petición no falla si el proveedor tarda.

**Criterios de aceptación:**

- [ ] Test: el canal `log` conserva el comportamiento actual.
- [ ] Test: una falla de `smtp` reintenta y no devuelve 500 al usuario.
- [ ] Test: en producción el código no aparece en los logs.

---

### INFRA-02 — Tareas programadas

**Estado:** Done · **Alcance:** Ext · **Horas:** 3 · **Depende de:** FUND-01
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** no existe ningún job. Hay lógica que lo necesita y por ahora no corre: limpieza de tokens vencidos (FUND-01), purga de cuentas dadas de baja y liberación de parcelas (AUTH-12, MAPA-01), purga de postas vencidas (POST-04), medios huérfanos (MED-01) y notificaciones viejas (SOC-06).

**Historia:** Como desarrollador quiero tareas programadas confiables, para que la limpieza y las purgas ocurran solas.

**El desarrollador puede:** registrar una tarea con `programar({nombre, cada, fn})` en un único archivo y ver en el log cuándo corrió y cuánto tardó.

**El sistema:**

1. Un planificador simple dentro del proceso, con bloqueo en la base (`pg_advisory_lock`) para que con varias instancias corra una sola vez.
2. Cada tarea es una función pura de servicio, testeable sin el planificador.
3. Una falla en una tarea se registra y no detiene a las demás.
4. Tareas iniciales: `limpiarTokens` (cada hora), `purgarCuentas` (diaria), `purgarPostasVencidas` (diaria), `limpiarMedios` (diaria), `limpiarNotificaciones` (diaria).

**Se envía al usuario:** Nada directo; el efecto es que lo vencido desaparece solo y las cuentas dadas de baja se purgan al cumplirse el plazo.

**Criterios de aceptación:**

- [ ] Test: cada tarea borra lo vencido y conserva lo vigente.
- [ ] Test: dos instancias no ejecutan la misma tarea a la vez.
- [ ] Test: una tarea que lanza no detiene a las otras.

---

### INFRA-03 — Límites de uso compartidos entre instancias

**Estado:** Done · **Alcance:** Ext · **Horas:** 2 · **Depende de:** FUND-05
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done 2026-09-29

**En el repo hoy:** los contadores viven en memoria de cada proceso (ADR 0004): con dos instancias, cada una cuenta por separado y el límite real es el doble. La idempotencia del alta de postas también es en memoria.

**Historia:** Como desarrollador quiero que los límites valgan igual con varias instancias, para que nadie los esquive.

**El desarrollador puede:** cambiar la implementación del almacén de contadores por configuración, sin tocar las políticas.

**El sistema:**

1. Un almacén de contadores detrás de una interfaz (`Contadores`), con la implementación en memoria para test y otra compartida (base de datos o Redis) para producción.
2. Las políticas de FUND-05 no cambian; solo cambia dónde se cuenta.
3. La idempotencia (FUND-03) usa el mismo almacén, con vencimiento a 24 horas.
4. Ante una caída del almacén compartido, las rutas de autenticación **fallan cerradas** (429) y las demás siguen.

**Se envía al usuario:** Nada directo; un mismo límite vale sin importar qué instancia atienda la petición.

**Criterios de aceptación:**

- [ ] Test: dos instancias comparten el conteo de una política.
- [ ] Test: una idempotency-key guardada por una instancia se reconoce en la otra.

---

### INFRA-04 — Tiempo real para avisos y conversaciones

**Estado:** Done · **Alcance:** Ext · **Horas:** 4 · **Depende de:** SOC-06, SOC-05, INFRA-03
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29

**En el repo hoy:** se dio de baja el tablero en vivo (`GET /tablero/vivo`, hub y cliente `vivo.ts`, CHANGELOG 2026.09.27). Existen las reglas del proyecto para WebSockets (`reglas/reglas-websockets.md`) y el ADR 0007.

**Historia:** Como usuario quiero enterarme al instante de lo que me pasa en la app, para responder a tiempo.

**El usuario puede:** ver aparecer al instante un aviso nuevo, un mensaje directo o una respuesta en la conversación de una posta, sin recargar; y ver "escribiendo…" en un chat directo.

**El sistema:**

1. Un canal `GET /eventos` de **Server-Sent Events** autenticado por la cookie de sesión (más simple que WebSocket porque solo va en un sentido; el cliente escribe por HTTP normal). **PENDIENTE confirmar:** SSE alcanza; pasar a WebSocket solo si hace falta enviar desde el cliente.
2. Cada usuario recibe solo eventos propios (`user:<id>`); nunca de otras cuentas.
3. Los servicios publican con `publicar(userId, evento)`; con varias instancias se propaga por `LISTEN/NOTIFY` de PostgreSQL.
4. Latido cada 25 segundos; el cliente reconecta con espera creciente y pide lo perdido desde el último `id` visto.
5. Al cerrar sesión se corta el canal. Límite de conexiones por usuario.
6. Si el canal falla, el cliente vuelve a la consulta periódica de SOC-06.

**Se envía al usuario:** El aviso o el mensaje aparece sin recargar y el contador de la barra se actualiza solo.

**Criterios de aceptación:**

- [ ] Test: un usuario no recibe eventos de otro.
- [ ] Test: reconexión con `Last-Event-ID` entrega lo perdido sin duplicar.
- [ ] Test: cerrar sesión corta el canal.

---

### INFRA-05 — Integración continua, despliegue y entorno de producción

**Estado:** Done · **Alcance:** Ext · **Horas:** 5 · **Depende de:** FUND-06, FUND-07
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29

**En el repo hoy:** no hay CI (se borró `.github/`; el README indica correr `bun run verify` a mano). Hay un ADR de producción (0012) y reglas de CI/CD (`reglas/reglas-cicd-deployment.md`). Los archivos web llevan `[COMPLETAR-DOMINIO]` (`robots.txt`, `sitemap.xml`, `llms.txt`, `humans.txt`, `security.txt`).

**Historia:** Como desarrollador quiero que cada cambio se pruebe y se despliegue solo, para publicar sin miedo.

**El desarrollador puede:** abrir un pull request y ver correr, sin hacer nada, los tests del backend contra una base efímera, los del frontend, `svelte-check`, `oxlint`, el build y los chequeos de CI de las tareas anteriores (drift de migraciones, límites fuera de `limites.ts`, consultas de listado fuera de `buscarPostas`).

**El sistema:**

1. Un workflow que corre en cada PR y bloquea el merge si falla.
2. Despliegue del backend (contenedor) y del frontend (estático) con migraciones automáticas **solo hacia adelante** y respaldo previo de la base.
3. Variables de entorno validadas al arrancar (Valibot); la app no arranca con un secreto ausente.
4. Cookies de producción: `Secure`, y el dominio de la SPA y de la API definidos según lo que dice AUTH-03.
5. Respaldos diarios de la base con restauración probada.
6. Se reemplazan todos los `[COMPLETAR-DOMINIO]` y datos de contacto pendientes (`grep -rn COMPLETAR frontend/static` debe dar vacío).
7. **PENDIENTE decidir:** proveedor, dominio y presupuesto.

**Se envía al usuario:** Nada directo; el efecto es un sistema publicado con dominio, HTTPS y sin datos pendientes de completar.

**Criterios de aceptación:**

- [ ] Un PR con un test roto no se puede mergear (workflow `.github/workflows/ci.yml`, remoto GitHub; verificado por inspección, no por PR real).
- [ ] Test: el backend no arranca sin `TOKEN_SECRET` de 32+ en prod (`backend/tests/env-prod.test.ts`, 4 pass).
- [ ] Se restauró un respaldo en una base limpia y la app funcionó (PENDIENTE: scripts `db:backup`/`db:restore` listos y documentados en `docs/despliegue.md`; falta DB y ejecución real).
- [ ] `grep -rn COMPLETAR frontend/static` no encuentra nada (PENDIENTE honesto: marcadores dejados a propósito, el dominio y contactos los define el dueño; NO inventar).

---

### INFRA-06 — Registros, métricas y salud

**Estado:** Done · **Alcance:** Ext · **Horas:** 3 · **Depende de:** INFRA-05
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29

**En el repo hoy:** `GET /` y `HEAD /` (liveness), `GET /lista` (readiness con base de datos), y `console.info(JSON.stringify(...))` sueltos en algunos controladores. Hay reglas del proyecto (`reglas-logging-observabilidad.md`) y `docs/respuesta-incidentes.md`.

**Historia:** Como desarrollador quiero saber qué pasa en producción, para encontrar y arreglar fallas rápido.

**El desarrollador puede:**

1. Buscar en los registros por `request_id` y seguir una petición de punta a punta.
2. Consultar las métricas de una ruta.

**El sistema:**

1. Un solo logger estructurado (`nivel`, `evento`, `request_id`, `user_id`, `duracion_ms`) que reemplaza a los `console.info` sueltos.
2. Cada respuesta lleva `X-Request-Id`, que también aparece en el cuerpo de todo error.
3. Nunca se registra contraseña, token, código, cookie ni `Authorization`.
4. Métricas mínimas: peticiones por ruta y status, latencia, errores 5xx y tamaño del pool de conexiones, en `GET /metricas` (solo red interna).
5. Alertas por tasa de 5xx y por la base no disponible.

**Se envía al usuario:** Nada directo; todo error trae un `request_id` que el usuario puede dar al reportar un problema.

**Criterios de aceptación:**

- [ ] Test: un login con contraseña incorrecta no deja la contraseña en el log.
- [ ] Test: todo error trae el `request_id` del header.
- [ ] Ningún `console.*` fuera del logger (regla de lint).

---

# ÉPICA LEG — Legal y confianza

### LEG-01 — Términos, privacidad y consentimiento

**Estado:** Done · **Alcance:** Ext · **Horas:** 2 · **Depende de:** AUTH-02
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29

**En el repo hoy:** no hay términos, política de privacidad ni casilla de aceptación. Hay `security.txt` con contacto pendiente.

**Historia:** Como usuario quiero saber qué reglas acepto al registrarme, para usar la plataforma con conocimiento.

**El usuario puede:** leer los **Términos de uso**, la **Política de privacidad** y las **Normas de la comunidad** sin iniciar sesión, y aceptarlos al registrarse.

**El sistema:**

1. El registro exige una casilla de aceptación; sin ella, 400 con el campo `acepta_terminos`.
2. Guarda qué versión aceptó y cuándo (`users.terminos_version`, `terminos_at`).
3. Cuando cambia la versión, la próxima vez que inicia sesión debe volver a aceptar antes de seguir.
4. El contenido y la fecha de vigencia salen de un único archivo versionado; los textos legales los revisa una persona antes de publicarse (**no los redacta el código**).
5. Para menores de 13 años, el registro se rechaza (se pide fecha de nacimiento o declaración de edad — **PENDIENTE decidir**).

**Se envía al usuario:** Las tres páginas legales visibles sin sesión, la casilla de aceptación en el registro y, si cambia la versión, una pantalla para volver a aceptar.

**Criterios de aceptación:**

- [ ] Test: registrarse sin aceptar da 400.
- [ ] Test: subir la versión obliga a aceptar de nuevo en el próximo login.

---

# ÉPICA UX — Experiencia de uso

### UX-01 — Navegación, estados y accesibilidad

**Estado:** Done · **Alcance:** Ext · **Horas:** 4 · **Depende de:** AUTH-06, MAPA-05
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** `NavFlotante.svelte` (272 líneas) hace de barra de navegación; primitivas de diseño (`Button`, `Field`, `Modal`, `Skeleton`, `Toast`, `ConfirmHost`); rutas `/feed`, `/mapa`, `/guardados`, `/user/[username]`, `/postas/[id]`, `/admin`, `/carpeta`; hay legado en `/world` y `/tablero` que solo redirigen. El `Modal` y varios formularios tienen buen manejo de foco; el mapa es un canvas sin equivalente accesible (MAPA-05).

**Historia:** Como usuario quiero una app coherente y usable con teclado, lector de pantalla y celular, para que cualquiera pueda usarla.

**El usuario puede:**

1. Moverse por toda la app desde una barra fija (celular: inferior; escritorio: lateral) con Mapa, Feed, Notificaciones, Mensajes, Guardados y Mi perfil, mostrando en cada una los contadores sin leer.
2. Usar toda la app solo con teclado y con un lector de pantalla.
3. Usarla en el celular sin desplazamiento horizontal ni botones menores a 44 px.
4. Ver un estado de carga, uno de error con reintento y uno vacío con una acción, en cada lista y pantalla.
5. Elegir tema claro u oscuro, y que se respete `prefers-reduced-motion`.

**El sistema:**

1. La barra se arma desde una única lista de destinos (`destinos.ts`) filtrada por sesión y rol; no hay enlaces sueltos.
2. Un componente `EstadoVista` resuelve cargando/error/vacío para todas las listas.
3. Se eliminan las rutas heredadas `/world` y `/tablero` con una redirección permanente y luego se borran.
4. Todo control tiene nombre accesible; el contraste cumple WCAG AA; el orden de foco es lógico y el foco vuelve al cerrar un modal.

**Se envía al usuario:** Barra con contadores, estados de carga, error y vacío coherentes en cada pantalla, y foco visible en todo control.

**Criterios de aceptación:**

- [ ] Test: la barra muestra solo los destinos que corresponden a visitante, usuario y admin.
- [ ] Auditoría automática de accesibilidad (axe) sin errores graves en feed, mapa, perfil, login y registro.
- [ ] Prueba manual en celular y con lector de pantalla.

---

# ÉPICA DOC — Documentación

### DOC-01 — Alinear README, AGENTS, carpeta TFI y contratos

**Estado:** Done · **Alcance:** TFI · **Horas:** 2 · **Depende de:** FUND-01, AUTH-09, MAPA-01, GRUP-01
**Fechas:** Backlog 2026-09-28 · To-do 2026-09-29 · Doing 2026-09-29 · Done 2026-09-29
**Fechas:** Backlog 2026-09-28 · To-do ____ · Doing ____ · Done ____

**En el repo hoy:** `README.md`, `AGENTS.md`, `backend/README.md`, la carpeta (`frontend/src/lib/features/carpeta/contenido/`, ruta `/carpeta`), `llms.txt` y el OpenAPI (`GET /openapi.json`) describen el sistema anterior: Bearer + refresh, "no es una red social", 21 tablas, `/account-recovery` como placeholder, y un recuento de rutas que cambia con este trabajo. El README dice además "❌ Red social", lo cual deja de ser cierto.

**Historia:** Como estudiante quiero que la documentación diga exactamente lo que el código hace, para defender el proyecto sin contradicciones.

**El desarrollador puede:** correr la skill `sincronizar-docs-con-codigo` y obtener cifras (rutas, tablas, tests, versiones) recalculadas del código.

**El sistema (documentos):**

1. README, AGENTS y carpeta describen la sesión por cookie única, la tabla `tokens`, las parcelas persistentes y los grupos; ya no mencionan `sessions`, `refresh_tokens`, `user_tokens` ni `POST /auth/refresh`.
2. Se reformula "qué es posta" a la definición actual (red social con mapa por parcelas), y se actualiza la lista de "No existe".
3. Se regeneran los diagramas de la carpeta que cambian (auth, DER de identidad, contexto, casos de uso).
4. El OpenAPI refleja los contratos nuevos, con los ejemplos de error uniformes.
5. Este `tasks.md` se enlaza desde la carpeta como el registro de requisitos y del seguimiento de horas (estimadas).
6. Los comentarios de los archivos tocados siguen el estilo de cabecera vigente (`TYPE`, `ROLE`, `RESPONSIBILITY`, `MAIN OPERATION`).

**Se envía al usuario:** Nada directo; es la documentación que lee el tribunal.

**Criterios de aceptación:**

- [ ] `grep -rn "refresh_tokens\|/auth/refresh\|Bearer" README.md AGENTS.md frontend/src/lib/features/carpeta` no encuentra afirmaciones vigentes.
- [ ] Las cifras de README, AGENTS y carpeta coinciden con las medidas por el script.
- [ ] `bun run carpeta:verificar` pasa sobre el PDF regenerado.

---
