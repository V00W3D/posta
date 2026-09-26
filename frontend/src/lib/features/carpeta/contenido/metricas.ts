// TYPE: Declarative/Data
// ROLE: Cifras medidas del repo — única fuente para números en la carpeta.
// RESPONSIBILITY: Centralizar cada cifra con su fecha de medición. Nada de
//                  números hardcodeados repetidos en las secciones.
//                  Endpoints = entradas del registro único
//                  (backend/src/utils/routes.rs::all_routes): 9 de auth
//                  (register, login, logout, 4 verify, 2 recovery) + 16 de postas
//                  (listar, detalle, crear, editar, posicion, reservar, resolver,
//                  vivo, borrar, 2 mensajes, encuentro, categorías,
//                  plantilla, zona/verificar, zonas) + 4 de borradores
//                  (crear, turno, publicar, descartar) + 1 de voz
//                  (POST /voz/transcribir, WAV→texto whisper-tiny local) +
//                  3 de admin (listar, rol, baja) + GET/HEAD / de salud = 35.
// DEFINES: METRICAS (medido el 26/09/2026).

export type Metrica = { valor: number; etiqueta: string; unidad?: string };
export const METRICAS_SISTEMA: Record<string, Metrica> = {
	testsFrontend: { valor: 122, etiqueta: 'Tests frontend', unidad: '' },
	testsFrontendArchivos: { valor: 13, etiqueta: 'Archivos de test FE' },
	endpoints: { valor: 35, etiqueta: 'Endpoints' },
	tablas: { valor: 16, etiqueta: 'Tablas' },
	vistas: { valor: 4, etiqueta: 'Vistas' },
	funcionesDb: { valor: 4, etiqueta: 'Funciones DB' },
	triggersDb: { valor: 7, etiqueta: 'Triggers' },
	testsBackend: { valor: 47, etiqueta: 'Tests backend' }
} as const;

/** Cifras verificadas en el repo el 26/09/2026. Si cambian, se cambian acá. */
export const METRICAS = {
	fechaMedicion: '26/09/2026',
	testsFrontend: 122,
	testsFrontendArchivos: 13,
	testsBackend: 47,
	endpoints: 35,
	tablas: 16,
	vistas: 4,
	funcionesDb: 4,
	triggersDb: 7,
	horasTfiExigidas: 95,
	seguimientosMinimos: 3
} as const;
