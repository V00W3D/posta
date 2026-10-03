// Descripción — requerimientos, actores, casos de uso, alcance,
// limitaciones, cumplimiento, diseño y modelo (resumen).

import type { Seccion } from './tipos';

/** Símbolo exportado `SECCION_DESCRIPCION`. */
export const SECCION_DESCRIPCION: Seccion = {
	id: 'descripcion',
	numero: '4',
	title: 'Descripción del Proyecto',
	bloques: [],
	subsecciones: [
		{
			id: 'requerimientos',
			numero: '4.1',
			title: 'Requerimientos funcionales y no funcionales',
			bloques: [
				{
					tipo: 'tabla',
					id: 'req-funcionales',
					cabeza: ['ID', 'Requerimiento', 'Estado'],
					leyenda: 'Requerimientos funcionales.',
					rows: [
						['RF-01', 'Registro de usuarios con validación', 'Cumple'],
						['RF-02', 'Login con sesión por dispositivo', 'Cumple'],
						['RF-03', 'Logout con revocación de sesión', 'Cumple'],
						['RF-04', 'Alta de postas con categoría y ubicación', 'Cumple'],
						['RF-05', 'Listado con búsqueda y filtros', 'Cumple'],
						['RF-06', 'Detalle de posta', 'Cumple'],
						['RF-07', 'Resolución de postas propias o por reclamo', 'Cumple'],
						['RF-08', 'Baja lógica de postas propias', 'Cumple'],
						['RF-09', 'Catálogo único de categorías', 'Cumple'],
						['RF-10', 'Verificación de punto contra zonas', 'Cumple'],
						['RF-11', 'Edición de contenido y ABM de usuarios', 'Cumple']
					]
				},
				{
					tipo: 'tabla',
					id: 'req-no-funcionales',
					cabeza: ['ID', 'Requerimiento', 'Estado'],
					leyenda: 'Requerimientos no funcionales.',
					rows: [
						['RNF-01', 'Mutaciones solo con sesión válida', 'Cumple'],
						['RNF-02', 'Validación en cliente y servidor', 'Cumple'],
						['RNF-03', 'Passwords con Argon2id, nunca en claro', 'Cumple'],
						['RNF-04', 'Tokens opacos con hash SHA-256 en base', 'Cumple'],
						['RNF-05', 'Errores con sobre {error:{code,message}}', 'Cumple'],
						['RNF-06', 'Interfaz en español, tema claro, responsive', 'Cumple'],
						['RNF-07', 'Trazabilidad de desarrollo en Git', 'Cumple']
					]
				}
			]
		},
		{
			id: 'actores-casos',
			numero: '4.2',
			title: 'Actores y casos de uso',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Actores: visitante (solo lectura pública), vecino registrado (publica, edita, resuelve y da de baja lo propio; resuelve por reclamo lo ajeno) y administrador (lista usuarios, cambia roles y da bajas lógicas vía /admin/users).'
				},
				{
					tipo: 'lista',
					items: [
						'CU-01 Registrarse e iniciar sesión.',
						'CU-02 Publicar una posta con categoría y ubicación verificada.',
						'CU-03 Buscar y filtrar la cartelera.',
						'CU-04 Resolver una posta (propia o por reclamo).',
						'CU-05 Dar de baja una posta propia.',
						'CU-06 Verificar si un punto está en zona publicada.'
					]
				},
				{
					tipo: 'figura',
					id: 'fig-casos-uso',
					svg: 'usecase',
					leyenda: 'Casos de uso por actor.',
					fuente: 'Elaboración propia.'
				}
			]
		},
		{
			id: 'alcance',
			numero: '4.3',
			title: 'Alcance y limitaciones',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Alcance: API REST completa para el ciclo de vida de la posta (detalle, edición, resolución y baja), cliente web como SPA estática con panel admin en /admin y login en el cliente, verificación geográfica sobre el departamento Capital, verificación de email/teléfono con código y recupero de clave con token. Limitaciones explícitas: sin agente de IA por voz o imagen, sin borradores con endpoint, listados paginados con límite de 50 resultados por página y piloto en una sola ciudad.'
				}
			]
		},
		{
			id: 'cumplimiento',
			numero: '4.4',
			title: 'Matriz de cumplimiento de requisitos del TFI',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Se informa con precisión qué exige la normativa y en qué estado está, sin maquillaje: lo pendiente figura como pendiente.'
				},
				{
					tipo: 'tabla',
					id: 'matriz-cumplimiento',
					cabeza: ['Requisito', 'Evidencia', 'Estado'],
					leyenda: 'Matriz de cumplimiento.',
					rows: [
						['Sistema real y ejecutable', 'API + cliente + base en este repo', 'Cumple'],
						[
							'ABM de usuarios',
							'Alta (register), baja lógica y cambio de rol vía /admin/users',
							'Cumple'
						],
						[
							'Roles Admin/Usuario',
							'Rol modelado + control de acceso exigido en /admin/*',
							'Cumple'
						],
						[
							'CRUD de postas',
							'Alta, lectura (lista + detalle), edición, resolución, baja',
							'Cumple'
						],
						['Persistencia real', 'PostgreSQL con 30 tablas', 'Cumple'],
						['95 hs reloj', 'Estimación declarada en sección 7', 'En curso'],
						['3 seguimientos', 'Turnos por pps.tfi.tup@frt.utn.edu.ar', 'Pendiente']
					]
				}
			]
		},
		{
			id: 'diseno',
			numero: '4.5',
			title: 'Diseño y arquitectura',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'El sistema se compone de tres contenedores reales —SPA SvelteKit, API Hono (Bun) y PostgreSQL— y dos previstos —empaquetado instalable y transcripción local de voz— punteados en la figura. Cada contenedor responde la pregunta de dónde se ejecuta cada responsabilidad.'
				},
				{
					tipo: 'figura',
					id: 'fig-contexto',
					svg: 'contexto',
					leyenda: 'Contexto: actores y sistemas externos.',
					fuente: 'Elaboración propia (C4 nivel 1).'
				},
				{
					tipo: 'figura',
					id: 'fig-contenedores',
					svg: 'contenedores',
					leyenda: 'Contenedores: SPA, API, base y sistemas externos.',
					fuente: 'Elaboración propia (C4 nivel 2).'
				},
				{
					tipo: 'parrafo',
					texto:
						'El backend se organiza por módulos con una sola dirección de dependencias: rutas (qué expone cada endpoint: método, ruta y acceso), controladores, servicios (la lógica de cada operación) y base de datos vía Drizzle con esquema tipado. La validación con Valibot es común y los endpoints no contienen ceremonia.'
				},
				{
					tipo: 'figura',
					id: 'fig-capas',
					svg: 'capas',
					leyenda: 'Capas del backend y dirección de dependencias.',
					fuente: 'Elaboración propia.'
				},
				{
					tipo: 'parrafo',
					texto:
						'La autenticación usa sesión opaca en cookie HttpOnly con tabla única de tokens y rotación con detección de robo que revoca la familia: en base solo viven hashes y revocar es marcar una fila. Las contraseñas usan Argon2id y el panel /admin reserva sus rutas al rol administrador. El flujo se detalla en la secuencia de registro y login.'
				},
				{
					tipo: 'figura',
					id: 'fig-flujo-auth',
					svg: 'auth',
					leyenda: 'Secuencia de registro y login con verificación Argon2id.',
					fuente: 'Elaboración propia.'
				},
				{
					tipo: 'figura',
					id: 'fig-publicar',
					svg: 'publicar',
					leyenda: 'Secuencia de publicación con verificación de zona.',
					fuente: 'Elaboración propia.'
				},
				{
					tipo: 'figura',
					id: 'fig-resolver',
					svg: 'resolver',
					leyenda: 'Secuencia de resolución con control de autoría.',
					fuente: 'Elaboración propia.'
				},
				{
					tipo: 'figura',
					id: 'fig-ciclo',
					svg: 'ciclo',
					leyenda: 'Ciclo de vida de una posta.',
					fuente: 'Elaboración propia.'
				},
				{
					tipo: 'parrafo',
					texto:
						'Los errores salen con un único sobre {error:{code,message}} y la validación ocurre en ambos lados: el cliente anticipa con las mismas reglas y el servidor decide. El frontend usa design system propio con tokens claros y tipografías del sistema (condensada para titulares, sans para texto).'
				}
			]
		},
		{
			id: 'modelo-resumen',
			numero: '4.6',
			title: 'Modelo de datos (resumen)',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Posta es una red social hiperlocal con mapa por parcelas, dicha sin vueltas: cada usuario y cada grupo tiene su caja en una ciudad compartida —una parcela persistente que no se mueve cuando otros se dan de baja— y publica postas (lo que vende, busca, encontró o quiere avisar) con categoría de un catálogo único, ubicación validada contra zonas publicadas y un ciclo de vida con resolución. Treinta tablas en cuatro dominios: identidad (roles, sexes, users, user_names, user_atributos, tokens —tabla única de sesión, verificación y recupero— y parcelas), contenido (categorias, plantillas, zones, postas, posta_items, posta_mensajes, posta_interacciones —guardados, adhesiones y reacciones unificadas—, posta_reportes, posta_vistas, reportes y medios), social y grupos (grupos, grupo_miembros, vinculos, notificaciones, conversaciones con lecturas y estado) y soporte (user_ajustes, rate_contadores, idem_claves, auditoria y ciudad_seq). Sin tablas de borradores ni endpoints de borradores o voz. Sin vistas, funciones ni triggers en el backend actual. Borrado lógico en lugar de físico; la sesión es un único token opaco en cookie HttpOnly con rotación cada 15 minutos y detección de robo (el reuso fuera de la gracia revoca la familia entera). El diccionario completo y el DER están en el Anexo C.'
				}
			]
		}
	]
};
