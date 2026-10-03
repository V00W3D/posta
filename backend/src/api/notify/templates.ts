// TYPE: Declarative/Data
// ROLE: Catálogo único de mensajes de notificación en español.
// RESPONSIBILITY: Declara las templates ES por clave, con la misma redacción en todos los canales.
// DEFINES: PLANTILLAS (verificar_email, verificar_telefono, recovery, email_cambiado, sesion_nueva) y renderPlantilla.

/** Clave de plantilla de notificación (verificación, recupero y avisos). */
export type PlantillaKey =
	| 'verificar_email'
	| 'verificar_telefono'
	| 'recovery'
	| 'email_cambiado'
	| 'sesion_nueva';

/** Datos para rellenar una plantilla (todo string). */
export type PlantillaDatos = Record<string, string>;

type Template = {
	asunto: string;
	cuerpo: (d: PlantillaDatos) => string;
	/** Si lleva secreto (código/enlace): jamás va al log en prod. */
	secreto?: 'codigo' | 'enlace';
};

/** Catálogo de plantillas en español, una por clave. */
export const PLANTILLAS: Record<PlantillaKey, Template> = {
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
export const renderPlantilla = (key: PlantillaKey, datos: PlantillaDatos): { asunto: string; text: string } => {
	const p = PLANTILLAS[key];
	if (!p) throw new Error(`Template desconocida: ${key}`);
	if (p.secreto === 'codigo' && !datos.codigo) throw new Error(`Template ${key}: falta «codigo»`);
	if (p.secreto === 'enlace' && !datos.enlace) throw new Error(`Template ${key}: falta «enlace»`);
	const text = p.cuerpo(datos);
	if (/\{\{|\}\}|\$\{|undefined|null/.test(text)) throw new Error(`Template ${key}: marcador sin reemplazar`);
	return { asunto: p.asunto, text };
};
