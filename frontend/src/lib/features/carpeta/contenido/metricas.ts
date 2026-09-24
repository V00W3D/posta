// TYPE: Declarative/Data
// ROLE: Cifras medidas del repo — única fuente para números en la carpeta.
// RESPONSIBILITY: Centralizar cada cifra con su fecha de medición. Nada de
//                  números hardcodeados repetidos en las secciones.
//                  Endpoints = entradas del registro único
//                  (backend/src/utils/routes.rs::all_routes): 7 de auth
//                  (register, login, logout, 4 verify) + 6 de postas
//                  (listar, crear, resolver, borrar, categorías, zona) +
//                  GET/HEAD / de salud = 15.
// DEFINES: METRICAS (medido el 24/09/2026).

export type Metrica = { valor: number; etiqueta: string; unidad?: string };
export const METRICAS_SISTEMA: Record<string, Metrica> = {
	testsFrontend: { valor: 79, etiqueta: 'Tests frontend', unidad: '' },
	testsFrontendArchivos: { valor: 9, etiqueta: 'Archivos de test FE' },
	endpoints: { valor: 15, etiqueta: 'Endpoints' },
	tablas: { valor: 14, etiqueta: 'Tablas' },
	vistas: { valor: 4, etiqueta: 'Vistas' },
	funcionesDb: { valor: 4, etiqueta: 'Funciones DB' },
	triggersDb: { valor: 7, etiqueta: 'Triggers' },
	testsBackend: { valor: 12, etiqueta: 'Tests backend' }
} as const;

/** Cifras verificadas en el repo el 24/09/2026. Si cambian, se cambian acá. */
export const METRICAS = {
	fechaMedicion: '24/09/2026',
	testsFrontend: 79,
	testsFrontendArchivos: 9,
	testsBackend: 12,
	endpoints: 15,
	tablas: 14,
	vistas: 4,
	funcionesDb: 4,
	triggersDb: 7,
	horasTfiExigidas: 95,
	seguimientosMinimos: 3
} as const;
