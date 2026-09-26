# Reglas para el Diseño de Tests Automatizados

Guía de estilo e ingeniería para diseñar suites de tests **confiables, rápidas, mantenibles y que realmente detecten regresiones** — no solo que "pasen".

Este documento complementa a las guías anteriores: la Regla 18 de [arquitectura de código](./reglas-arquitectura-codigo.md) ("si es difícil de testear, la arquitectura está mal"), la Regla 23 de [manejo de errores](./reglas-manejo-de-errores.md) (testing del camino de error), la Regla 9 de [APIs REST](./reglas-api-rest.md) y la Regla 24 de [WebSockets](./reglas-websockets.md) (contratos explícitos, que los tests verifican), y las reglas de transacciones y migraciones de la guía de [bases de datos](./reglas-bases-de-datos.md). Acá se trata el testing como disciplina propia, independiente del dominio que se esté probando.

Es agnóstica al lenguaje y al framework: los ejemplos usan pseudocódigo, no sintaxis de ningún framework concreto (Jest, JUnit, pytest, RSpec, xUnit, etc.) — los principios aplican independientemente de la herramienta.

Estas reglas son restricciones de diseño. Si una implementación necesita romper una regla, debe existir una razón técnica concreta y documentada.

---

## Índice

1. [El propósito de un test es detectar regresiones, no subir un número](#1-el-propósito-de-un-test-es-detectar-regresiones-no-subir-un-número)
2. [La pirámide de testing](#2-la-pirámide-de-testing)
3. [Tests unitarios: unidad de comportamiento, no de archivo](#3-tests-unitarios-unidad-de-comportamiento-no-de-archivo)
4. [Tests de integración: qué límite cruzan](#4-tests-de-integración-qué-límite-cruzan)
5. [Tests end-to-end: usar con moderación](#5-tests-end-to-end-usar-con-moderación)
6. [Test doubles: dummy, stub, fake, spy, mock](#6-test-doubles-dummy-stub-fake-spy-mock)
7. [No mockees lo que no es tuyo](#7-no-mockees-lo-que-no-es-tuyo)
8. [Preferí fakes reales sobre mocks para tus propias dependencias](#8-preferí-fakes-reales-sobre-mocks-para-tus-propias-dependencias)
9. [Arrange-Act-Assert como estructura obligatoria](#9-arrange-act-assert-como-estructura-obligatoria)
10. [Un test verifica un comportamiento](#10-un-test-verifica-un-comportamiento)
11. [Nombres que describen comportamiento, no implementación](#11-nombres-que-describen-comportamiento-no-implementación)
12. [Testeá comportamiento observable, no implementación](#12-testeá-comportamiento-observable-no-implementación)
13. [Independencia total entre tests](#13-independencia-total-entre-tests)
14. [Determinismo: cero tolerancia a la flakiness](#14-determinismo-cero-tolerancia-a-la-flakiness)
15. [Datos de test: builders sobre fixtures compartidos gigantes](#15-datos-de-test-builders-sobre-fixtures-compartidos-gigantes)
16. [Setup y teardown: aislamiento real de estado](#16-setup-y-teardown-aislamiento-real-de-estado)
17. [El camino de error se testea con el mismo rigor que el camino feliz](#17-el-camino-de-error-se-testea-con-el-mismo-rigor-que-el-camino-feliz)
18. [Testing de concurrencia y condiciones de carrera](#18-testing-de-concurrencia-y-condiciones-de-carrera)
19. [Testing de contratos HTTP y WebSocket](#19-testing-de-contratos-http-y-websocket)
20. [Testing de autenticación y autorización](#20-testing-de-autenticación-y-autorización)
21. [Testing de esquemas de datos y migraciones](#21-testing-de-esquemas-de-datos-y-migraciones)
22. [Cobertura de código: métrica de diagnóstico, no objetivo](#22-cobertura-de-código-métrica-de-diagnóstico-no-objetivo)
23. [Mutation testing: medir la calidad de los tests](#23-mutation-testing-medir-la-calidad-de-los-tests)
24. [Snapshot testing: cuándo ayuda y cuándo esconde regresiones](#24-snapshot-testing-cuándo-ayuda-y-cuándo-esconde-regresiones)
25. [Contract testing entre servicios](#25-contract-testing-entre-servicios)
26. [TDD como herramienta, no como dogma](#26-tdd-como-herramienta-no-como-dogma)
27. [Tests como documentación viva del contrato](#27-tests-como-documentación-viva-del-contrato)
28. [Velocidad de la suite y feedback loop](#28-velocidad-de-la-suite-y-feedback-loop)
29. [La suite es un gate obligatorio en CI, no un opcional](#29-la-suite-es-un-gate-obligatorio-en-ci-no-un-opcional)
30. [El testing debe ser predecible](#30-el-testing-debe-ser-predecible)
31. [Checklist previo a mergear tests nuevos](#31-checklist-previo-a-mergear-tests-nuevos)

---

## 1. El Propósito de un Test es Detectar Regresiones, no Subir un Número

* Un test existe para responder una pregunta concreta: **¿este cambio rompió algo que antes funcionaba, o algo que debería funcionar?**
* Un test que nunca falla ante un bug real (porque no verifica nada específico, o porque está acoplado a la implementación y se "arregla" con el mismo cambio que introduce el bug) no aporta valor, aunque aparezca en verde y suba el porcentaje de cobertura.
* Escribir tests para satisfacer una métrica (cobertura, cantidad de tests) en vez de para capturar comportamiento es la causa más común de suites grandes que no protegen nada.

---

## 2. La Pirámide de Testing

No todos los niveles de test cumplen el mismo propósito, y tratarlos igual (o invertir la proporción) es ineficiente y frágil.

```text
        /\
       /  \      E2E — pocos, lentos, cubren flujos críticos de punta a punta
      /----\
     /      \    Integración — moderados, verifican colaboración entre componentes reales
    /--------\
   /          \  Unitarios — muchos, rápidos, verifican lógica aislada
  /____________\
```

| Nivel | Cantidad relativa | Velocidad | Qué falla cuando falla |
|---|---|---|---|
| Unitario | Mayoría de la suite | Milisegundos | Una función/módulo específico tiene un bug de lógica |
| Integración | Cantidad moderada | Segundos | Dos o más componentes reales no colaboran como se espera |
| End-to-end | Un puñado | Minutos | Un flujo de negocio completo, visto desde afuera, se rompió |

* Invertir la pirámide (muchos E2E, pocos unitarios) produce una suite lenta, frágil ante cambios de UI/infraestructura irrelevantes al bug real, y con feedback tardío.
* La proporción exacta depende del dominio, pero la dirección siempre es la misma: **la base es ancha y barata, la punta es angosta y cara.**

---

## 3. Tests Unitarios: Unidad de Comportamiento, no de Archivo

* Una "unidad" es un **comportamiento observable** del sistema, no necesariamente una función, clase o archivo individual — testear cada función privada por separado acopla la suite a la estructura interna (ver [Regla 12](#12-testeá-comportamiento-observable-no-implementación)).
* Un test unitario corre en memoria, sin red, sin filesystem real, sin base de datos real, y sin reloj real no controlado — cualquiera de esas dependencias convierte al test en otra cosa (integración, ver [Regla 4](#4-tests-de-integración-qué-límite-cruzan)).
* La unidad correcta a testear suele ser el módulo con su límite público (ver Regla 5 de la guía de arquitectura), no cada función interna que ese módulo usa para implementarse.

---

## 4. Tests de Integración: Qué Límite Cruzan

* Un test de integración verifica que **dos o más componentes reales colaboran correctamente** — por ejemplo, el módulo de dominio contra una base de datos real (o un contenedor efímero de la misma), o un cliente HTTP contra un servidor real levantado en el test.
* El punto de un test de integración es exactamente el límite que un test unitario, por diseño, no puede cubrir: serialización real, queries reales, configuración real de la capa de infraestructura.
* No dupliques en integración lo que ya está cubierto en unitario — un test de integración que vuelve a verificar cada rama de la lógica de negocio (ya cubierta con mocks/fakes en unitario) es lento y redundante; su rol es verificar la **colaboración**, no re-verificar la lógica.

---

## 5. Tests End-to-End: Usar con Moderación

* Un test E2E ejercita el sistema completo como lo haría un usuario o cliente real, sin reemplazar ningún componente — es la única capa que detecta problemas de integración total (configuración, despliegue, orden de arranque de servicios).
* Es también la capa más lenta, más frágil (falla por motivos ajenos al bug: timing, entorno, datos de prueba compartidos) y más cara de mantener — reservala para los **flujos críticos de negocio**, no para cada variante de cada caso de uso.
* Si un caso límite necesita un test E2E para sentirse cubierto, es señal de que la lógica correspondiente no está suficientemente aislada como para testearse a nivel unitario (ver Regla 18 de la guía de arquitectura).

---

## 6. Test Doubles: Dummy, Stub, Fake, Spy, Mock

No son sinónimos — cada uno responde a una necesidad distinta, y usar el equivocado genera tests que verifican lo que no importa o esconden lo que sí.

| Tipo | Qué hace | Para qué sirve |
|---|---|---|
| **Dummy** | No hace nada, solo llena un parámetro requerido | Cuando el valor es irrelevante para el test pero el tipo lo exige |
| **Stub** | Devuelve respuestas predefinidas a las llamadas | Cuando necesitás controlar qué "responde" una dependencia |
| **Fake** | Implementación real y funcional, pero simplificada (ej. base de datos en memoria) | Cuando querés comportamiento real sin el costo/infraestructura de la dependencia real |
| **Spy** | Registra cómo fue invocado, delegando o no a una implementación real | Cuando necesitás verificar que algo fue llamado, además de su resultado |
| **Mock** | Pre-programado con expectativas explícitas sobre cómo debe ser invocado; falla el test si no se cumplen | Cuando el **contrato de interacción** en sí (qué se llamó, con qué, cuántas veces) es lo que se quiere verificar |

* Elegí el tipo según qué estás verificando: resultado final → stub/fake; interacción en sí → spy/mock.
* Abusar de mocks para todo (incluso cuando lo que importa es el resultado, no la interacción) produce tests acoplados a la implementación (ver [Regla 12](#12-testeá-comportamiento-observable-no-implementación)).

---

## 7. No Mockees lo que no es Tuyo

* Mockear una librería o SDK de terceros directamente en cada test asume, implícitamente, que conocés perfectamente su comportamiento real — cualquier discrepancia entre el mock y el comportamiento real de la librería es un bug que ningún test detecta.
* En su lugar, envolvé la dependencia externa detrás de una interfaz propia (un *port*, en términos de la guía de arquitectura — ver su Regla 5) y mockeá **esa interfaz**, no la librería. El envoltorio en sí se cubre con un test de integración liviano contra la dependencia real.

```text
❌ mockear directamente el SDK del proveedor de pagos en 40 tests distintos
✅ definir PaymentGateway (interfaz propia) + un test de integración
   que verifica que el adaptador concreto cumple el contrato
```

---

## 8. Preferí Fakes Reales sobre Mocks para tus Propias Dependencias

* Para dependencias internas propias (un repositorio, un bus de eventos interno), un **fake** con comportamiento real simplificado (ej. un repositorio en memoria que realmente guarda y devuelve datos) suele producir tests más resistentes al refactor que una secuencia larga de mocks con expectativas rígidas sobre cada llamada.
* Un mock verifica *cómo* se llamó algo; un fake permite verificar *qué resultado produjo* — lo segundo sobrevive refactors internos que no cambian el comportamiento observable, lo primero se rompe con cada uno.
* Esto no elimina el uso de mocks — siguen siendo la herramienta correcta cuando el contrato de interacción es, precisamente, lo que hay que garantizar (ej. "se debe notificar al servicio de auditoría exactamente una vez").

---

## 9. Arrange-Act-Assert como Estructura Obligatoria

Todo test sigue tres fases claramente separadas, sin importar el framework:

```text
// Arrange — preparar el estado y las dependencias necesarias
producto = crearProducto(stock: 5)

// Act — ejecutar la acción bajo prueba, una sola vez
resultado = reservarStock(producto, cantidad: 3)

// Assert — verificar el resultado esperado
assert resultado.exitoso == true
assert producto.stock == 2
```

* Mezclar fases (asserts intercalados con más "arrange", múltiples "acts" encadenados) dificulta ver de un vistazo qué se está probando y por qué falló.
* Si el "Arrange" de un test se vuelve enorme, es señal de que la unidad bajo prueba tiene demasiadas dependencias (acoplamiento — ver Regla 4 de la guía de arquitectura), no de que el test necesita más helpers.

---

## 10. Un Test Verifica un Comportamiento

* Un test que falla debería señalar, sin ambigüedad, **qué comportamiento específico se rompió** — un test con múltiples asserts no relacionados entre sí obliga a leer el cuerpo completo para entender qué falló realmente.
* Esto no significa "un assert por test" literalmente — varios asserts que verifican distintas facetas del **mismo** resultado (ej. verificar varios campos del mismo objeto devuelto) son aceptables. Lo que se evita es probar comportamientos independientes en el mismo test.

```text
❌ test "reservar stock" que también verifica el envío de un email de confirmación
   y el registro en el log de auditoría, todo en el mismo test

✅ tres tests separados: reserva de stock, envío de notificación, registro de auditoría
```

---

## 11. Nombres que Describen Comportamiento, no Implementación

* El nombre de un test debe permitir entender qué falló **sin abrir el archivo**, leyendo solo el reporte de ejecución.
* Formato recomendado: `debería <resultado esperado> cuando <condición>` (o la convención equivalente del framework, como `describe`/`it` anidados).

```text
❌ test_reserveStock
❌ test_case_1

✅ debería_rechazar_la_reserva_cuando_el_stock_es_insuficiente
✅ debería_reducir_el_stock_disponible_al_reservar_exitosamente
```

* Si hace falta un comentario dentro del test para explicar qué se está probando, el nombre está mal elegido.

---

## 12. Testeá Comportamiento Observable, no Implementación

* Un test verifica **qué produce** una unidad ante una entrada dada (resultado, efecto observable, error), no **cómo** lo produce internamente (qué función privada llamó, en qué orden, con qué variable intermedia).
* Un test acoplado a la implementación se rompe con cualquier refactor que no cambia el comportamiento — esto entrena al equipo a desconfiar de la suite ("los tests siempre se rompen, hay que tocarlos igual") en vez de confiar en ella.

```text
❌ verificar que internamente se llamó a "calcularDescuento" antes que "aplicarImpuesto"
✅ verificar que el precio final devuelto es el correcto dado el precio base, descuento e impuesto
```

* Esta regla es el motivo detrás de preferir fakes sobre mocks para dependencias propias (Regla 8): un mock, por naturaleza, verifica interacción (implementación); un fake permite verificar resultado (comportamiento).

---

## 13. Independencia Total entre Tests

* Ningún test debe depender del resultado, del orden de ejecución, o del estado dejado por otro test — una suite donde los tests deben correr en un orden específico para pasar ya está rota, aunque hoy "funcione".
* Cada test crea su propio estado inicial y no asume nada dejado por un test anterior (ver [Regla 16](#16-setup-y-teardown-aislamiento-real-de-estado)).
* Esto habilita, como consecuencia directa, correr tests en paralelo y correr un subconjunto de la suite de forma aislada sin resultados falsos.

---

## 14. Determinismo: Cero Tolerancia a la Flakiness

Un test *flaky* (pasa a veces, falla otras, sin cambios en el código) es peor que no tener el test — entrena al equipo a re-ejecutar en vez de investigar, y eventualmente un fallo real se ignora como "flakiness conocida".

Causas más comunes y cómo eliminarlas:

| Causa | Solución |
|---|---|
| Dependencia del reloj real (`ahora()`, `sleep`) | Inyectar un reloj controlable; nunca dormir esperando que algo "ya debería haber pasado" |
| Orden de ejecución asumido entre tests asíncronos/paralelos | Sincronización explícita (esperar la condición, no un tiempo fijo) |
| Dependencia de red real o servicio externo real | Fake/stub local (Regla 6), o test de integración marcado y aislado como tal |
| Estado compartido entre tests (archivo, base de datos, variable global) | Aislamiento real de estado (Regla 16) |
| Condiciones de carrera no controladas en el código bajo prueba | El bug es real — arreglar la concurrencia, no el test (ver [Regla 18](#18-testing-de-concurrencia-y-condiciones-de-carrera)) |

* Un test flaky se soluciona o se elimina — nunca se ignora silenciosamente, y nunca se resuelve reintentando la ejecución hasta que pase ("retry hasta verde" oculta el problema en vez de resolverlo).

---

## 15. Datos de Test: Builders sobre Fixtures Compartidos Gigantes

* Preferí un **builder**/factory que arme un objeto válido por defecto y permita sobrescribir solo los campos relevantes al test — sobre un fixture JSON/objeto gigante compartido entre decenas de tests.

```text
usuario = construirUsuario()                          // válido por defecto
usuario = construirUsuario(edad: 15)                  // solo lo relevante al test
```

* Un fixture compartido gigante crea acoplamiento invisible: modificar un campo para un test nuevo rompe silenciosamente otros veinte tests que dependían (sin saberlo) del valor anterior.
* El builder documenta, en la llamada misma, cuál es el dato relevante para ese test específico — cualquiera que lo lea entiende qué importa sin tener que bucear en un fixture externo.

---

## 16. Setup y Teardown: Aislamiento Real de Estado

* Todo estado creado para un test (filas en base de datos, archivos, conexiones) se limpia después de ese test, sin depender de que "el siguiente test lo va a sobreescribir".
* Preferí transacciones que se revierten al final del test (para tests que tocan una base de datos real) sobre borrar manualmente cada tabla — es más rápido y no se olvida.
* El setup compartido (`beforeEach`/equivalente) solo contiene lo que **todos** los tests del bloque necesitan — mover ahí algo que solo un test usa oscurece qué necesita cada test individualmente.

---

## 17. El Camino de Error se Testea con el Mismo Rigor que el Camino Feliz

* Mismo principio que la Regla 23 de la guía de manejo de errores: un error no cubierto por tests es, en la práctica, comportamiento no especificado.
* Priorizá testear: cada tipo de error de dominio se produce en las condiciones correctas, con los datos correctos; los códigos de estado/cierre de conexión correctos ante cada error (ver Regla 5 de la API REST, Regla 16 de WebSockets); los límites (entrada vacía, máximo permitido, valores negativos, nulos) — no solo el camino feliz con datos "de manual".
* Un test que solo verifica "lanza un error" sin verificar **qué tipo** y **con qué datos**, no testea el contrato real de esa función.

```text
❌ assert que reservarStock(producto, 999) lanza un error

✅ resultado = reservarStock(producto, 999)
   assert resultado.error es InsufficientStockError
   assert resultado.error.disponible == 5
   assert resultado.error.solicitado == 999
```

---

## 18. Testing de Concurrencia y Condiciones de Carrera

* El código concurrente (locks, control de concurrencia optimista, colas, workers en paralelo) se testea explícitamente ejecutando el escenario de carrera, no confiando en que "en la práctica no va a pasar".
* Estrategia habitual: lanzar N operaciones concurrentes sobre el mismo recurso compartido y verificar la invariante final (ej. el stock nunca queda negativo, exactamente una de las operaciones concurrentes gana un conflicto de versión — ver Regla 15 de la guía de bases de datos).
* Un test de concurrencia que falla intermitentemente **no es flaky que se pueda ignorar** (contraste con la Regla 14) — es evidencia de una condición de carrera real en el código, y se investiga como tal.

---

## 19. Testing de Contratos HTTP y WebSocket

* Todo endpoint testea, como mínimo: el código de estado correcto por escenario (Regla 5 de la API REST), la forma exacta del cuerpo de respuesta en éxito y en error (Regla 6), y que los headers de control de concurrencia/caché declarados en el contrato se respeten (Reglas 12 y 13 de esa misma guía).
* Para WebSockets: el ciclo de vida completo de la conexión (Regla 4 de esa guía) — handshake, mensajes normales, cierre limpio y cierre por error — y que el envelope de mensaje (Regla 3) sea consistente en cada evento emitido.
* Un test de contrato que solo verifica `status == 200` sin verificar la forma del cuerpo deja pasar regresiones de contrato que rompen a todo cliente existente (ver Regla 8 de la API REST, compatibilidad).

---

## 20. Testing de Autenticación y Autorización

* Todo recurso protegido tiene, como mínimo, tests explícitos para: acceso sin autenticación (rechazado), acceso autenticado sin el permiso/scope requerido (rechazado — Regla 15 de la guía de auth), y acceso autenticado con el permiso correcto (aceptado).
* La autorización a nivel de **recurso** (Regla 14 de esa guía) se testea explícitamente: un usuario autenticado con permisos generales, pero sin relación con el recurso específico (ej. el pedido de otro usuario), debe ser rechazado — este es el caso que más comúnmente se olvida testear.
* Nunca se testea autorización confiando en el estado de la UI o el cliente — el test ejercita el backend directamente, igual que la Regla 17 de esa guía exige para la implementación real.

---

## 21. Testing de Esquemas de Datos y Migraciones

* Toda migración (Regla 14 de la guía de bases de datos) se testea aplicándola contra una base de datos real (o un contenedor efímero) — nunca se asume que "el SQL se ve bien" sin ejecutarlo.
* Los constraints del schema (Regla 11 de esa guía) se testean intentando violarlos deliberadamente y verificando que la base de datos los rechaza — un constraint sin un test que confirme que efectivamente rechaza el dato inválido puede estar mal escrito sin que nadie lo note.
* Cuando la migración es reversible, el rollback también se testea — una migración que "sube" pero cuyo `down` nunca se ejecutó puede fallar en producción exactamente cuando más se lo necesita.

---

## 22. Cobertura de Código: Métrica de Diagnóstico, no Objetivo

* La cobertura mide qué líneas **se ejecutaron** durante los tests, no si el comportamiento fue **verificado** — un test sin asserts relevantes puede dar 100% de cobertura y no detectar ningún bug.
* Usala para encontrar código sin ningún test (señal de riesgo real), no como número a maximizar por sí mismo — perseguir un umbral arbitrario (ej. "90% obligatorio") incentiva tests triviales que solo ejecutan líneas sin verificar su resultado.
* Un módulo con lógica de negocio crítica y baja cobertura es una alerta real; un getter trivial sin cobertura, no.

---

## 23. Mutation Testing: Medir la Calidad de los Tests

* El mutation testing introduce cambios deliberados y pequeños en el código (invertir una condición, cambiar un operador, alterar un límite) y verifica si **algún test falla** ante cada cambio — un mutante que sobrevive (ningún test lo detecta) señala una zona con cobertura aparente pero verificación real insuficiente.
* Es una herramienta más precisa que el porcentaje de cobertura (Regla 22) para responder la pregunta que realmente importa: *si este código tuviera un bug, ¿algún test lo detectaría?*
* No hace falta correrlo en cada build — es razonable reservarlo para módulos críticos o ejecutarlo periódicamente, dado su costo computacional.

---

## 24. Snapshot Testing: Cuándo Ayuda y Cuándo Esconde Regresiones

* Un snapshot test compara la salida actual contra una salida guardada previamente, y falla ante cualquier diferencia — es útil para detectar cambios no intencionales en salidas grandes y estructuradas (ej. una respuesta compleja, un documento renderizado).
* El riesgo central: cuando un snapshot falla, es habitual regenerarlo automáticamente sin revisar si el cambio era el esperado — esto convierte al test en un chequeo vacío que siempre "aprueba" el estado actual, sin importar cuál sea.
* Usalo para salidas donde un humano realmente revisa el diff antes de aceptar el nuevo snapshot, no como reemplazo de asserts específicos sobre el comportamiento que importa.

---

## 25. Contract Testing entre Servicios

* Cuando dos servicios se comunican (síncronamente vía HTTP o asíncronamente vía eventos), un contract test verifica que el **consumidor** y el **proveedor** siguen de acuerdo en la forma del contrato, sin necesidad de levantar ambos servicios juntos en cada test.
* El consumidor define sus expectativas explícitas sobre la respuesta/evento (qué campos necesita, en qué forma); el proveedor corre esas expectativas contra su propia implementación real, en su propia suite — cualquiera de los dos lados detecta una ruptura de contrato antes de llegar a producción.
* Esto reemplaza, para el caso de comunicación entre servicios propios, a un test E2E que levanta ambos sistemas — más rápido y con una falla más específica sobre qué contrato exacto se rompió.

---

## 26. TDD como Herramienta, no Como Dogma

* Test-Driven Development (escribir el test antes que la implementación) es una técnica útil para diseñar el contrato de una unidad antes de comprometerse con su implementación interna — no una obligación moral ni un indicador de calidad por sí sola.
* El valor real de TDD no es "escribir tests primero" como ritual, sino que obliga a pensar el comportamiento observable (Regla 12) antes que los detalles internos, lo cual suele producir interfaces más limpias.
* Exigir TDD estricto en código exploratorio, prototipos o spikes (donde el diseño final todavía no se conoce) suele ser contraproducente — en esos casos, tests después de estabilizar el diseño son igual de válidos.

---

## 27. Tests Como Documentación Viva del Contrato

* Igual que la Regla 22 de la guía de manejo de errores exige documentar qué errores puede producir una operación, la suite de tests de un módulo debería permitir a alguien nuevo entender **qué comportamiento se garantiza**, con solo leer los nombres y los asserts — sin leer la implementación.
* Esto es una consecuencia directa de las Reglas 11 y 12: nombres que describen comportamiento + asserts sobre resultado observable, no implementación, producen naturalmente una suite legible como especificación.
* Un test que documenta mal (nombre genérico, asserts triviales) no cumple esta función aunque técnicamente "pase" y sume a la cobertura.

---

## 28. Velocidad de la Suite y Feedback Loop

* La mayoría de la suite (los tests unitarios, Regla 2) debe poder correr localmente en segundos, no minutos — un feedback lento entrena a correr los tests con menos frecuencia, lo cual elimina buena parte de su valor.
* Separá la ejecución por nivel (unitario vs. integración vs. E2E) para poder correr solo la capa rápida durante el desarrollo activo, y la suite completa antes de mergear.
* Una suite que tarda tanto que nadie la corre localmente termina delegando toda la detección de bugs a CI, con un ciclo de feedback de minutos u horas en vez de segundos.

---

## 29. La Suite es un Gate Obligatorio en CI, no un Opcional

* Ningún cambio se mergea con tests en rojo, ni con tests deshabilitados/saltados sin una razón documentada — un test que se ignora silenciosamente por "estar roto hace rato" ya perdió su función.
* La suite corre en un entorno controlado y reproducible (mismo que Regla 14 exige a nivel de test individual) — no debería depender del estado particular de la máquina de un desarrollador.
* Un test deshabilitado temporalmente debe quedar registrado explícitamente (ticket, comentario con razón y fecha) — nunca comentado y olvidado indefinidamente.

---

## 30. El Testing Debe Ser Predecible

* Un desarrollador que entiende cómo se testea un módulo debería poder inferir razonablemente cómo se testea cualquier otro del mismo sistema — misma convención de nombres, mismo criterio de qué va en unitario vs. integración, mismos builders de datos.
* Minimizá excepciones arbitrarias entre módulos: una suite inconsistente obliga a "reaprender cómo se testea acá" en cada módulo nuevo, en vez de aplicar un criterio ya conocido — el mismo costo de inconsistencia señalado en la Regla 31 de la API REST y la Regla 24 de manejo de errores, aplicado a tests.

---

## 31. Checklist Previo a Mergear Tests Nuevos

1. ¿El test verifica un comportamiento observable, o quedaría acoplado a un detalle interno que podría cambiar en un refactor?
2. ¿El nombre permite entender qué se rompió sin leer el cuerpo del test?
3. ¿Está en el nivel correcto de la pirámide (unitario/integración/E2E), o está haciendo el trabajo de otro nivel?
4. ¿Es independiente de otros tests — corre solo, en cualquier orden, y en paralelo?
5. ¿Es determinista, o depende de tiempo real, red real, orden de ejecución asíncrona no controlado?
6. ¿El test doubles elegido (mock/fake/stub) corresponde a lo que realmente se quiere verificar (interacción vs. resultado)?
7. ¿Se está mockeando una librería de terceros directamente, en vez de una interfaz propia?
8. ¿El camino de error tiene tests que verifican el tipo específico y sus datos, no solo "que algo falla"?
9. ¿Los casos límite (vacío, nulo, máximo, negativo, concurrente) están cubiertos, no solo el caso feliz de manual?
10. ¿El test limpia el estado que crea, sin depender de que otro test lo haga?
11. ¿Un snapshot nuevo fue revisado por un humano, o se regeneró automáticamente sin mirar el diff?
12. ¿La cobertura que agrega este test corresponde a comportamiento nuevo verificado, o solo ejecuta líneas sin asserts relevantes?

---

## Principio Final

Una buena suite de tests no es la que tiene más tests, ni la que reporta el número más alto de cobertura — es la que **falla exactamente cuando algo real se rompió, y solo entonces.**

```text
Comportamiento sobre implementación + Determinismo + Independencia + Rigor en el error + Feedback rápido
```

### Regla de Oro

> **Si un test no fallaría ante un bug real, no está protegiendo nada — y si falla sin que haya un bug real, está entrenando al equipo a ignorarlo.**

El testing debe ser **confiable, rápido, independiente y honesto sobre qué comportamiento garantiza** — no simplemente "código verde en el pipeline".
