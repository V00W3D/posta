# Reglas de Seguridad Completa de Aplicaciones

Guía de estilo e ingeniería para diseñar sistemas **resistentes a ataque, seguros por defecto y auditables**, cubriendo las capas de aplicación, datos e infraestructura que las guías anteriores no cubren en profundidad.

Este documento **no repite** lo que ya está formalizado en otras guías, y las referencia en vez de duplicarlas: identidad, sesiones, tokens y modelos de permisos están en la guía de [auth](./reglas-auth.md); seguridad de transporte, headers y rate limiting a nivel de API en la guía de [APIs REST](./reglas-api-rest.md) (Regla 30) y [WebSockets](./reglas-websockets.md) (Regla 25); gestión de secretos en el pipeline y cadena de suministro de dependencias en la guía de [CI/CD y Deployment](./reglas-cicd-deployment.md) (Reglas 9 y 25); auditoría y no filtrado de información sensible en logs en la guía de [logging y observabilidad](./reglas-logging-observabilidad.md) (Reglas 5, 21 y 27). Acá se trata todo lo que queda: validación de entrada, vulnerabilidades de aplicación (inyección, XSS, CSRF, SSRF), criptografía, manejo de datos sensibles, y el proceso de seguridad como disciplina continua.

Es agnóstica al lenguaje y al framework — los principios aplican independientemente de si el stack ofrece protecciones por defecto contra alguna de estas vulnerabilidades o no.

Estas reglas son restricciones de diseño. Si una implementación necesita romper una regla, debe existir una razón técnica concreta y documentada — y en seguridad, además, revisada por alguien distinto de quien la escribió.

---

## Índice

1. [Modelado de amenazas antes que controles](#1-modelado-de-amenazas-antes-que-controles)
2. [Defensa en profundidad](#2-defensa-en-profundidad)
3. [Seguro por defecto, fail closed](#3-seguro-por-defecto-fail-closed)
4. [Menor privilegio en todo el sistema, no solo en usuarios](#4-menor-privilegio-en-todo-el-sistema-no-solo-en-usuarios)
5. [Nunca confiar en la entrada: validar en cada límite](#5-nunca-confiar-en-la-entrada-validar-en-cada-límite)
6. [Inyección: parametrizar, nunca concatenar](#6-inyección-parametrizar-nunca-concatenar)
7. [XSS: codificación de salida según el contexto](#7-xss-codificación-de-salida-según-el-contexto)
8. [CSRF: tokens y cookies same-site](#8-csrf-tokens-y-cookies-same-site)
9. [SSRF: validar los destinos de las requests salientes](#9-ssrf-validar-los-destinos-de-las-requests-salientes)
10. [Deserialización insegura](#10-deserialización-insegura)
11. [Criptografía: usar primitivas estándar, nunca las propias](#11-criptografía-usar-primitivas-estándar-nunca-las-propias)
12. [Gestión de secretos en tiempo de ejecución](#12-gestión-de-secretos-en-tiempo-de-ejecución)
13. [Cifrado en tránsito y en reposo](#13-cifrado-en-tránsito-y-en-reposo)
14. [Hashing vs. cifrado: no confundir el propósito](#14-hashing-vs-cifrado-no-confundir-el-propósito)
15. [Manejo seguro de archivos subidos por usuarios](#15-manejo-seguro-de-archivos-subidos-por-usuarios)
16. [Rate limiting y protección contra denegación de servicio](#16-rate-limiting-y-protección-contra-denegación-de-servicio)
17. [Gestión continua de vulnerabilidades en dependencias](#17-gestión-continua-de-vulnerabilidades-en-dependencias)
18. [Superficie de exposición mínima en infraestructura](#18-superficie-de-exposición-mínima-en-infraestructura)
19. [Segmentación de red y aislamiento entre servicios](#19-segmentación-de-red-y-aislamiento-entre-servicios)
20. [Clasificación de datos y necesidad de saber](#20-clasificación-de-datos-y-necesidad-de-saber)
21. [Minimización y privacidad de datos personales](#21-minimización-y-privacidad-de-datos-personales)
22. [Testing de seguridad: SAST, DAST y pentesting](#22-testing-de-seguridad-sast-dast-y-pentesting)
23. [Gestión de vulnerabilidades: severidad y tiempos de respuesta](#23-gestión-de-vulnerabilidades-severidad-y-tiempos-de-respuesta)
24. [Plan de respuesta a incidentes de seguridad](#24-plan-de-respuesta-a-incidentes-de-seguridad)
25. [Auditoría de eventos de seguridad](#25-auditoría-de-eventos-de-seguridad)
26. [Seguridad como parte del code review, no una revisión aparte](#26-seguridad-como-parte-del-code-review-no-una-revisión-aparte)
27. [Divulgación responsable de vulnerabilidades](#27-divulgación-responsable-de-vulnerabilidades)
28. [La seguridad debe ser predecible y consistente](#28-la-seguridad-debe-ser-predecible-y-consistente)
29. [Checklist previo a mergear código con superficie de riesgo](#29-checklist-previo-a-mergear-código-con-superficie-de-riesgo)

---

## 1. Modelado de Amenazas Antes que Controles

* Antes de elegir qué proteger y cómo, identificá explícitamente: qué activos son valiosos (datos, credenciales, disponibilidad), quién podría querer atacarlos (usuario malicioso externo, usuario interno con exceso de acceso, dependencia comprometida), y por qué superficie podrían hacerlo.
* Un control de seguridad agregado sin haber identificado la amenaza que mitiga suele ser teatro (protege contra un ataque poco probable mientras deja abierta una superficie real más relevante) — mismo problema que la Regla 20 de la guía de CI/CD describe para aprobaciones manuales sin revisión real.
* El modelado de amenazas se revisa cuando el sistema cambia de forma significativa (una integración nueva, un tipo de dato sensible nuevo) — no es un ejercicio de una sola vez al inicio del proyecto.

---

## 2. Defensa en Profundidad

* Ningún control de seguridad es la única línea de defensa — un fallo en una capa (una validación de entrada que se olvidó en un endpoint nuevo) no debería, por sí solo, comprometer el sistema completo si hay capas adicionales (permisos a nivel de base de datos, segmentación de red, principio de menor privilegio) que limitan el daño.
* Diseñá asumiendo que alguna capa individual va a fallar en algún momento — la pregunta relevante no es "¿este control es suficiente?" sino "¿qué pasa si este control específico falla y ningún otro compensa?".

```text
Validación de entrada (Regla 5) → Autorización a nivel de recurso (guía de auth) →
Permisos mínimos en la base de datos (Regla 4) → Segmentación de red (Regla 19) →
Auditoría que detecta el acceso indebido después del hecho (Regla 25)
```

---

## 3. Seguro por Defecto, Fail Closed

* Mismo principio que la Regla 16 de la guía de auth, generalizado más allá de la autorización: ante una condición ambigua, un error inesperado, o una configuración faltante, el sistema **deniega** por defecto — nunca permite una operación "porque no se pudo verificar si estaba prohibida".
* Una configuración nueva (un feature flag, un permiso, una integración) nace deshabilitada/restrictiva por defecto, y se habilita explícitamente — nunca al revés.

```text
❌ si no se pudo verificar el permiso → permitir igual (por si el chequeo tiene un bug)
✅ si no se pudo verificar el permiso → denegar y loguear la falla de verificación
```

---

## 4. Menor Privilegio en Todo el Sistema, no Solo en Usuarios

* El principio de menor privilegio (Regla 15 de la guía de auth) aplica más allá de los permisos de usuarios finales: procesos, servicios, pipelines de CI/CD (Regla 9 de esa guía) y credenciales de infraestructura reciben exactamente el acceso que su función requiere, nunca acceso administrativo "por las dudas" o "para no tener que pedir permisos de nuevo después".
* Un servicio que solo necesita leer una tabla no debería tener credenciales con permiso de escritura sobre toda la base de datos — si ese servicio se ve comprometido, el radio de daño queda acotado por el privilegio que realmente tenía, no por lo que hipotéticamente necesitaba.

---

## 5. Nunca Confiar en la Entrada: Validar en Cada Límite

* Mismo principio que la Regla 16 de APIs REST y la Regla 18 de WebSockets: toda entrada que cruza un límite de confianza (request de un cliente, mensaje de una cola, archivo subido, respuesta de un servicio de terceros) se valida en ese límite — nunca se asume "ya se validó antes" o "el cliente no debería enviar eso".
* Esto incluye entradas que no parecen "peligrosas" a simple vista: tamaños de payload, tipos de datos, rangos numéricos, y formatos esperados — cada uno es una superficie de ataque potencial si no se valida.
* Validar en el cliente (una UI) es una mejora de experiencia, nunca un control de seguridad — el servidor valida siempre, sin excepción, sin importar qué validación ya haya ocurrido río arriba.

---

## 6. Inyección: Parametrizar, Nunca Concatenar

* Toda consulta o comando que incorpora datos de entrada (SQL, comandos de shell, consultas LDAP, expresiones regulares dinámicas, plantillas) usa parámetros vinculados (*prepared statements* o equivalente) — nunca concatenación de strings con el dato del usuario insertado directamente.

```text
❌ query = "SELECT * FROM users WHERE email = '" + emailIngresado + "'"

✅ query = "SELECT * FROM users WHERE email = ?"
   ejecutar(query, [emailIngresado])
```

* Esto aplica a cualquier intérprete, no solo SQL — un comando de sistema operativo construido por concatenación con entrada de usuario es la misma clase de vulnerabilidad (*command injection*) con otro nombre.
* Un ORM/query builder no es garantía automática — verificá que el método usado efectivamente parametrice, y no ofrezca un modo "raw" donde se vuelve a concatenar sin darse cuenta.

---

## 7. XSS: Codificación de Salida Según el Contexto

* Todo dato dinámico insertado en una página HTML se codifica según el **contexto** exacto donde se inserta (cuerpo HTML, atributo, script, URL) — la codificación correcta para un contexto no protege en otro.

```text
❌ innerHTML = "<div>" + comentarioDelUsuario + "</div>"   // ejecuta HTML/script embebido

✅ usar la codificación/escape del framework para el contexto correspondiente,
   o construir el DOM con textContent en vez de innerHTML cuando sea posible
```

* Preferí frameworks que codifican por defecto (la mayoría de los frameworks modernos de UI lo hacen al usar sus mecanismos estándar de renderizado) — y tratá cualquier mecanismo que se salte esa codificación por defecto (`dangerouslySetInnerHTML`, `v-html`, o equivalente) como una superficie de riesgo que requiere justificación explícita y sanitización adicional.
* Una Content-Security-Policy restrictiva es una capa adicional (Regla 2), no un sustituto de la codificación de salida correcta.

---

## 8. CSRF: Tokens y Cookies Same-Site

* Toda operación que modifica estado y se autentica mediante cookies (en vez de un token enviado explícitamente en un header) es vulnerable a que un sitio malicioso induzca al navegador de un usuario autenticado a ejecutarla sin su consentimiento — salvo que se mitigue explícitamente.
* Mitigación estándar: un token anti-CSRF único por sesión/formulario, verificado en el servidor en cada operación de mutación, combinado con el atributo `SameSite` en las cookies de sesión (`Strict` o `Lax` según el flujo de la aplicación lo permita).
* Una API que se autentica exclusivamente con un token enviado en un header explícito (no en una cookie) no es vulnerable a CSRF de la misma forma — pero si la aplicación combina ambos mecanismos (cookies para algunas rutas, headers para otras), cada mecanismo se evalúa por separado.

---

## 9. SSRF: Validar los Destinos de las Requests Salientes

* Cuando el servidor mismo realiza una request HTTP hacia una URL derivada, directa o indirectamente, de entrada del usuario (ej. "descargar la imagen de esta URL", un webhook configurable), un atacante puede usar al servidor como proxy hacia destinos internos no expuestos públicamente (metadata de infraestructura cloud, servicios internos sin autenticación adicional).
* Mitigá con una lista explícita de destinos/esquemas permitidos (*allowlist*) en vez de intentar bloquear destinos peligrosos conocidos (*denylist*, siempre incompleta) — y bloqueá explícitamente rangos de IP privados/internos y de metadata de infraestructura como destino de estas requests, sin importar qué dominio haya resuelto la URL.
* Resolvé el DNS y validá la IP resultante antes de conectar, no solo el string de la URL — un dominio público puede resolver, mediante DNS rebinding, a una IP interna en el momento exacto de la conexión.

---

## 10. Deserialización Insegura

* Deserializar datos de un formato que permite reconstruir objetos arbitrarios (no solo datos planos) a partir de una fuente no confiable puede permitir ejecución de código, si el mecanismo de deserialización invoca constructores o métodos como parte del proceso.
* Preferí formatos de datos puros (JSON, sin extensiones que permitan reconstruir tipos arbitrarios) para cualquier entrada de fuentes no confiables — y si el lenguaje/framework ofrece un mecanismo de serialización más permisivo, restringilo explícitamente a una lista cerrada de tipos esperados, nunca deserialización genérica de "cualquier tipo declarado en el payload".

---

## 11. Criptografía: Usar Primitivas Estándar, Nunca las Propias

* Nunca implementes tu propio algoritmo de cifrado, hashing o generación de números aleatorios — incluso un desarrollador experimentado comete errores sutiles en criptografía que solo se manifiestan como vulnerabilidad, no como bug funcional evidente.
* Usá siempre las bibliotecas criptográficas estándar y revisadas del ecosistema, con los algoritmos y tamaños de clave recomendados vigentes (que cambian con el tiempo a medida que algoritmos viejos se debilitan) — no los que "siempre se usaron" sin revisar si siguen siendo apropiados.
* La generación de valores impredecibles con fines de seguridad (tokens de sesión, claves, salts, nonces) usa siempre un generador de números aleatorios criptográficamente seguro (*CSPRNG*) — un generador pseudoaleatorio estándar (el usado para simulaciones o juegos) no es apto para este propósito, aunque "parezca" suficientemente aleatorio.

---

## 12. Gestión de Secretos en Tiempo de Ejecución

* Más allá de que un secreto nunca viva en el repositorio (Regla 9 de la guía de CI/CD), en tiempo de ejecución los secretos se obtienen de un gestor dedicado (vault o equivalente), nunca de un archivo de configuración plano desplegado junto al artefacto.
* Los secretos rotan periódicamente, y el sistema soporta la rotación sin downtime (aceptar temporalmente tanto la credencial vieja como la nueva durante la transición) — un secreto que "nunca se rotó desde que se creó" es una ventana de exposición que crece indefinidamente si alguna vez se filtró sin que nadie lo supiera.
* El acceso a los secretos se audita (quién/qué accedió, cuándo) con el mismo criterio que la Regla 25.

---

## 13. Cifrado en Tránsito y en Reposo

* Todo tráfico de red — entre cliente y servidor, y entre servicios internos — viaja cifrado (TLS o equivalente), sin excepción por estar "dentro de la red privada" — una red interna comprometida es exactamente el escenario donde el cifrado en tránsito evita que el atacante escuche pasivamente.
* Los datos sensibles en reposo (base de datos, backups, almacenamiento de archivos) se cifran a nivel de almacenamiento o de campo, según la sensibilidad y el modelo de amenaza (Regla 1) — un backup sin cifrar es una copia completa de los datos sensibles con, con frecuencia, controles de acceso menos estrictos que la base de datos original.
* Las claves de cifrado se gestionan por separado de los datos que protegen (Regla 12) — una clave almacenada junto a los datos cifrados que protege anula buena parte del propósito del cifrado.

---

## 14. Hashing vs. Cifrado: no Confundir el Propósito

* **Hashing** es unidireccional — se usa para datos que nunca necesitan recuperarse en su forma original, solo verificarse (contraseñas, Regla 9 de la guía de auth). **Cifrado** es reversible con la clave correcta — se usa para datos que sí necesitan recuperarse (un número de tarjeta que el sistema necesita mostrar parcialmente después).
* Usar cifrado reversible para contraseñas (en vez de hashing con salt, con un algoritmo diseñado para eso) es un error de diseño grave — cualquiera con acceso a la clave puede recuperar todas las contraseñas en texto plano, algo que un hash correctamente diseñado hace computacionalmente inviable incluso para quien tiene acceso a la base de datos completa.

---

## 15. Manejo Seguro de Archivos Subidos por Usuarios

* Validá el contenido real del archivo (no solo la extensión ni el `Content-Type` declarado, ambos trivialmente falsificables por el cliente) antes de aceptarlo — un archivo ejecutable renombrado con extensión `.jpg` sigue siendo un archivo ejecutable si el sistema solo miró el nombre.
* Los archivos subidos se almacenan fuera del directorio desde el que se sirve código ejecutable, y se sirven con un `Content-Type` explícito y controlado por el servidor (nunca inferido del contenido subido) — esto evita que un archivo subido se interprete y ejecute como si fuera parte de la aplicación.
* Definí y validá límites explícitos de tamaño y tipo de archivo permitido según el caso de uso real — un límite ausente es una superficie de denegación de servicio (Regla 16) tan válida como cualquier otra.

---

## 16. Rate Limiting y Protección Contra Denegación de Servicio

* Más allá del rate limiting a nivel de API (Regla 30 de la guía REST), protegé explícitamente los puntos de entrada computacionalmente costosos (autenticación, búsquedas complejas, generación de reportes, cualquier operación con costo desproporcionado a su tamaño de entrada) contra abuso — un endpoint barato de invocar pero caro de procesar es un vector de denegación de servicio incluso con rate limiting genérico.
* Establecé límites explícitos de tamaño de payload, profundidad de anidamiento (en JSON, XML) y complejidad de consultas (ej. en una API con lenguaje de consulta flexible) — una entrada diseñada para maximizar el costo de procesamiento del servidor (*algorithmic complexity attack*) no necesita alto volumen de requests para causar impacto, una sola request bien construida alcanza.

---

## 17. Gestión Continua de Vulnerabilidades en Dependencias

* Más allá del escaneo en el pipeline al momento del build (Regla 25 de CI/CD), el estado de las dependencias en producción se revisa de forma continua — una dependencia sin vulnerabilidades conocidas hoy puede tener una publicada mañana, sin que el código propio haya cambiado.
* Definí un proceso (no solo una herramienta) para actuar sobre una vulnerabilidad nueva reportada en una dependencia ya desplegada: quién la evalúa, con qué urgencia según severidad (Regla 23), y cómo se despliega el parche (mismo pipeline de siempre, Regla 1 de CI/CD).

---

## 18. Superficie de Exposición Mínima en Infraestructura

* Solo los puertos, servicios y endpoints que necesitan ser accesibles desde afuera lo son — cualquier interfaz de administración, panel de debug, o servicio auxiliar que no necesita exposición pública se mantiene accesible únicamente desde dentro de la red interna o mediante acceso administrativo separado.
* Deshabilitá o eliminá funcionalidad no usada (endpoints de debug dejados de una etapa anterior, cuentas de prueba, credenciales por defecto del software de base) antes de llegar a producción — cada uno es una superficie de ataque que no aporta valor y que fácilmente se olvida que existe.

---

## 19. Segmentación de Red y Aislamiento Entre Servicios

* Los componentes del sistema se agrupan en segmentos de red según su función y sensibilidad (capa pública, capa de aplicación, capa de datos), con reglas explícitas de qué segmento puede comunicarse con cuál — un atacante que compromete un componente de la capa pública no debería tener, por esa sola vía, acceso directo a la capa de datos.
* Esto es la aplicación concreta de la defensa en profundidad (Regla 2) a nivel de red: incluso si la autenticación/autorización de un servicio fallara, la segmentación de red es una capa adicional que limita qué puede alcanzarse desde el punto comprometido.

---

## 20. Clasificación de Datos y Necesidad de Saber

* No todos los datos requieren el mismo nivel de protección — clasificá explícitamente los datos que maneja el sistema (público, interno, confidencial, altamente sensible/regulado) y aplicá controles proporcionales a esa clasificación, en vez de un único nivel de protección uniforme para todo.
* El acceso a datos de cada clasificación sigue el principio de necesidad de saber: un rol o servicio accede a datos sensibles solo si su función específica lo requiere, no porque "ya tiene acceso a esa base de datos en general" — mismo principio que la Regla 4, aplicado a datos en vez de a acciones.

---

## 21. Minimización y Privacidad de Datos Personales

* Recolectá y retené solo los datos personales estrictamente necesarios para la función que los justifica — un campo de dato personal recolectado "por si acaso se necesita después" es, desde el punto de vista de seguridad, pura superficie de riesgo sin beneficio correspondiente.
* Definí una política de retención explícita para datos personales (mismo principio que la Regla 22 de la guía de logging aplicado a datos de negocio, no solo logs) y un mecanismo real para cumplir solicitudes de eliminación cuando la regulación aplicable lo exija.
* Los datos personales usados en ambientes no productivos (staging, desarrollo) se anonimizan o se sintetizan — una copia de producción con datos reales de usuarios en un ambiente con controles de acceso más laxos multiplica la superficie de exposición sin necesidad real.

---

## 22. Testing de Seguridad: SAST, DAST y Pentesting

* **SAST** (*Static Application Security Testing*) analiza el código fuente en busca de patrones de vulnerabilidad conocidos, como gate del pipeline (Regla 7 de CI/CD) — detecta problemas de código sin necesidad de ejecutarlo.
* **DAST** (*Dynamic Application Security Testing*) ataca la aplicación en ejecución (en staging, nunca en producción sin control) simulando explotación real de vulnerabilidades — detecta problemas que solo se manifiestan en tiempo de ejecución (configuración, comportamiento real de la aplicación desplegada).
* Un **pentest** (prueba de penetración manual, interna o por terceros) complementa a ambos con creatividad humana que las herramientas automatizadas no replican — reservalo para revisiones periódicas o antes de cambios de alto riesgo, dado su costo; no reemplaza a SAST/DAST continuos, los complementa.

---

## 23. Gestión de Vulnerabilidades: Severidad y Tiempos de Respuesta

* Clasificá toda vulnerabilidad detectada (interna, reportada externamente, o encontrada en una dependencia) por severidad real (impacto potencial × facilidad de explotación), no por la puntuación automática de una herramienta tomada sin criterio.
* Definí explícitamente, por nivel de severidad, un tiempo máximo aceptable de exposición antes de remediar (ej. crítica: horas; alta: días; media/baja: dentro del ciclo normal de desarrollo) — sin esto, "vamos a arreglarlo pronto" no tiene forma de medirse ni de exigirse.

---

## 24. Plan de Respuesta a Incidentes de Seguridad

* Un incidente de seguridad (una brecha detectada, una vulnerabilidad explotada activamente) sigue un proceso definido de antemano, no uno improvisado en el momento — mismo principio que la Regla 28 de la guía de CI/CD (runbooks) aplicado específicamente a incidentes de seguridad, que suelen requerir decisiones bajo presión y con información incompleta.
* El plan define explícitamente: cómo se contiene el incidente en curso, cómo se preserva evidencia para el análisis posterior, quién debe ser notificado (interno, usuarios afectados, autoridades regulatorias si aplica) y en qué plazo, y cómo se documenta la causa raíz una vez resuelto.
* Practicá el plan (simulacros) igual que se practica el rollback de despliegue (Regla 15 de CI/CD) — un plan nunca ensayado es tan confiable como un backup nunca restaurado.

---

## 25. Auditoría de Eventos de Seguridad

* Más allá de la auditoría de autenticación (Regla 21 de la guía de auth) y el principio general de auditoría (Regla 21 de la guía de logging), registrá de forma inmutable los eventos específicamente relevantes a seguridad: cambios de permisos, acceso a datos clasificados como sensibles (Regla 20), fallos de validación de entrada sospechosos de ser un intento de ataque, cambios de configuración de seguridad.
* Este registro debe sobrevivir incluso si el atacante compromete el sistema que audita — considerá un destino de auditoría separado (con permisos de solo-escritura desde el sistema monitoreado) para que un compromiso no pueda borrar el rastro de sí mismo.

---

## 26. Seguridad Como Parte del Code Review, no una Revisión Aparte

* Cada cambio de código se revisa considerando su superficie de seguridad como parte del mismo code review funcional — no como una auditoría de seguridad separada que ocurre (si ocurre) mucho después y desconectada del contexto del cambio.
* Quien revisa un cambio que toca entrada de usuario, autenticación, datos sensibles o una dependencia nueva, verifica explícitamente las reglas de esta guía relevantes al cambio (validación, Regla 6, Regla 20) — igual que el checklist de la Regla 32 de la guía de APIs REST se aplica antes de mergear un endpoint.

---

## 27. Divulgación Responsable de Vulnerabilidades

* Definí un canal explícito y público para que investigadores externos reporten vulnerabilidades encontradas de buena fe (una política de divulgación responsable / *responsible disclosure*, con o sin programa de recompensas) — sin este canal, un investigador que encuentra un problema real no tiene una vía clara para reportarlo de forma segura, y puede optar por divulgarlo públicamente sin coordinación previa.
* Comprometete a un tiempo de respuesta inicial y a no iniciar acciones legales contra reportes hechos de buena fe dentro del alcance definido — esto incentiva que los problemas lleguen al equipo antes que a un atacante o a la prensa.

---

## 28. La Seguridad Debe Ser Predecible y Consistente

* Un desarrollador que entiende cómo se maneja la seguridad en un módulo debería poder inferir razonablemente cómo se maneja en cualquier otro — mismo criterio de validación de entrada, misma clasificación de datos, mismo proceso de revisión.
* La inconsistencia en controles de seguridad entre módulos (uno válida rigurosamente, otro no, sin razón documentada) es el patrón más común detrás de brechas reales — un atacante solo necesita encontrar la excepción, no romper la regla general.

---

## 29. Checklist Previo a Mergear Código con Superficie de Riesgo

1. ¿Toda entrada de fuentes no confiables se valida en este límite, sin asumir validación previa?
2. ¿Alguna consulta o comando se construye por concatenación con datos de entrada, en vez de parametrizarse?
3. ¿Algún dato dinámico se inserta en HTML/JS sin la codificación correspondiente al contexto?
4. ¿Este cambio introduce una request saliente del servidor hacia una URL derivada de entrada de usuario, sin validar el destino?
5. ¿Se usó una primitiva criptográfica estándar y revisada, en vez de una implementación propia?
6. ¿Un secreto nuevo se obtiene de un gestor dedicado, no de un archivo de configuración plano?
7. ¿Los datos sensibles involucrados están clasificados y el acceso corresponde a necesidad real, no a conveniencia?
8. ¿Un archivo subido por el usuario se valida por contenido real, no solo por extensión/Content-Type declarado?
9. ¿Este endpoint/operación tiene protección contra volumen de abuso y contra payloads diseñados para maximizar costo de procesamiento?
10. ¿Una dependencia nueva fue evaluada por vulnerabilidades conocidas antes de incorporarse?
11. ¿Este cambio otorga el privilegio mínimo necesario, o reutiliza credenciales/permisos más amplios de lo que la función requiere?
12. ¿Un evento relevante de seguridad generado por este cambio queda registrado de forma auditable?

---

## Principio Final

La seguridad no es una fase del proyecto ni una revisión que ocurre al final — es una propiedad que emerge de tratar cada entrada como potencialmente hostil, cada componente con el privilegio mínimo que necesita, y cada fallo como algo que debe contenerse, no solo evitarse.

```text
Modelado de amenazas + Defensa en profundidad + Validación en cada límite + Menor privilegio + Auditoría real
```

### Regla de Oro

> **Si un solo control fallando compromete todo el sistema, no hay defensa en profundidad — hay un único punto de falla disfrazado de estrategia de seguridad.**

La seguridad debe ser **proactiva, en capas, consistente en todo el sistema, y verificada de forma continua** — no simplemente "un escaneo que corrió antes del último release".
