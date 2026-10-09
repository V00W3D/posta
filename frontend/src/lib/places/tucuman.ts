// TYPE: Data
// ROLE: Catálogo de lugares de Tucumán para sugerir ubicaciones.
// RESPONSIBILITY: Nombres de plazas, barrios y localidades (zona aproximada,
//   nunca exacta: privacidad por diseño, sin rastreo de IP ni GPS).
// MAIN OPERATION: PLACES (lista) + suggestPlaces (filtro por prefijo).

/** Lugar sugerible: nombre público y su área aproximada. */
export type Place = { nombre: string; area: string };

/** Plazas, barrios y localidades del Gran San Miguel (nombres públicos). */
export const PLACES: Place[] = [
	{ nombre: 'Plaza Independencia', area: 'B° Centro' },
	{ nombre: 'Parque 9 de Julio', area: 'B° Norte' },
	{ nombre: 'Peatonal Muñecas', area: 'B° Centro' },
	{ nombre: 'Casa Histórica', area: 'B° Centro' },
	{ nombre: 'Plaza Urquiza', area: 'B° Norte' },
	{ nombre: 'Plaza Belgrano', area: 'B° Sur' },
	{ nombre: 'Parque Guillermina', area: 'B° Sur' },
	{ nombre: 'Mercado del Norte', area: 'B° Norte' },
	{ nombre: 'Mercofrut', area: 'Los Pocitos' },
	{ nombre: 'Terminal de Ómnibus', area: 'B° Sur' },
	{ nombre: 'B° Centro', area: 'San Miguel' },
	{ nombre: 'B° Norte', area: 'San Miguel' },
	{ nombre: 'B° Sur', area: 'San Miguel' },
	{ nombre: 'Villa Alem', area: 'San Miguel' },
	{ nombre: 'Ciudadela', area: 'San Miguel' },
	{ nombre: 'La Floresta', area: 'San Miguel' },
	{ nombre: 'B° Jardín', area: 'San Miguel' },
	{ nombre: 'Villa Luján', area: 'San Miguel' },
	{ nombre: 'B° San Martín', area: 'San Miguel' },
	{ nombre: 'Villa Mariano Moreno', area: 'Las Talitas' },
	{ nombre: 'Yerba Buena', area: 'Yerba Buena' },
	{ nombre: 'Cebil Redondo', area: 'Yerba Buena' },
	{ nombre: 'Tafí Viejo', area: 'Tafí Viejo' },
	{ nombre: 'Lomas de Tafí', area: 'Tafí Viejo' },
	{ nombre: 'Las Talitas', area: 'Las Talitas' },
	{ nombre: 'Los Pocitos', area: 'Tafí Viejo' },
	{ nombre: 'Banda del Río Salí', area: 'Banda del Río Salí' },
	{ nombre: 'Alderetes', area: 'Alderetes' },
	{ nombre: 'El Manantial', area: 'Lules' },
	{ nombre: 'San Pablo', area: 'Lules' },
	{ nombre: 'Villa Carmela', area: 'Yerba Buena' },
	{ nombre: 'San José', area: 'Yerba Buena' },
	{ nombre: 'Los Ralos', area: 'Cruz Alta' },
	{ nombre: 'San Andrés', area: 'Cruz Alta' },
	{ nombre: 'Raco', area: 'Tafí Viejo' },
	{ nombre: 'El Cadillal', area: 'Tafí Viejo' },
	{ nombre: 'Cerro San Javier', area: 'Yerba Buena' },
	{ nombre: 'Jardín Botánico', area: 'Yerba Buena' }
];

