# Reglas para CI/CD y Deployment

Guía de estilo e ingeniería para diseñar integración continua, entrega continua y despliegues de forma **reproducible, segura, reversible y de bajo riesgo** — sin importar el proveedor de infraestructura ni la herramienta de pipeline concreta.

Este documento se apoya en varias guías anteriores: la Regla 29 de [testing](./reglas-testing.md) ("la suite es un gate obligatorio en CI"), la Regla 14 de [bases de datos](./reglas-bases-de-datos.md) (migraciones versionadas y reversibles), la Regla 16 de [logging y observabilidad](./reglas-logging-observabilidad.md) (health checks: liveness vs. readiness) y la Regla 17 de [manejo de errores](./reglas-manejo-de-errores.md) (circuit breaker). Acá se trata el camino de un cambio de código, desde el commit hasta producción, como disciplina propia.

Es agnóstica a la herramienta (GitHub Actions, GitLab CI, Jenkins, CircleCI, o cualquier equivalente) y al proveedor de infraestructura (nube propia, on-premise, cualquier proveedor cloud) — los principios aplican independientemente del stack concreto.

Estas reglas son restricciones de diseño. Si una implementación necesita romper una regla, debe existir una razón técnica concreta y documentada.

---

## Índice

1. [El pipeline es el único camino a producción](#1-el-pipeline-es-el-único-camino-a-producción)
2. [Build reproducible: el mismo commit produce el mismo artefacto](#2-build-reproducible-el-mismo-commit-produce-el-mismo-artefacto)
3. [Build once, deploy many](#3-build-once-deploy-many)
4. [Pipeline como código, versionado junto al proyecto](#4-pipeline-como-código-versionado-junto-al-proyecto)
5. [Etapas del pipeline y su orden](#5-etapas-del-pipeline-y-su-orden)
6. [Tests como gate obligatorio, no informativo](#6-tests-como-gate-obligatorio-no-informativo)
7. [Análisis estático y de seguridad como gate](#7-análisis-estático-y-de-seguridad-como-gate)
8. [Versionado y trazabilidad del artefacto](#8-versionado-y-trazabilidad-del-artefacto)
9. [Gestión de secretos en el pipeline](#9-gestión-de-secretos-en-el-pipeline)
10. [Configuración por ambiente, separada del artefacto](#10-configuración-por-ambiente-separada-del-artefacto)
11. [Migraciones de base de datos en el pipeline](#11-migraciones-de-base-de-datos-en-el-pipeline)
12. [Orden de despliegue: schema antes que código, código tolerante al schema anterior](#12-orden-de-despliegue-schema-antes-que-código-código-tolerante-al-schema-anterior)
13. [Estrategias de despliegue: rolling, blue-green, canary](#13-estrategias-de-despliegue-rolling-blue-green-canary)
14. [Feature flags: desacoplar despliegue de release](#14-feature-flags-desacoplar-despliegue-de-release)
15. [Rollback: siempre posible, y rápido](#15-rollback-siempre-posible-y-rápido)
16. [Health checks y gates de disponibilidad durante el despliegue](#16-health-checks-y-gates-de-disponibilidad-durante-el-despliegue)
17. [Zero-downtime deployments](#17-zero-downtime-deployments)
18. [Idempotencia del pipeline y del despliegue](#18-idempotencia-del-pipeline-y-del-despliegue)
19. [Paridad entre ambientes](#19-paridad-entre-ambientes)
20. [Aprobaciones manuales: cuándo tienen sentido](#20-aprobaciones-manuales-cuándo-tienen-sentido)
21. [Visibilidad del estado del pipeline y del despliegue](#21-visibilidad-del-estado-del-pipeline-y-del-despliegue)
22. [Observabilidad del despliegue mismo](#22-observabilidad-del-despliegue-mismo)
23. [Infraestructura como código](#23-infraestructura-como-código)
24. [Inmutabilidad de la infraestructura](#24-inmutabilidad-de-la-infraestructura)
25. [Seguridad de la cadena de suministro](#25-seguridad-de-la-cadena-de-suministro)
26. [Velocidad del pipeline y feedback loop](#26-velocidad-del-pipeline-y-feedback-loop)
27. [El sistema debe ser seguro de desplegar en cualquier momento](#27-el-sistema-debe-ser-seguro-de-desplegar-en-cualquier-momento)
28. [Runbooks y capacidad de recuperación ante desastres](#28-runbooks-y-capacidad-de-recuperación-ante-desastres)
29. [El proceso de despliegue debe ser predecible](#29-el-proceso-de-despliegue-debe-ser-predecible)
30. [Checklist previo a habilitar un pipeline/despliegue nuevo](#30-checklist-previo-a-habilitar-un-pipelinedespliegue-nuevo)

---

## 1. El Pipeline es el Único Camino a Producción

* Ningún cambio llega a producción por un paso manual (subir un archivo, correr un script a mano desde la laptop de alguien, aplicar un cambio directo en el servidor) — todo cambio pasa por el mismo pipeline automatizado, sin excepciones "solo por esta vez".
* Un despliegue manual, aunque funcione, no queda registrado con la misma trazabilidad, no corre los mismos gates de calidad (Regla 6, Regla 7), y no es reproducible ante el próximo incidente — es la fuente más común de "funciona distinto en producción" sin explicación.
* Un hotfix urgente también pasa por el pipeline — la urgencia se resuelve acelerando el pipeline (una vía rápida con gates mínimos indispensables), no saltándoselo.

---

## 2. Build Reproducible: el Mismo Commit Produce el Mismo Artefacto

* Un build determinístico: el mismo commit, con las mismas dependencias fijadas, produce siempre el mismo artefacto — sin depender del estado de la máquina que lo ejecuta, la hora del día, o una versión de dependencia que "resolvió distinto" esta vez.
* Fijá versiones exactas de dependencias (lockfiles o equivalente), no rangos abiertos, para evitar que un build de hoy sea distinto a uno idéntico de mañana solo porque una dependencia transitiva publicó una versión nueva entre medio.
* Un build no reproducible hace que "funciona en mi máquina" también aplique al propio pipeline — el problema que CI/CD existe para eliminar.

---

## 3. Build Once, Deploy Many

* El artefacto se construye **una sola vez** por cambio, y ese mismo artefacto (no uno reconstruido) se promueve a través de los ambientes (staging → producción, o el flujo que corresponda).
* Reconstruir el artefacto en cada ambiente (aunque sea "del mismo commit") reintroduce el riesgo que la Regla 2 busca eliminar — una dependencia resuelta distinto entre el build de staging y el de producción es exactamente el tipo de discrepancia que este principio evita.
* Lo que cambia entre ambientes es la **configuración** (Regla 10), nunca el artefacto en sí.

---

## 4. Pipeline como Código, Versionado Junto al Proyecto

* La definición del pipeline vive en el mismo repositorio que el código que construye y despliega, versionada con el mismo control de versiones — un pipeline configurado manualmente en la UI de una herramienta, sin historial ni revisión de cambios, es tan frágil como un servidor configurado a mano (ver Regla 23, infraestructura como código).
* Un cambio al pipeline se revisa (code review) con el mismo criterio que un cambio a la lógica de negocio — un pipeline mal configurado puede saltarse gates de seguridad o testing sin que nadie lo note hasta que ya causó un incidente.

---

## 5. Etapas del Pipeline y su Orden

Un pipeline típico corre etapas en orden creciente de costo, para fallar lo más temprano y barato posible (*fail fast*):

```text
1. Lint / análisis estático        (segundos)
2. Tests unitarios                 (segundos a minutos)
3. Build del artefacto              (minutos)
4. Tests de integración             (minutos)
5. Análisis de seguridad (Regla 7)  (minutos)
6. Publicación del artefacto         (segundos)
7. Despliegue a staging               (minutos)
8. Tests E2E / smoke tests contra staging
9. Despliegue a producción (con gate, Regla 20 si aplica)
10. Smoke tests / verificación post-despliegue
```

* No corras una etapa costosa (E2E, Regla 5 de la guía de testing) antes de las baratas (lint, unitarios) — si el lint ya iba a fallar, no tiene sentido esperar minutos de build primero.
* Las etapas independientes entre sí corren en paralelo cuando el pipeline lo permite, para no alargar el feedback total de forma innecesaria (Regla 26).

---

## 6. Tests Como Gate Obligatorio, no Informativo

* Mismo principio que la Regla 29 de la guía de testing: si la suite falla, el pipeline se detiene ahí — no continúa "informando" el fallo mientras igual construye y despliega el artefacto.
* Un pipeline configurado para continuar pese a un test en rojo (`continue-on-error` o equivalente, sin justificación documentada) anula por completo el propósito del gate.
* Esto aplica a todos los niveles de test relevantes al artefacto que se está construyendo (unitarios, integración, y los smoke tests post-despliegue de la Regla 5), no solo a la unidad más rápida de correr.

---

## 7. Análisis Estático y de Seguridad Como Gate

* Un linter/analizador estático que detecta errores conocidos de antemano (código muerto, vulnerabilidades conocidas en dependencias, secretos commiteados por error, violaciones de estilo acordadas) corre como gate obligatorio, igual que los tests — no como sugerencia que se puede ignorar.
* El escaneo de dependencias (vulnerabilidades conocidas publicadas, licencias incompatibles) se corre en cada build, no solo periódicamente — una dependencia puede volverse vulnerable después de haber sido agregada de forma segura.
* Diferenciá severidad: una vulnerabilidad crítica bloquea el pipeline; una de severidad baja puede generar una alerta sin bloquear, según la política de riesgo que el equipo defina explícitamente (no de forma ad hoc en cada build).

---

## 8. Versionado y Trazabilidad del Artefacto

* Todo artefacto desplegado es identificable de forma inequívoca — por el commit exacto del que se construyó, y por una versión (semántica o basada en el número de build) que permite ubicarlo sin ambigüedad.
* Dado un incidente en producción, debe poder responderse en segundos: *¿qué versión está corriendo, de qué commit, con qué cambios respecto a la versión anterior?* — sin esto, cada incidente empieza con una investigación arqueológica en vez de con el diagnóstico real.

```text
✅ artefacto: api-v2.4.1 ← commit 7f2c1a3e ← desplegado 2026-09-26T14:03Z
```

---

## 9. Gestión de Secretos en el Pipeline

* Los secretos (credenciales de despliegue, tokens de acceso a servicios externos, claves de firma) nunca viven en el código del pipeline ni en el repositorio, ni siquiera en un branch privado — se inyectan en tiempo de ejecución desde un gestor de secretos dedicado, con acceso auditado.
* Mismo criterio que la Regla 5 de la guía de logging: un secreto que aparece en un log de ejecución del pipeline (por un `print`/`echo` de depuración olvidado) es una filtración real, no un detalle menor — los sistemas de CI modernos ofuscan valores marcados como secretos en la salida; usá ese mecanismo siempre, nunca variables de entorno sin marcar.
* Los secretos de cada ambiente son independientes entre sí — un token con acceso a producción nunca se reutiliza ni se expone en un pipeline que corre contra staging.

---

## 10. Configuración por Ambiente, Separada del Artefacto

* Mismo principio que sostiene la Regla 3 (build once, deploy many): la configuración que varía entre ambientes (URLs de servicios, flags, límites) se inyecta externamente al artefacto (variables de entorno, un servicio de configuración) — nunca hardcodeada ni compilada dentro del artefacto mismo.
* Un artefacto que necesita reconstruirse para cambiar de ambiente ya viola la Regla 3, aunque el cambio "solo sea de configuración".

---

## 11. Migraciones de Base de Datos en el Pipeline

* Toda migración (Regla 14 de la guía de bases de datos) se ejecuta como parte del pipeline de forma automatizada y versionada — nunca a mano contra la base de datos de producción, ni siquiera "solo esta vez".
* La ejecución de la migración y el despliegue del código que la usa son pasos **separados y ordenados explícitamente** en el pipeline (ver Regla 12) — no asumas que ambos ocurren atómicamente juntos, porque en un despliegue real casi nunca es así.
* Una migración fallida detiene el pipeline antes de desplegar el código nuevo que depende de ella — desplegar código que asume un schema que la migración no llegó a aplicar es un estado inconsistente evitable.

---

## 12. Orden de Despliegue: Schema Antes que Código, Código Tolerante al Schema Anterior

* Durante un despliegue rolling/canary (Regla 13), versiones vieja y nueva del código conviven simultáneamente durante una ventana de tiempo — el schema de base de datos, en ese momento, debe ser válido para **ambas** versiones a la vez.
* Patrón *expand/contract*: primero se agrega lo nuevo sin quitar lo viejo (expand — ej. una columna nueva, nullable), se despliega el código nuevo que ya sabe usarla, y solo después de que todas las instancias corren la versión nueva se elimina lo viejo (contract — ej. la columna anterior).

```text
1. Migración: agregar columna "email_normalizado" (nullable, no rompe código viejo)
2. Deploy: código nuevo escribe y lee "email_normalizado"
3. (todas las instancias corriendo la versión nueva)
4. Migración: eliminar columna "email" antigua
```

* Saltarse este orden (eliminar una columna que el código viejo, aún corriendo durante el rolling deployment, todavía necesita) produce errores intermitentes difíciles de reproducir fuera del despliegue mismo.

---

## 13. Estrategias de Despliegue: Rolling, Blue-Green, Canary

| Estrategia | Cómo funciona | Cuándo conviene |
|---|---|---|
| **Rolling** | Reemplaza instancias viejas por nuevas de forma gradual | Caso general, buen balance costo/riesgo |
| **Blue-green** | Despliega la versión nueva completa en paralelo ("green"), y redirige todo el tráfico de una vez desde la vieja ("blue") | Cuando se necesita rollback instantáneo (volver a apuntar el tráfico a "blue") |
| **Canary** | Envía la versión nueva a un porcentaje pequeño de tráfico real, y lo incrementa gradualmente si las métricas (Regla 22) se mantienen sanas | Cambios de alto riesgo, donde se quiere limitar el radio de impacto de un problema no detectado en staging |

* Elegí la estrategia según el riesgo real del cambio, no por defecto siempre la misma — un cambio de alto riesgo en un sistema crítico se beneficia de canary aunque el resto de los despliegues use rolling simple.
* Todas comparten el mismo requisito de fondo: el sistema debe tolerar, durante la transición, versiones distintas coexistiendo (Regla 12).

---

## 14. Feature Flags: Desacoplar Despliegue de Release

* Desplegar código nuevo a producción y **habilitarlo** para los usuarios son eventos distintos — un feature flag permite desplegar código inactivo, verificarlo en producción real de forma segura, y activarlo (para todos, para un subconjunto, gradualmente) sin necesidad de un despliegue nuevo.
* Esto reduce el riesgo de un release: si algo sale mal, se apaga el flag (instantáneo) en vez de hacer un rollback completo del despliegue (Regla 15).
* Un flag es temporal por diseño — una vez que la feature está estable y activa para todos, el flag y el código de la rama vieja se eliminan; un flag que vive indefinidamente en el código es una rama condicional permanente que nadie decidió mantener a propósito.

---

## 15. Rollback: Siempre Posible, y Rápido

* Todo despliegue debe poder revertirse — si un problema aparece después de desplegar, volver a la versión anterior conocida-buena debe ser una operación rápida y bien ensayada, no un procedimiento improvisado bajo presión.
* El rollback de código y el de la base de datos (Regla 14 de bases de datos: migraciones reversibles) son problemas relacionados pero distintos — un rollback de código a una versión anterior, contra un schema que ya avanzó (Regla 12), puede no funcionar si el código viejo no tolera el schema nuevo. Diseñar el orden expand/contract es lo que hace posible el rollback de código sin depender de revertir también la migración.
* Practicá el rollback (al menos en staging, idealmente con simulacros periódicos en producción) — un procedimiento de rollback nunca ejecutado es, en la práctica, un procedimiento que no se sabe si funciona.

---

## 16. Health Checks y Gates de Disponibilidad Durante el Despliegue

* El orquestador de despliegue usa el readiness check (Regla 16 de la guía de logging) de cada instancia nueva antes de enviarle tráfico real — una instancia que arrancó pero todavía no está lista para servir (cache tibia, conexiones aún no establecidas) no debe recibir tráfico solo porque el proceso ya inició.
* Un despliegue que no espera confirmación de salud de las instancias nuevas antes de continuar (o de retirar las viejas) puede degradar el servicio silenciosamente durante la transición.

---

## 17. Zero-Downtime Deployments

* Un despliegue no debería requerir una ventana de mantenimiento con el servicio caído, salvo un cambio verdaderamente incompatible que no admite otra estrategia (y aun así, documentado y comunicado explícitamente como excepción).
* Esto es consecuencia directa de combinar las reglas anteriores: build reproducible (Regla 2), orden correcto de migración (Regla 12), estrategia de despliegue gradual (Regla 13) y health checks (Regla 16) — zero-downtime no es una herramienta que se activa, es el resultado de diseñar correctamente todo lo anterior.

---

## 18. Idempotencia del Pipeline y del Despliegue

* Mismo principio que la Regla 4 de la guía de APIs REST (seguridad e idempotencia) aplicado al propio proceso de entrega: re-ejecutar un paso del pipeline que fue interrumpido a mitad de camino (por una caída de red, un timeout del runner) no debe producir un estado inconsistente ni efectos duplicados.
* Un despliegue que se reintenta tras una falla parcial debe converger al mismo estado final que si hubiera corrido una sola vez de punta a punta — mismo criterio que la Regla 25 de la guía de manejo de errores exige para operaciones externas en general.

---

## 19. Paridad Entre Ambientes

* Staging (o el ambiente de verificación previo a producción que se use) se mantiene lo más parecido posible a producción en configuración, topología e infraestructura — un ambiente de staging que corre en una infraestructura fundamentalmente distinta detecta solo una fracción de los problemas reales.
* Las diferencias inevitables (volumen de datos, escala, credenciales de terceros) se documentan explícitamente, para que el equipo sepa qué clase de problemas staging **no puede** detectar por diseño, y no genere una falsa sensación de seguridad.

---

## 20. Aprobaciones Manuales: Cuándo Tienen Sentido

* Un gate de aprobación manual antes de un paso irreversible o de alto impacto (ej. desplegar a producción un cambio de alto riesgo, o promover una migración destructiva) tiene sentido cuando existe una decisión real que solo una persona con contexto puede tomar.
* Una aprobación manual que se aprueba automáticamente, sin revisión real ("click reflejo" para no bloquear el pipeline) no es un control — es teatro de seguridad que da una falsa sensación de gobernanza sin aportarla. Si nadie revisa realmente antes de aprobar, o el gate es correcto (y hay que resolver por qué se lo ignora) o no debería existir.
* Preferí automatizar el gate (Regla 6, Regla 7, Regla 22) sobre depender de juicio humano cada vez que la condición de aprobación pueda expresarse como una regla verificable.

---

## 21. Visibilidad del Estado del Pipeline y del Despliegue

* El estado de cada etapa del pipeline (en curso, exitosa, fallida) y qué versión está corriendo en cada ambiente debe ser visible para todo el equipo sin necesidad de preguntar — un despliegue es un evento del sistema, no información privada de quien lo ejecutó.
* Las notificaciones de fallo del pipeline llegan a quien puede actuar sobre ellas de inmediato (mismo criterio de accionabilidad que la Regla 18 de la guía de logging), no solo a un canal que nadie monitorea activamente.

---

## 22. Observabilidad del Despliegue Mismo

* Cada despliegue genera un marcador (*deploy marker*) visible en los dashboards y sistemas de métricas — cuando aparece una anomalía después de un despliegue, la primera pregunta ("¿esto empezó con el último deploy?") debe poder responderse mirando el gráfico, sin tener que cruzar manualmente el timestamp del despliegue con el de la métrica.
* Durante un despliegue canary o gradual (Regla 13), las métricas RED (Regla 11 de la guía de logging) de la versión nueva se comparan activamente contra la versión vieja — un aumento de errores o latencia en el canario es la señal para detener el rollout automáticamente, no solo para investigarlo después.

---

## 23. Infraestructura Como Código

* La infraestructura (servidores, redes, bases de datos, colas, configuración de la nube) se define en código versionado, no se configura manualmente click a click en una consola — mismo principio que la Regla 4 aplicado a la infraestructura subyacente, no solo al pipeline.
* Un cambio de infraestructura pasa por el mismo proceso de revisión que un cambio de código de aplicación — un cambio manual "rápido" en la consola de un proveedor, sin registrar, es indistinguible de un despliegue no autorizado cuando alguien intenta reconstruir el entorno más adelante.

---

## 24. Inmutabilidad de la Infraestructura

* Preferí reemplazar instancias completas ante un cambio (una imagen/contenedor nuevo) sobre parchear en caliente una instancia existente (`ssh` y modificar a mano) — una instancia parcheada manualmente diverge silenciosamente de lo que el código de infraestructura (Regla 23) declara, y esa divergencia no es reproducible ni auditable.
* Esto es la misma idea de determinismo de la Regla 2, aplicada a la infraestructura en vez de al artefacto de aplicación: el mismo código de infraestructura debe producir siempre el mismo entorno resultante.

---

## 25. Seguridad de la Cadena de Suministro

* Fijá versiones exactas de dependencias directas y transitivas (Regla 2), y verificá su integridad (checksums, firmas) antes de incorporarlas al build — una dependencia comprometida en su origen es un vector de ataque que ningún test de la aplicación detecta.
* Considerá generar un SBOM (*Software Bill of Materials*) por artefacto — un inventario de qué dependencias exactas, con qué versión, componen ese build — para poder responder rápidamente ante una vulnerabilidad nueva reportada en una dependencia ("¿algún artefacto en producción la usa?").
* Firmá los artefactos publicados y verificá esa firma antes de desplegar, cuando el riesgo del sistema lo justifique — esto garantiza que lo que se despliega es exactamente lo que el pipeline construyó, sin alteración en el camino.

---

## 26. Velocidad del Pipeline y Feedback Loop

* Mismo principio que la Regla 28 de la guía de testing, aplicado al pipeline completo: un pipeline lento retrasa el feedback sobre si un cambio es seguro de mergear, y entrena al equipo a acumular cambios grandes en vez de integrar seguido — lo opuesto al propósito de la integración continua.
* Paralelizá etapas independientes (Regla 5), cacheá dependencias entre builds, y reservá las etapas más lentas (E2E completos, escaneos exhaustivos) para el momento del flujo donde realmente aportan (antes de producción), no en cada commit individual si eso vuelve el ciclo de desarrollo local inviable.

---

## 27. El Sistema Debe Ser Seguro de Desplegar en Cualquier Momento

* Un sistema bien diseñado (con las prácticas anteriores: rollback confiable, feature flags, zero-downtime, observabilidad del despliegue) debería poder desplegarse en cualquier día y horario, sin depender de que "no sea viernes" o "no sea antes de un feriado" para sentirse seguro.
* Si el equipo evita deployar en ciertos momentos por miedo, ese miedo es una señal real de que falta alguna de las prácticas anteriores (probablemente rollback rápido o buena observabilidad post-deploy) — la solución es resolver esa carencia, no instaurar una regla social que la esconde.

---

## 28. Runbooks y Capacidad de Recuperación ante Desastres

* Todo procedimiento crítico y de bajo uso (rollback de emergencia, restauración desde backup, failover a una región/entorno secundario) está documentado en un runbook accesible y actualizado — no solo en la memoria de quien lo ejecutó la última vez.
* Los backups (de base de datos, de configuración crítica) se restauran de prueba periódicamente — un backup nunca restaurado no es, en la práctica, un backup confiable; es solo un archivo que se espera que funcione.
* Definí explícitamente, para los sistemas críticos, un RTO (*Recovery Time Objective*, cuánto tiempo de caída se tolera) y un RPO (*Recovery Point Objective*, cuántos datos recientes se puede permitir perder) — sin esto, "recuperarse rápido" es una aspiración vaga, no un objetivo medible ni diseñado.

---

## 29. El Proceso de Despliegue Debe Ser Predecible

* Un desarrollador que entiende cómo se despliega un servicio debería poder inferir razonablemente cómo se despliega cualquier otro del mismo sistema — misma estructura de pipeline, mismo criterio de gates, misma estrategia de despliegue por defecto.
* Minimizá excepciones arbitrarias entre servicios o equipos — mismo costo de inconsistencia señalado en las guías anteriores (Regla 30 de testing, Regla 28 de logging), aplicado ahora al proceso de entrega: cada excepción no documentada obliga a reaprender "cómo se despliega esto en particular" en el peor momento posible, un incidente en curso.

---

## 30. Checklist Previo a Habilitar un Pipeline/Despliegue Nuevo

1. ¿El artefacto se construye una sola vez y se promueve igual entre ambientes, sin reconstruirse?
2. ¿El build es reproducible — dependencias fijadas, sin resolución ambigua entre ejecuciones?
3. ¿Los tests, el análisis estático y el escaneo de seguridad son gates que detienen el pipeline, no pasos informativos?
4. ¿Ningún secreto queda expuesto en logs del pipeline o hardcodeado en su definición?
5. ¿La configuración específica de cada ambiente está separada del artefacto?
6. ¿Las migraciones de base de datos siguen el orden expand/contract, compatible con el código viejo durante la transición?
7. ¿Existe un procedimiento de rollback probado, no solo teórico?
8. ¿El despliegue espera confirmación de readiness antes de enviar tráfico a instancias nuevas?
9. ¿Un despliegue canary/gradual compara métricas contra la versión anterior antes de continuar el rollout?
10. ¿Cada despliegue genera un marcador visible en los dashboards de observabilidad?
11. ¿Una aprobación manual en el flujo corresponde a una decisión real, o es un paso que se aprueba sin revisión?
12. ¿La infraestructura involucrada está definida como código, sin configuración manual no registrada?

---

## Principio Final

Un buen proceso de CI/CD no es el que despliega más rápido a cualquier costo — es el que hace que desplegar sea un evento **aburrido, reversible y confiable**, tan rutinario que nadie le tiene miedo.

```text
Build reproducible + Gates automáticos + Despliegue gradual + Rollback probado + Observabilidad del cambio
```

### Regla de Oro

> **Si el equipo le tiene miedo a desplegar, el problema no es el momento elegido para hacerlo — es que el proceso todavía no genera la confianza que debería.**

El despliegue debe ser **reproducible, reversible, observable y predecible** — no simplemente "el script que corre alguien cuando hace falta subir algo nuevo".
