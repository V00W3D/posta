// TYPE: Declarative/Data
// ROLE: Catálogo único de mensajes de notificación en español.
// RESPONSIBILITY: Declara las plantillas ES por clave, con la misma redacción en todos los canales.
// DEFINES: PLANTILLAS (verificar_email, verificar_telefono, recovery, email_cambiado, sesion_nueva) y renderPlantilla.

export type PlantillaClave =
	| 'verificar_email'
	| 'verificar_telefono'
	| 'recovery'
	| 'email_cambiado'
	| 'sesion_nueva';

export type PlantillaDatos = Record<string, string>;

type Plantilla = {
	asunto: string;
	cuerpo: (d: PlantillaDatos) => string;
	/** Si lleva secreto (código/enlace): jamás va al log en prod. */
	secreto?: 'codigo' | 'enlace';
};

export const PLANTILLAS: Record<PlantillaClave, Plantilla> = {
	verificar_email: {
		asunto: 'Tu código de Posta',
		cuerpo: (d) => `Tu código de verificación es ${d.codigo}. Vence en 10 minutos.`,
		secreto: 'codigo'
	},
	verificar_telefono: {
		asunto: 'Tu código de Posta',
		cuerpo: (d) => `Tu código de verificación es ${d.codigo}. Vence en 10 minutos.`,
		secreto: 'codigo'
	},
	recovery: {
		asunto: 'Recuperá tu cuenta de Posta',
		cuerpo: (d) => `Abrí este enlace para elegir una clave nueva (vale 60 minutos): ${d.enlace}`,
		secreto: 'enlace'
	},
	email_cambiado: {
		asunto: 'Cambiaste tu email de Posta',
		cuerpo: () => 'Cambiaste el email de tu cuenta. Si no fuiste vos, recuperá tu cuenta cuanto antes.'
	},
	sesion_nueva: {
		asunto: 'Nueva sesión en Posta',
		cuerpo: (d) => `Se inició sesión en tu cuenta${d.detalle ? ` (${d.detalle})` : ''}. Si no fuiste vos, cambiá tu clave.`
	}
};

/** Rellena la plantilla; tira si falta un dato requerido. */
export const renderPlantilla = (clave: PlantillaClave, datos: PlantillaDatos): { asunto: string; texto: string } => {
	const p = PLANTILLAS[clave];
	if (!p) throw new Error(`Plantilla desconocida: ${clave}`);
	if (p.secreto === 'codigo' && !datos.codigo) throw new Error(`Plantilla ${clave}: falta «codigo»`);
	if (p.secreto === 'enlace' && !datos.enlace) throw new Error(`Plantilla ${clave}: falta «enlace»`);
	const texto = p.cuerpo(datos);
	if (/\{\{|\}\}|\$\{|undefined|null/.test(texto)) throw new Error(`Plantilla ${clave}: marcador sin reemplazar`);
	return { asunto: p.asunto, texto };
};
