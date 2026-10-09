// Lista curada de zonas para el canal mercado: el vendedor elige país y
// provincia solo para filtrar por zona. No hay GPS, IP ni mapa: nadie sabe
// de dónde es el otro hasta que lo cuenten en el chat. Texto libre vale
// para lo que no esté acá (Rusia entera no sirve como filtro, su óblast sí).

/** País sugerido (value = label; el usuario puede escribir otro). */
export type Country = { nombre: string };

/** Países comunes en la red (orden alfabético, Argentina primero). */
export const PAISES: Country[] = [
	{ nombre: 'Argentina' },
	{ nombre: 'Bolivia' },
	{ nombre: 'Brasil' },
	{ nombre: 'Chile' },
	{ nombre: 'Colombia' },
	{ nombre: 'Ecuador' },
	{ nombre: 'España' },
	{ nombre: 'Estados Unidos' },
	{ nombre: 'México' },
	{ nombre: 'Paraguay' },
	{ nombre: 'Perú' },
	{ nombre: 'Uruguay' },
	{ nombre: 'Venezuela' }
];

/** Provincias argentinas (la red nace en Tucumán, pero vende cualquiera). */
export const PROVINCIAS_AR: string[] = [
	'Buenos Aires',
	'Catamarca',
	'Chaco',
	'Chubut',
	'Córdoba',
	'Corrientes',
	'Entre Ríos',
	'Formosa',
	'Jujuy',
	'La Pampa',
	'La Rioja',
	'Mendoza',
	'Misiones',
	'Neuquén',
	'Río Negro',
	'Salta',
	'San Juan',
	'San Luis',
	'Santa Cruz',
	'Santa Fe',
	'Santiago del Estero',
	'Tierra del Fuego',
	'Tucumán',
	'Ciudad de Buenos Aires'
];
