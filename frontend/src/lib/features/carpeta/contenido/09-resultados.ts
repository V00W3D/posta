// Resultados — objetivos, beneficios, impacto, riesgos y cierre.

import type { Seccion } from './tipos';

/** Símbolo exportado `SECCION_RESULTADOS`. */
export const SECCION_RESULTADOS: Seccion = {
	id: 'resultados',
	numero: '10',
	title: 'Resultados Esperados',
	bloques: [
		{
			tipo: 'tabla',
			id: 'resultados-esperados',
			cabeza: ['Dimensión', 'Resultado esperado', 'Cómo se reconoce'],
			leyenda: 'Resultados esperados del proyecto.',
			rows: [
				['Producto', 'Aplicación operativa con identidad, publicación, conversación y moderación.', 'Recorrido completo con datos de demostración.'],
				['Usuario', 'Publicar con audiencia explícita, encontrar por fecha, conversar y moderar sin ranking.', 'Recorrido por historia y estados de carga, error y vacío.'],
				['IA', 'La IA etiqueta las publicaciones y vigila los chats de compra y venta.', 'Caso de moderación con etiquetas y veredicto.'],
				['Conocimiento', 'Arquitectura reproducible y deuda declarada.', 'Repositorio con migraciones, seed y registro de trabajo.']
			]
		}
	],
	subsecciones: [
		{
			id: 'objetivos',
			numero: '10.1',
			title: 'Objetivos verificados',
			bloques: [
				{
					tipo: 'tabla',
					id: 'objetivos-verificados',
					cabeza: ['Objetivo', 'Resultado observado', 'Verificación', 'Estado'],
					leyenda: 'Objetivos del proyecto y su verificación.',
					rows: [
						['OE-01 Cuentas y sesiones', 'Alta, verificación, login, TOTP, recupero, exportación y baja con restauración.', 'Recorrido completo de identidad y prueba de restauración.', 'Cumplido'],
						['OE-02 Publicación y feed', 'Cuatro canales, bloques, audiencia, edición, resolución y búsqueda cronológica.', 'Publicación en cada canal y búsqueda por texto, autor y fecha.', 'Cumplido'],
						['OE-03 Red y privacidad', 'Seguimiento, cercanos, vínculos, bloqueo, silencio y nueve niveles de audiencia.', 'Matriz de visibilidad y prueba con cuentas privadas.', 'Cumplido'],
						['OE-04 Interacción', 'Reacciones, adhesiones, guardados, encuestas, comentarios y avisos.', 'Recorrido de interacción y comprobación de voto único.', 'Cumplido'],
						['OE-05 Conversación', 'Mensajes directos con solicitud, audio, cierre bilateral y encuentros; grupos con roles, invitaciones y traspaso de propiedad.', 'Conversación completa con aceptación, audio y cierre.', 'Cumplido'],
						['OE-06 Moderación e IA', 'Reportes, cola, veredictos, suspensión, auditoría y etiquetas automáticas.', 'Caso de reporte a veredicto con auditoría de la acción.', 'Cumplido'],
						['OE-07 Aplicación en navegador', 'Cliente web con estados de carga, error y vacío; empaquetado pendiente.', 'Recorrido en navegador con los dos temas.', 'Parcial']
					]
				}
			]
		},
		{
			id: 'impacto',
			numero: '10.2',
			title: 'Impacto',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'En el uso, Posta deja un recorrido completo: una persona publica con audiencia explícita, encuentra contenido por fecha, conversa en grupos, coordina un trato y cuenta con una moderación que deja rastro. La aplicación funciona con datos de demostración y cada historia tiene un recorrido verificable.'
				},
				{
					tipo: 'parrafo',
					texto:
						'En la arquitectura, el aporte es la integración de la IA dentro del ciclo de vida: etiqueta cada publicación y vigila los chats de compra y venta, orienta sin reemplazar la decisión humana. Esa integración, más que la cantidad de funciones, es lo que distingue a Posta de una red social convencional.'
				},
				{
					tipo: 'parrafo',
					texto:
						'En lo académico, el repositorio conserva migraciones, contratos y registro de trabajo. El valor para otra cohorte no está en copiar la aplicación, sino en ver cómo se sostuvo una decisión de producto y cómo se verificó cada historia antes de darla por cerrada.'
				}
			]
		},
		{
			id: 'riesgos-futuro',
			numero: '10.3',
			title: 'Riesgos, limitaciones y trabajo futuro',
			bloques: [
				{ tipo: 'subtitulo', texto: 'Riesgos' },
				{
					tipo: 'tabla',
					id: 'matriz-riesgos',
					cabeza: ['Riesgo', 'Probabilidad', 'Impacto', 'Mitigación y estado'],
					leyenda: 'Riesgos identificados durante el proyecto.',
					rows: [
						['Caída del modelo local de IA', 'Media', 'Alto', 'Las etiquetas se muestran como orientativas y la aplicación sigue funcionando sin ellas.'],
						['Pérdida de ritmo por desarrollo individual', 'Alta', 'Medio', 'Sprint único con backlog visible y revisiones periódicas con la tutora.'],
						['Falla del entorno durante la demostración', 'Baja', 'Alto', 'Seed reproducible y recorrido de respaldo preparado.']
					]
				},
				{ tipo: 'subtitulo', texto: 'Limitaciones' },
				{
					tipo: 'tabla',
					id: 'limitaciones-resultados',
					cabeza: ['Limitación', 'Efecto'],
					leyenda: 'Límites del alcance entregado.',
					rows: [
						['Agente de voz', 'No hay transcripción ni respuestas por voz.'],
						['Borradores', 'La publicación se guarda al enviar, sin borrador previo.'],
						['Federación', 'Posta es centralizada; no se conecta con ActivityPub.'],
						['Paquete instalable', 'Se ejecuta en entorno de desarrollo, sin instalador.'],
						['Listados', 'Máximo de 50 resultados por página.'],
						['Feed', 'Orden cronológico, sin ranking ni recomendación.']
					]
				},
				{ tipo: 'subtitulo', texto: 'Trabajo futuro' },
				{
					tipo: 'tabla',
					id: 'trabajo-futuro',
					cabeza: ['Pendiente', 'Por qué queda fuera', 'Próximo paso'],
					leyenda: 'Trabajo pendiente para una entrega posterior.',
					rows: [
						['Agente de voz', 'Requiere transcripción y un modelo adicional.', 'Integrar el servicio de voz y probar el flujo completo.'],
						['Paquete instalable', 'Hoy la aplicación se ejecuta desde el entorno de desarrollo.', 'Empaquetar el cliente y definir la instalación.'],
						['Federación', 'El alcance definido es una red centralizada.', 'Evaluar ActivityPub y la moderación entre servidores.'],
						['Paginación por cursor', 'Los listados usan un máximo fijo de 50 resultados.', 'Reemplazar el desplazamiento por un cursor por fecha.']
					]
				}
			]
		},
		{
			id: 'cierre-lecciones',
			numero: '10.4',
			title: 'Cierre y lecciones aprendidas',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Mi paso por la Universidad Tecnológica Nacional empezó con PSeint y siguió con C#, Java, JavaScript, HTML y CSS. En esos dos años aprendí tanto las malas prácticas como las buenas, y sobre todo aprendí a distinguirlas. Esa base me permitió construir una identidad propia como desarrollador; cuando terminé las materias sentí que la facultad no era suficiente y seguí estudiando por mi cuenta. Ese esfuerzo se vio en los últimos cuatrimestres, donde rendí con una soltura que no tenía al principio.'
				},
				{
					tipo: 'parrafo',
					texto:
						'El primer TFI no salió como esperaba. La profesora Nadia Petrelli lo rechazó por ser demasiado básico. En ese momento no tenía una visión clara de lo que quería hacer cuando me graduara y, entre la presión por aprobar y otras cosas, regularicé la materia. Después dediqué buena parte de 2026 a investigar, probar y construir proyectos propios. Hice varios intentos de TFI; ninguno me convencía. Necesitaba algo que pudiera defender con convicción. El miedo a volver a fallar estuvo presente todo el tiempo, pero fue también lo que me empujó a formarme en serio.'
				},
				{
					tipo: 'parrafo',
					texto:
						'De ese recorrido salió una definición que hoy me ordena: busco soberanía tecnológica. No quiero depender de otros para usar la tecnología; quiero, algún día, construir software y hardware libres de esas dependencias. En lo profesional me inclino por el backend, no por el frontend; me siento cómodo resolviendo datos, contratos, seguridad y arquitectura. Mi objetivo es trabajar como freelancer o emprender, antes que someterme a una jerarquía que nunca me resultó natural.'
				},
				{
					tipo: 'parrafo',
					texto:
						'Posta nació de esa búsqueda, pero el proyecto me enseñó algo que no estaba en el código: a sostener un alcance. Empecé con una red social llena de funciones y, en las revisiones con Ruth, entendí que el valor estaba en una idea concreta, la IA dentro del ciclo de vida, con reglas explícitas y sin ranking. Aceptar recortes —grupos, cuentas de empresa, ayudas y alertas— fue más difícil que programar, pero ordenó el trabajo. También aprendí a medir con Planning Poker, PERT y Function Points, y a no dar una historia por cerrada hasta recorrerla en la aplicación.'
				},
				{
					tipo: 'parrafo',
					texto:
						'El proyecto me dejó varias certezas. La primera: la perfección no existe. Un producto perfecto nunca va a existir; lo que importa es satisfacer la necesidad del cliente. El ego de querer hacer todo bien puede condenar un proyecto a no terminar. Las librerías cambian, el código queda deprecado, la interfaz que uno considera correcta puede no gustarle al cliente. El mundo no se detiene y obliga a seguirle el ritmo. La segunda: los errores no son el fin del mundo. Programar permite corregir; una cirugía a una computadora no es una cirugía a una persona. Esa tolerancia es la que permite mejorar.'
				},
				{
					tipo: 'parrafo',
					texto:
						'En el camino aprendí a depurar, a pensar la ciberseguridad, a hashear contraseñas, a diseñar bases de datos, a ordenar carpetas y responsabilidades, a trabajar con APIs y contratos, a transportar datos entre cliente y servidor, a usar metodologías ágiles y a organizar mi propio código. También aprendí programación orientada a objetos; al principio me gustaba, con el tiempo aprendí a odiarla, y esa decisión hoy forma parte de mi identidad como desarrollador. No es una lista de tecnologías: es la caja de herramientas con la que puedo resolver problemas distintos.'
				},
				{
					tipo: 'parrafo',
					texto:
						'Agradezco al profesor Matías Chocobar, al profesor Raúl Politi, al ingeniero Moris —que falleció este año— y a la ingeniera Ruth Díaz Lamberti, que junto con Raúl hizo posible que completara este trabajo, justo lo que más me costaba. Agradezco a mi madre, que pagó cada cuota y fue sostén en todo el camino. Agradezco a la facultad por abrirme la puerta: mi experiencia fue excelente, sin problemas con la institución; los roces, cuando los hubo, fueron con compañeros, no con la facultad. Y agradezco a mis compañeros por los buenos momentos y por las manos que me dieron cuando las necesité.'
				},
				{
					tipo: 'parrafo',
					texto:
						'Me llevo la marca de estos años, las clases, las discusiones, los proyectos que no salieron y los que sí. Este trabajo final fue uno de esos trabajos que dejan huella. Me llevo, sobre todo, la certeza de que el miedo también puede ser una forma de formación: mientras lo tenía, seguí estudiando. Hoy puedo decir que sé qué quiero hacer con lo que aprendí y que el próximo paso —entrar a Ingeniería en Sistemas— no me encuentra sin herramientas. Gracias.'
				}
			]
		}
	]
};

/** Símbolo exportado `SECCION_REGISTRO`. */
export const SECCION_REGISTRO: Seccion = {
	id: 'registro-visual',
	numero: '2',
	title: 'Registro visual de la aplicación',
	bloques: [
		{
			tipo: 'parrafo',
			texto:
				'Capturas tomadas en la aplicación en funcionamiento, a 1440 px de ancho: base con datos de prueba en los cuatro canales y sesión de demostración con datos no personales.'
		},
		{
			tipo: 'captura',
			id: 'fig-captura-red',
			src: '/capturas/manual-feed.png',
			leyenda: 'Red con datos (tema oscuro) — publicaciones y filtros por canal.',
			fuente: 'Captura 1440 px, tema oscuro.'
		},
		{
			tipo: 'captura',
			id: 'fig-captura-formulario',
			src: '/capturas/manual-publicar.png',
			leyenda: 'Formulario de publicación.',
			fuente: 'Captura 1440 px.'
		},
		{
			tipo: 'captura',
			id: 'fig-captura-vacio',
			src: '/capturas/estado-vacio.png',
			leyenda: 'Estado vacío con filtro sin resultados.',
			fuente: 'Captura 1440 px.'
		},
		{
			tipo: 'captura',
			id: 'fig-captura-detalle',
			src: '/capturas/manual-detalle.png',
			leyenda: 'Detalle de una publicación con datos de autor.',
			fuente: 'Captura 1440 px.'
		}
	]
};
