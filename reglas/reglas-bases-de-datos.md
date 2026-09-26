# Reglas para el Diseño de Bases de Datos

Guía de estilo e ingeniería para diseñar esquemas de datos **correctos, consistentes, escalables y seguros**, cubriendo modelos relacionales, no relacionales (documentales) y almacenamiento volátil con expiración.

Esta guía se enfoca en el **diseño del schema y del modelo de datos**, no en un motor o librería concreta. Los ejemplos usan sintaxis SQL genérica y JSON genérico — los principios aplican independientemente de si el motor relacional es PostgreSQL, MySQL o cualquier otro, si el motor documental es MongoDB o similar, o si el almacén volátil es Redis o equivalente.

Estas reglas son restricciones de diseño. Si una implementación necesita romper una regla, debe existir una razón técnica concreta y documentada.

---

## Índice

1. [Elegir el motor de datos según el problema](#1-elegir-el-motor-de-datos-según-el-problema)
2. [El schema es un contrato, no un detalle interno](#2-el-schema-es-un-contrato-no-un-detalle-interno)

**Modelado relacional y normalización**

3. [Primera Forma Normal (1FN)](#3-primera-forma-normal-1fn)
4. [Segunda Forma Normal (2FN)](#4-segunda-forma-normal-2fn)
5. [Tercera Forma Normal (3FN)](#5-tercera-forma-normal-3fn)
6. [Boyce-Codd, 4FN y 5FN](#6-boyce-codd-4fn-y-5fn)
7. [Por qué 5FN es el techo práctico](#7-por-qué-5fn-es-el-techo-práctico)
8. [Desnormalización deliberada y documentada](#8-desnormalización-deliberada-y-documentada)

**Integridad y estructura relacional**

9. [Claves primarias: naturales vs. sustitutas](#9-claves-primarias-naturales-vs-sustitutas)
10. [Integridad referencial explícita](#10-integridad-referencial-explícita)
11. [Constraints como documentación viva y ejecutable](#11-constraints-como-documentación-viva-y-ejecutable)
12. [Tipos de datos correctos](#12-tipos-de-datos-correctos)
13. [Índices: selectividad antes que cantidad](#13-índices-selectividad-antes-que-cantidad)
14. [Migraciones versionadas y reversibles](#14-migraciones-versionadas-y-reversibles)
15. [Transacciones y niveles de aislamiento explícitos](#15-transacciones-y-niveles-de-aislamiento-explícitos)
16. [Nomenclatura consistente del schema](#16-nomenclatura-consistente-del-schema)
17. [Auditoría temporal y borrado](#17-auditoría-temporal-y-borrado)

**Modelado no relacional / documental**

18. [Modelar por patrón de acceso, no por normalización](#18-modelar-por-patrón-de-acceso-no-por-normalización)
19. [Embed vs. Reference](#19-embed-vs-reference)
20. [Consistencia fuerte vs. eventual, por entidad](#20-consistencia-fuerte-vs-eventual-por-entidad)
21. [Esquema flexible no es esquema ausente](#21-esquema-flexible-no-es-esquema-ausente)
22. [Clave de partición como decisión de diseño](#22-clave-de-partición-como-decisión-de-diseño)

**Datos volátiles y con expiración**

23. [TTL nativo en vez de expiración manual](#23-ttl-nativo-en-vez-de-expiración-manual)
24. [Namespacing de claves en almacenes clave-valor](#24-namespacing-de-claves-en-almacenes-clave-valor)
25. [Tokens y sesiones: qué guardar y cómo invalidar](#25-tokens-y-sesiones-qué-guardar-y-cómo-invalidar)
26. [Rate limiting y contadores atómicos](#26-rate-limiting-y-contadores-atómicos)
27. [Cache: invalidación explícita](#27-cache-invalidación-explícita)

**Transversal**

28. [Seguridad de datos en reposo](#28-seguridad-de-datos-en-reposo)
29. [Backups y recuperación probada](#29-backups-y-recuperación-probada)
30. [Observabilidad de queries](#30-observabilidad-de-queries)
31. [No sobre-modelar ni optimizar prematuramente](#31-no-sobre-modelar-ni-optimizar-prematuramente)
32. [Checklist previo a mergear un cambio de schema](#32-checklist-previo-a-mergear-un-cambio-de-schema)

---

## 1. Elegir el Motor de Datos Según el Problema

No existe "la mejor base de datos" en abstracto — existe la correcta para el patrón de acceso y las garantías que el dominio necesita.

| Necesidad | Motor recomendado |
|---|---|
| Datos con relaciones complejas, integridad fuerte, consultas ad-hoc variadas | **Relacional** (PostgreSQL, MySQL, etc.) |
| Documentos semi-estructurados, schema que varía por entidad, patrón de acceso predecible y jerárquico | **Documental** (MongoDB y similares) |
| Acceso por clave a altísima velocidad, datos efímeros, contadores, colas simples | **Clave-valor / en memoria** (Redis y similares) |
| Series temporales de alto volumen | Motor especializado en series temporales |
| Búsqueda de texto libre a gran escala | Motor de búsqueda especializado |

Un mismo sistema puede — y suele — combinar varios motores, cada uno para el subconjunto de datos que mejor encaja con sus garantías. Elegir un solo motor "porque ya lo usamos" para todo el dominio es tan sobre-modelado como el resto de los anti-patrones de esta serie.

---

## 2. El Schema es un Contrato, no un Detalle Interno

* El schema de datos expresa las **reglas del dominio**, no la conveniencia de una query puntual.
* Un cambio de schema es, en espíritu, un cambio de contrato — igual que un endpoint de la [guía de REST](./reglas-api-rest.md): puede tener consumidores (otros servicios, otros módulos) que dependen de su forma actual.
* Documentá el schema con el mismo rigor que documentarías una API pública: qué representa cada tabla/colección, qué invariantes garantiza, qué relaciones existen.

---

## Modelado Relacional y Normalización

## 3. Primera Forma Normal (1FN)

Cada columna contiene valores **atómicos** (no listas, no estructuras anidadas), y no hay grupos de columnas repetidos.

**Viola 1FN**

```text
Tabla: pedidos
| id | cliente | productos                  |
|----|---------|-----------------------------|
| 1  | Ana     | "lapiz,cuaderno,goma"       |
```

**Cumple 1FN**

```text
Tabla: pedidos          Tabla: pedido_items
| id | cliente |         | pedido_id | producto  |
|----|---------|         |-----------|-----------|
| 1  | Ana     |         | 1         | lapiz     |
                          | 1         | cuaderno  |
                          | 1         | goma      |
```

---

## 4. Segunda Forma Normal (2FN)

Aplica sobre tablas con **clave primaria compuesta**: todo atributo no-clave debe depender de la **clave completa**, no de una parte de ella.

**Viola 2FN** (`nombre_producto` depende solo de `producto_id`, no de la clave compuesta completa)

```text
Tabla: pedido_items
clave primaria: (pedido_id, producto_id)
| pedido_id | producto_id | cantidad | nombre_producto |
```

**Cumple 2FN**

```text
Tabla: pedido_items                    Tabla: productos
clave primaria: (pedido_id, producto_id) clave primaria: producto_id
| pedido_id | producto_id | cantidad |  | producto_id | nombre_producto |
```

---

## 5. Tercera Forma Normal (3FN)

Ningún atributo no-clave depende de **otro atributo no-clave** (dependencia transitiva) — todos dependen directamente de la clave.

**Viola 3FN** (`ciudad_nombre` depende de `ciudad_id`, no directamente de `cliente_id`)

```text
Tabla: clientes
| cliente_id | nombre | ciudad_id | ciudad_nombre |
```

**Cumple 3FN**

```text
Tabla: clientes                Tabla: ciudades
| cliente_id | nombre | ciudad_id |  | ciudad_id | ciudad_nombre |
```

**Regla práctica:** en la inmensa mayoría de los sistemas de negocio, llegar a 3FN de forma consistente ya elimina el grueso de las anomalías de actualización (datos duplicados que pueden quedar inconsistentes entre sí).

---

## 6. Boyce-Codd, 4FN y 5FN

* **BCFN (Boyce-Codd):** versión más estricta de 3FN — toda dependencia funcional debe partir de una superclave. Resuelve casos donde 3FN no es suficiente porque existen varias claves candidatas superpuestas.
* **4FN:** elimina dependencias multivaluadas independientes entre sí (ej. una tabla que mezcla "idiomas que habla un empleado" y "certificaciones que tiene", sin relación entre ambos conjuntos, genera combinaciones espurias si están en la misma tabla).
* **5FN (dependencia de unión):** una tabla puede necesitar descomponerse en tres o más tablas más pequeñas para eliminar redundancia que ni siquiera 4FN detecta, típicamente en relaciones ternarias complejas (ej. proveedor-producto-región, donde no toda combinación de las tres es válida y una tabla ancha genera filas redundantes o imposibles).

Estas formas normales existen para casos reales, pero son infrecuentes en el schema típico de una aplicación de negocio — la mayoría del beneficio práctico ya se obtuvo en 3FN/BCFN.

---

## 7. Por Qué 5FN es el Techo Práctico

* 5FN es, en la práctica, el límite razonable: descompone hasta donde deja de haber redundancia estructural real, sin generar complejidad que no compra nada a cambio.
* **6FN** (descomposición hasta relaciones irreducibles, generalmente una columna no-clave por tabla) solo tiene sentido en modelado de **datos temporales/versionados** con changes-tracking extremadamente granular — y aun en ese caso específico, la mayoría de los sistemas logran el mismo resultado con un patrón de tabla de auditoría/historial explícito, mucho más simple de operar y de razonar que fragmentar cada atributo en su propia tabla.
* Perseguir 6FN como default es sobre-optimización estructural: multiplica los joins necesarios para reconstruir una sola fila lógica, complica cada query, y el costo cognitivo/operativo supera holgadamente el beneficio en el 99% de los dominios de negocio.

**Regla de esta guía:** normalizá hasta 3FN/BCFN como default sólido, subí a 4FN/5FN cuando el análisis de dependencias funcionales realmente lo exija (relaciones multivaluadas o de unión detectadas, no "por las dudas"), y tratá 6FN como una herramienta de nicho para modelado temporal explícito, no como un objetivo a perseguir.

---

## 8. Desnormalización Deliberada y Documentada

* Desnormalizar (duplicar datos a propósito) es válido cuando el costo de los joins repetidos es medido y real, y la duplicación se gestiona explícitamente (triggers, jobs de sincronización, o aceptación consciente de una ventana de inconsistencia).
* Nunca desnormalices "por las dudas" antes de medir; es la Regla 22 de la guía de REST aplicada al modelo de datos: no sobre-optimizar prematuramente el contrato.
* Toda desnormalización se documenta: qué tabla es la fuente de verdad, qué tabla es la copia, y cómo se mantienen sincronizadas.

---

## Integridad y Estructura Relacional

## 9. Claves Primarias: Naturales vs. Sustitutas

| Tipo | Cuándo usarla |
|---|---|
| **Natural** (ej. un código ISO, un email único) | Solo si es verdaderamente inmutable y estable en el dominio — raro en la práctica |
| **Sustituta secuencial** (autoincremental) | Buen default: compacta, ordenable, eficiente para índices |
| **Sustituta UUID** | Cuando se necesita generar la clave del lado del cliente/antes de persistir, o evitar IDs predecibles/enumerables públicamente |

* Nunca uses como clave primaria un dato que el negocio puede necesitar cambiar (ej. el email de un usuario) — eso rompe integridad referencial en cascada el día que cambie.
* Si usás UUID, evaluá el impacto en la localidad del índice (un UUID aleatorio fragmenta índices ordenados) frente a alternativas más nuevas (UUID ordenables por tiempo) según lo que soporte el motor.

---

## 10. Integridad Referencial Explícita

* Las relaciones entre tablas se declaran como claves foráneas reales en el motor, no se asumen "a nivel de aplicación" — la aplicación puede tener bugs, la constraint del motor no falla silenciosamente.
* Cada foránea define explícitamente su comportamiento ante borrado/actualización del padre:

```sql
CREATE TABLE pedido_items (
  pedido_id   INTEGER NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
  producto_id INTEGER NOT NULL REFERENCES productos(id) ON DELETE RESTRICT
);
```

* `CASCADE` cuando el hijo no tiene sentido sin el padre (los ítems de un pedido no existen sin el pedido).
* `RESTRICT`/`NO ACTION` cuando borrar el padre con hijos existentes es un error de negocio que debe impedirse explícitamente.
* `SET NULL` solo cuando la ausencia de relación es un estado de negocio válido.

Nunca dejes el comportamiento por defecto sin pensarlo — el default varía entre motores y es una fuente común de sorpresas.

---

## 11. Constraints Como Documentación Viva y Ejecutable

Igual que la Regla 16 de la guía de REST ("no confíes en que el cliente validará correctamente"), no confíes en que la aplicación sea la única guardiana de la integridad de los datos.

```sql
CREATE TABLE productos (
  id     SERIAL PRIMARY KEY,
  precio NUMERIC(10,2) NOT NULL CHECK (precio >= 0),
  sku    TEXT NOT NULL UNIQUE,
  estado TEXT NOT NULL CHECK (estado IN ('activo', 'descontinuado'))
);
```

* `NOT NULL`, `UNIQUE`, `CHECK` y foráneas expresan invariantes del dominio directamente en el schema — sobreviven a bugs de aplicación, migraciones de código, y accesos directos a la base de datos.
* La validación en la capa de aplicación (ver la guía de [arquitectura de código](./reglas-arquitectura-codigo.md), Regla 16 de la guía REST) mejora la UX y da errores más ricos; la constraint en el motor garantiza integridad pase lo que pase. Una no reemplaza a la otra.

---

## 12. Tipos de Datos Correctos

* Nunca uses un tipo de texto genérico para representar algo con estructura y restricciones reales (fechas, dinero, enumeraciones, identificadores).
* Dinero: tipo decimal exacto, nunca punto flotante — un `float` acumula error de redondeo inaceptable en cálculos financieros.
* Fechas/horas: tipo temporal nativo del motor, en UTC, nunca texto libre (mismo principio que la Regla 26 de la guía REST).
* Estados/categorías con un conjunto cerrado de valores: tipo enumerado o `CHECK` con lista explícita, no un string libre que cualquier fila puede llenar con un typo.

```sql
-- Evitar
precio TEXT,
estado TEXT,
creado_en TEXT

-- Preferir
precio NUMERIC(10,2) NOT NULL,
estado TEXT NOT NULL CHECK (estado IN ('activo', 'descontinuado')),
creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
```

---

## 13. Índices: Selectividad Antes que Cantidad

* Un índice no es gratis: acelera lecturas, pero cuesta en cada escritura y en espacio en disco. Indexar todo "por las dudas" es tan dañino como no indexar nada.
* Indexá columnas usadas en `WHERE`, `JOIN` y `ORDER BY` con **alta selectividad** (muchos valores distintos) — un índice sobre una columna booleana con 90% de un mismo valor rara vez ayuda.
* En índices compuestos, el orden de las columnas importa: la columna más selectiva y más usada en filtros de igualdad va primero.

```sql
-- Query frecuente: buscar pedidos de un cliente en un estado específico
CREATE INDEX idx_pedidos_cliente_estado ON pedidos (cliente_id, estado);
```

* Medí antes de indexar (ver [Regla 30](#30-observabilidad-de-queries)); un índice que nadie usa es puro costo de escritura.

---

## 14. Migraciones Versionadas y Reversibles

* Todo cambio de schema es una migración versionada, aplicada de forma reproducible en cualquier ambiente — nunca un `ALTER` manual ejecutado a mano contra producción.
* Cada migración, cuando sea posible, define tanto el cambio como su reversión.
* Para cambios que no pueden aplicarse instantáneamente sin downtime (agregar una columna `NOT NULL` a una tabla grande, renombrar una columna en uso), usá el patrón **expand/contract**:

```text
1. Expand:   agregar la columna nueva, nullable, sin tocar la vieja
2. Migrar:   backfill de datos + doble escritura desde la aplicación
3. Contract: una vez migrado todo el tráfico, eliminar la columna vieja
```

* Nunca combines en una sola migración un cambio destructivo (`DROP COLUMN`, `DROP TABLE`) con el despliegue del código que deja de usarla — separá ambos pasos en el tiempo.

---

## 15. Transacciones y Niveles de Aislamiento Explícitos

* Una operación lógica que modifica varios registros y debe ser atómica se ejecuta dentro de una transacción explícita — mismo principio que la Regla 14 de la guía REST, aplicado directamente a la base de datos.
* El nivel de aislamiento por defecto del motor no siempre es el adecuado para cada operación; elegilo conscientemente cuando el dominio lo requiera:

| Nivel | Previene | Costo |
|---|---|---|
| Read Committed | Lecturas sucias | Bajo (default común) |
| Repeatable Read | + Lecturas no repetibles | Medio |
| Serializable | + Anomalías de serialización | Alto (más bloqueo/reintentos) |

* Para operaciones con alta probabilidad de conflicto concurrente sobre el mismo registro, considerá bloqueo optimista (columna de versión, comparada en el `UPDATE`) en vez de subir el nivel de aislamiento global — mismo espíritu que el control de concurrencia con `ETag` de la Regla 13 de la guía REST.

---

## 16. Nomenclatura Consistente del Schema

* Un solo estilo de nombres (`snake_case` es el más portable entre motores relacionales) para tablas, columnas, índices y constraints, en todo el schema.
* Tablas en plural (`pedidos`), columnas en singular (`cliente_id`, no `clientes_id`).
* Las claves foráneas siguen un patrón predecible: `<entidad_singular>_id` (`cliente_id`, `producto_id`).
* Nombrá explícitamente los constraints (`CHECK`, `UNIQUE`, índices) en vez de dejar que el motor les asigne un nombre autogenerado — un nombre explícito es más fácil de referenciar en migraciones futuras y en mensajes de error.

---

## 17. Auditoría Temporal y Borrado

* Toda tabla de negocio relevante lleva `created_at` y `updated_at` (timestamp con zona horaria, UTC) como mínimo — mismo formato que la Regla 26 de la guía REST.
* El borrado es una decisión explícita, no un default:

| Estrategia | Cuándo usarla |
|---|---|
| **Hard delete** | El dato no tiene valor histórico/legal y su ausencia no rompe integridad de otras tablas |
| **Soft delete** (`deleted_at` nullable) | Se necesita conservar el registro para auditoría, reportes históricos, o recuperación |

* Si usás soft delete, todas las queries de lectura deben filtrar explícitamente los registros borrados por convención (vista, constraint parcial, o disciplina de código) — un soft delete que "a veces" se filtra y "a veces" no es peor que no tener la estrategia.

---

## Modelado No Relacional / Documental

## 18. Modelar por Patrón de Acceso, no por Normalización

* En un motor documental, el diseño no busca minimizar redundancia (como en relacional) sino **optimizar para cómo se lee el dato**. La pregunta guía es "¿qué consulta necesito responder rápido?", no "¿qué forma normal cumplo?".
* Diseñar un schema documental copiando la normalización relacional 1:1 (una colección por entidad, referencias por todos lados) suele producir el peor resultado posible: pierde la integridad referencial fuerte del relacional y también pierde la ventaja de lectura de un documento auto-contenido.

---

## 19. Embed vs. Reference

| Preguntá | Preferí |
|---|---|
| ¿El sub-dato se lee siempre junto con el padre, y no crece sin límite? | **Embeber** dentro del mismo documento |
| ¿El sub-dato se consulta independientemente, o crece sin límite (ej. eventos, comentarios ilimitados)? | **Referenciar** en una colección aparte |
| ¿El sub-dato se comparte entre varios padres y necesita actualizarse en un solo lugar? | **Referenciar** |

**Embeber (acceso conjunto, tamaño acotado)**

```json
{
  "_id": "order-918",
  "customerId": "customer-42",
  "items": [
    { "productId": "p-1", "quantity": 2, "price": 10.5 }
  ]
}
```

**Referenciar (crece sin límite / se comparte)**

```json
{ "_id": "comment-1", "orderId": "order-918", "text": "..." }
{ "_id": "comment-2", "orderId": "order-918", "text": "..." }
```

* Evitá documentos que puedan crecer sin límite dentro de un array embebido (comentarios, logs, historial) — eso eventualmente choca contra el límite de tamaño de documento del motor y degrada cada lectura del padre.

---

## 20. Consistencia Fuerte vs. Eventual, por Entidad

* No existe una única respuesta de "consistencia" para todo el sistema — se decide **por entidad o por operación**, según lo que el dominio tolera.
* Un saldo de cuenta necesita consistencia fuerte; un contador de "me gusta" público puede tolerar consistencia eventual sin impacto real de negocio.
* Documentá explícitamente, para cada colección/entidad crítica, qué nivel de consistencia se garantiza — no lo dejes como un detalle implícito del motor elegido.

---

## 21. Esquema Flexible no es Esquema Ausente

* Que el motor no fuerce un schema no significa que el schema no exista — existe igual, implícito en el código que lee y escribe los documentos. La única diferencia es quién lo garantiza.
* Definí y validá una forma explícita por tipo de documento (ver la guía de [arquitectura de código](./reglas-arquitectura-codigo.md), Regla 16 de la guía REST) en la capa de aplicación, y usá las herramientas de validación de schema que el motor ofrezca cuando estén disponibles.
* La "flexibilidad" de un motor documental es una herramienta para iterar rápido en el modelo, no una excusa para no tener un modelo.

---

## 22. Clave de Partición Como Decisión de Diseño

* En cualquier motor particionado/shardeado, la clave de partición determina cómo se distribuye la carga — es una decisión de diseño temprana y costosa de revertir, no un detalle técnico secundario.
* Elegila en función del patrón de acceso dominante (qué consulta necesita tocar la menor cantidad de particiones posible) y de evitar **hot partitions** (una clave con distribución muy desigual, ej. particionar por fecha cuando todo el tráfico reciente cae siempre en la misma partición).
* No adoptes particionamiento antes de necesitarlo — mismo principio de no sobre-optimizar prematuramente (ver [Regla 31](#31-no-sobre-modelar-ni-optimizar-prematuramente)).

---

## Datos Volátiles y con Expiración

## 23. TTL Nativo en vez de Expiración Manual

* Cuando el motor de almacenamiento ofrece expiración nativa (TTL sobre una clave o documento), usala en vez de implementar un job propio que borre "lo vencido" — un TTL nativo es atómico, no depende de que un proceso externo corra a tiempo, y no dejas datos vencidos legibles en la ventana entre expiración real y limpieza manual.

```text
SET token:abc123 "..." TTL 3600   // expira solo, sin job de limpieza
```

* Si el motor no soporta TTL nativo, el campo de expiración es parte explícita del schema (`expires_at`), y toda lectura debe verificarlo activamente — nunca asumas que "ya se limpió" sin comprobarlo.

---

## 24. Namespacing de Claves en Almacenes Clave-Valor

* En un almacén clave-valor compartido por varios dominios (varios tipos de sesión, cache, rate limits en el mismo motor), cada clave lleva un **prefijo/namespace explícito** que identifica su propósito y evita colisiones.

```text
session:{userId}
token:refresh:{tokenId}
ratelimit:{endpoint}:{userId}
cache:product:{productId}
```

* Este namespacing también facilita operaciones de mantenimiento (borrar todas las sesiones, monitorear el tamaño de un tipo de dato específico) sin tener que inspeccionar el contenido de cada clave.

---

## 25. Tokens y Sesiones: Qué Guardar y Cómo Invalidar

* Nunca guardes el token/credencial en texto plano si podés guardar un hash — igual que nunca guardarías una contraseña en texto plano (Regla 18 de la guía REST, "no filtrar información sensible").
* El TTL del token en el almacén debe reflejar su vida útil real de negocio, no un valor arbitrario — y debe poder revocarse antes de tiempo (borrado explícito de la clave), no solo expirar pasivamente.
* Para tokens de un solo uso (ej. reset de contraseña, verificación de email), el borrado ocurre **inmediatamente después de consumirse**, no solo al vencer el TTL — de lo contrario el mismo token es reutilizable hasta que expire.

```text
// al usar un token de un solo uso
GET token:reset:{tokenId}
si existe: procesar la operación, luego DELETE token:reset:{tokenId}
si no existe: rechazar como inválido/expirado
```

* Para sesiones de usuario, definí explícitamente si invalidar una sesión significa borrar esa clave puntual, o si "cerrar sesión en todos los dispositivos" es una operación soportada (lo cual requiere poder listar/invalidar todas las claves de sesión de un usuario, no solo una).

---

## 26. Rate Limiting y Contadores Atómicos

* Los contadores (rate limiting, cuotas, contadores de eventos) se incrementan con la operación atómica que el motor ofrece para eso, nunca con un patrón de "leer, sumar en la aplicación, escribir" — ese patrón tiene una condición de carrera bajo concurrencia real.

```text
// ❌ condición de carrera bajo concurrencia
valor = GET contador:endpoint:usuario
SET contador:endpoint:usuario (valor + 1)

// ✅ atómico
INCR contador:endpoint:usuario
EXPIRE contador:endpoint:usuario 60   // ventana de la ventana deslizante/fija
```

* Definí explícitamente la estrategia de ventana (fija vs. deslizante) — una ventana fija es más simple pero permite ráfagas en el borde de cada ventana; una deslizante es más precisa pero más costosa de calcular.

---

## 27. Cache: Invalidación Explícita

* Todo dato cacheado tiene una estrategia explícita y documentada de invalidación — "eventualmente se actualiza solo" no es una estrategia, es la ausencia de una.

| Estrategia | Cuándo usarla |
|---|---|
| **TTL corto** | El dato tolera estar levemente desactualizado y no vale la pena invalidar activamente |
| **Invalidación activa** (borrar la clave al escribir el dato fuente) | El dato debe reflejar cambios inmediatamente |
| **Versión/clave derivada del dato fuente** (ej. incluir un hash de versión en la clave) | Se necesita evitar servir una versión vieja sin tener que borrar nada explícitamente |

* Nunca cachees datos sensibles (tokens, información personal) sin aplicar el mismo criterio de seguridad que al dato original (ver [Regla 28](#28-seguridad-de-datos-en-reposo)).

---

## Transversal

## 28. Seguridad de Datos en Reposo

* Contraseñas y secretos: nunca en texto plano — hash con un algoritmo diseñado para eso (con salt y costo computacional ajustable), nunca un hash genérico de propósito general.
* Datos sensibles (información personal, financiera) cifrados en reposo cuando el dominio o la regulación lo exige, con la clave de cifrado gestionada fuera del propio dato.
* El mismo principio de la Regla 18 de la guía REST aplica al nivel de almacenamiento: diseñá explícitamente qué campos son sensibles y tratalos de forma diferenciada, en vez de asumir que toda la fila/documento tiene el mismo nivel de sensibilidad.

---

## 29. Backups y Recuperación Probada

* Un backup que nunca se probó restaurar no es un backup, es una expectativa sin verificar.
* Definí explícitamente: frecuencia de backup, tiempo de retención, y un `RPO`/`RTO` (cuánto dato podés perder, cuánto tiempo podés tardar en recuperarte) acorde a la criticidad de los datos.
* Para almacenes volátiles usados como fuente de verdad de algo importante (no solo cache), definí explícitamente si necesitan persistencia/backup propio — un almacén pensado para ser volátil no siempre tiene las mismas garantías de durabilidad que uno relacional por defecto.

---

## 30. Observabilidad de Queries

* Mismo principio que la Regla 23 de la guía REST, aplicado a la base de datos: sin visibilidad de qué queries se ejecutan y cuánto tardan, no se puede diagnosticar ni optimizar con datos reales.
* Logueá/monitoreá queries lentas de forma sistemática, no solo cuando "algo se siente lento".
* Antes de agregar un índice o desnormalizar, medí con el plan de ejecución real (`EXPLAIN` o equivalente del motor) — la intuición sobre qué es lento suele estar equivocada.

---

## 31. No Sobre-Modelar ni Optimizar Prematuramente

* No diseñes para una escala que no tenés (particionamiento, sharding, réplicas de lectura) antes de que el problema sea real y medido — mismo espíritu que la Regla 22 de la guía REST.
* No persigas la forma normal más alta posible "porque es más correcta" si el dominio no tiene las anomalías que esa forma normal previene (ver [Regla 7](#7-por-qué-5fn-es-el-techo-práctico)).
* Un schema simple y bien indexado que resuelve el problema real de hoy es preferible a una arquitectura de datos elaborada para una escala hipotética.

---

## 32. Checklist Previo a Mergear un Cambio de Schema

1. ¿La tabla/colección modelada cumple al menos 3FN/BCFN, salvo desnormalización explícitamente justificada?
2. ¿Las relaciones tienen integridad referencial real (foráneas, no solo convención de la aplicación)?
3. ¿Los invariantes del dominio están expresados como constraints ejecutables, no solo validados en código?
4. ¿Los tipos de datos son los correctos (dinero, fechas, enumerados), no strings genéricos?
5. ¿Los índices nuevos están justificados por un patrón de acceso real, no agregados "por las dudas"?
6. ¿La migración es reversible, o al menos tiene un plan explícito si no lo es?
7. ¿Una operación con múltiples escrituras relacionadas está protegida por una transacción?
8. ¿En un modelo documental, la decisión embed/reference responde al patrón de acceso, no a copiar la normalización relacional?
9. ¿Los datos con expiración usan TTL nativo cuando está disponible?
10. ¿Los tokens/secretos se guardan hasheados, nunca en texto plano?
11. ¿Hay una estrategia explícita de invalidación para todo lo que se cachea?
12. ¿Este cambio tiene backup/recuperación cubiertos si involucra datos críticos?

---

## Principio Final

Un buen diseño de datos no se mide por cuán "matemáticamente pura" es su normalización, ni por cuán de moda está el motor elegido, sino por qué tan bien el schema refleja las reglas reales del dominio y qué tan predecible es leer y escribir sobre él con el paso del tiempo.

```text
Motor correcto para el problema + Integridad explícita + Normalización con criterio + Modelado por acceso + Expiración nativa + Seguridad en reposo
```

### Regla de Oro

> **Normalizá hasta que las anomalías de actualización desaparezcan, no hasta que el diagrama se vea "matemáticamente perfecto" — y elegí el motor por las garantías que el dato necesita, no por el que ya tenés instalado.**

El modelo de datos debe ser **correcto, predecible, seguro y medido** — no simplemente "tablas o colecciones que guardan lo que la aplicación necesita hoy".
