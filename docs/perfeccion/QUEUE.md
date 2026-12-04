# Posta — cola de perfeccionamiento

Objetivo del dueño: TFI defendible, DRY, nombre corto e intuitivo, cero bugs y
paredes, misma funcionalidad (sin features nuevas), estética profesional, y los
dos PDF (carpeta técnica y manual de usuario) regenerados con capturas nuevas.

Regla: la tarea es la primera línea sin tildar. Una tarea por commit.

## Medido al 02/12/2026

| Instrumento | Comando | Valor |
| --- | --- | --- |
| Tipos (backend) | `cd backend && bun run typecheck` | 0 errores |
| Tipos (frontend) | `cd frontend && bun run check` | 0 errores, 0 warnings |
| Lint | `cd frontend && bun run lint` | 0 errores (warnings de estilo) |
| Duplicación | `bunx jscpd backend/src frontend/src` | 58 clones, 1,61 % (1.153 líneas) |
| Muertos | `bunx knip` | 3 archivos (borrados) + `pagedjs` (falso positivo) |
| Contraste AA | `window.__audit()` en el feed | 0 fallas sobre 61 textos |
| Tamaño | `wc -l` sobre `*/src` | 56.634 líneas, 329 archivos |

## Cola

- [x] Gate en verde: `RegistroCrudo.accountType` sobrante (el backend ya usa `'persona'` por defecto).
- [x] Tokens fantasma: 13 usos de `var(--font-caption)` → `--text-caption` (las leyendas caían al tamaño del cuerpo y aplanaban la jerarquía); `--color-ink-soft` → `--color-ink-600`; `--color-line` definido por tema.
- [x] Fecha del evento duplicada: la regla "el dato clave no se repite en los renglones" ya existía para precio y lugar; se extendió a fecha.
- [x] Estado vacío de reacciones: se quitó "Todavía sin reacciones" (el botón «+» ya invita).
- [x] CTA de asistencia: `.bd-conteo`/`.como-boton` vivían en el `<style>` de PostNoteStats, así que ConfirmAttendance nunca los tomaba y el botón se veía como texto. Ahora `.chip` / `.chip--accion` / `.chip--principal` viven en `app.css`.
- [x] Tarjetas: filete `--color-line` (alfa) en vez de `ink-200`, que se fundía con la página.
- [x] Cabecera: no muestra "Ingresar" mientras valida la cookie (esqueleto), sin parpadeo de visitante.
- [x] Navegación: "Feed" → "Inicio" (la app habla español; la ruta queda `/inicio`).
- [x] Código muerto: `Segmented.svelte`, `segmented-nav.ts`, `contenido/metricas.ts`.
- [x] Sistema visual, segunda pasada (tarjeta y acceso): cabecera de tarjeta en dos zonas (antes eran cuatro columnas con un hueco al centro que empujaba la fecha al borde); avatar 32 + `@usuario` 600 + lugar en caption; fecha del evento como etiqueta y no como titular; pie de tarjeta con filete y `.acciones`; elevación resuelta una sola vez en PostPaper (antes la duplicaba PostNote); padding 1.25rem y ritmo de 0.875rem.
- [x] Acceso fuera del shell: `/ingresar`, `/crear-cuenta`, `/verificar` y `/recuperar` ya no muestran buscador, barra lateral ni `Admin` (el Shell tenía `isAuth` calculado pero sin usar).
- [x] Registro: la tarjeta tenía scroll interno y la acción principal quedaba fuera de vista; ahora la página hace scroll y el formulario crece (scrollHeight 1.500 px, CTA alcanzable).
- [x] `scripts/cdp.ts`: el canal con Chrome (headless shell, `send`, `expr`, `imprimirPdf`) salió de `carpeta.ts` a un módulo compartido; `carpeta.ts` pasó de 1.163 a ~1.080 líneas y ya no duplica el arranque del navegador.
- [x] `scripts/capturas.ts` (`bun run capturas`): levanta la app si hace falta, inicia sesión, recorre 25 paradas y escribe las 43 capturas del manual a 1440×1000. Los `manual-paso-*` reutilizan el PNG de su sección en lugar de recapturar.
- [x] Capturas regeneradas: **43 PNG, todos 1440×1000**, ninguno falló.
- [x] PDF regenerados con las capturas nuevas: `verificar` y `verificar-manual` PASÓ (el manual cambia de páginas con cada ajuste de interfaz, así que el número no se escribe acá).
- [x] Naming de URLs: siete rutas estaban en inglés en una app en español. Renombradas con `git mv` y 964 reemplazos en 177 archivos: `/feed`→`/inicio`, `/login`→`/ingresar`, `/register`→`/crear-cuenta`, `/verify`→`/verificar`, `/account-recovery`→`/recuperar`, `/user/`→`/persona/`, `/legal/`→`/normas/`. La clave de navegación `feed` pasó a `inicio` (destinos, iconos, `body[data-ruta]`, TABS).
- [x] Naming de carpetas del frontend: doce carpetas pasaron a español. `lib/core`→`nucleo`, `lib/domain`→`dominio`, `lib/design-system`→`diseno`, `lib/places`→`lugares`, y en `features`: posts→postas, messages→mensajes, settings→ajustes, media→medios, social→red, world→mundo, auth→cuenta, nav→navegacion. **822 reemplazos en 132 archivos**; `tsc`, `svelte-check`, `build`, lint y los dos chequeos del repo (`docs:code`, `quality:imports`) en verde.
- [x] Referencias a esas carpetas corregidas fuera del código: `scripts/check.ts`, `scripts/gen.ts` y el texto de la carpeta (capítulos 5 y 7 hablaban de "core/domain/design-system").
- [ ] Naming de identificadores internos: el esquema Drizzle usa propiedades en inglés (`accountType`, `authorId`) sobre columnas en español (`tipo_cuenta`, `author_id`), y la API devuelve ambas convenciones según el módulo.
- [x] Duplicación del CSS de temas: la paleta clara estaba escrita **tres veces** (@theme, `[data-tema='claro']`, y otra vez en `prefers-color-scheme: light` para `auto`). El tema ahora se resuelve antes del primer pintado (`data-tema` = claro|oscuro, `data-modo` = preferencia) y el CSS tiene una sola paleta por tema: `app.css` **1465 → 1338 líneas**. `prefers-color-scheme` queda en el `app.html`, no en 60 líneas de tokens repetidos.
- [x] Contraste AA medido en los dos temas con `window.__audit()`: **0 fallas** (61 textos en oscuro y en claro).
- [x] Espejos generados excluidos de jscpd; excepción de `Icon.svelte` documentada en el propio archivo (imports nombrados para que el empaquetador elimine los ~1.500 iconos que no se usan).
- [x] `documento.css`: el primer bloque `@page` era código muerto (el último gana en la cascada) — 40 líneas menos, paginación de la carpeta idéntica (68 páginas).
- [x] Duplicación real: **58 clones / 1,45 % → 37 clones / 0,53 %**.
- [x] `reactions.ts`: la entrada y el ejemplo de las dos rutas de reacciones (posta y comentario) eran el mismo bloque de 19 líneas; ahora son dos constantes compartidas.
- [x] Duplicación: **35 clones / 0,49 %** (arrancó en 58 / 1,45 %).
- [x] `utils.ts`: `timeAgo` y `shortAgo` compartían el mismo preámbulo (parsear, descartar inválido, minutos sin negativos); ahora es `minutosDesde()`.
- [x] `medios/recorder.ts`: audio y video eran dos funciones de 40 líneas casi iguales; ahora una sola `grabar(pedido, mimes, base, tipo)` y dos envoltorios de una línea. El archivo pasó de 136 a 100 líneas.
- [x] `auth/account.ts`: la lectura del contacto con su estado de verificación estaba copiada en GET y PATCH; ahora es `leerContacto(userId, expiresInSecs?)`.
- [x] Duplicación: **31 clones / 0,43 %** (arrancó en 58 / 1,45 %).
- [x] **Tercer hallazgo, el más serio**: `carpeta:auditar` recorría `#carpeta-paginas` y `.pagedjs_page`, elementos que **ya no existen** desde que el PDF se imprime con Chromium. Recorría cero nodos y anunciaba "OK sin solapes, recortes ni huérfanos": un verde falso. Ahora audita el contenedor real (`.doc-carpeta`), y lo que no puede medir lo declara como AVISO en vez de darlo por bueno.
- [x] El documento listaba **Paged.js como tecnología en uso** cuando el PDF lo imprime Chromium: se quitó la ficha (y su icono, y su dependencia). Quien pregunte "¿dónde está Paged.js?" ya no encuentra una respuesta vacía.
- [x] Dependencias muertas fuera: `pagedjs` (nunca se importó), `prettier` + sus dos plugins (sin script ni config: nunca formatearon nada), `static/sw.js` (nunca se registraba) y `shot-final.mjs` (script suelto con rutas de mi máquina). `knip`: 0 archivos y 0 dependencias sin usar.
- [ ] `documento.css`: hay dos bloques que **parecen** muertos y no lo son. Lo intenté y lo medí: quitar las reglas de `.pagedjs_*` y `.doc-pagina-*` (**selectores sin un solo nodo en el DOM**) cambió el PDF de 68 a **69 páginas** y le sacó el pie de página — porque en esos mismos bloques viven los `@page` vivos (`size`, `margin`, `@bottom-left`, `counter(page)`), entreverados con las reglas inertes. Revertido a HEAD y regenerado: 68 páginas, PASÓ. Queda como está, con el aviso escrito: **no separar sin una pasada dedicada que vuelva a medir página por página**.
- [x] README reescrito: describía endpoints y módulos que ya no existen (categorías, plantillas, zonas, voz, `/auth/me`) y decía "en diseño" sobre privacidad y vínculos, que están implementados. Ahora tiene glosario, mapa de capas, comandos reales de verificación (incluido `gen.ts contracts --check`) y estado medido: 140 operaciones sobre 101 rutas, 36 tablas, 150 archivos de prueba.
- [x] **Bug encontrado por la prueba de humo**: el límite de login decía contar por identificador pero sólo contaba por IP, y sin proxy la IP es siempre `unknown`. Resultado: **diez intentos fallidos contra cualquier cuenta bloqueaban el login de todo el sistema durante 15 minutos** (lo reproduje sin querer y dejó una corrida entera sin poder entrar). Ahora la clave es `id:<identificador>` con caída a IP si el cuerpo no se puede leer; `scripts/humo.ts` verifica que, tras agotar el cupo de una cuenta, otra siga pudiendo entrar.
- [x] `scripts/humo.ts` (`bun run humo`): 27 comprobaciones — flujo completo (publicar, comentar, reaccionar, guardar, seguir, grupo, reportar, cerrar sesión) y 14 bordes que deben rechazarse con 401/400/403/404/429.
- [x] **Segundo bug**: cuando un cliente presentaba un token ya rotado **dentro** de la gracia de 30 s, el servidor lo resolvía al reemplazo pero **no le devolvía la cookie nueva**. El cliente seguía con el token usado y, pasada la gracia, su siguiente petición se interpretaba como robo: sesión revocada y expulsión sin mensaje. Ahora se emite un token fresco de la misma familia y se manda en `Set-Cookie`.
  Reproducción (16 min de antigüedad forzada en `tokens.created_at`): `/me` con el token viejo → 200 + cookie B; otra vez con el viejo → 200 + cookie C; `/me` con C → 200. Antes, ese segundo `/me` no traía `Set-Cookie` y la sesión moría 30 s después.
- [ ] `knip.json`: declarar `frontend/scripts/*` como entry (Paged.js se usa en `scripts/carpeta.ts` y knip lo marca como dependencia sin usar).

## Descubierto (fuera de la tarea en curso)

- La base `posta` tiene 40 tablas y el esquema declara 36: drift real, no error de conteo (hay `db:drift` para medirlo).
- El feed estaba vacío porque las 29 postas de prueba vencieron (30 días): no es bug.
- `ConfirmAttendance` no tiene `<style>` propio: era el síntoma de la regla duplicada.
- [x] El login abría con "Recordarme" tildado contra su propia nota: ahora arranca sin tildar.
- [x] La tabla de Admin partía las fechas en dos líneas: celdas con `whitespace-nowrap`.
- Ajustes y Admin tienen un buscador local casi idéntico al global: unificar criterio.
