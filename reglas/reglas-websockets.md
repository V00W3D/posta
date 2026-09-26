# Reglas para el Diseño de APIs WebSocket

Guía de estilo y principios de ingeniería para diseñar comunicación en tiempo real sobre WebSockets que sea **consistente, predecible, resiliente, segura y observable**.

Estas reglas son restricciones de diseño. Si una implementación necesita romper una regla, debe existir una razón técnica concreta y documentada.

WebSockets resuelve un problema distinto al de REST: **comunicación bidireccional persistente**, no petición/respuesta. Muchas reglas de la [guía de APIs REST](./reglas-api-rest.md) siguen aplicando en espíritu (contratos explícitos, validación en los límites, no filtrar información sensible, observabilidad), pero el modelo de conexión, estado y fallos es fundamentalmente diferente y requiere sus propias reglas.

---

## Índice

1. [Cuándo usar WebSockets (y cuándo no)](#1-cuándo-usar-websockets-y-cuándo-no)
2. [Diseño basado en eventos, no en mensajes sueltos](#2-diseño-basado-en-eventos-no-en-mensajes-sueltos)
3. [Envelope de mensaje consistente](#3-envelope-de-mensaje-consistente)
4. [Ciclo de vida explícito de la conexión](#4-ciclo-de-vida-explícito-de-la-conexión)
5. [Autenticación en el handshake](#5-autenticación-en-el-handshake)
6. [Autorización por canal y por evento](#6-autorización-por-canal-y-por-evento)
7. [Canales, salas y namespaces](#7-canales-salas-y-namespaces)
8. [Heartbeat y detección de conexiones muertas](#8-heartbeat-y-detección-de-conexiones-muertas)
9. [Reconexión y resiliencia del cliente](#9-reconexión-y-resiliencia-del-cliente)
10. [Recuperación de estado tras una desconexión](#10-recuperación-de-estado-tras-una-desconexión)
11. [Ordenamiento de mensajes](#11-ordenamiento-de-mensajes)
12. [Idempotencia y deduplicación](#12-idempotencia-y-deduplicación)
13. [Acknowledgements (ACK) para mensajes críticos](#13-acknowledgements-ack-para-mensajes-críticos)
14. [Backpressure y control de flujo](#14-backpressure-y-control-de-flujo)
15. [Límites, rate limiting y tamaño de payload](#15-límites-rate-limiting-y-tamaño-de-payload)
16. [Códigos de cierre con significado real](#16-códigos-de-cierre-con-significado-real)
17. [Errores consistentes sobre el socket](#17-errores-consistentes-sobre-el-socket)
18. [Validación en los límites del sistema](#18-validación-en-los-límites-del-sistema)
19. [No filtrar información sensible](#19-no-filtrar-información-sensible)
20. [Statelessness del servidor y escalado horizontal](#20-statelessness-del-servidor-y-escalado-horizontal)
21. [Multiplexación sobre una sola conexión](#21-multiplexación-sobre-una-sola-conexión)
22. [Múltiples conexiones del mismo usuario](#22-múltiples-conexiones-del-mismo-usuario)
23. [Versionado del protocolo](#23-versionado-del-protocolo)
24. [Contratos explícitos y autodescriptivos](#24-contratos-explícitos-y-autodescriptivos)
25. [Seguridad de transporte y origen](#25-seguridad-de-transporte-y-origen)
26. [Observabilidad como parte del diseño](#26-observabilidad-como-parte-del-diseño)
27. [Timeouts de inactividad](#27-timeouts-de-inactividad)
28. [Nombres consistentes de eventos](#28-nombres-consistentes-de-eventos)
29. [No sobre-modelar el dominio en tiempo real](#29-no-sobre-modelar-el-dominio-en-tiempo-real)
30. [La API debe ser predecible](#30-la-api-debe-ser-predecible)
31. [Checklist previo a mergear un canal/evento](#31-checklist-previo-a-mergear-un-canalevento)

---

## 1. Cuándo Usar WebSockets (y Cuándo No)

WebSockets no es el default para "tiempo real". Es una herramienta con un costo operativo real: conexiones persistentes, estado en memoria, complejidad de escalado.

| Necesidad | Herramienta recomendada |
|---|---|
| El servidor empuja datos, el cliente nunca escribe de vuelta | **SSE** (Server-Sent Events) o long-polling |
| Actualizaciones ocasionales, latencia de segundos es aceptable | **Polling** HTTP |
| Comunicación bidireccional real, baja latencia, alta frecuencia | **WebSockets** |
| Streaming binario de alto volumen entre servicios internos | **gRPC streaming** |

Preguntas antes de elegir WebSockets:

* ¿El cliente necesita **enviar** datos con la misma frecuencia/latencia que recibe?
* ¿La latencia de un polling cada N segundos realmente degrada la experiencia?
* ¿Puedo justificar el costo de mantener estado de conexión en el servidor?

Si la respuesta a las primeras dos es "no", **no uses WebSockets**. Es más fácil escalar y depurar HTTP que conexiones persistentes con estado.

---

## 2. Diseño Basado en Eventos, no en Mensajes Sueltos

* Cada mensaje que viaja por el socket es una instancia de un **evento con nombre y contrato definido**, no un string libre o un objeto ad-hoc.
* El nombre del evento expresa qué ocurrió o qué se solicita, en el mismo espíritu que un recurso en REST expresa una entidad.

**Correcto**

```json
{ "type": "order.created", "payload": { "orderId": "918" } }
{ "type": "chat.message.sent", "payload": { "roomId": "42", "text": "hola" } }
```

**Evitar**

```json
{ "cmd": "1", "data": "918" }
{ "msg": "hola" }
```

* No reutilices un mismo evento para significados distintos según el contexto (ver [Regla 28](#28-nombres-consistentes-de-eventos)).
* Definí explícitamente qué eventos son **entrantes** (cliente → servidor) y cuáles **salientes** (servidor → cliente); un evento no debería viajar en ambas direcciones con semánticas distintas.

---

## 3. Envelope de Mensaje Consistente

Todo mensaje, sin excepción, usa la misma estructura de sobre (*envelope*). Esto es lo que en REST cumple el `Content-Type` + status code + body — acá tiene que estar explícito en el propio mensaje porque no hay metadatos de protocolo HTTP disponibles.

```json
{
  "type": "chat.message.sent",
  "id": "b3f1c2e0-...",
  "timestamp": "2026-09-26T12:30:00Z",
  "version": 1,
  "payload": {
    "roomId": "42",
    "text": "hola"
  }
}
```

| Campo | Obligatorio | Propósito |
|---|---|---|
| `type` | Sí | Identifica el evento/contrato del mensaje |
| `id` | Sí | Identificador único del mensaje (dedupe, ACK, correlación en logs) |
| `timestamp` | Sí | Momento de emisión, ISO 8601/UTC (ver Regla 26 de la guía REST) |
| `version` | Recomendado | Versión del contrato del evento (ver [Regla 23](#23-versionado-del-protocolo)) |
| `payload` | Sí | Datos propios del evento |

No mezcles convenciones de envelope entre distintos eventos de la misma API.

---

## 4. Ciclo de Vida Explícito de la Conexión

Una conexión WebSocket tiene estados; el protocolo debe tratarlos explícitamente en lugar de asumir que "conectado" implica "listo para operar".

```text
connecting → connected → authenticating → ready → active → closing → closed
```

* No proceses eventos de negocio antes de que la conexión llegue a `ready` (autenticada y con el estado inicial sincronizado).
* Emití un evento explícito de confirmación cuando el servidor está listo:

```json
{ "type": "connection.ready", "payload": { "sessionId": "..." } }
```

* Documentá qué eventos son válidos en cada estado. Un evento de negocio recibido antes de `ready` debe rechazarse explícitamente, no ignorarse en silencio.

---

## 5. Autenticación en el Handshake

* Autenticá **antes** de aceptar la conexión como utilizable, no después del primer mensaje de negocio.
* Preferí enviar el token en un header (`Authorization`) durante el handshake HTTP inicial (upgrade request) en vez de en la query string, que queda expuesta en logs de proxies/servidores intermedios.

```http
GET /ws HTTP/1.1
Upgrade: websocket
Connection: Upgrade
Authorization: Bearer <token>
```

* Si el cliente (ej. navegador) no puede setear headers custom en el handshake, usá un primer mensaje de autenticación explícito **antes** de aceptar tráfico de negocio, con un timeout corto:

```json
{ "type": "auth.request", "payload": { "token": "..." } }
```

* Si la autenticación falla, cerrá la conexión con un código de cierre específico (ver [Regla 16](#16-códigos-de-cierre-con-significado-real)), no con un mensaje de error genérico seguido de silencio.
* Un token que expira durante una conexión larga debe manejarse explícitamente (renovación sobre el socket o desconexión forzada), nunca asumir que la sesión es válida para siempre porque la conexión sigue abierta.

---

## 6. Autorización por Canal y por Evento

Autenticar no es autorizar (mismo principio que la Regla 17 de REST). Una conexión autenticada puede no tener permiso para:

* Suscribirse a un canal/sala específico.
* Emitir un evento específico.
* Recibir ciertos campos dentro del payload de un evento.

```json
// Cliente pide unirse a una sala
{ "type": "room.join", "payload": { "roomId": "42" } }

// Servidor valida autorización antes de confirmar
{ "type": "room.join.rejected", "payload": { "roomId": "42", "reason": "forbidden" } }
```

Nunca asumas que porque el cliente conoce un `roomId` o `channelId` tiene derecho a suscribirse. Validá autorización en **cada** suscripción y en **cada** emisión de evento entrante, no solo en el handshake inicial.

---

## 7. Canales, Salas y Namespaces

* Modelá la suscripción a subconjuntos de eventos como un concepto explícito (`channel`, `room`, `topic`), no como un filtro implícito del lado del cliente.
* El cliente se suscribe explícitamente y el servidor confirma la suscripción antes de empezar a emitir eventos de ese canal.

```json
{ "type": "channel.subscribe", "payload": { "channel": "orders.42" } }
{ "type": "channel.subscribed", "payload": { "channel": "orders.42" } }
```

* No envíes al cliente eventos de canales a los que no está suscripto "por las dudas" — el filtrado ocurre en el servidor, nunca confíes en que el cliente descarte lo que no le corresponde.
* Definí una convención de nombres de canal consistente y jerárquica (`domain.resourceId`, ej. `orders.42`, `room.918.chat`).

---

## 8. Heartbeat y Detección de Conexiones Muertas

TCP no garantiza detectar una conexión muerta en tiempo razonable. El protocolo de aplicación debe hacerlo explícitamente.

* Usá `ping`/`pong` a nivel de protocolo WebSocket (frames de control) cuando el stack lo soporte, o un heartbeat a nivel de aplicación si necesitás observabilidad del lado del cliente:

```json
{ "type": "heartbeat.ping", "id": "..." }
{ "type": "heartbeat.pong", "id": "..." }
```

* Definí un intervalo de heartbeat y un umbral de tolerancia (ej. ping cada 30s, cerrar si no hay pong en 3 intentos).
* Cerrá explícitamente conexiones que dejaron de responder — no las dejes acumularse consumiendo memoria del servidor.

---

## 9. Reconexión y Resiliencia del Cliente

Una desconexión es un evento **esperado**, no excepcional. El protocolo debe definir cómo el cliente se recupera.

* Backoff exponencial con jitter para reintentos, nunca reintento inmediato en loop:

```text
intento 1 → esperar ~1s
intento 2 → esperar ~2s
intento 3 → esperar ~4s
...
con jitter aleatorio para evitar thundering herd
```

* El servidor puede comunicar explícitamente cuándo reintentar (análogo a `Retry-After` en REST):

```json
{ "type": "connection.closing", "payload": { "retryAfterMs": 5000, "reason": "server_restart" } }
```

* No apliques backoff indefinido sin límite superior; definí un máximo razonable y, opcionalmente, notificá al usuario tras N intentos fallidos.

---

## 10. Recuperación de Estado Tras una Desconexión

Al reconectar, el cliente perdió potencialmente eventos emitidos durante la desventana de desconexión. Definí explícitamente la estrategia:

| Estrategia | Cuándo usarla |
|---|---|
| **Full resync**: el cliente vuelve a pedir el estado completo al reconectar | Estado pequeño, simple, sin necesidad de granularidad |
| **Replay por cursor/secuencia**: el cliente envía el último `id`/secuencia recibido y el servidor reenvía lo perdido | Volumen de eventos alto, se necesita eficiencia |
| **Snapshot + delta**: el servidor manda un snapshot del estado actual y luego solo deltas | Estado complejo con actualizaciones frecuentes |

```json
{ "type": "sync.request", "payload": { "lastEventId": "b3f1c2e0-..." } }
{ "type": "sync.snapshot", "payload": { "state": { /* ... */ }, "asOfEventId": "..." } }
```

Nunca asumas que el cliente "ya sabe" el estado tras reconectar. La ausencia de una estrategia explícita de resync es la causa más común de bugs de estado inconsistente en sistemas realtime.

---

## 11. Ordenamiento de Mensajes

* Definí explícitamente si el protocolo garantiza orden de entrega o no, y comunicalo en la documentación del contrato — no lo dejes implícito.
* WebSocket garantiza orden **dentro de una misma conexión TCP**, pero eso no implica orden causal entre distintos productores de eventos (ej. dos usuarios distintos escribiendo en la misma sala).
* Si el orden importa para la lógica de negocio, incluí un número de secuencia explícito en el envelope y hacé que el cliente lo valide:

```json
{ "type": "chat.message.sent", "sequence": 4821, "payload": { "text": "..." } }
```

* Si el cliente detecta un salto en la secuencia, debe poder pedir resync (ver [Regla 10](#10-recuperación-de-estado-tras-una-desconexión)) en vez de asumir silenciosamente que no pasó nada.

---

## 12. Idempotencia y Deduplicación

Igual que un `POST` puede reintentarse por timeout en REST (Regla 15 de la guía REST), un mensaje sobre WebSocket puede reenviarse tras una reconexión sin que el cliente/servidor sepa con certeza si el original llegó.

* Todo mensaje con efectos de negocio lleva un `id` único (ver [Regla 3](#3-envelope-de-mensaje-consistente)).
* El receptor debe poder detectar y descartar duplicados basándose en ese `id`, sin re-ejecutar la operación ni duplicar el efecto.
* Esto es especialmente crítico para eventos que el cliente reenvía automáticamente tras reconectar (colas de "pendientes de confirmar").

---

## 13. Acknowledgements (ACK) para Mensajes Críticos

No todo mensaje necesita confirmación, pero los que representan una operación con efecto de negocio sí.

```json
// Cliente envía y espera ACK
{ "type": "order.cancel.request", "id": "m-1", "payload": { "orderId": "918" } }

// Servidor confirma explícitamente
{ "type": "ack", "payload": { "messageId": "m-1", "status": "processed" } }
```

* Definí un timeout de ACK del lado del cliente; si no llega, el cliente decide si reintenta (respetando idempotencia, Regla 12) o marca la operación como fallida.
* No asumas fire-and-forget para operaciones que el usuario necesita saber si tuvieron efecto.

---

## 14. Backpressure y Control de Flujo

Un productor rápido (servidor o cliente) puede saturar a un consumidor lento. El protocolo debe prever esto.

* Definí buffers máximos por conexión; si se exceden, aplicá una política explícita (descartar eventos no críticos, desconectar al cliente lento, o comprimir/coalescer eventos).
* Para streams de alta frecuencia (ej. cotizaciones, telemetría), considerá **coalescing**: enviar el último estado en vez de cada delta intermedio cuando el consumidor no llega a procesar todos.
* Nunca dejes crecer un buffer de salida indefinidamente "para no perder mensajes" — eso convierte un cliente lento en una fuga de memoria del servidor.

---

## 15. Límites, Rate Limiting y Tamaño de Payload

Mismo principio que la Regla 24 de la guía REST, aplicado a un canal persistente:

* Tamaño máximo de mensaje/frame.
* Cantidad máxima de mensajes por segundo por conexión.
* Cantidad máxima de conexiones simultáneas por usuario/IP.
* Cantidad máxima de canales/salas a los que un cliente puede suscribirse.

Ante un límite excedido, respondé explícitamente y de forma predecible:

```json
{ "type": "error", "payload": { "code": "rate_limit_exceeded", "retryAfterMs": 1000 } }
```

No cierres la conexión sin avisar; el cliente necesita poder distinguir "me desconectaron por abuso" de "hubo un error de red".

---

## 16. Códigos de Cierre con Significado Real

El protocolo WebSocket define un espacio de códigos de cierre (`close code`). Usalos con su semántica real en vez de cerrar siempre con `1000` o `1006` genérico.

```text
1000  Normal Closure           — cierre esperado, sin error
1001  Going Away                — servidor se reinicia / cliente navega fuera
1008  Policy Violation           — violación de política (ej. mensaje inválido)
1009  Message Too Big             — payload excede el límite
1011  Internal Error                — error no controlado del servidor
1013  Try Again Later                — sobrecarga, análogo a 503

4000–4999  Rango disponible para códigos de aplicación propios
```

Ejemplo de códigos propios documentados explícitamente:

```text
4001  Authentication failed
4002  Authorization denied for channel
4003  Rate limit exceeded
4004  Protocol version unsupported
```

* Documentá el significado de cada código propio en el contrato de la API (ver [Regla 24](#24-contratos-explícitos-y-autodescriptivos)).
* No reutilices el mismo código para causas de cierre distintas.

---

## 17. Errores Consistentes Sobre el Socket

Mismo principio que la Regla 6 de REST: estructura de error uniforme para todo el protocolo, no un string libre por handler.

```json
{
  "type": "error",
  "id": "...",
  "payload": {
    "code": "validation_error",
    "message": "El campo roomId es requerido",
    "relatesTo": "m-1",
    "details": { "roomId": "required" }
  }
}
```

* `relatesTo` correlaciona el error con el `id` del mensaje que lo causó, cuando aplica.
* Diferenciá errores de protocolo (mensaje mal formado), de autorización, de validación de negocio y de error interno — mismos principios que en REST, adaptados a que acá no hay status code HTTP disponible por mensaje.
* Nunca expongas stack traces ni detalles internos del servidor en el payload de error.

---

## 18. Validación en los Límites del Sistema

Todo mensaje entrante se valida en el servidor antes de procesarse, sin excepción — el hecho de que la conexión esté autenticada no implica que cada mensaje sea válido.

```text
Frame WebSocket → Parsing → Validación de schema del evento → Autorización → Lógica de dominio
```

* Validá el `type` contra el catálogo de eventos soportados; un `type` desconocido se rechaza explícitamente (ver Regla 17), no se ignora en silencio.
* Validá el `payload` contra el schema específico de ese evento (tipos, campos requeridos, rangos).
* La validación del cliente mejora UX; la del servidor garantiza integridad — igual que en REST.

---

## 19. No Filtrar Información Sensible

* Igual que un DTO de REST no expone el modelo de base de datos completo, un evento saliente no expone el modelo interno completo.
* Un canal compartido por varios usuarios (ej. una sala de chat) no debe emitir a todos los suscriptores datos que solo le corresponden a uno (tokens, IDs internos, datos de otros usuarios sin autorización).
* Diseñá explícitamente el payload público de cada evento saliente, igual que un DTO de respuesta HTTP.

---

## 20. Statelessness del Servidor y Escalado Horizontal

A diferencia de HTTP, una conexión WebSocket **sí** mantiene estado en el proceso del servidor mientras dura (el socket en sí). Esto tiene implicancias de arquitectura que hay que resolver explícitamente:

* Si hay múltiples instancias del servidor, un mensaje dirigido a un usuario puede necesitar llegar a una conexión que vive en **otra instancia**. Resolvé esto con un backplane compartido (pub/sub — Redis, NATS, Kafka, etc.), no asumiendo que "el servidor que recibe también tiene la conexión destino".
* No guardes en memoria del proceso ningún estado de negocio que no puedas reconstruir si esa instancia muere — la conexión se puede perder y reconectar a otra instancia sin problema (ver [Regla 10](#10-recuperación-de-estado-tras-una-desconexión)), pero el estado de negocio debe vivir en un almacenamiento compartido.
* Evitá sticky sessions como única estrategia de escalado si podés resolverlo con un backplane; las sticky sessions dificultan el rebalanceo y los despliegues sin downtime.

---

## 21. Multiplexación Sobre una Sola Conexión

Es común necesitar varios "flujos lógicos" (ej. notificaciones + chat + presencia) sobre una única conexión física para evitar el costo de múltiples handshakes.

* Modelá cada flujo lógico como un **namespace o canal explícito** dentro del mismo envelope (ver [Regla 7](#7-canales-salas-y-namespaces)), no como conexiones WebSocket separadas por feature salvo que haya una razón técnica concreta (ej. distinto ciclo de vida, distinto nivel de prioridad).
* No mezcles la lógica de multiplexación con la lógica de negocio de cada canal — el enrutamiento por `channel`/`type` debe ser una capa genérica y reutilizable.

---

## 22. Múltiples Conexiones del Mismo Usuario

Un usuario puede tener varias pestañas, dispositivos o tabs abiertos simultáneamente. Definí explícitamente el comportamiento esperado:

* ¿Todas las conexiones del usuario reciben todos los eventos (fan-out por usuario)?
* ¿Solo la conexión "activa" recibe ciertos eventos (ej. indicador de presencia)?
* ¿Cómo se resuelve una acción que debería ser exclusiva entre pestañas (ej. "solo un tab reproduce el sonido de notificación")?

No asumas una única conexión activa por usuario si tu dominio no lo garantiza — es una fuente común de bugs sutiles en producción.

---

## 23. Versionado del Protocolo

* Cada evento lleva un campo `version` en el envelope (ver [Regla 3](#3-envelope-de-mensaje-consistente)) cuando el contrato de su payload puede evolucionar.
* Preferí cambios aditivos (campos nuevos opcionales) antes que romper el contrato de un evento existente.
* Cuando un cambio incompatible sea inevitable, versioná el evento explícitamente (`order.created.v2`) o negocia versión de protocolo en el handshake, de forma consistente en toda la API — mismo principio que la Regla 8 de REST.

---

## 24. Contratos Explícitos y Autodescriptivos

Cada evento debe tener un contrato tan claro como un endpoint REST:

* Nombre del evento y dirección (cliente→servidor, servidor→cliente, o ambos).
* Shape exacto del `payload`, con tipos y nullability.
* En qué estado de la conexión es válido emitirlo/recibirlo (ver [Regla 4](#4-ciclo-de-vida-explícito-de-la-conexión)).
* Requisitos de autorización.
* Errores que puede producir.
* Si requiere ACK (ver [Regla 13](#13-acknowledgements-ack-para-mensajes-críticos)).

Documentá el protocolo con una especificación formal cuando el proyecto lo justifique (ej. **AsyncAPI**, el equivalente de OpenAPI para APIs orientadas a eventos), generada preferentemente desde el código para que nunca se desincronice del comportamiento real.

---

## 25. Seguridad de Transporte y Origen

* `wss://` obligatorio en todo ambiente que no sea desarrollo local — nunca `ws://` sin cifrar en producción.
* Validá el header `Origin` durante el handshake para prevenir *Cross-Site WebSocket Hijacking*; no asumas que solo tu frontend puede abrir la conexión.
* Los mismos principios de la Regla 30 de la guía REST aplican: rate limiting, no exponer detalles de infraestructura, sanitizar toda entrada.
* Si el token de autenticación se envía en la query string por limitación del cliente, tratalo como dato sensible de logging (no lo loguees en texto plano en proxies/balanceadores).

---

## 26. Observabilidad Como Parte del Diseño

Una conexión persistente es más difícil de diagnosticar que una request HTTP puntual — la observabilidad no es opcional.

* `connectionId` único por conexión, propagado en logs y métricas, análogo al `X-Request-ID` de REST.
* Métricas mínimas: conexiones activas, tasa de conexión/desconexión, latencia de eventos, tamaño de buffers, tasa de errores por tipo de evento.
* Logueá explícitamente el motivo de cada desconexión (código de cierre + causa), no solo el hecho de que ocurrió.
* Nunca loguees el contenido completo de payloads que puedan contener información sensible.

---

## 27. Timeouts de Inactividad

* Definí un timeout explícito de inactividad (sin heartbeat, sin mensajes) tras el cual el servidor cierra la conexión — no dejes conexiones zombis indefinidamente abiertas.
* Distinguí explícitamente entre "conexión inactiva pero válida" (ej. usuario con la pestaña en background) y "conexión muerta" (ver [Regla 8](#8-heartbeat-y-detección-de-conexiones-muertas)); no las trates igual.

---

## 28. Nombres Consistentes de Eventos

* Elegí una convención de nombres (ej. `dominio.entidad.acción`: `order.status.changed`) y mantenela en toda la API, mismo principio que la Regla 27 de REST.
* No mezcles convenciones distintas entre features (`orderCreated` en un módulo, `order.created` en otro, `ORDER_CREATED` en un tercero).
* Un mismo nombre de evento no debe cambiar de significado según el canal en el que aparece (mismo principio que la Regla 28 de REST).

---

## 29. No Sobre-Modelar el Dominio en Tiempo Real

* No todo necesita ser un evento en tiempo real. Evaluá si el dato realmente cambia con la frecuencia que justifica push, o si una consulta REST bajo demanda es suficiente y más simple de mantener.
* No crees canales o eventos "por las dudas" sin un consumidor real que los necesite — cada canal es superficie de mantenimiento y de seguridad.
* Si una interacción es fundamentalmente petición/respuesta puntual (ej. "traeme el historial completo"), modelala como tal (REST, o un evento request/ACK explícito) en vez de forzarla en el flujo continuo de eventos.

---

## 30. La API Debe Ser Predecible

Un desarrollador que conoce un canal debería poder inferir razonablemente cómo funcionan los demás:

* Si `room.join` devuelve `room.join.confirmed` / `room.join.rejected`, un patrón similar (`channel.subscribe` → `channel.subscribed` / `channel.subscribe.rejected`) debería aplicarse en el resto de la API.
* Minimizá excepciones arbitrarias entre canales. La sorpresa es deuda técnica, también en tiempo real.

---

## 31. Checklist Previo a Mergear un Canal/Evento

1. ¿Esto realmente necesita ser bidireccional y de baja latencia, o alcanza con REST/SSE/polling?
2. ¿El evento tiene un contrato explícito de `payload`, dirección y estado válido de conexión?
3. ¿Está autenticada la conexión y autorizado específicamente este canal/evento?
4. ¿Qué pasa si el mensaje se duplica por un reintento tras reconexión?
5. ¿Qué pasa si el mensaje llega fuera de orden?
6. ¿El cliente puede recuperar el estado correctamente tras una desconexión?
7. ¿Hay un límite definido de tamaño, frecuencia y buffers para este evento?
8. ¿El error se comunica con una estructura consistente y un código de cierre con significado?
9. ¿El payload saliente expone algo que no debería exponerse a ese suscriptor?
10. ¿Este evento sigue funcionando si hay múltiples instancias del servidor detrás de un balanceador?
11. ¿Hay logging/métricas suficientes para diagnosticar un problema sin reproducirlo manualmente?
12. ¿Un cliente existente sigue funcionando si cambio el payload de este evento?
13. ¿El nombre y comportamiento de este evento es consistente con el resto del protocolo?

---

## Principio Final

Un protocolo WebSocket bien diseñado no consiste en "mandar JSON por un socket abierto". Consiste en tratar la comunicación en tiempo real con el mismo rigor que una API HTTP, más las garantías adicionales que exige un canal persistente y con estado:

```text
Eventos + Contratos + Ciclo de vida + Orden + Idempotencia + Backpressure + Recuperación de estado + Seguridad + Observabilidad
```

### Regla de Oro

> **Tratá cada mensaje como si pudiera duplicarse, perderse, llegar desordenado o encontrar al otro extremo desconectado — porque en un canal persistente, eventualmente, va a pasar.**

El protocolo debe ser **predecible, explícito, resiliente a desconexiones, seguro y observable** — no simplemente "una conexión que empuja datos mientras todo va bien".
