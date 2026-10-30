// TYPE: Declarative/Data
// ROLE: Portada de la carpeta — datos institucionales.
// RESPONSIBILITY: Proyecto, autor, carrera, institución, tutor y fecha.
// DEFINES: PORTADA.

import type { Portada } from './tipos';

/** Símbolo exportado `PORTADA`. */
export const PORTADA: Portada = {
	tipo: 'Manual técnico',
	subtitulo: 'Red social de código abierto',
	proyecto: 'Posta',
	autor: 'Victor Leandro Navarro',
	legajo: '61550',
	dni: '47356699',
	carrera: 'Tecnicatura Universitaria en Programación (TUP) — Plan 2024',
	institucion: 'UTN · Facultad Regional Tucumán (FRT)',
	tutor: 'Ing. Ruth Díaz Lamberti — Prof. Raúl Politi',
	fecha: '23 de noviembre de 2026'
};

/** Portada del manual de usuario (documento separado). */
export const PORTADA_MANUAL: Portada = {
	...PORTADA,
	tipo: 'Manual de usuario',
	subtitulo: 'Guía de uso de Posta'
};
