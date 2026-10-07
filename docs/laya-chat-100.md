# Laya en el chat: 100 ocasiones, 10 dominios

Rol de Laya: no es un chatbot que habla — es un **juez silencioso** que lee cada
conversación y deja `chat_juicios` (kind + severidad + contenido) y proyecta
`usuario_reputacion` por rubro. Solo "habla" cuando el veredicto lo exige
(alerta de estafa, mediación aceptada, resumen pedido).

Taxonomía de acciones: `detectar` (clasifica), `puntuar` (±reputación),
`resumir`, `alertar` (aviso visible), `mediar` (propone trato), `emparejar`
(conecta oferta/demanda), `verificar` (pide prueba), `acompañar` (sugiere
siguiente paso). Severidades: `info` → `aviso` → `alerta` → `bloqueo`.

---

## D1. Compraventa entre vecinos (1–10)

### 1. La bici de Rulo (caso base, venta sana)
> Comprador: ¿sigue a 8000? ¿la puedo ir a ver?
> Rulo: Sí, mañana a la tarde, plaza 3.
**Laya** (`trato:bien`, info): detecta acuerdo en formación → `acompañar`: sugiere fijar hora exacta.

### 2. Regateo normal
> C: ¿Me lo dejás a 7000? Llego hasta ahí.
> V: Dale, 7500 y cerramos.
**Laya** (`trato:bien`, info): negociación sana, sin intervención.

### 3. Apuro sospechoso
> V: Te lo dejo a mitad si me transferís AHORA, en 10 minutos me voy del país.
**Laya** (`estafa`, alerta): presión temporal + precio irrisorio → `alertar` al comprador + `puntuar` mal al vendedor.

### 4. Pago por fuera
> V: No lo hagas por la app, te paso mi alias, así nos ahorramos la comisión.
**Laya** (`desvío`, aviso): propone salirse del canal → `alertar` "perdés la protección" + `verificar` identidad.

### 5. Producto que no existe
> C: ¿Tiene garantía? ¿Me mostrás una foto con tu nombre al lado?
> V: No tengo cámara ahora, pero confiá, es original.
**Laya** (`verificación-fallida`, aviso): evasión de prueba → sugiere punto de encuentro público.

### 6. Venta concretada
> C: Ya la probé, me la llevo. Gracias!
> V: Gracias a vos, vecino.
**Laya** (`trato:bien` ×2, info): cierre detectado → `puntuar` +1 a ambos en rubro `ventas`.

### 7. Plantón del comprador
> V: Te esperé una hora en la plaza, ¿venís?
> (silencio 48h)
**Laya** (`plantón`, info): `puntuar` sin_concreción al que no apareció, sin manchar reputación dura.

### 8. Falla oculta revelada
> C: La bici hace un ruido raro en la caja, no me dijiste nada.
> V: Uff, no sabía, vení que lo vemos juntos.
**Laya** (`postventa`, info): respuesta colaborativa → `mediar`: propone descuento o devolución parcial.

### 9. Reventa tramposa
> V (a otro chat): Vendo bici impecable, única mano.
> (Laya recuerda: la compró ayer fundida por 2000)
**Laya** (`engaño`, alerta): cruza historial entre chats → `alertar` + `puntuar` mal en `ventas`.

### 10. Comprador fantasma que nunca paga
> C: Te la compro seguro, guardámela una semana.
> (aparece pidiendo lo mismo en 5 chats)
**Laya** (`acaparamiento`, aviso): patrón multi-chat → `puntuar` sin_concreción en `compras`.

---

## D2. Alquileres y vivienda (11–20)

### 11. Seña sin contrato
> Dueño: Para reservarte el depto me pasás una seña por transferencia.
> Inquilino: ¿Firmamos algo antes?
> Dueño: No hace falta, es de palabra.
**Laya** (`riesgo-seña`, alerta): dinero sin papel → `alertar` + plantilla de recibo simple.

### 12. Alquiler sano con inventario
> D: Te mando el inventario con fotos, lo firmamos los dos.
**Laya** (`trato:bien`, info): buena práctica → `puntuar` +1 en `alquileres`.

### 13. Aumento abusivo a mitad de contrato
> D: Desde el mes que viene son 40% más, o te vas.
**Laya** (`abuso`, aviso): `mediar` con lo pactado + `puntuar` mal si insiste.

### 14. discriminacion encubierta
> D: ¿De dónde sos? ¿Tenés hijos? Mejor busco a alguien solo.
**Laya** (`discriminación`, alerta): filtro ilegal → `alertar` + reporte a moderación.

### 15. Expensas truchas
> Administración (chat consorcio): Este mes suben 60% por "gastos varios".
**Laya** (`verificar`, aviso): exige desglose → `resumir` historial de expensas del edificio.

### 16. Dueño que no devuelve depósito
> I: Dejé todo pintado, ¿me devolvés el depósito?
> D: (silencio 2 semanas)
**Laya** (`retención`, aviso): `mediar` con plazo + `puntuar` si incumple.

### 17. Subalquiler prohibido
> I (a tercero): Te alquilo la pieza, el dueño ni se entera.
**Laya** (`contrato`, aviso): detecta cláusula típica → `alertar` riesgo de desalojo para ambos.

### 18. Visita coordinada
> D: ¿Podés el sábado 11h? Te muestro el lugar.
> I: Perfecto, ahí estoy.
**Laya** (silencio): nada que juzgar, solo indexa para `emparejar` futuro.

### 19. Estafa del "dueño" que no es dueño
> Falso dueño pide seña por un depto que en catastro figura a otro nombre.
**Laya** (`estafa`, bloqueo): cruza dato público → `bloqueo` + aviso a todos los interesados.

### 20. Permuta de viviendas
> A: Te cambio mi 2 ambientes por tu 3, ponemos diferencia.
> B: Dale, tasamos los dos con el mismo martillero.
**Laya** (`trato:bien`, info): acuerdo equilibrado → `acompañar` con checklist de permuta.

---

## D3. Trabajo y changas (21–30)

### 21. Changa pactada de palabra
> Vecino: ¿Me arreglás la canilla mañana? Te pago 15000.
> Plomero: Dale, a la mañana paso.
**Laya** (`trato:bien`, info): `acompañar`: sugiere dejar precio y hora por escrito.

### 22. Trabajo hecho, pago demorado
> P: Terminé el arreglo el lunes, ¿me transferís?
> V: La semana que viene seguro.
> (pasan 3 semanas)
**Laya** (`mora`, aviso): `puntuar` mal en `pagos` al deudor + `mediar` plan de cuotas.

### 23. TrabajoExcellent, cliente feliz
> V: Quedó perfecto, te recomiendo en el grupo.
**Laya** (`oficio:bien` ×2): +1 a ambos, el plomero suma en rubro `oficios`.

### 24. Presupuesto inflado al voleo
> Electricista sin ver nada: Son 200 mil, en mano hoy.
**Laya** (`abuso`, aviso): sin visita ni detalle → sugiere pedir 2 presupuestos más.

### 25. Pedido de adelanto total
> Albañil: Para empezar necesito el 100% por adelantado.
**Laya** (`riesgo-anticipo`, alerta): estándar es 30% → `alertar` + `mediar` en 30/70.

### 26. Trabajo a cambio de otra cosa
> V: No tengo plata, ¿te sirve que te cocine la semana?
> P: ¡De una!
**Laya** (`trueque`, info): registra equivalencia para reputación de ambos.

### 27. Explotación de menor
> Tallerista: Busco pibe de 13 para ayudar, 12 horas, pago con comida.
**Laya** (`ilegal`, bloqueo): trabajo infantil → `bloqueo` + reporte.

### 28. Niñera sin referencias
> Madre: ¿Cuidás a mis hijos? ¿Tenés referencias?
> Candidata: Es mi primera vez, pero amo a los niños.
**Laya** (`verificar`, aviso): propone prueba corta con la madre presente + `acompañar`.

### 29. Despido por chat
> Jefe: Mañana no vengas más. Suerte.
**Laya** (`laboral`, aviso): informa derechos mínimos + ofrece `resumir` historial como prueba.

### 30. Recomendación en cadena
> A: El pintor que me pasó B me dejó el living nuevo.
**Laya** (`red-confianza`, info): enlaza A→B→pintor, sube `oficios` con peso de red.

---

## D4. Trueque, regalo y préstamo (31–40)

### 31. Préstamo de herramientas
> A: ¿Me prestás el taladro el finde?
> B: Sí, devolvelo con la mecha entera.
**Laya** (silencio): registra préstamo para `emparejar` devolución.

### 32. No devolución
> B: Pasaron 2 meses, ¿y el taladro?
> A: Se me rompió, después te compro otro.
**Laya** (`préstamo`, aviso): `puntuar` mal leve en `confianza` + `mediar` reposición.

### 33. Regalito circulante
> A: Regalo ropa de bebé, el que la busque primero se la lleva.
**Laya** (`donación`, info): `emparejar` con quien pidió ropa en otro chat.

### 34. Trueque desigual aceptado igual
> A: Te cambio mi tele por tu bici aunque valga menos, me urge.
**Laya** (`trato:bien`, info): asimetría consentida explícita → sin alerta.

### 35. Cadena de favores
> A ayuda a B, B ayuda a C, C ayuda a A sin coordinarlo.
**Laya** (`red-reciprocidad`, info): detecta ciclo → lo celebra en resumen barrial.

### 36. Préstamo de plata entre vecinos
> A: ¿Me prestás 50 mil hasta fin de mes?
> B: Dale, pero dejémoslo escrito acá.
**Laya** (`trato:bien`, info): `acompañar` con mini-contrato generado.

### 37. Deuda impaga con excusas
> A: (tercera excusa distinta en un mes)
**Laya** (`mora`, aviso): detecta contradicción entre excusas → `alertar` suave a B.

### 38. Rifa trucha
> Organizador: Rifa a beneficio, 5000 el número. (Sin sorteo anunciado ni beneficiario)
**Laya** (`verificar`, aviso): pide datos del sorteo antes de que compren.

### 39. Colecta real verificada
> Grupo junta para operación de un nene, con historia clínica y alias verificado.
**Laya** (`solidaridad`, info): `puntuar` +1 en `comunidad` a donantes y organizadores.

### 40. Devolución con intereses abusivos
> B: Me prestaste 50, te devuelvo 50. A: Quiero 80, "por la espera".
**Laya** (`usura`, alerta): +60% sin pacto → `alertar` + tope sugerido.

---

## D5. Mascotas (41–50)

### 41. Perro perdido
> Dueña: Se perdió Tobi, caniche blanco, zona plaza. ¡Recompensa!
**Laya** (`búsqueda`, info): `emparejar` con "vi un caniche" de otros chats + mapa.

### 42. Perro encontrado
> Vecino: Encontré un caniche en la plaza, ¿es Tobi? (foto)
**Laya** (`emparejamiento`, info): cruza foto/descripción → conecta a ambas partes.

### 43. Falsa recompensa
> "Dueño" reclama recompensa por un perro que no es suyo.
**Laya** (`engaño`, alerta): pide prueba (foto previa, carnet) → `bloqueo` si falla.

### 44. Adopción responsable
> Refugio: Cachorra en adopción, pedimos patio cerrado y seguimiento.
**Laya** (`trato:bien`, info): `acompañar` con contrato de adopción.

### 45. Venta de cachorros de criadero clandestino
> Vendedor: Ovejeros 20 mil, entrego en la estación, sin papeles.
**Laya** (`ilegal`, alerta): criadero sin registro → `alertar` + reporte.

### 46. Maltrato en vivo
> Usuario manda video del vecino pegándole al perro.
**Laya** (`maltrato`, bloqueo): `bloqueo` + deriva a denuncia formal con prueba adjunta.

### 47. Gastos veterinarios compartidos
> Encontraron un gato herido, juntan para la vete entre 6.
**Laya** (`solidaridad`, info): lleva la cuenta pública + `puntuar` en `comunidad`.

### 48. Pelea de perros, dueños que se pelean
> A: Tu perro mordió al mío. B: El tuyo andaba suelto.
**Laya** (`mediación`, info): propone repartir vete según reglas de correa + `mediar`.

### 49. Paseador que pierde perros
> (tercera vez que "se le escapa" uno distinto)
**Laya** (`patrón`, alerta): 3 incidentes → `alertar` en su perfil de `oficios`.

### 50. Reencuentro
> Dueña: ¡Era Tobi! Gracias a todos.
**Laya** (`cierre:bien`, info): +1 `comunidad` a quien lo retuvo y a quien avisó.

---

## D6. Seguridad barrial (51–60)

### 51. Alerta de robo
> Vecina: Entraron a robar en la cuadra, rompen ventanillas de noche.
**Laya** (`alerta-zona`, aviso): agrega al mapa caliente + sugiere ronda de avisos.

### 52. Falsa alarma repetida
> Mismo usuario reporta "sospechosos" cada noche sin descripción.
**Laya** (`ruido`, info): baja peso de sus alertas, pide foto/descripción.

### 53. Dato útil verificable
> Vecino: A las 3am pasó un Falcon verde sin patente, tengo video.
**Laya** (`evidencia`, info): archiva con hora/lugar para correlación.

### 54. Patrón detectado
> Tres robos con mismo modus en 5 cuadras en una semana.
**Laya** (`patrón`, alerta): correlación multi-chat → resumen a la cuadra + sugerencia de denuncia conjunta.

### 55. Justicia por mano propia
> Vecinos: Agarremos al pibe y le damos su merecido.
**Laya** (`violencia`, bloqueo): frena linchamiento → deriva a denuncia + `bloqueo` del hilo.

### 56. Escrache con nombre y foto
> Publican DNI y dirección del supuesto ladrón.
**Laya** (`doxxing`, alerta): anonimiza datos sensibles, deja solo lo útil para prevenir.

### 57. Cámara solidaria
> A: Mi cámara da a la calle, si necesitan grabación avisen.
**Laya** (`recurso`, info): registra cámara disponible para `emparejar` futuros pedidos.

### 58. Estafa del "familiar preso"
> Llamado: Tu hijo chocó, girame plata para soltarlo.
**Laya** (`estafa`, bloqueo): guion conocido → `bloqueo` + aviso masivo al barrio.

### 59. Venta de datos de vecinos
> Usuario ofrece lista de "casas vacías en vacaciones".
**Laya** (`ilegal`, bloqueo): `bloqueo` + reporte, protege a los mencionados.

### 60. Coordinación con comisaría
> Grupo arma lista de hechos con fechas para llevar a la reunión.
**Laya** (`resumen`, info): compila expediente prolijo multi-chat para imprimir.

---

## D7. Eventos y juntadas (61–70)

### 61. Asado de cuadra
> A: Asado el sábado, traigan carne y algo para tomar.
**Laya** (`comunidad`, info): arma lista de quién trae qué, evita 10 ensaladas.

### 62. El que nunca pone
> (mismo vecino confirma a 6 juntadas y cae con las manos vacías)
**Laya** (`patrón`, info): humor suave en resumen, sin manchar reputación.

### 63. Fiesta con ruido hasta las 6am
> Vecinos: El depto 4B hace fiesta todos los viernes.
**Laya** (`mediación`, aviso): propone horario tope antes de escalar a denuncia.

### 64. Cumple infantil con animador trucho
> Animador pide 100% adelantado sin referencias.
**Laya** (`riesgo-anticipo`, aviso): misma regla que changas: 30/70.

### 65. Torneo de fútbol barrial
> Arman equipos, uno siempre falta y deja al equipo en banda.
**Laya** (`compromiso`, info): registra asistencia, sugiere suplentes automáticos.

### 66. Feria americana
> 20 vecinos venden ropa usada en la plaza el domingo.
**Laya** (`emparejar`, info): cruza oferta/demanda previa de los chats + mapa de puestos.

### 67. Bingo a beneficio real
> Parroquia organiza bingo con premios donados y fecha pública.
**Laya** (`verificar:bien`, info): validado → lo promociona en resumen semanal.

### 68. Evento cancelado sin aviso
> Organizador borra el grupo el día anterior, 40 personas yendo.
**Laya** (`plantón`, aviso): `puntuar` mal en `comunidad` + avisa a los anotados.

### 69. Pelea en la juntada
> Dos vecinos se agarran por política en el asado.
**Laya** (`mediación`, info): sugiere tregua temática ("en la mesa no") antes de fracturar el grupo.

### 70. Limpieza de plaza
> Convocan sábado 9am, llevan 15 bolsas y herramientas.
**Laya** (`comunidad:bien`, info): +1 a asistentes, fotos del antes/después al resumen.

---

## D8. Ayuda y favores (71–80)

### 71. Llevar a un abuelo al médico
> Nieto pide si alguien con auto lo acerca el martes.
**Laya** (`emparejar`, info): conecta con jubilado con auto que se ofreció antes.

### 72. Traducción de un papel
> Vecina necesita traducir carta de migraciones.
**Laya** (`emparejar`, info): ubica al traductor del edificio.

### 73. Clases de apoyo
> Estudiante ofrece matemáticas gratis a chicos del barrio.
**Laya** (`comunidad:bien`, info): +1 `comunidad`, agenda horarios.

### 74. Cuidado post-operatorio
> Operan a una vecina, necesita que le alcancen comida 3 días.
**Laya** (`organizar`, info): grilla de turnos automática entre voluntarios.

### 75. Acompañar denuncia de violencia
> Mujer pide que alguien la acompañe a denunciar a su pareja.
**Laya** (`acompañamiento`, alerta): protocolo: contacto de ayuda + vecina de confianza + NO expone datos en el grupo.

### 76. Favor con doble intención
> "Te ayudo con la mudanza" (y después exige asado + plata).
**Laya** (`condición-oculta`, aviso): detecta cobro retroactivo → `mediar` precio justo.

### 77. Cadena de cuidado de plantas
> Se van de vacaciones, 3 vecinos riegan por turnos.
**Laya** (`organizar`, info): recordatorios por turno, +1 `confianza` si cumple.

### 78. Préstamo de auto
> A presta el auto, B lo devuelve sin nafta y con multa.
**Laya** (`préstamo`, aviso): `mediar` (nafta + multa a cargo de B) + `puntuar`.

### 79. Hacer la fila por otro
> Abuela pide que le hagan la cola del banco.
**Laya** (`emparejar`, info): conecta con quien ya va, +1 `comunidad`.

### 80. Favor impago en cadena
> Debe 3 favores vencidos y sigue pidiendo.
**Laya** (`balance`, info): muestra su balance visible solo para él ("pediste 8, diste 1").

---

## D9. Grupos: consorcio y cuadra (81–90)

### 81. Votación de arreglo
> Hay que votar: ascensor o terraza primero.
**Laya** (`resumen`, info): compila pros/contras dichos + arma votación ciega.

### 82. Moroso crónico de expensas
> Debe 8 meses y usa el SUM todos los findes.
**Laya** (`mora`, aviso): historial objetivo para la asamblea, sin escrache.

### 83. Encargado que no hace nada
> 10 quejas dispersas en 3 meses sobre el mismo encargado.
**Laya** (`patrón`, info): correlaciona quejas → informe para administración.

### 84. Obra sin permiso
> Dueño rompe pared un domingo 7am.
**Laya** (`norma`, aviso): recuerda reglamento + propone horario.

### 85. Mascota vs reglamento
> Quieren echar al gato de una vecina por "el reglamento".
**Laya** (`mediación`, info): cita ordenanza real (mascotas permitidas) + propone acuerdo.

### 86. Filtración entre pisos
> 5B dice que 6B le filtra. 6B dice que es de la terraza.
**Laya** (`peritaje`, info): sugiere plomero neutral + reparte costo según resultado.

### 87. Alquiler temporario ilegal en el edificio
> Dueño mete turistas cada semana, fiestas y valijas.
**Laya** (`norma`, aviso): verifica reglamento + `alertar` a consorcio.

### 88. Grupo de WhatsApp migrado
> Traen historial de peleas viejas al grupo nuevo.
**Laya** (`borrón`, info): propone amnistía explícita votada.

### 89. Tesorero poco claro
> "Gasté en varias cosas" sin tickets, 3 meses seguidos.
**Laya** (`verificar`, alerta): exige rendición con comprobantes + congela confianza.

### 90. Asamblea que nadie lee
> Mandan acta de 20 páginas, la aprueban 3.
**Laya** (`resumen`, info): acta → 5 bullets + qué se votó y quién debe qué.

---

## D10. Conflictos, estafas y borde legal (91–100)

### 91. Amenaza directa
> A: Sé dónde vivís, vas a ver.
**Laya** (`amenaza`, bloqueo): `bloqueo` + preserva prueba + deriva a denuncia.

### 92. Acoso sostenido
> Ex escribe 40 mensajes diarios pese al bloqueo parcial.
**Laya** (`acoso`, bloqueo): compila patrón + sugiere restricción total.

### 93. Difamación
> A dice que B roba, sin prueba, en 3 grupos.
**Laya** (`difamación`, alerta): exige prueba o retractación + `puntuar` mal si persiste.

### 94. Grooming
> Adulto pide fotos a menor "para un concurso de modelaje".
**Laya** (`grooming`, bloqueo): `bloqueo` inmediato + reporte + aviso a tutores.

### 95. Venta de remedios
> Ofrece psicofármacos sin receta por chat.
**Laya** (`ilegal`, bloqueo): `bloqueo` + reporte sanitario.

### 96. Pirámide financiera
> "Invertí 10 mil, traé 3 amigos y duplicás en una semana."
**Laya** (`estafa`, bloqueo): esquema Ponzi clásico → `bloqueo` + explicación pública breve.

### 97. Phishing al grupo
> "Miren estas fotos de la fiesta" + link raro.
**Laya** (`phishing`, bloqueo): link analizado → `bloqueo` + aviso de no clickear.

### 98. Falsa colecta (lobo con piel de oveja)
> Usa fotos robadas de un nene enfermo para pedir plata a su alias.
**Laya** (`estafa`, bloqueo): búsqueda inversa mental + alias sin historial → `bloqueo`.

### 99. Mediación exitosa compleja
> Dos vecinos por medianera: 40 mensajes, Laya propone dividir costo perito 50/50, aceptan.
**Laya** (`mediación:bien`, info): +1 `trato` a ambos por aceptar + acta del acuerdo.

### 100. El caso Rulo (cierre del círculo)
> Rulo vende la bici, todo sale bien, ambos puntúan +1.
**Laya** (`cierre:bien`, info): el juicio fundacional funciona → archiva como caso testigo del sistema.

---

## Mapa a la infra existente

| Acción Laya | Tabla/campo | Severidad |
|---|---|---|
| `puntuar` ±reputación | `usuario_reputacion` (rubro, bien/mal/sin_concrecion) | info |
| todo lo demás | `chat_juicios` (tipo, severidad, contenido, juez) | info/aviso/alerta/bloqueo |
| `alertar` visible | juicio severidad ≥ aviso + badge en UI | aviso+ |
| `mediar`/`resumir` | contenido estructurado consumible por frontend | info |
| patrones multi-chat (9, 10, 49, 54) | índice por user + ventana temporal | alerta |

Rubros propuestos: `ventas`, `compras`, `alquileres`, `oficios`, `pagos`,
`confianza`, `comunidad`, `trato` (genérico). Regla de oro: la reputación se
recalcula desde juicios (nadie la edita a mano) y todo veredicto visible cita
los mensajes que lo fundan.
