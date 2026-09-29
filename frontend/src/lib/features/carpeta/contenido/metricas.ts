// TYPE: Declarative/Data
// ROLE: Cifras medidas del repo — única fuente para números en la carpeta.
// RESPONSIBILITY: Centralizar cada cifra con su fecha de medición. Nada de
//                  números hardcodeados repetidos en las secciones.
//                  Endpoints = rutas reales del backend (Hono, medidas el 29/09/2026):
//                  10 de auth (register, login, logout, me, 4 verify,
//                  2 recovery) + 19 de postas (listar, detalle, crear,
//                  editar, resolver, borrar, 2 mensajes, encuentro,
//                  adherir×2, guardar×2, reportar, guardados, categorías,
//                  plantilla, zonas, zona/verificar) + 14 de grupos (crear,
//                  ver, editar, baja, solicitar, invitar, aceptar, rechazar,
//                  salir, quitar, rol, transferir, miembros, membresía) +
//                  6 de admin (users, rol, baja, restaurar, reportes×2) +
//                  16 de mundo (feed, plots×2, foto×2, bio×2, nombres×2,
//                  atributos propios×2, atributos públicos, perfil,
//                  mapa×3) + GET / + HEAD / (liveness) + GET /lista
//                  (readiness) + GET /openapi.json = 69. Sin borradores
//                  ni voz (tablas de borradores eliminadas en FUND-07).
// DEFINES: METRICAS y METRICAS_SISTEMA (medido el 29/09/2026).

export type Metrica = { valor: number; etiqueta: string; unidad?: string };
export const METRICAS_SISTEMA: Record<string, Metrica> = {
	testsFrontend: { valor: 185, etiqueta: 'Tests frontend', unidad: '' },
	testsFrontendArchivos: { valor: 21, etiqueta: 'Archivos de test FE' },
	endpoints: { valor: 69, etiqueta: 'Endpoints' },
	tablas: { valor: 20, etiqueta: 'Tablas' },
	vistas: { valor: 0, etiqueta: 'Vistas' },
	funcionesDb: { valor: 0, etiqueta: 'Funciones DB' },
	triggersDb: { valor: 0, etiqueta: 'Triggers' },
	testsBackend: { valor: 66, etiqueta: 'Tests backend' }
};

/** Cifras verificadas en el repo el 29/09/2026. Si cambian, se cambian acá. */
// Backend: 66 pass + 117 skip (los de DB saltan sin TEST_PG_DB), 37 archivos.
export const METRICAS = {
	fechaMedicion: '29/09/2026',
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
