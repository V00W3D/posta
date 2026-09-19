// TYPE: Declarative/Data
// ROLE: Cifras medidas del repo — única fuente para números en la carpeta.
// RESPONSIBILITY: Centralizar cada cifra con su fecha de medición. Nada de
//                  números hardcodeados repetidos en las secciones.
// DEFINES: METRICAS (medido el 19/09/2026).

/** Cifras verificadas en el repo el 19/09/2026. Si cambian, se cambian acá. */
export const METRICAS = {
	fechaMedicion: '19/09/2026',
	testsFrontend: 29,
	testsFrontendArchivos: 4,
	testsBackend: 4,
	endpoints: 11,
	tablas: 15,
	vistas: 4,
	funcionesDb: 4,
	triggersDb: 7,
	horasTfiExigidas: 95,
	seguimientosMinimos: 3
} as const;
