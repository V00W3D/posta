// TYPE: Declarative/Data
// ROLE: Cifras medidas del repo — única fuente para números en la carpeta.
// RESPONSIBILITY: Centralizar cada cifra con su fecha de medición. Nada de
//                  números hardcodeados repetidos en las secciones.
//                  Endpoints = rutas reales del backend (Hono):
//                  10 de auth (register, login, logout, refresh,
//                  4 verify, 2 recovery) + 20 de postas (listar,
//                  detalle, crear, editar, posicion, resolver, borrar,
//                  2 mensajes, encuentro, guardar×2, guardados,
//                  categorías, plantilla, zonas,
//                  zona/verificar) + 3 de admin (listar, rol, baja) +
//                  12 de mundo (feed, plots, foto×2, bio×2, atributos×4,
//                  perfil, mapa×2; sin renombre: las cajas no tienen nombre) +
//                  2 de salud (GET /, GET /lista) + HEAD / +
//                  GET /openapi.json = 51. Sin borradores ni voz.
// DEFINES: METRICAS y METRICAS_SISTEMA (medido el 28/09/2026).

export type Metrica = { valor: number; etiqueta: string; unidad?: string };
export const METRICAS_SISTEMA: Record<string, Metrica> = {
	testsFrontend: { valor: 153, etiqueta: 'Tests frontend', unidad: '' },
	testsFrontendArchivos: { valor: 16, etiqueta: 'Archivos de test FE' },
	endpoints: { valor: 51, etiqueta: 'Endpoints' },
	tablas: { valor: 21, etiqueta: 'Tablas' },
	vistas: { valor: 0, etiqueta: 'Vistas' },
	funcionesDb: { valor: 0, etiqueta: 'Funciones DB' },
	triggersDb: { valor: 0, etiqueta: 'Triggers' },
	testsBackend: { valor: 81, etiqueta: 'Tests backend' }
};

/** Cifras verificadas en el repo el 28/09/2026. Si cambian, se cambian acá. */
export const METRICAS = {
	fechaMedicion: '28/09/2026',
	testsFrontend: METRICAS_SISTEMA.testsFrontend.valor,
	testsFrontendArchivos: METRICAS_SISTEMA.testsFrontendArchivos.valor,
	testsBackend: METRICAS_SISTEMA.testsBackend.valor,
	endpoints: METRICAS_SISTEMA.endpoints.valor,
	tablas: METRICAS_SISTEMA.tablas.valor,
	vistas: METRICAS_SISTEMA.vistas.valor,
	funcionesDb: METRICAS_SISTEMA.funcionesDb.valor,
	triggersDb: METRICAS_SISTEMA.triggersDb.valor,
	horasTfiExigidas: 95,
	seguimientosMinimos: 3
} as const;
