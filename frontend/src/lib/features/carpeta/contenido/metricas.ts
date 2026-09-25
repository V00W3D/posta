// TYPE: Declarative/Data
// ROLE: Cifras medidas del repo — única fuente para números en la carpeta.
// RESPONSIBILITY: Centralizar cada cifra con su fecha de medición. Nada de
//                  números hardcodeados repetidos en las secciones.
//                  Endpoints = entradas del registro único
//                  (backend/src/utils/routes.rs::all_routes): 9 de auth
//                  (register, login, logout, 4 verify, 2 recovery) + 11 de postas
//                  (listar, detalle, crear, editar, resolver, reservar, borrar, categorías,
//                  plantilla, zona/verificar, zonas) + 1 de voz
//                  (POST /voz/transcribir, WAV→texto whisper-tiny local) +
//                  3 de admin (listar, rol, baja) + GET/HEAD / de salud = 26.
// DEFINES: METRICAS (medido el 24/09/2026).

export type Metrica = { valor: number; etiqueta: string; unidad?: string };
export const METRICAS_SISTEMA: Record<string, Metrica> = {
	testsFrontend: { valor: 79, etiqueta: 'Tests frontend', unidad: '' },
	testsFrontendArchivos: { valor: 9, etiqueta: 'Archivos de test FE' },
	endpoints: { valor: 26, etiqueta: 'Endpoints' },
	tablas: { valor: 15, etiqueta: 'Tablas' },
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
	endpoints: 26,
	tablas: 15,
	vistas: 4,
	funcionesDb: 4,
	triggersDb: 7,
	horasTfiExigidas: 95,
	seguimientosMinimos: 3
} as const;
