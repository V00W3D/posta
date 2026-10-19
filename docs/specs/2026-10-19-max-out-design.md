# Max-out integral de Posta — diseño maestro

**Fecha:** 2026-10-19  
**Estado:** aprobado por el autor  
**Alcance:** repositorio completo de Posta. No incluye contratar, configurar ni operar servicios externos de despliegue.

## Objetivo

Elevar Posta al máximo nivel razonable para su defensa como TFI y para un uso real: producto coherente, seguro, accesible, rápido, mantenible, probado y documentado. Se prioriza evidencia reproducible sobre cambios cosméticos o funcionalidades sin necesidad demostrable.

## Principios

- Toda mejora debe tener una necesidad, un criterio de aceptación y una evidencia (prueba, medición, revisión visual o documento).
- El código, contrato, interfaz, pruebas y documentación son una única entrega; no se cierra una mejora si divergen.
- Primero se corrige riesgo o bloqueo de defensa; después se mejora valor de uso; por último se simplifica deuda sin beneficio observable.
- No se incorporan cuentas, servicios pagos ni dependencias nuevas sin decisión explícita del autor.
- Los cambios visuales se validan en la aplicación real, en móvil y escritorio, con estados de carga, vacío, error y sin sesión cuando apliquen.
- Toda conclusión de rendimiento compara una medición de línea base contra una medición posterior; no se optimiza por intuición.

## Enfoque elegido

Ejecución por capas transversales. Cada ola completa una porción de producto junto con su cobertura de pruebas, accesibilidad, documentación y evidencia de defensa. Esto evita tanto una carpeta desvinculada del sistema como refactors que postergan la experiencia demostrable.

## Olas de trabajo

### Ola 0 — Línea base y tablero de evidencia

Inventariar el estado actual y convertir la calidad en métricas repetibles. Incluye CI local, chequeo de tipos, lint, build, pruebas, análisis de dependencias, duplicación, tamaño de bundles, superficie de API, migraciones/drift, auditoría de secretos y revisión estructurada de seguridad, rendimiento, accesibilidad y UX. El resultado es un tablero versionado con resultado, fecha, comando y umbral por métrica.

**Salida:** línea base verificable y backlog priorizado por impacto, riesgo, esfuerzo y dependencia.

### Ola 1 — Defensa TFI impecable

Garantizar que la carpeta, anexos, manual, arquitectura, modelo de datos, requisitos, casos de uso, riesgos, plan de pruebas, evidencias y guion de demo describan el software que existe. Auditar el PDF página por página, fijar un recorrido de demostración con cuentas y datos reproducibles, y establecer una matriz requisito → endpoint/interfaz → prueba → captura/evidencia.

**Salida:** material académico consistente, imprimible, defendible y reproducible.

### Ola 2 — Confianza y seguridad

Auditar y fortalecer autenticación, sesión, autorización, visibilidad, moderación, recuperación de cuenta, limitación de tasa, errores, CSRF/CORS/cookies, archivos y medios, datos personales, exportación y borrado, logs y dependencias. Se agregan casos negativos y pruebas de regresión para cada regla crítica.

**Salida:** amenazas relevantes mitigadas o documentadas con una decisión explícita; políticas comprobables.

### Ola 3 — Flujos de producto completos

Revisar y mejorar los recorridos de visitante, persona registrada y administración: acceso, verificación, recuperación, feed, búsqueda, publicar/editar/resolver, detalle, mensajes, reacciones, guardados, grupos, perfiles, notificaciones, reportes y administración. Cada pantalla declara dueño, acción primaria, permisos y estados cargando/vacío/error.

**Salida:** flujos críticos completos y navegables sin callejones sin salida.

### Ola 4 — Excelencia de ingeniería

Reducir deuda que afecte seguridad, cambio seguro o desempeño: modularidad, contratos, esquema y migraciones, consultas, concurrencia, eventos, idempotencia, telemetría, jobs, errores, pruebas unitarias/integración/E2E y documentación de operaciones. Se optimizan solamente los cuellos medidos.

**Salida:** arquitectura más simple de extender y fallas detectables antes de llegar a una demo o producción.

### Ola 5 — Experiencia, diseño y accesibilidad

Hacer que la aplicación funcione bien en móvil, teclado, lector de pantalla y conexiones lentas; revisar jerarquía, contraste, foco, targets táctiles, feedback, formularios, textos rioplatenses y consistencia del sistema de diseño. Se respetan las reglas visuales y de producto ya definidas en `tasks.md`.

**Salida:** experiencia sobria, coherente e inclusiva, comprobada visual y funcionalmente.

### Ola 6 — Cierre de excelencia

Ejecutar regresión total, revisión visual final, auditoría de seguridad, comparación de métricas contra la línea base, actualización integral de README/carpeta/anexos y una lista explícita de límites que siguen fuera de alcance. Dejar scripts y guías para repetir la verificación desde una clonación limpia.

**Salida:** paquete final verificable, demostrable y mantenible.

## Métricas y puertas de calidad

La Ola 0 define los valores iniciales y umbrales realistas. Como mínimo se registran:

| Área | Indicador | Evidencia |
| --- | --- | --- |
| Correctitud | CI, tipos, lint, build y suites verdes | comandos reproducibles y salida archivada |
| Pruebas | recorridos críticos automatizados y casos negativos de seguridad | tests citados por requisito |
| Seguridad | secretos ausentes, dependencias auditadas, reglas de acceso cubiertas | escáner + pruebas de autorización |
| Rendimiento | tamaño de bundle, tiempo de build y consultas/rutas críticas | medición antes/después |
| Accesibilidad | navegación por teclado, foco, labels, contraste y estados anunciados | revisión manual + automatizable cuando corresponda |
| UX | cada vista con carga, vacío, error y permisos correctos | barrido visual en app real |
| TFI | trazabilidad completa y PDF conforme | matriz de evidencia + auditoría de PDF |
| Documentación | README, API, manual y carpeta alineados con código | chequeos y revisión cruzada |

Una mejora se considera cerrada solo con evidencia. Si una métrica no puede ejecutarse por falta de infraestructura, se documenta como no verificada, sin simular un resultado.

## Dependencias y límites

- No se toca infraestructura externa, dominios, correo/SMS real ni observabilidad SaaS salvo instrucción posterior.
- Las decisiones que cambien datos persistidos, contratos públicos o permisos siguen una migración y revisión de compatibilidad.
- Una funcionalidad prevista pero inexistente (voz, visión, Tauri o privacidad futura) se trata como iniciativa independiente: no se presenta como ya disponible.
- El backlog se reprioriza al aparecer una vulnerabilidad, un fallo de regresión o una contradicción entre software y documentación.

## Verificación final

El cierre requiere: instalación limpia posible; CI local verde; migraciones y control de drift; pruebas backend y frontend; recorridos E2E críticos; barrido visual; PDF revisado; documentación sincronizada; comparación de métricas; y lista final de límites honestos.
