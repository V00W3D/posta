// Tablero del proyecto (backlog de Scrum) — capítulo 8: método, tarjetas TJ (póker), HU (partes del
// frontend), HU-A (flujos admin) y HD (un endpoint por tarjeta, generadas del
// registro real). TJ-16 (defensa oral) sigue en curso.

import type { GrupoRegistro, Seccion, Tarjeta } from './tipos';
import { HD_ROWS, HU_ROWS, HUA_ROWS } from './tablero-cards';
import { CU_ROWS } from './casos-uso';

// Propósito: los CU de una historia (regla 1 HU = 1 tarjeta = N CU).
/** Símbolo exportado `cusOf`. */
const cusOf = (hu: string): string[] => CU_ROWS.filter((r) => r[1] === hu).map((r) => r[0]);

// Propósito: el CU de cada flujo admin (todos cuelgan de HU-11).
/** Símbolo exportado `cusOfHua`. */
const cusOfHua = (id: string): string[] => {
	if (id === 'HU-A-04' || id === 'HU-A-05') return ['CU-38'];
	if (id === 'HU-A-06') return ['CU-39'];
	return ['CU-40'];
};

// Propósito: una fila de agregados (TJ/HU/HU-A) como tarjeta con su costo.
// Seguridad: `prioridad` solo admite los dos valores del tablero.
/** Símbolo exportado `toCard`. */
const toCard = (row: string[], linea: string, casos?: string[]): Tarjeta => ({
	id: row[0],
	titulo: row[1],
	historia: row[2],
	prioridad: row[3] === 'Alta' ? 'Alta' : 'Media',
	linea,
	estado: row[7],
	...(casos ? { casos } : {})
});

// Propósito: una fila HD como línea de registro de a una por tarjeta.
// El estado no viaja en la línea: el bloque declara que están terminadas.
/** Símbolo exportado `hdLine`. */
const hdLine = (row: string[]): string => {
	const name = row[1].includes(' (') ? row[1].slice(row[1].indexOf(' (') + 2, -1) : row[1];
	return `${row[0]} · ${name} · ${row[3]} · ${row[5]} h · ${row[6]} pts`;
};

// Propósito: agrupa las 258 HD por historia con sus totales al pie del grupo.
/** Símbolo exportado `hdGroups`. */
const hdGroups = (): GrupoRegistro[] => {
	const names = new Map(HU_ROWS.map((r) => [r[0], r[1]]));
	const byHU = new Map<string, string[][]>();
	for (const row of HD_ROWS) {
		const rows = byHU.get(row[2]) ?? [];
		rows.push(row);
		byHU.set(row[2], rows);
	}
	return [...byHU.entries()].map(([hu, rows]) => {
		const puntos = rows.reduce((n, r) => n + Number(r[6]), 0);
		const horas = rows.reduce((n, r) => n + Number(r[5]), 0);
		return {
			titulo: `${hu} · ${names.get(hu) ?? 'Transversal'} · ${rows.length} tarjetas · ${horas.toFixed(2)} h · ${puntos} pts`,
			lineas: rows.map(hdLine)
		};
	});
};

/** Símbolo exportado `SECCION_TABLERO`. */
export const SECCION_TABLERO: Seccion = {
	id: 'tablero',
	numero: '8',
	title: 'Backlog y seguimiento',
	bloques: [],
	subsecciones: [
		{
			id: 'metodo-tablero',
			numero: '8.1',
			title: 'Método y reglas del tablero',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Proyecto individual con Scrum (ver 7.1): el tablero es el backlog priorizado, trabajado por sprints de una semana con una sola tarjeta en curso. Vivió en Obsidian durante todo el proyecto: cada tarjeta era una nota con su bitácora, y moverla de columna dejaba registro de la decisión.'
				},
			{
				tipo: 'parrafo',
				texto:
					'Hay tres tipos de tarjeta.'
			},
			{
				tipo: 'tabla',
				id: 'tipos-tarjeta',
				cabeza: ['Tarjeta', 'Definición'],
				leyenda: 'Tipos de tarjeta del backlog.',
				rows: [
					['HU', 'una por historia de usuario: la tarjeta lista sus N casos de uso y suma las horas y puntos de sus HD'],
					['HU-A', 'flujo del panel admin con su CU, sin costo propio porque cuelga de HU-11'],
					['HD', 'trabajo verificable, generada del registro real con bun scripts/carpeta.ts tablero; cada endpoint da dos HD, HDB (backend) y HDF (grupo de componentes del frontend que lo consume)']
				]
			},
			{
				tipo: 'parrafo',
				texto:
					'Los puntos TJ del póker (66, sección 7.3) son otra técnica con otro propósito —estimar— y no se subdividen a posteriori.'
			},
				{
					tipo: 'parrafo',
					texto:
						'Cada HD lleva puntos por carga (lectura 1, escritura 2, administración 3) que se convierten a horas con la tarifa del tablero. El redondeo a 0.05 h (3 minutos) se compensa en las tarjetas de mayor carga, así el total cierra exacto en 95.0 h:'
				},
				{
					tipo: 'codigo',
					lenguaje: 'texto',
					texto: 'horas(HD) = puntos(HD) × 95 h / 430 pts   (tarifa 0.2209 h por punto)'
				},
				{
					tipo: 'parrafo',
					texto:
						'Al cierre solo queda en curso TJ-16 (defensa oral). Todo lo demás está terminado y verificado contra la aplicación real.'
				}
			]
		},
		{
			id: 'tarjetas-tj',
			numero: '8.2',
			title: 'Tarjetas TJ: unidades de trabajo',
			bloques: [
				{
					tipo: 'tarjetas',
					id: 'tablero-tj',
					leyenda: 'Tarjetas TJ: 15 terminadas, 1 en curso (66 puntos de póker).',
					grupos: [
						{
							titulo: 'Terminado (15)',
							tarjetas: [
								{ id: 'TJ-01', titulo: 'Registro, login, sesiones y segundo factor', historia: 'HU-01', prioridad: 'Alta', linea: '8 puntos de póker', estado: 'Terminado' },
								{ id: 'TJ-02', titulo: 'Publicación por canales con validación de mercado', historia: 'HU-02', prioridad: 'Alta', linea: '8 puntos de póker', estado: 'Terminado' },
								{ id: 'TJ-03', titulo: 'Feed, filtros y búsqueda viva', historia: 'HU-03', prioridad: 'Alta', linea: '8 puntos de póker', estado: 'Terminado' },
								{ id: 'TJ-04', titulo: 'Reacciones, adhesiones, guardados y encuestas', historia: 'HU-04', prioridad: 'Media', linea: 'Sin puntos (soporte)', estado: 'Terminado' },
								{ id: 'TJ-05', titulo: 'Comentarios en hilos', historia: 'HU-05', prioridad: 'Media', linea: 'Sin puntos (soporte)', estado: 'Terminado' },
								{ id: 'TJ-06', titulo: 'Resolución, edición y baja propia', historia: 'HU-06', prioridad: 'Media', linea: 'Sin puntos (soporte)', estado: 'Terminado' },
								{ id: 'TJ-07', titulo: 'Mensajes directos y encuentros', historia: 'HU-08', prioridad: 'Alta', linea: '5 puntos de póker', estado: 'Terminado' },
								{ id: 'TJ-08', titulo: 'Grupos y solicitudes', historia: 'HU-09', prioridad: 'Media', linea: '5 puntos de póker', estado: 'Terminado' },
								{ id: 'TJ-09', titulo: 'Notificaciones', historia: 'Transversal (HU-02 a HU-09)', prioridad: 'Media', linea: '3 puntos de póker', estado: 'Terminado' },
								{ id: 'TJ-10', titulo: 'Perfil, reputación y red', historia: 'HU-07', prioridad: 'Media', linea: '3 puntos de póker', estado: 'Terminado' },
								{ id: 'TJ-11', titulo: 'Ajustes, cuenta y exportación de datos', historia: 'HU-12', prioridad: 'Media', linea: '5 puntos de póker', estado: 'Terminado' },
								{ id: 'TJ-12', titulo: 'Administración, moderación y auditoría', historia: 'HU-10, HU-11', prioridad: 'Alta', linea: '8 puntos de póker', estado: 'Terminado' },
								{ id: 'TJ-13', titulo: 'Carpeta web y PDF', historia: 'Transversal', prioridad: 'Media', linea: '5 puntos de póker', estado: 'Terminado' },
								{ id: 'TJ-14', titulo: 'Tests, calidad y correcciones', historia: 'Transversal', prioridad: 'Alta', linea: '5 puntos de póker', estado: 'Terminado' },
								{ id: 'TJ-15', titulo: 'Despliegue, seed y documentación', historia: 'Transversal', prioridad: 'Media', linea: '3 puntos de póker', estado: 'Terminado' }
							]
						},
						{
							titulo: 'En curso (1)',
							tarjetas: [
								{ id: 'TJ-16', titulo: 'Defensa oral', historia: 'Transversal', prioridad: 'Alta', linea: 'Sin puntos (instancia académica)', estado: 'En curso' }
							]
						}
					]
				}
			]
		},
		{
			id: 'tarjetas-hu',
			numero: '8.3',
			title: 'Tarjetas HU: partes del frontend',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Una tarjeta por cada historia de usuario, con sus N casos de uso adentro (regla 1 HU = 1 tarjeta = N CU; los CU viven en 4.3). Las horas y los puntos de cada HU son la suma de sus HD (ver 8.5).'
				},
				{
					tipo: 'tarjetas',
					id: 'tablero-hu',
					leyenda: 'Tarjetas HU: 12 historias con 46 casos de uso, todas terminadas.',
					grupos: [
						{
							titulo: 'Terminado (12)',
							tarjetas: HU_ROWS.map((r) => toCard(r, `${r[4]} · ${r[5]} h · ${r[6]} pts`, cusOf(r[0])))
						}
					]
				}
			]
		},
		{
			id: 'tarjetas-hua',
			numero: '8.4',
			title: 'Tarjetas HU-A: flujos del panel admin',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Una tarjeta por cada flujo del panel /admin, con su caso de uso. Todas cuelgan de HU-11 y reutilizan sus endpoints, así que no llevan horas ni puntos propios: el costo ya está contado en HU-11 y en sus HD.'
				},
				{
					tipo: 'tarjetas',
					id: 'tablero-hua',
					leyenda: 'Tarjetas HU-A: 8 flujos del panel admin, todos terminados.',
					grupos: [
						{
							titulo: 'Terminado (8)',
							tarjetas: HUA_ROWS.map((r) => toCard(r, `${r[4]} · costo en HU-11`, cusOfHua(r[0])))
						}
					]
				}
			]
		},
		{
			id: 'tarjetas-hd',
			numero: '8.5',
			title: 'Tarjetas HD: un endpoint por tarjeta',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'258 tarjetas HD (129 HDB de backend + 129 HDF de frontend, una pareja por cada entrada del cliente generado en src/lib/core/rutas.ts), verificadas contra el Anexo B. Cada tarjeta lleva el sprint donde se cerró su HU (S1 fundación 16–22/09, S2 23–29/09, S3 30/09–06/10, S4 07–13/10; reconstruido de git log). Puntos: 430 en total; tarifa 0.2209 h por punto; total exacto 95.0 h (ver fórmula en 8.1). Todas terminadas.'
				},
				{
					tipo: 'registro',
					id: 'tablero-hd',
					leyenda: 'Registro HD: 258 tarjetas agrupadas por historia, todas terminadas, 95.0 h en total.',
					grupos: hdGroups()
				}
			]
		}
	]
};
