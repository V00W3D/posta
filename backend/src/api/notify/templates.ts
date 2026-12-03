// TYPE: Declarative/Data
// ROLE: Catálogo único de mensajes de notificación en español, en texto y en HTML.
// RESPONSIBILITY: Declarar las plantillas por clave con la misma redacción en todos los canales.
// DEFINES: PLANTILLAS (verificar_email, recovery, email_cambiado, sesion_nueva), renderPlantilla.

/** Clave de plantilla de notificación (verificación, recupero y avisos). */
export type PlantillaKey = 'verificar_email' | 'recovery' | 'email_cambiado' | 'sesion_nueva';

/** Datos para rellenar una plantilla (todo string). */
export type PlantillaDatos = Record<string, string>;

/** Lo que se manda al canal: asunto, versión texto y versión HTML. */
export type PlantillaRender = { asunto: string; text: string; html: string };

type Template = {
	asunto: string;
	cuerpo: (d: PlantillaDatos) => string;
	/** Bloque destacado del HTML: el código o el botón. */
	destacado: (d: PlantillaDatos) => string;
	/** Si lleva secreto (código/enlace): jamás va al log en prod. */
	secreto?: 'codigo' | 'enlace';
};

// ── Marcas visuales: las mismas del tema de la app (app.css) ──
const BRAND = '#4a3fb4';
const TINTA = '#1b1459';
const TENUE = '#6b6480';
const BORDE = '#e6e1f7';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
// Sin comillas: el estilo va dentro de un atributo con comillas dobles y
// una comilla interna cortaría el atributo (el color del botón se perdía).
const SANS = '-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Helvetica, Arial, sans-serif';

/**
 * Bloque de código copiable. `user-select: all` hace que un toque seleccione
 * los seis dígitos enteros: los clientes de correo no ejecutan JavaScript, así
 * que esta es la forma de "copiar con un toque" que sí funciona en Gmail.
 * @param codigo Código de 6 dígitos ya validado.
 * @returns HTML del bloque, con estilos en línea.
 */
const bloqueDeCodigo = (codigo: string): string =>
	`<div style="margin:0 0 22px;padding:18px 12px 14px;border:1px dashed #cfc6f2;border-radius:14px;background:#f7f5ff;text-align:center">
  <div style="font:600 11px/1 ${SANS};letter-spacing:.09em;text-transform:uppercase;color:${TENUE};padding-bottom:8px">Código de verificación</div>
  <div style="font:700 34px/1.1 ${MONO};letter-spacing:8px;color:${TINTA};-webkit-user-select:all;user-select:all;cursor:copy;padding-left:8px">${codigo}</div>
  <div style="font:400 12px/1.5 ${SANS};color:${TENUE};padding-top:10px">Tocá el código para seleccionarlo entero y copialo.</div>
</div>`;

/**
 * Botón de acción con enlace propio y, debajo, la URL en texto para quien no
 * ve el botón. `enlace` debe ser absoluto: un enlace relativo no abre nada
 * fuera del navegador de la app.
 * @param enlace URL completa; @param texto Rótulo del botón.
 * @returns HTML del botón y su respaldo.
 */
const bloqueBoton = (enlace: string, texto: string): string =>
	`<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 18px"><tr>
  <td align="center" bgcolor="${BRAND}" style="border-radius:999px;background:${BRAND};text-align:center">
    <a href="${enlace}" style="display:inline-block;padding:14px 28px;font:700 15px/1.2 ${SANS};color:#ffffff;text-decoration:none;border-radius:999px;text-align:center">${texto}</a>
  </td>
</tr></table>
<div style="font:400 12px/1.7 ${SANS};color:${TENUE}">Si el botón no abre, copiá este enlace en el navegador:</div>
<div style="margin-top:4px;padding:10px 12px;background:#f7f5ff;border:1px solid ${BORDE};border-radius:10px;font:400 11px/1.6 ${MONO};color:${BRAND};word-break:break-all;-webkit-user-select:all;user-select:all">${enlace}</div>`;

/**
 * Envuelve el contenido en el marco común del correo: encabezado con la marca,
 * tarjeta blanca y pie institucional. Todo con tablas y estilos en línea,
 * porque es lo único que respetan Gmail, Outlook y los clientes móviles.
 * @param titulo Título de la tarjeta; @param cuerpo Párrafos ya en HTML; @param destacado Bloque del código o del botón.
 * @returns Documento HTML completo.
 */
const marco = (titulo: string, cuerpo: string, destacado: string): string =>
	`<div style="margin:0;padding:32px 12px;background:#f6f4ff;font-family:${SANS}">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:520px;margin:0 auto">
  <tr><td style="padding:0 6px 18px">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
      <td style="width:34px;height:34px;border-radius:10px;background:${BRAND};color:#fff;font:700 18px/34px ${SANS};text-align:center">P</td>
      <td style="padding-left:10px;font:700 19px/1.2 ${SANS};color:${BRAND}">Posta</td>
    </tr></table>
  </td></tr>
  <tr><td style="background:#ffffff;border:1px solid ${BORDE};border-radius:16px;padding:28px 26px">
    <h1 style="margin:0 0 14px;font:700 22px/1.3 ${SANS};color:${TINTA}">${titulo}</h1>
    ${cuerpo}
    ${destacado}
  </td></tr>
  <tr><td style="padding:16px 6px 0;font:400 12px/1.6 ${SANS};color:${TENUE}">
    Posta · Trabajo Final Integrador — UTN FRT. Este correo se genera automáticamente: no respondas.
  </td></tr>
</table>
</div>`;

/** Párrafo del cuerpo con el espaciado y el color del marco. */
const parrafo = (texto: string): string =>
	`<p style="margin:0 0 18px;font:400 15px/1.6 ${SANS};color:#42406b">${texto}</p>`;

/** Catálogo de plantillas en español, una por clave. */
export const PLANTILLAS: Record<PlantillaKey, Template> = {
	verificar_email: {
		asunto: 'Tu código de Posta',
		cuerpo: (d) => `Tu código de verificación es ${d.codigo}. Vence en 10 minutos.`,
		destacado: (d) => bloqueDeCodigo(d.codigo ?? ''),
		secreto: 'codigo'
	},
	recovery: {
		asunto: 'Recuperá tu cuenta de Posta',
		cuerpo: () => 'Pediste elegir una clave nueva para tu cuenta. El enlace vale 60 minutos y sirve una sola vez. Si no fuiste vos, ignorá este correo.',
		destacado: (d) => bloqueBoton(d.enlace ?? '', 'Elegir una clave nueva'),
		secreto: 'enlace'
	},
	email_cambiado: {
		asunto: 'Cambiaste tu email de Posta',
		cuerpo: () => 'Cambiaste el email de tu cuenta. Si no fuiste vos, recuperá tu cuenta cuanto antes.',
		destacado: () => ''
	},
	sesion_nueva: {
		asunto: 'Nueva sesión en Posta',
		cuerpo: (d) =>
			`Se inició sesión en tu cuenta${d.detalle ? ` (${d.detalle})` : ''}. Si no fuiste vos, cambiá tu clave.`,
		destacado: () => ''
	}
};

/** Título de la tarjeta de cada plantilla. */
const TITULOS: Record<PlantillaKey, string> = {
	verificar_email: 'Confirmá tu email',
	recovery: 'Elegí una clave nueva',
	email_cambiado: 'Tu email cambió',
	sesion_nueva: 'Nueva sesión'
};

/** Rellena la plantilla en texto y HTML; tira si falta un dato o sobra un marcador. */
export const renderPlantilla = (key: PlantillaKey, datos: PlantillaDatos): PlantillaRender => {
	const p = PLANTILLAS[key];
	if (!p) throw new Error(`Template desconocida: ${key}`);
	if (p.secreto === 'codigo' && !datos.codigo) throw new Error(`Template ${key}: falta «codigo»`);
	if (p.secreto === 'enlace' && !datos.enlace) throw new Error(`Template ${key}: falta «enlace»`);
	const text = p.cuerpo(datos);
	if (/\{\{|\}\}|\$\{|undefined|null/.test(text)) throw new Error(`Template ${key}: marcador sin reemplazar`);
	const html = marco(TITULOS[key], parrafo(text), p.destacado(datos));
	return { asunto: p.asunto, text, html };
};
