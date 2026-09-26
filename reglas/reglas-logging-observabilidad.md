# Reglas para Logging y Observabilidad

Guía de estilo e ingeniería para instrumentar sistemas de forma que sean **diagnosticables, monitoreables y auditables en producción**, sin depender de reproducir el problema manualmente.

Este documento formaliza y profundiza principios ya mencionados de pasada en las guías anteriores: la Regla 23 de la guía de [APIs REST](./reglas-api-rest.md) ("observabilidad como parte del diseño"), la Regla 26 de [WebSockets](./reglas-websockets.md), la Regla 21 de [manejo de errores](./reglas-manejo-de-errores.md) ("logging de errores: una vez, con nivel correcto") y la Regla 21 de [auth](./reglas-auth.md) (auditoría de eventos de autenticación). Acá se trata la observabilidad como disciplina propia, de punta a punta.

Es agnóstica al lenguaje y a la herramienta concreta (Prometheus, Datadog, ELK, OpenTelemetry, CloudWatch, o cualquier equivalente) — los principios aplican independientemente del proveedor o stack.

Estas reglas son restricciones de diseño. Si una implementación necesita romper una regla, debe existir una razón técnica concreta y documentada.

---

## Índice

1. [Los tres pilares: logs, métricas y trazas](#1-los-tres-pilares-logs-métricas-y-trazas)
2. [Observabilidad vs. monitoreo](#2-observabilidad-vs-monitoreo)
3. [Logs estructurados, nunca texto libre](#3-logs-estructurados-nunca-texto-libre)
4. [Niveles de log con significado consistente](#4-niveles-de-log-con-significado-consistente)
5. [Qué nunca debe aparecer en un log](#5-qué-nunca-debe-aparecer-en-un-log)
6. [Correlation ID propagado end-to-end](#6-correlation-id-propagado-end-to-end)
7. [Contexto suficiente para diagnosticar sin reproducir](#7-contexto-suficiente-para-diagnosticar-sin-reproducir)
8. [Un evento se loguea una sola vez, en el punto correcto](#8-un-evento-se-loguea-una-sola-vez-en-el-punto-correcto)
9. [Logging en operaciones asíncronas y en background](#9-logging-en-operaciones-asíncronas-y-en-background)
10. [Sampling: no todo necesita loguearse siempre](#10-sampling-no-todo-necesita-loguearse-siempre)
11. [Métricas: golden signals (RED / USE)](#11-métricas-golden-signals-red--use)
12. [Cardinalidad de métricas: evitar la explosión de series](#12-cardinalidad-de-métricas-evitar-la-explosión-de-series)
13. [Nombres de métricas consistentes](#13-nombres-de-métricas-consistentes)
14. [Trazas distribuidas y propagación de contexto](#14-trazas-distribuidas-y-propagación-de-contexto)
15. [Naming y jerarquía de spans](#15-naming-y-jerarquía-de-spans)
16. [Health checks: liveness vs. readiness](#16-health-checks-liveness-vs-readiness)
17. [SLIs, SLOs y error budgets](#17-slis-slos-y-error-budgets)
18. [Alerting: síntomas sobre causas, y accionabilidad](#18-alerting-síntomas-sobre-causas-y-accionabilidad)
19. [Evitar la fatiga de alertas](#19-evitar-la-fatiga-de-alertas)
20. [Dashboards: qué mostrar y qué no](#20-dashboards-qué-mostrar-y-qué-no)
21. [Auditoría vs. logging de aplicación](#21-auditoría-vs-logging-de-aplicación)
22. [Retención y costo de los datos de observabilidad](#22-retención-y-costo-de-los-datos-de-observabilidad)
23. [Logging en desarrollo vs. producción](#23-logging-en-desarrollo-vs-producción)
24. [Versionado de esquemas de logs y eventos](#24-versionado-de-esquemas-de-logs-y-eventos)
25. [Observabilidad de dependencias externas](#25-observabilidad-de-dependencias-externas)
26. [Testing de la instrumentación](#26-testing-de-la-instrumentación)
27. [Control de acceso sobre los datos de observabilidad](#27-control-de-acceso-sobre-los-datos-de-observabilidad)
28. [La observabilidad debe ser predecible](#28-la-observabilidad-debe-ser-predecible)
29. [Checklist previo a mergear instrumentación nueva](#29-checklist-previo-a-mergear-instrumentación-nueva)

---

## 1. Los Tres Pilares: Logs, Métricas y Trazas

Cada pilar responde una pregunta distinta — confundirlos, o intentar que uno solo cubra las tres, produce sistemas donde falta información exactamente cuando más se la necesita.

| Pilar | Responde | Naturaleza |
|---|---|---|
| **Logs** | *¿Qué pasó exactamente, en este evento puntual?* | Eventos discretos, con contexto rico |
| **Métricas** | *¿Cómo se comporta el sistema en agregado, a lo largo del tiempo?* | Series numéricas, baratas de almacenar y consultar |
| **Trazas** | *¿Por dónde pasó esta operación específica, y dónde se fue el tiempo?* | El camino completo de una request a través de múltiples componentes/servicios |

* Un log te dice qué pasó en un punto; una métrica te dice si algo empeoró en general; una traza te dice dónde, específicamente, se rompió o se hizo lento un flujo distribuido.
* Ningún pilar reemplaza a los otros dos — un sistema con métricas pero sin logs no permite diagnosticar la causa raíz de una anomalía; uno con logs pero sin métricas no permite detectar tendencias antes de que se vuelvan incidentes.

---

## 2. Observabilidad vs. Monitoreo

* **Monitorear** es verificar condiciones conocidas de antemano ("¿la CPU superó el 80%?", "¿el servicio responde?") — responde preguntas que ya se anticiparon al instrumentar.
* **Observar** es poder responder preguntas que **no se anticiparon**, explorando los datos ya recolectados, sin desplegar código nuevo para investigar un problema nuevo.
* Un sistema bien instrumentado permite ambas cosas: alertas sobre condiciones conocidas (monitoreo) y la capacidad de explorar libremente cuando aparece algo inesperado (observabilidad) — diseñar solo para lo primero deja a ciegas ante cualquier incidente que no se haya previsto explícitamente.

---

## 3. Logs Estructurados, Nunca Texto Libre

* Todo log se emite como datos estructurados (JSON o equivalente), nunca como una línea de texto libre concatenada — un log estructurado se puede filtrar, agregar y correlacionar; un log de texto libre solo se puede leer.

```text
❌ log.info("Usuario " + userId + " compró " + cantidad + " unidades de " + productId)

✅ log.info("purchase_completed", {
     userId: userId,
     productId: productId,
     cantidad: cantidad,
     montoTotal: monto
   })
```

* El mensaje humano (`"purchase_completed"`) y los datos estructurados son complementarios, no sustitutos uno del otro — el mensaje debe ser legible por una persona sin parsear el JSON, los campos deben ser consultables por una máquina sin parsear el mensaje.

---

## 4. Niveles de Log con Significado Consistente

Mismo criterio que la Regla 21 de la guía de manejo de errores, aplicado de forma general a todo evento logueado, no solo a errores:

| Nivel | Cuándo usarlo |
|---|---|
| `debug` | Detalle útil solo durante desarrollo activo o diagnóstico puntual — no corre en producción por defecto |
| `info` | Eventos normales del negocio (un pedido se creó, un usuario inició sesión) — tráfico esperado del sistema |
| `warn` | Algo inesperado pero recuperado automáticamente (un reintento tuvo éxito, un valor por defecto se usó ante una config faltante) |
| `error` | Una operación falló y requiere atención, aunque el sistema siga funcionando en general |
| `fatal`/`critical` | El sistema (o una parte crítica) no puede continuar operando con garantías |

* El nivel elegido nunca depende de la conveniencia de quien escribe el log ("lo pongo en `error` para que se vea más") — depende exclusivamente de la naturaleza del evento.
* Un sistema donde todo se loguea en `info` (incluidos errores reales) o todo en `error` (incluido tráfico normal) hace que el nivel deje de ser una señal útil para filtrar.

---

## 5. Qué Nunca Debe Aparecer en un Log

* Nunca loguear: contraseñas, tokens de acceso/refresh, números de tarjeta, secretos de API, claves privadas — ni siquiera en `debug`, ni siquiera truncados de forma reversible.
* Información personal identificable (PII) se loguea solo cuando es estrictamente necesaria para el diagnóstico, y preferentemente enmascarada o referenciada por ID en vez de en texto plano (loguear `userId: 42` en vez del email/nombre completo).
* Mismo principio que la Regla 18 de la guía de APIs REST ("no filtrar información sensible") y la Regla 19 de WebSockets, aplicado a los logs: un log es, en la práctica, otra superficie de exposición de datos — y suele tener controles de acceso más laxos que la API misma.

```text
❌ log.info("login_attempt", { email: "user@mail.com", password: "hunter2" })
✅ log.info("login_attempt", { userId: 42, resultado: "exitoso" })
```

---

## 6. Correlation ID Propagado End-to-End

* Toda request/operación recibe (o genera, si no la trae) un identificador único de correlación al entrar al sistema, y ese identificador se propaga a **cada** log, métrica etiquetada y span generado durante esa operación — incluso al cruzar límites entre servicios.
* Sin esto, reconstruir el camino completo de una operación que atraviesa múltiples componentes requiere correlacionar logs por timestamp aproximado — lento, propenso a error, e inviable bajo carga concurrente.

```http
X-Request-ID: 7f2c1a3e-...
X-Correlation-ID: 7f2c1a3e-...   (mismo valor, propagado a servicios downstream)
```

* Cuando una operación dispara trabajo asíncrono (un job en background, un evento publicado), el correlation ID original viaja con el mensaje — no se genera uno nuevo que rompe la trazabilidad con el request que lo originó.

---

## 7. Contexto Suficiente para Diagnosticar sin Reproducir

* Mismo principio que la Regla 10 de la guía de manejo de errores: un log de un evento relevante (y en particular de un error) incluye todo el contexto necesario para entender qué pasó sin tener que reproducir el escenario manualmente — identificadores de entidades involucradas, valores relevantes de entrada, el estado inmediatamente anterior al fallo.
* "Algo falló" sin datos adicionales no es diagnosticable; el objetivo es que alguien que no participó del incidente pueda entender la causa leyendo solo los logs.

```text
❌ log.error("Error al procesar el pedido")

✅ log.error("order_processing_failed", {
     orderId: orderId,
     userId: userId,
     step: "payment_authorization",
     errorType: "InsufficientFundsError",
     amount: monto
   })
```

---

## 8. Un Evento se Loguea una Sola Vez, en el Punto Correcto

* Mismo principio que la Regla 21 de manejo de errores: cada evento relevante se loguea **una sola vez**, en el punto donde tiene sentido registrarlo (para errores, normalmente el manejador central del borde del sistema) — loguear el mismo evento en cada capa que lo re-propaga genera ruido duplicado y dificulta contar ocurrencias reales.
* Esto no impide agregar contexto a medida que un evento atraviesa capas (ver Regla 9 de manejo de errores, preservar la causa) — lo que se evita es la duplicación del mismo log, no el enriquecimiento del contexto antes de loguearlo una vez.

---

## 9. Logging en Operaciones Asíncronas y en Background

* Un job en background, un consumidor de eventos, o cualquier proceso sin un llamador esperando en vivo, necesita logging explícito de su ciclo de vida completo: inicio, fin exitoso, fin fallido — nunca solo el fallo, porque sin el log de inicio no hay forma de saber si un job "no corrió" o "corrió y no se sabe qué pasó".
* Todo log de un proceso asíncrono incluye el identificador del job/mensaje y, cuando aplica, el correlation ID de la operación que lo originó (Regla 6) — sin esto, un job fallido en un sistema con miles de jobs diarios es indistinguible del resto en los logs.

---

## 10. Sampling: no Todo Necesita Loguearse Siempre

* En sistemas de alto volumen, loguear el 100% de cada evento normal (ej. cada request exitosa de un endpoint de alto tráfico) puede ser innecesariamente costoso y dificultar encontrar la señal relevante entre el volumen.
* Aplicá sampling deliberado para eventos normales de alto volumen (ej. loguear 1 de cada N requests exitosas), mientras que los eventos anómalos (errores, latencia fuera de rango, casos límite) se loguean siempre, sin sampling — el sampling reduce ruido, nunca debe ocultar una señal de fallo.
* Las trazas distribuidas (Regla 14) suelen samplearse por diseño (por volumen); las métricas (Regla 11), en cambio, se agregan sobre el 100% del tráfico aunque las trazas individuales estén sampleadas.

---

## 11. Métricas: Golden Signals (RED / USE)

Dos marcos complementarios y ampliamente usados para decidir qué métricas instrumentar como mínimo:

**RED** (para servicios orientados a request/respuesta):

| Señal | Qué mide |
|---|---|
| **Rate** | Cantidad de requests por unidad de tiempo |
| **Errors** | Tasa de requests que terminan en error |
| **Duration** | Distribución de latencia (percentiles, no solo promedio) |

**USE** (para recursos: CPU, memoria, colas, conexiones):

| Señal | Qué mide |
|---|---|
| **Utilization** | Porcentaje de tiempo/capacidad que el recurso está en uso |
| **Saturation** | Trabajo en cola esperando ese recurso |
| **Errors** | Eventos de error asociados directamente al recurso |

* Todo servicio/endpoint crítico debería tener, como mínimo, las tres señales RED instrumentadas antes de considerarse "observable" en producción.
* Para latencia, medí siempre **percentiles** (p50, p95, p99) — un promedio esconde exactamente los casos extremos que suelen importar más (el 1% de usuarios con la peor experiencia).

---

## 12. Cardinalidad de Métricas: Evitar la Explosión de Series

* Cada combinación única de etiquetas (`labels`/`tags`) en una métrica crea una serie temporal independiente — etiquetar una métrica con un valor de alta cardinalidad (`userId`, `requestId`, un timestamp) multiplica las series casi sin límite y puede degradar o tirar abajo el sistema de métricas.

```text
❌ http_requests_total{userId="42", requestId="7f2c1a3e-..."}   // cardinalidad ilimitada

✅ http_requests_total{endpoint="/users/:id", method="GET", status="200"}
```

* Los identificadores de alta cardinalidad (usuario específico, request específico) van en los **logs** y **trazas** (donde tienen sentido como contexto de un evento puntual), no como etiquetas de una métrica agregada.
* Antes de agregar una etiqueta nueva a una métrica existente, preguntate cuántos valores distintos puede tomar en producción — si la respuesta es "prácticamente ilimitados", no es una etiqueta de métrica.

---

## 13. Nombres de Métricas Consistentes

* Elegí una convención de nombres (ej. `sustantivo_verbo_unidad`: `http_requests_total`, `queue_depth_current`, `payment_processing_duration_seconds`) y mantenela en todo el sistema — mismo principio que la Regla 27 de la guía de APIs REST aplicado a métricas.
* El nombre de una métrica debe indicar, sin ambigüedad, qué mide y en qué unidad — `latency` sin unidad obliga a adivinar si son milisegundos o segundos; `request_duration_seconds` no deja lugar a dudas.
* No reutilices el mismo nombre de métrica para conceptos distintos entre servicios (mismo principio que la Regla 28 de la API REST: semántica estable por campo, aplicada a métricas).

---

## 14. Trazas Distribuidas y Propagación de Contexto

* Una traza distribuida modela una operación de punta a punta como un árbol de **spans**: cada span representa una unidad de trabajo (una llamada HTTP, una query, un paso de procesamiento), con su propio inicio, fin y relación padre/hijo con otros spans.
* El contexto de traza (trace ID, span ID del padre) se propaga a través de cada límite: headers HTTP entre servicios, metadata de mensajes en colas/eventos — sin esto, cada servicio genera trazas aisladas que no se pueden unir en una vista end-to-end.
* Instrumentá especialmente los límites donde el tiempo "se pierde" sin explicación en las métricas agregadas: llamadas a dependencias externas, queries a base de datos, serialización de payloads grandes.

---

## 15. Naming y Jerarquía de Spans

* Nombrá cada span por la **operación** que representa, no por la función interna que la implementa — igual criterio que la Regla 11 de la guía de testing (nombres que describen comportamiento, no implementación).

```text
❌ span "processOrderInternalHelperV2"
✅ span "process_order" > span "charge_payment" > span "reserve_inventory"
```

* Evitá jerarquías de spans excesivamente profundas o granulares (un span por cada línea de código) — igual que con los logs, el ruido excesivo esconde la señal relevante; instrumentá los límites que importan (llamadas de red, I/O, pasos de negocio significativos), no cada operación en memoria.

---

## 16. Health Checks: Liveness vs. Readiness

No son lo mismo, y confundirlos causa que un orquestador (Kubernetes o equivalente) tome la decisión equivocada ante un problema:

| Tipo | Pregunta que responde | Consecuencia de fallar |
|---|---|---|
| **Liveness** | *¿El proceso sigue vivo y no está en un estado irrecuperable (deadlock, loop infinito)?* | El orquestador reinicia la instancia |
| **Readiness** | *¿La instancia está lista para recibir tráfico ahora mismo?* | El orquestador deja de enviarle tráfico, sin reiniciarla |

* Un liveness check no debe verificar dependencias externas (base de datos, servicios de terceros) — si la base de datos está caída, reiniciar el proceso no arregla nada y genera un loop de reinicios inútil.
* Un readiness check sí verifica esas dependencias — es correcto sacar a una instancia del pool de tráfico si no puede completar sus operaciones, sin necesidad de reiniciarla.

---

## 17. SLIs, SLOs y Error Budgets

* Un **SLI** (*Service Level Indicator*) es una métrica concreta y medible (ej. porcentaje de requests con latencia bajo 300ms, porcentaje de requests exitosas).
* Un **SLO** (*Service Level Objective*) es el objetivo declarado sobre ese SLI (ej. "99.9% de requests exitosas en ventanas de 30 días") — es una decisión de producto/negocio, no solo técnica, y debe ser explícita y documentada, no implícita.
* El **error budget** es el margen de fallo que el SLO permite (0.1% en el ejemplo anterior) — mientras haya presupuesto disponible, el equipo puede priorizar features nuevas; al agotarse, la prioridad pasa a estabilidad hasta recuperar margen. Esto convierte una discusión subjetiva ("¿estamos suficientemente estables?") en una basada en datos.

---

## 18. Alerting: Síntomas sobre Causas, y Accionabilidad

* Alertá sobre **síntomas observables por el usuario** (latencia alta, tasa de error elevada, SLO en riesgo — Regla 17), no sobre cada causa posible por separado — una causa nueva no prevista no debería requerir una alerta nueva si ya existe una alerta sobre el síntoma que esa causa produce.
* Toda alerta debe ser **accionable**: quien la recibe debe poder hacer algo al respecto de inmediato. Una alerta que no requiere ninguna acción (o cuya acción es "ignorar, es normal") no debería existir como alerta — en todo caso, es un dato para un dashboard (Regla 20).
* Cada alerta debería poder responder, sin investigación adicional: *¿qué está pasando, qué tan grave es, y por dónde empiezo a investigar?* — vinculá cada alerta a un runbook o contexto suficiente para actuar sin adivinar.

---

## 19. Evitar la Fatiga de Alertas

* Un sistema que dispara alertas con frecuencia por condiciones que se resuelven solas, o que no requieren acción, entrena al equipo a ignorarlas — el mismo problema que la Regla 14 de la guía de testing describe para tests flaky, aplicado a alertas: una alerta que "no importa la mayoría de las veces" hace que la vez que sí importa también se ignore.
* Ajustá umbrales y ventanas de tiempo para reducir falsos positivos (ej. alertar sobre una tasa de error sostenida durante varios minutos, no sobre un pico aislado de un segundo), y revisá periódicamente qué alertas se disparan sin generar acción real, para eliminarlas o recalibrarlas.

---

## 20. Dashboards: Qué Mostrar y Qué no

* Un dashboard responde una pregunta operativa concreta ("¿el sistema está saludable ahora mismo?", "¿cómo viene esta migración en curso?") — no es un lugar para volcar cada métrica disponible sin criterio.
* Priorizá las señales RED/USE (Regla 11) en la vista principal de cualquier servicio, con la posibilidad de explorar en más detalle (drill-down) solo cuando algo se ve anómalo — un dashboard sobrecargado de paneles hace que la señal relevante se pierda entre las demás, igual que un log no estructurado (Regla 3) hace que un evento relevante se pierda entre el ruido.
* Un dashboard que nadie mira activamente (porque no responde una pregunta operativa real) es deuda de mantenimiento, no valor.

---

## 21. Auditoría vs. Logging de Aplicación

* Un **log de auditoría** registra **quién hizo qué, cuándo, y sobre qué recurso** — con fines de trazabilidad de acciones (compliance, seguridad, resolución de disputas). Un **log de aplicación** registra el comportamiento técnico del sistema, con fines de diagnóstico.
* Mismo principio que la Regla 21 de la guía de auth (auditoría de eventos de autenticación): los eventos de auditoría (login, cambios de permisos, acciones sobre datos sensibles) se registran de forma **inmutable** y con retención propia, generalmente distinta (más larga, con controles de acceso más estrictos) que los logs de aplicación comunes.
* No mezcles ambos propósitos en el mismo flujo: un log de auditoría que se pierde por rotación agresiva de logs de aplicación (Regla 22) es un problema de compliance, no solo operativo.

---

## 22. Retención y Costo de los Datos de Observabilidad

* Logs, métricas y trazas tienen volumen y costo de almacenamiento crecientes — definí explícitamente cuánto tiempo se retiene cada tipo de dato, según su propósito: diagnóstico reciente (días/semanas) vs. análisis de tendencias (meses) vs. auditoría/compliance (Regla 21, típicamente años, y con requisitos legales propios).
* No asumas retención infinita por defecto — un sistema sin política de retención explícita termina o gastando de más indefinidamente, o perdiendo datos críticos de auditoría por una limpieza automática mal configurada que nadie diseñó a propósito.
* El sampling (Regla 10) y la agregación de métricas antiguas (downsampling: bajar resolución de datos viejos en vez de borrarlos del todo) son formas de controlar el costo sin perder toda la señal histórica.

---

## 23. Logging en Desarrollo vs. Producción

* El nivel de verbosidad por defecto difiere entre entornos: `debug` suele estar activo en desarrollo/staging y desactivado en producción por volumen y costo — pero la **estructura** del log (Regla 3) y qué nunca se loguea (Regla 5) no cambian entre entornos.
* El nivel de log debe poder ajustarse en producción sin necesidad de un despliegue nuevo (configuración dinámica) — cuando aparece un incidente que requiere más detalle, subir la verbosidad temporalmente no debería tomar el mismo tiempo que un release completo.

---

## 24. Versionado de Esquemas de Logs y Eventos

* Cuando el esquema de un evento logueado cambia (se agrega, renombra o elimina un campo), tratalo con la misma disciplina que un contrato de API (Regla 8 de la guía de APIs REST): un dashboard, alerta o query existente que dependa del campo anterior no debería romperse silenciosamente.
* Incluí un campo de versión del esquema del evento cuando el formato pueda evolucionar de forma incompatible, para que las herramientas de análisis puedan discriminar entre versiones durante la transición.

---

## 25. Observabilidad de Dependencias Externas

* Toda llamada a una dependencia externa (servicio de terceros, otro servicio interno) se instrumenta con su propia métrica de latencia y tasa de error, separada de la métrica general del endpoint que la invoca — sin esto, una dependencia externa degradada se confunde con un problema del propio servicio.
* El estado de un circuit breaker (Regla 17 de la guía de manejo de errores) se expone como métrica — saber que un circuito está abierto es información operativa crítica, no un detalle interno a esconder.

---

## 26. Testing de la Instrumentación

* La instrumentación (qué se loguea, qué métricas se emiten, qué spans se crean) se testea igual que cualquier otro comportamiento del sistema (ver la guía de [testing](./reglas-testing.md), Regla 12: comportamiento observable) — asumir que "el log está ahí, se ve bien" sin un test es la misma confianza injustificada que se evita en cualquier otra parte del código.
* Priorizá testear: que un evento crítico (ej. un pago fallido) efectivamente emite un log/métrica, con los campos esperados; que ningún campo sensible (Regla 5) se filtra en la salida; que el correlation ID (Regla 6) se propaga correctamente entre capas.

---

## 27. Control de Acceso sobre los Datos de Observabilidad

* Los logs, trazas y dashboards agregan, en un solo lugar, información que individualmente podría estar protegida en el sistema de origen (Regla 14 de la guía de auth, autorización a nivel de recurso) — el acceso a las herramientas de observabilidad se controla con el mismo criterio de menor privilegio (Regla 15 de esa guía), no se asume "solo lo ve el equipo técnico" como control suficiente.
* Los logs de auditoría (Regla 21) en particular requieren controles de acceso más estrictos que los logs de aplicación comunes — quien puede alterar o borrar un log de auditoría anula su propósito.

---

## 28. La Observabilidad Debe Ser Predecible

* Un desarrollador que entiende cómo se instrumenta un servicio debería poder inferir razonablemente cómo se instrumenta cualquier otro del sistema — mismo formato de log, misma convención de nombres de métricas (Regla 13), mismo criterio de qué constituye un evento digno de alerta (Regla 18).
* Minimizá excepciones arbitrarias entre servicios o equipos: la inconsistencia en la instrumentación es tan costosa como la inconsistencia en el manejo de errores (Regla 24 de esa guía) — cada incidente nuevo obliga a reaprender "cómo se observa este servicio en particular" en vez de aplicar un criterio ya conocido.

---

## 29. Checklist Previo a Mergear Instrumentación Nueva

1. ¿El log es estructurado, con campos consultables, no texto libre concatenado?
2. ¿El nivel elegido corresponde a la naturaleza real del evento, no a la conveniencia de quien lo escribió?
3. ¿Se verificó explícitamente que ningún secreto, token o dato sensible se filtra en el log o en las etiquetas de la métrica?
4. ¿El correlation ID se propaga a este componente y a lo que este componente invoque?
5. ¿Hay contexto suficiente para diagnosticar el evento sin reproducirlo manualmente?
6. ¿Este evento ya se loguea en otra capa (duplicación), o se loguea en el punto correcto una sola vez?
7. ¿Una métrica nueva usa etiquetas de cardinalidad acotada, sin identificadores únicos por request/usuario?
8. ¿El nombre de la métrica/span sigue la convención existente y describe la operación, no la implementación?
9. ¿Este servicio/endpoint tiene cubiertas las señales RED (o USE, si es un recurso) como mínimo?
10. ¿Una alerta nueva es accionable, o debería ser solo un panel de dashboard?
11. ¿Un evento de auditoría (si aplica) está separado del logging de aplicación común, con su propia retención?
12. ¿La instrumentación tiene un test que verifica que efectivamente se emite, con los campos esperados?

---

## Principio Final

Un sistema observable no es el que genera más logs, métricas o dashboards — es aquel en el que, ante un incidente inesperado, alguien puede reconstruir **qué pasó, dónde, cuánto impacto tuvo, y por qué**, sin necesidad de reproducirlo manualmente ni adivinar.

```text
Logs estructurados + Métricas agregadas + Trazas distribuidas + Contexto propagado + Alertas accionables
```

### Regla de Oro

> **Si un incidente en producción no se puede diagnosticar solo con lo que el sistema ya registró, la instrumentación falló antes que el sistema.**

La observabilidad debe ser **estructurada, correlacionable, accionable y consistente en todo el sistema** — no simplemente "logs por todos lados, por las dudas".
