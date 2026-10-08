// Metodología — proceso real, verificación, tecnologías y pruebas.

import type { Seccion } from './tipos';
import { METRICAS } from './metricas';
import { TECNOLOGIAS_EN_USO, TECNOLOGIAS_PREVISTAS } from './tecnologias';

const filaTech = (t: (typeof TECNOLOGIAS_EN_USO)[number]) => [
	{ texto: t.nombre, icono: t.icono },
	t.version,
	t.rol
];

/** Símbolo exportado `SECCION_METODOLOGIA`. */
export const SECCION_METODOLOGIA: Seccion = {
	id: 'metodologia',
	numero: '5',
	title: 'Metodología',
	bloques: [
		{
			tipo: 'parrafo',
			texto:
				'Se trabajó por iteraciones cortas entre el 16 y el 19/09/2026 (ver cronograma en la sección 7): cada unidad parte de un caso de uso definido por el autor, se investiga en el código real, se implementa en cambios pequeños y se verifica antes de cerrar. Un cambio no se considera terminado porque compila, sino cuando su necesidad, alcance, evidencia y verificación son conocidos; la no-modificación también es un resultado válido y queda registrada. Declaración de uso de IA: se usó un asistente de IA para codificación (agente de programación) bajo dirección del autor; cada cambio propuesto fue verificado contra la aplicación real antes de aceptarse y el historial Git registra las revisiones.'
		},
		{
			tipo: 'parrafo',
			texto:
				'El control de versiones con Git es la fuente de verdad del quién, cuándo y porqué: commits en español que explican qué y por qué, historial lineal por funcionalidad y revisiones registradas como unidades de trabajo. El seguimiento académico se realiza por los turnos de pps.tfi.tup@frt.utn.edu.ar (mínimo 3 instancias; fechas en la sección 7).'
		}
	],
	subsecciones: [
		{
			id: 'tecnologias',
			numero: '5.1',
			title: 'Tecnologías y herramientas',
			bloques: [
				{
					tipo: 'parrafo',
					texto:
						'Cada elección se justifica frente a su alternativa en la tabla. Versiones tomadas de package.json; estado real verificado en disco (Tauri y la transcripción local de voz figuran como previstas porque no hay src-tauri/ ni dependencia de voz en el repo).'
				},
				{
					tipo: 'tabla',
					id: 'tecnologias-en-uso',
					cabeza: ['Tecnología', 'Versión', 'Rol en Posta'],
					leyenda: 'Tecnologías en uso.',
					rows: TECNOLOGIAS_EN_USO.filter(
						(t) => t.id !== 'git' && t.id !== 'bun' && t.id !== 'prettier'
					).map(filaTech)
				},
				{
					tipo: 'parrafo',
					texto:
						'Síntesis: el stack combina correctitud (TypeScript en ambos lados, validación con Valibot en cliente y servidor) con costo operativo nulo (todo abierto, PostgreSQL local, datos OSM sin API keys). Frente a alternativas generalistas (JWT, frameworks con virtual DOM, mapas pagos), se eligió en cada caso la herramienta que deja el mecanismo visible y auditable.'
				},
				{
					tipo: 'tabla',
					id: 'tecnologias-previstas',
					cabeza: ['Tecnología', 'Versión', 'Rol previsto'],
					leyenda: 'Tecnologías previstas (trabajo futuro).',
					rows: TECNOLOGIAS_PREVISTAS.map(filaTech)
				}
			]
		},
		{
			id: 'verificacion',
			numero: '5.2',
			title: 'Verificación y pruebas',
			bloques: [
				{
					tipo: 'parrafo',
					texto: `La verificación corre en dos pipelines: backend (bun test + tsc --noEmit) y frontend (bun run verify = tests + check de tipos + lint + build). Al ${METRICAS.fechaMedicion}: ${METRICAS.testsFrontend} tests de frontend en ${METRICAS.testsFrontendArchivos} archivos (utilidades, dominio, cliente HTTP) y ${METRICAS.testsBackend} tests de backend, todos en verde.`
				},
				{
					tipo: 'parrafo',
					texto:
						'Qué se prueba: reglas puras (validación, mapeo de payloads, geometría), contratos del cliente HTTP con fetch mockeado y datos de la carpeta (ids únicos, numeración, íconos válidos). Qué no: flujos con base real (requieren PostgreSQL en marcha) ni capturas de pantalla automatizadas (Anexo E).'
				}
			]
		}
	]
};
