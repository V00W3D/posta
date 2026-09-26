# Reglas para Autenticación y Autorización

Guía de estilo e ingeniería para diseñar quién puede entrar a un sistema y qué puede hacer una vez adentro, de forma **segura, explícita, revocable y predecible**.

Este documento formaliza y profundiza principios ya mencionados de pasada en las guías anteriores: la Regla 17 de la guía de [APIs REST](./reglas-api-rest.md) ("autenticación y autorización son problemas diferentes"), la Regla 5 de la guía de [WebSockets](./reglas-websockets.md) (autenticación en el handshake) y la Regla 25 de la guía de [bases de datos](./reglas-bases-de-datos.md) (tokens y sesiones). Acá se tratan como disciplina propia, de punta a punta.

Es agnóstica al lenguaje y, en gran medida, a la tecnología concreta (JWT vs. sesiones opacas, por ejemplo, es una decisión de trade-offs explícita — ver [Regla 2](#2-sesiones-opacas-vs-tokens-autocontenidos)), no una elección impuesta por esta guía.

Estas reglas son restricciones de diseño. Si una implementación necesita romper una regla, debe existir una razón técnica concreta y documentada.

---

## Índice

1. [Autenticación y autorización son capas distintas](#1-autenticación-y-autorización-son-capas-distintas)
2. [Sesiones opacas vs. tokens autocontenidos](#2-sesiones-opacas-vs-tokens-autocontenidos)
3. [Access token de corta vida, refresh token de vida más larga](#3-access-token-de-corta-vida-refresh-token-de-vida-más-larga)
4. [Rotación de refresh tokens y detección de reuso](#4-rotación-de-refresh-tokens-y-detección-de-reuso)
5. [Claims mínimos, nunca datos sensibles en el token](#5-claims-mínimos-nunca-datos-sensibles-en-el-token)
6. [Dónde almacenar el token en el cliente](#6-dónde-almacenar-el-token-en-el-cliente)
7. [Revocación: el problema real de los tokens autocontenidos](#7-revocación-el-problema-real-de-los-tokens-autocontenidos)
8. [Logout significa invalidar, no solo borrar del cliente](#8-logout-significa-invalidar-no-solo-borrar-del-cliente)
9. [Contraseñas: hashing correcto, nunca cifrado reversible](#9-contraseñas-hashing-correcto-nunca-cifrado-reversible)
10. [Protección contra fuerza bruta](#10-protección-contra-fuerza-bruta)
11. [Autenticación multifactor como capa adicional, no reemplazo](#11-autenticación-multifactor-como-capa-adicional-no-reemplazo)
12. [RBAC, ABAC y ACL: el modelo de permisos correcto](#12-rbac-abac-y-acl-el-modelo-de-permisos-correcto)
13. [La lógica de autorización vive en un solo lugar](#13-la-lógica-de-autorización-vive-en-un-solo-lugar)
14. [Autorización a nivel de recurso, no solo a nivel de endpoint](#14-autorización-a-nivel-de-recurso-no-solo-a-nivel-de-endpoint)
15. [Principio de menor privilegio y scopes granulares](#15-principio-de-menor-privilegio-y-scopes-granulares)
16. [Fail closed: denegar por defecto](#16-fail-closed-denegar-por-defecto)
17. [Nunca confiar en el cliente para autorización](#17-nunca-confiar-en-el-cliente-para-autorización)
18. [Autenticación servicio a servicio](#18-autenticación-servicio-a-servicio)
19. [Sesiones concurrentes y multi-dispositivo](#19-sesiones-concurrentes-y-multi-dispositivo)
20. [Seguridad en tránsito](#20-seguridad-en-tránsito)
21. [Auditoría de eventos de autenticación](#21-auditoría-de-eventos-de-autenticación)
22. [Autenticación y autorización como parte del contrato](#22-autenticación-y-autorización-como-parte-del-contrato)
23. [Predecibilidad entre recursos protegidos](#23-predecibilidad-entre-recursos-protegidos)
24. [Checklist previo a mergear un endpoint/canal protegido](#24-checklist-previo-a-mergear-un-endpointcanal-protegido)

---

## 1. Autenticación y Autorización son Capas Distintas

```text
Autenticación → ¿Quién sos? (identidad verificada)
Autorización  → ¿Qué podés hacer? (permisos sobre una acción/recurso)
```

* Una petición puede estar perfectamente autenticada y aun así no tener autorización para lo que pide — son dos verificaciones independientes, en ese orden, y ninguna reemplaza a la otra.
* El error que produce cada una es distinto y no deben confundirse: falta de autenticación (identidad no verificada o ausente) vs. falta de autorización (identidad verificada, pero sin permiso). Confundirlos en la respuesta externa filtra información (ver [Regla 21](#21-auditoría-de-eventos-de-autenticación)).

---

## 2. Sesiones Opacas vs. Tokens Autocontenidos

| Estrategia | Cómo funciona | Trade-off principal |
|---|---|---|
| **Sesión opaca** (identificador aleatorio, estado en el servidor) | El cliente guarda solo un ID; el servidor consulta el estado real en cada request | Revocación inmediata y trivial; requiere almacenamiento consultado en cada request |
| **Token autocontenido** (ej. JWT firmado) | El token lleva la información de identidad/permisos firmada; el servidor solo verifica la firma | No requiere consulta a almacenamiento en cada request; revocar antes de que expire es estructuralmente difícil (ver [Regla 7](#7-revocación-el-problema-real-de-los-tokens-autocontenidos)) |

* Ninguna opción es universalmente superior — es un trade-off explícito entre velocidad de verificación y capacidad de revocación inmediata.
* Si elegís tokens autocontenidos, aceptá conscientemente que la revocación no es instantánea por diseño y compensala explícitamente (Regla 7), no la ignores.

---

## 3. Access Token de Corta Vida, Refresh Token de Vida Más Larga

* El token usado en cada request (**access token**) tiene una vida corta (minutos, no días) — esto acota el daño si se filtra: expira solo, sin depender de revocación activa.
* Un **refresh token** de vida más larga, usado exclusivamente para obtener nuevos access tokens, se almacena y transmite con controles más estrictos (ver [Regla 6](#6-dónde-almacenar-el-token-en-el-cliente)) porque su compromiso es más grave.
* El refresh token nunca se envía en cada request de negocio — solo al endpoint específico de renovación.

```text
access_token:  vida ~15 min, viaja en cada request
refresh_token: vida ~días/semanas, viaja solo al endpoint de renovación
```

---

## 4. Rotación de Refresh Tokens y Detección de Reuso

* Cada vez que se usa un refresh token para obtener un nuevo access token, se emite también un **nuevo** refresh token y se invalida el anterior — un refresh token es de un solo uso.
* Si un refresh token ya usado (e invalidado) se presenta de nuevo, es una señal fuerte de que fue robado y usado por alguien más además del dueño legítimo — la respuesta correcta es invalidar **toda la cadena de tokens** derivada de ese refresh token, no solo rechazar ese intento puntual.

```text
refresh_token usado → se invalida, se emite refresh_token_2
refresh_token (el ya usado) usado de nuevo → reuso detectado
  → invalidar refresh_token_2 y toda la sesión asociada
  → forzar reautenticación completa
```

---

## 5. Claims Mínimos, Nunca Datos Sensibles en el Token

* Un token autocontenido (Regla 2) es, por diseño, **legible** por cualquiera que lo tenga — firmado no significa cifrado. Nunca incluyas en sus claims datos sensibles (contraseñas, información personal innecesaria para la verificación, secretos).
* Incluí solo lo mínimo necesario para autenticar y autorizar la request: identificador del sujeto, y cuando mucho, roles/scopes de alto nivel — no un volcado del perfil completo del usuario.
* Mismo principio que la Regla 18 de la guía REST aplicado al token: la representación pública (el token) no es el modelo interno completo.

---

## 6. Dónde Almacenar el Token en el Cliente

| Almacenamiento | Riesgo principal |
|---|---|
| **Cookie `httpOnly` + `Secure` + `SameSite`** | No accesible desde JavaScript (mitiga robo por XSS); requiere protección explícita contra CSRF |
| **Almacenamiento accesible por JavaScript** (ej. almacenamiento local del navegador) | Accesible por cualquier script que corra en la página — un XSS exitoso implica robo directo del token |

* Para aplicaciones web con sesión de usuario, preferí cookies `httpOnly` — el costo de mitigar CSRF explícitamente (token anti-CSRF, verificación de `Origin`) es más manejable que el riesgo de robo directo de token por XSS.
* Para clientes que no son navegadores (apps móviles, servicios), el almacenamiento seguro provisto por la plataforma es la opción correspondiente — el punto en común es siempre el mismo: minimizar la superficie desde la que el token puede robarse.

---

## 7. Revocación: el Problema Real de los Tokens Autocontenidos

Un token autocontenido válido y sin expirar sigue siendo aceptado aunque el servidor "quiera" invalidarlo, porque su validez se verifica solo con la firma, no consultando estado. Esto exige una estrategia explícita:

* **Vida corta del access token** (Regla 3) como primera línea de defensa: acota la ventana de un token comprometido sin necesitar revocación activa.
* **Lista de revocación** (denylist) consultada en cada verificación, para los pocos casos que exigen revocación inmediata (ej. un usuario reporta robo de su sesión) — rompe parcialmente la ventaja de "no consultar estado", pero de forma acotada y justificada.
* **Versión de sesión** asociada al usuario: incrementarla invalida de un solo golpe todos los tokens emitidos antes de ese punto (ver [Regla 19](#19-sesiones-concurrentes-y-multi-dispositivo) para el caso de "cerrar sesión en todos los dispositivos").

No adoptes tokens autocontenidos sin haber decidido explícitamente cuál de estas estrategias cubre tu necesidad real de revocación — es la decisión más importante y más frecuentemente ignorada al elegir este enfoque.

---

## 8. Logout Significa Invalidar, no Solo Borrar del Cliente

* Un logout que solo borra el token del lado del cliente, sin invalidarlo del lado del servidor, deja el token siguiendo siendo válido si alguien más lo obtuvo (dispositivo compartido, token filtrado) — el usuario cree haber cerrado sesión y no es cierto.
* El logout invalida explícitamente el refresh token (y, según la estrategia de Regla 7, opcionalmente el access token activo) del lado del servidor, además de limpiar el almacenamiento del cliente.

---

## 9. Contraseñas: Hashing Correcto, Nunca Cifrado Reversible

* Una contraseña se almacena con un algoritmo de hash diseñado específicamente para credenciales (con costo computacional ajustable y salt único por contraseña) — nunca con un hash genérico de propósito general (los diseñados para velocidad son, para este caso, una debilidad, no una ventaja), y nunca con cifrado reversible.
* El costo computacional del algoritmo se ajusta periódicamente al hardware disponible — un costo fijado hace años se vuelve más fácil de atacar por fuerza bruta con el tiempo, sin que nada en el sistema lo señale.
* Al verificar login, el mensaje de error nunca distingue entre "usuario no existe" y "contraseña incorrecta" — ambos casos responden igual, para no confirmar qué identificadores están registrados (ver [Regla 12](#12-no-exponer-información-sensible-en-el-error) de la guía de manejo de errores).

---

## 10. Protección Contra Fuerza Bruta

* Los endpoints de autenticación (login, recuperación de contraseña, verificación de código) tienen rate limiting propio y más estricto que el resto de la API (ver la Regla 26 de la guía de bases de datos, contadores atómicos) — son el objetivo más común de ataques automatizados.
* El límite se aplica tanto por identidad (ese usuario/email específico) como por origen (esa IP/dispositivo) — limitar solo uno de los dos deja abierta la otra vía de ataque (probar una contraseña contra muchos usuarios, o muchas contraseñas contra un usuario desde distintas IPs).
* Ante intentos fallidos repetidos, incrementar el costo de cada intento (backoff, CAPTCHA, bloqueo temporal) — nunca bloquear la cuenta indefinidamente solo por intentos fallidos, porque eso mismo se vuelve un vector de denegación de servicio contra el usuario legítimo.

---

## 11. Autenticación Multifactor como Capa Adicional, no Reemplazo

* Un segundo factor (código temporal, notificación push, llave física) se suma a la verificación de contraseña, nunca la reemplaza silenciosamente ni se puede saltear con un parámetro opcional mal diseñado.
* La verificación del segundo factor ocurre en el servidor, sobre un estado de sesión intermedio explícito ("primer factor verificado, pendiente de segundo factor") — nunca confiando en que el cliente "ya lo verificó" y solo lo informa.

---

## 12. RBAC, ABAC y ACL: el Modelo de Permisos Correcto

| Modelo | Cómo funciona | Cuándo encaja |
|---|---|---|
| **RBAC** (basado en roles) | El permiso depende del rol asignado al usuario (`admin`, `editor`, `viewer`) | Conjuntos de permisos estables y compartidos por grupos de usuarios |
| **ABAC** (basado en atributos) | El permiso depende de atributos del sujeto, el recurso y el contexto (ej. "el autor puede editar su propio post", "solo en horario laboral") | Reglas de negocio más finas que no se explican bien como un rol fijo |
| **ACL** (lista de control por recurso) | Cada recurso individual lleva su propia lista de quién puede hacer qué | Recursos con permisos verdaderamente ad-hoc por instancia (ej. compartir un documento con personas específicas) |

* No fuerces todo a RBAC cuando la regla real depende del contexto ("es el dueño del recurso") — eso termina en una explosión de roles artificiales (`owner-of-this-specific-post`) que no son roles reales, son ABAC disfrazado de RBAC.
* Es común y válido combinar modelos: RBAC para permisos amplios y estables, ABAC para las excepciones finas sobre un recurso puntual.

---

## 13. La Lógica de Autorización Vive en un Solo Lugar

* Igual que el manejo de errores tiene un único punto de traducción (ver la Regla 6 de la guía de manejo de errores), la decisión de "¿este sujeto puede hacer esta acción sobre este recurso?" se centraliza en una función/capa de política explícita — nunca repetida como un `if` disperso en cada handler.

```text
función can(sujeto, accion, recurso) -> boolean

// uso consistente en cualquier borde del sistema
si no can(usuarioActual, "orders.cancel", order):
  denegar
```

* Esto hace que la política de permisos sea auditable, testeable de forma aislada (ver la Regla 23 de la guía de manejo de errores, testing del camino de error/denegación), y consistente entre HTTP, WebSockets, jobs en background, o cualquier otro punto de entrada.

---

## 14. Autorización a Nivel de Recurso, no Solo a Nivel de Endpoint

* Verificar que el usuario tiene el rol/permiso genérico para "editar pedidos" no es suficiente si no se verifica también que **ese pedido específico** le pertenece o le corresponde — este es el error de autorización más común y más explotado en la práctica (*broken object-level authorization*).

**Insuficiente**

```text
si usuario.rol == "customer": permitir GET /orders/{id}
```

**Correcto**

```text
si usuario.rol == "customer" y order.customerId == usuario.id:
  permitir GET /orders/{id}
en cualquier otro caso:
  denegar (404, no 403 — ver Regla 21)
```

* Ningún identificador recibido del cliente (`orderId`, `userId` en el path o el body) se asume automáticamente válido para el sujeto autenticado — se verifica pertenencia/permiso explícitamente en cada acceso a un recurso específico, no solo una vez a nivel de endpoint genérico.

---

## 15. Principio de Menor Privilegio y Scopes Granulares

* Un token/sesión lleva solo los permisos (scopes) estrictamente necesarios para lo que ese cliente/integración necesita hacer, nunca acceso amplio "por si acaso se necesita después".
* Para integraciones de terceros o aplicaciones cliente, los scopes son explícitos y visibles para quien otorga el acceso (ej. "esta aplicación podrá leer tus pedidos, pero no crear pagos") — no un permiso binario de todo o nada.
* Revisá periódicamente si los permisos otorgados siguen siendo los mínimos necesarios; los permisos tienden a acumularse con el tiempo y rara vez se revisan hacia abajo sin un proceso explícito.

---

## 16. Fail Closed: Denegar por Defecto

* Ante cualquier ambigüedad, error inesperado, o falla en la verificación de autenticación/autorización (ej. el servicio de permisos no responde), la decisión por defecto es **denegar**, nunca permitir "para no bloquear al usuario".
* Un error en la lógica de autorización que termina permitiendo acceso por accidente es mucho más peligroso que uno que deniega por accidente — el primero es una brecha de seguridad silenciosa, el segundo es un bug visible que se reporta y se corrige.

```text
intentar:
  permitido = can(usuario, accion, recurso)
capturar error:
  permitido = false   // fail closed, nunca true
```

---

## 17. Nunca Confiar en el Cliente para Autorización

* Ningún campo enviado por el cliente (un rol en el body, un header de "soy admin", un campo oculto en un formulario) se usa como fuente de verdad para una decisión de autorización — la única fuente válida es el estado verificado del lado del servidor (la sesión, o los claims de un token firmado por el propio servidor).
* Ocultar una acción en la interfaz de usuario (un botón que no se muestra) es UX, no seguridad — el endpoint/acción subyacente debe estar protegido independientemente de si el cliente "sabe" que no debería llamarlo.

---

## 18. Autenticación Servicio a Servicio

* La comunicación entre servicios internos (no iniciada por un usuario humano) se autentica con un mecanismo propio — credenciales de servicio, certificados mutuos, o tokens de corta vida emitidos específicamente para ese propósito — nunca reutilizando la sesión o el token de un usuario final de forma indirecta.
* Cada servicio/integración tiene su propia identidad verificable, para poder auditar y revocar acceso de un servicio específico sin afectar a los demás.

---

## 19. Sesiones Concurrentes y Multi-Dispositivo

Mismo principio que la Regla 22 de la guía de WebSockets, formalizado para autenticación:

* Definí explícitamente si un usuario puede tener múltiples sesiones activas simultáneas (varios dispositivos/navegadores) o si una nueva sesión invalida las anteriores — ambas son decisiones de producto válidas, pero deben ser explícitas.
* "Cerrar sesión en todos los dispositivos" requiere poder enumerar/invalidar todas las sesiones/tokens activos de un usuario de una sola vez (ver la estrategia de versión de sesión, [Regla 7](#7-revocación-el-problema-real-de-los-tokens-autocontenidos)) — no es una funcionalidad trivial de agregar después si no se diseñó desde el principio.

---

## 20. Seguridad en Tránsito

* HTTPS/WSS obligatorio para cualquier tráfico que incluya credenciales o tokens — sin excepción fuera de desarrollo local (mismo principio que la Regla 30 de la guía REST y la Regla 25 de la guía WebSockets).
* Un token de autenticación nunca viaja en la URL (query string) salvo limitación técnica insalvable del cliente — las URLs quedan registradas en logs de servidores intermedios, historial del navegador, y headers `Referer`.

---

## 21. Auditoría de Eventos de Autenticación

* Todo evento relevante de autenticación se registra de forma auditable: login exitoso, login fallido, cambio de contraseña, emisión y revocación de tokens, cambios de permisos — con su identificador de correlación (ver Regla 10 de la guía de manejo de errores).
* La respuesta a un intento no autorizado, hacia el exterior, no revela si el recurso existe pero no es accesible, o si directamente no existe (`404` en vez de `403` cuando la sola existencia del recurso ya es información sensible) — pero **internamente**, en el log de auditoría, sí queda registrada la distinción real, para poder investigar patrones de intentos de acceso indebido.

---

## 22. Autenticación y Autorización como Parte del Contrato

* Mismo principio que la Regla 9 de la guía REST y la Regla 22 de la guía de manejo de errores: cada endpoint/evento documenta explícitamente qué autenticación requiere y qué permisos/roles/scopes son necesarios — no algo que un consumidor descubre por prueba y error contra un `401`/`403`.

---

## 23. Predecibilidad Entre Recursos Protegidos

* Un desarrollador que entiende cómo se protege un recurso debería poder inferir razonablemente cómo se protegen los demás — mismo patrón de verificación (Regla 13), mismo criterio de nivel de recurso (Regla 14), misma forma de respuesta ante denegación.
* Minimizá excepciones arbitrarias: un recurso que verifica pertenencia y otro que no, sin una razón de negocio explícita para la diferencia, es la forma más común en que aparecen las brechas de autorización con el tiempo.

---

## 24. Checklist Previo a Mergear un Endpoint/Canal Protegido

1. ¿Está claro si esta verificación es de autenticación, de autorización, o ambas?
2. ¿La decisión de autorización pasa por el punto centralizado de política (Regla 13), no por un `if` disperso?
3. ¿Se verifica pertenencia/permiso sobre el recurso específico, no solo el permiso genérico del endpoint?
4. ¿Algún identificador recibido del cliente se está confiando sin verificar contra el sujeto autenticado?
5. ¿Ante un error o ambigüedad en la verificación, el resultado por defecto es denegar?
6. ¿El token/sesión lleva solo los claims/scopes mínimos necesarios?
7. ¿Hay una estrategia de revocación explícita si se usa un token autocontenido?
8. ¿El endpoint de autenticación tiene rate limiting propio contra fuerza bruta?
9. ¿La respuesta ante credenciales inválidas no distingue si el problema fue el usuario o la contraseña?
10. ¿El logout invalida del lado del servidor, no solo borra del cliente?
11. ¿Este evento de autenticación/autorización queda registrado de forma auditable?
12. ¿El requisito de autenticación/autorización de este endpoint está documentado como parte de su contrato?

---

## Principio Final

Un buen sistema de autenticación y autorización no se mide por cuántas capas de seguridad acumula, sino por qué tan clara es la respuesta, en cualquier punto del sistema, a dos preguntas simples: **quién es, y qué puede hacer** — y qué tan rápido se puede revocar ambas cosas cuando algo sale mal.

```text
Identidad verificada + Permisos explícitos + Revocación posible + Menor privilegio + Fail closed + Nada confiado del cliente
```

### Regla de Oro

> **Si no podés explicar, en una frase, por qué este sujeto específico puede hacer esta acción específica sobre este recurso específico, no está autorizado — está simplemente sin verificar.**

El sistema de autenticación y autorización debe ser **explícito, revocable, auditable y consistente en todo el sistema** — no simplemente "hay un token y si existe, pasa".
