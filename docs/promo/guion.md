<!--
TYPE: Declarative/Data
ROLE: Guion del video promocional de 30 s (PROMO-01)
RESPONSIBILITY: Describe escenas grabadas de la app real y su correspondencia con funciones terminadas
DEFINES: 6 escenas, textos en pantalla, correspondencia escena↔código/ruta
-->

# Guion del video promocional — Posta (30 s)

> Card PROMO-01 · CU-PROMO-01-01 «Aprobar el guion» (actor: Autor).
> Este guion NO está aprobado: la aprobación la da solo el autor.
> Todas las escenas se graban de la app real (nunca maquetadas).
> Formatos: 16:9 (1920×1080) y 9:16 (1080×1920). 30 fps. Sin música con derechos.
> Voz (protocolo RV-10): español rioplatense, voseo, frases cortas, sin tono de publicidad.
> Sin emojis (RV-01). Sin tutoriales ni pasos numerados (RV-06).

## Escenas

| # | Tiempo | Qué se ve (app real) | Texto en pantalla / voz | Función usada |
|---|--------|----------------------|--------------------------|---------------|
| 1 | 0–3 s | `/mapa`: la ciudad iso de cubos; la cámara se acerca y un cubo se levanta al seleccionarlo. | «Tu terreno propio en una ciudad compartida.» | Mapa cubo — `frontend/src/routes/mapa/`, `GET /world/plots` |
| 2 | 3–7 s | Buscador del header: se escribe «bici»; aparecen sugerencias y los cubos que coinciden se resaltan. | «Buscá "bici" y encontrá quién la tiene.» | Búsqueda — `lib/features/buscador/sugerencias.ts`, `GET /mapa/sugerencias`, `GET /mapa/buscar` |
| 3 | 7–12 s | Se abre la tarjeta de una cuenta: perfil público con su posta real (mismo componente `PostNote`). | «Cada cuenta muestra lo suyo.» | Tarjeta/perfil — `GET /usuarios/:username/perfil`, componente `Papelito` (DIS-15) |
| 4 | 12–18 s | `/publicar`: se completa el formulario y se publica; la posta nueva cae en el feed. | «Publicá lo tuyo.» | Publicar — `frontend/src/routes/publicar/`, `POST /postas` |
| 5 | 18–24 s | `/inicio`: lista de postas de varias categorías, más nuevas primero; scroll corto. | «Mirá lo que pasa cerca.» | Feed — `frontend/src/routes/inicio/`, `GET /inicio`, `GET /categorias` |
| 6 | 24–30 s | Vuelta a la ciudad completa en `/mapa`; fundido a la marca `posta`. | «Posta.» (solo marca) | Marca — `frontend/static/` (`llms.txt`, `humans.txt`), cierre sobre el mapa |

Duración total: 30 s. Cortes en 3 / 7 / 12 / 18 / 24 s.

## Correspondencia escena ↔ código/ruta real (verificación)

| Escena | Ruta visible | Endpoint / componente real | Estado |
|--------|--------------|----------------------------|--------|
| 1 mapa cubo | `/mapa` | `frontend/src/routes/mapa/` · `GET /world/plots`, `GET /world/resumen` | Terminado (UI-11 Done) |
| 2 búsqueda | header → `/mapa?q=bici` | `lib/features/buscador/sugerencias.ts` · `GET /mapa/sugerencias`, `GET /mapa/buscar` | Terminado |
| 3 tarjeta | `/persona/:username` | `GET /usuarios/:username/perfil` · componente `Papelito` (DIS-15) | Terminado |
| 4 publicar | `/publicar` → `/inicio` | `frontend/src/routes/publicar/` · `POST /postas` | Terminado |
| 5 feed | `/inicio` | `frontend/src/routes/inicio/` · `GET /inicio`, `GET /categorias` | Terminado (raíz `/` redirige a `/inicio`) |
| 6 marca | `/mapa` + marca `posta` | `frontend/static/llms.txt`, `humans.txt` | Terminado |

## No hacer (de la card)

- Sin escenas de funciones que no existen.
- Sin texto que explique pasos (solo las frases cortas de arriba).
- Sin música con derechos.

## Pendiente del autor (CU-PROMO-01-01)

- [ ] Revisar escenas y textos.
- [ ] Aprobar → recién entonces CA-PROMO-01-01 puede marcarse `[x]`.
