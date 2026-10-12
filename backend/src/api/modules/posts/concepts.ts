// TAG-03: expansión semántica por ontología local (sin IA, costo cero).
// RESPONSIBILITY: dado el texto, devolver etiquetas CORRECTAS aunque no estén
// escritas: sinónimos (bici), hiperónimos (vehículo) y atributos (titanio).
// El LLM y los keywords solo rellenan; el concepto manda primero.

type Concept = { match: string[]; tags: string[]; unless?: string[] };

// Base curada a mano: match en minúsculas sin acentos; tags en español real.
const CONCEPTS: Concept[] = [
	// Vehículos.
	{ match: ['bicicleta', 'bici', 'cleta', 'bmx', 'mountain bike', 'playera', 'todoterreno', 'todo terreno'], tags: ['bicicleta', 'bici', 'vehículo', '2 ruedas'] },
	{ match: ['moto', 'motocicleta', 'scooter', 'cicbmotor'], tags: ['moto', 'vehículo', '2 ruedas'] },
	{ match: ['auto', 'coche', 'vehiculo', 'sedan', 'hatchback', 'suv', 'pickup', 'camioneta'], tags: ['auto', 'vehículo', '4 ruedas'] },
	{ match: ['camion', 'colectivo', 'tractor'], tags: ['camión', 'vehículo', 'transporte'] },
	{ match: ['monopatin', 'patineta', 'skate', 'rollers', 'patines'], tags: ['patines', 'deporte', '2 ruedas'] },
	{ match: ['casco'], tags: ['casco', 'protección', 'seguridad'] },
	{ match: ['cubierta', 'neumatico', 'llanta', 'rueda'], tags: ['rueda', 'repuesto', 'vehículo'] },
	// Tecnología.
	{ match: ['placa de video', 'tarjeta grafica', 'gpu', 'geforce', 'radeon', 'rtx', 'gtx', 'rx'], tags: ['placa de video', 'gpu', 'hardware'] },
	{ match: ['notebook', 'laptop', 'netbook'], tags: ['notebook', 'computadora', 'hardware'] },
	{ match: ['pc', 'computadora', 'cpu', 'gabinete', 'escritorio'], tags: ['computadora', 'hardware'] },
	{ match: ['procesador', 'ryzen', 'intel', 'core i'], tags: ['procesador', 'hardware'] },
	{ match: ['memoria ram', 'disco rigido', 'ssd', 'disco solido'], tags: ['componente', 'hardware'] },
	{ match: ['celular', 'telefono', 'smartphone', 'iphone', 'samsung', 'xiaomi'], tags: ['celular', 'teléfono', 'electrónica'] },
	{ match: ['monitor', 'pantalla', 'televisor', 'tv', 'smart tv'], tags: ['pantalla', 'electrónica'] },
	{ match: ['teclado', 'mouse', 'auriculares', 'parlante', 'joystick'], tags: ['accesorio', 'electrónica'] },
	{ match: ['consola', 'playstation', 'xbox', 'nintendo'], tags: ['consola', 'videojuegos'] },
	{ match: ['impresora', 'router', 'modem', 'cargador'], tags: ['accesorio', 'electrónica'] },
	// Hogar.
	{ match: ['heladera', 'refrigerador', 'freezer'], tags: ['heladera', 'electrodoméstico', 'hogar'] },
	{ match: ['lavarropas', 'secarropas', 'lavavajillas'], tags: ['lavarropas', 'electrodoméstico', 'hogar'] },
	{ match: ['cocina', 'horno', 'microondas', 'anafe'], tags: ['cocina', 'electrodoméstico', 'hogar'] },
	{ match: ['mueble', 'mesa', 'silla', 'sillon', 'ropero', 'placard', 'estanteria', 'escritorio', 'cama', 'colchon', 'cajonera'], tags: ['mueble', 'hogar'] },
	{ match: ['lampara', 'ventilador', 'estufa', 'calefactor', 'aire acondicionado'], tags: ['climatización', 'hogar'] },
	{ match: ['vajilla', 'olla', 'sarten', 'cubiertos'], tags: ['cocina', 'hogar'] },
	// Ropa.
	{ match: ['zapatilla', 'botin', 'bota', 'sandalia', 'ojota'], tags: ['calzado', 'ropa'] },
	{ match: ['campera', 'camperon', 'buzo', 'sueter', 'pullover'], tags: ['abrigo', 'ropa'] },
	{ match: ['jean', 'pantalon', 'bermuda', 'short'], tags: ['pantalón', 'ropa'] },
	{ match: ['remera', 'camisa', 'chomba', 'vestido', 'pollera'], tags: ['prenda', 'ropa'] },
	// Deporte y aire libre.
	{ match: ['pelota', 'balon'], tags: ['pelota', 'deporte'] },
	{ match: ['raqueta', 'paleta', 'mancuerna', 'pesa', 'barra'], tags: ['entrenamiento', 'deporte'] },
	{ match: ['carpa', 'bolsa de dormir', 'mochila', 'conservadora'], tags: ['camping', 'aire libre'] },
	{ match: ['guitarra', 'bajo', 'piano', 'teclado musical', 'bateria', 'trompeta', 'violin'], tags: ['instrumento', 'música'] },
	// Mascotas y niños.
	{ match: ['perro', 'cachorro', 'caniche', 'labrador', 'gato', 'gatito', 'loro', 'conejo', 'hamster'], tags: ['mascota', 'animal'] },
	{ match: ['pecera', 'jaula', 'cucha', 'alimento balanceado'], tags: ['mascota', 'accesorio'] },
	{ match: ['cochecito', 'cuna', 'juguete', 'muneca', 'peluche', 'triciclo'], tags: ['infantil', 'niños'] },
	// Inmuebles.
	{ match: ['casa', 'departamento', 'ph', 'terreno', 'lote', 'galpon', 'local comercial', 'oficina'], tags: ['inmueble', 'propiedad'], unless: ['todo terreno', 'todoterreno'] },
	{ match: ['alquiler', 'alquila'], tags: ['alquiler', 'inmueble'] },
	// Materiales (atributos que califican cualquier producto).
	{ match: ['titanio'], tags: ['titanio', 'metal'] },
	{ match: ['aluminio'], tags: ['aluminio', 'metal'] },
	{ match: ['acero', 'inoxidable'], tags: ['acero', 'metal'] },
	{ match: ['carbono', 'fibra de carbono'], tags: ['carbono', 'material'] },
	{ match: ['madera', 'roble', 'pino', 'melamina'], tags: ['madera', 'material'] },
	{ match: ['cuero', 'ecocuero'], tags: ['cuero', 'material'] },
	{ match: ['plastico'], tags: ['plástico', 'material'] },
	{ match: ['vidrio', 'ceramica', 'porcelana'], tags: ['cerámica', 'material'] },
	{ match: ['oro', 'plata'], tags: ['metal precioso', 'joya'] }
];

/** Símbolo exportado `conceptTokens`. Palabras de los conceptos detectados (los keywords no las repiten). */
export const conceptTokens = (text: string): Set<string> => {
	const plano = plan(text);
	const out = new Set<string>();
	for (const c of CONCEPTS) {
		if (c.unless?.some((u) => plano.includes(` ${u} `))) continue;
		if (!c.match.some((m) => plano.includes(` ${m} `))) continue;
		for (const m of c.match) for (const w of m.split(' ')) out.add(w);
	}
	return out;
};

const plan = (text: string): string =>
	` ${text
		.toLowerCase()
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.replace(/[^a-z0-9]+/g, ' ').trim()} `;
/** Símbolo exportado `expandConcepts`. Etiquetas de los conceptos detectados, en orden. */
export const expandConcepts = (text: string): string[] => {
	const plano = plan(text);
	const seen = new Set<string>();
	const out: string[] = [];
	for (const c of CONCEPTS) {
		if (c.unless?.some((u) => plano.includes(` ${u} `))) continue;
		if (!c.match.some((m) => plano.includes(` ${m} `))) continue;
		// Dentro del concepto vale exacto: bici convive con bicicleta.
		for (const t of c.tags) {
			if (seen.has(t)) continue;
			seen.add(t);
			out.push(t);
		}
	}
	return out;
};
