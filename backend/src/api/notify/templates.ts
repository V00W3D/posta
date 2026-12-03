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
	/** Párrafo del HTML. */
	cuerpo: (d: PlantillaDatos) => string;
	/** Versión de texto plano; por defecto, el mismo párrafo. Lleva el dato crudo. */
	texto?: (d: PlantillaDatos) => string;
	/** Bloque destacado del HTML: el código o el botón. */
	destacado: (d: PlantillaDatos) => string;
	/** Si lleva secreto (código/enlace): jamás va al log en prod. */
	secreto?: 'codigo' | 'enlace';
};

// ── Paleta de Posta: los mismos valores de app.css en tema claro ──
// Los clientes de correo no entienden `var(--token)`, así que va el hex en línea.
const MARCA = '#4b3be0';
const TINTA = '#1b1459';
const MEDIO = '#4f43a2';
const BORDE = '#e1dbfc';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
// Sin comillas: el estilo va dentro de un atributo con comillas dobles y una
// comilla interna cortaría el atributo entero (el color del botón se perdía).
const SANS = '-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Helvetica, Arial, sans-serif';

/**
 * Fila de casillas con un dígito cada una: así muestran los clientes un código
 * de verificación. Cada casilla es su propia tabla para que no se desarme.
 * @param codigo Seis dígitos; se reparte uno por casilla.
 * @returns HTML de la fila, con estilos en línea.
 */
const casillas = (codigo: string): string => {
	const celdas = codigo
		.split('')
		.map(
			(d) =>
				`<td><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" valign="middle" width="44" height="54" style="width:44px;height:54px;background:#ffffff;border:1px solid ${BORDE};border-radius:12px;font:700 24px/54px ${MONO};color:${TINTA};text-align:center">${d}</td></tr></table></td>`
		)
		.join('');
	return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="border-collapse:separate;border-spacing:6px 0;margin:0 auto 12px"><tr>${celdas}</tr></table>`;
};

/**
 * Tarjeta del código: casillas sobre fondo alzado, etiqueta arriba y ayuda
 * abajo. El contenedor lleva `user-select: all` para que un toque seleccione
 * los seis dígitos: el correo no ejecuta JavaScript.
 * @param codigo Código de 6 dígitos ya validado.
 * @returns HTML del bloque, con estilos en línea.
 */
const bloqueDeCodigo = (codigo: string): string =>
	`<div style="-webkit-user-select:all;user-select:all;border:1px solid ${BORDE};border-radius:16px;background:#f5f2ff;padding:22px 16px 16px;margin:0 0 20px;text-align:center">
  ${casillas(codigo)}
  <div style="font:400 13px/1.5 ${SANS};color:${MEDIO};text-align:center">Tocá el código para seleccionarlo entero.</div>
</div>`;

/**
 * Botón de acción: píldora de la marca con el enlace adentro. No se muestra la
 * URL en texto; el botón es el único camino y va absoluto.
 * @param enlace URL completa; @param texto Rótulo del botón.
 * @returns HTML del botón, con estilos en línea.
 */
const boton = (enlace: string, texto: string): string =>
	`<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0"><tr>
  <td align="center" bgcolor="${MARCA}" style="border-radius:9999px;background:${MARCA};text-align:center">
    <a href="${enlace}" style="display:inline-block;padding:15px 30px;font:700 15px/1.2 ${SANS};color:#ffffff;text-decoration:none;border-radius:9999px">${texto}</a>
  </td>
</tr></table>`;

/** Párrafo del cuerpo con el espaciado y el color del marco. */
const parrafo = (texto: string): string =>
	`<p style="margin:0 0 20px;font:400 15px/1.65 ${SANS};color:${MEDIO}">${texto}</p>`;

/**
 * Envuelve el contenido en el marco común: marca arriba, tarjeta blanca y pie.
 * Tablas y estilos en línea, que es lo único que respetan Gmail y compañía.
 * @param titulo Título de la tarjeta; @param cuerpo Párrafos en HTML; @param destacado Código o botón.
 * @returns Documento HTML completo.
 */
const marco = (titulo: string, cuerpo: string, destacado: string): string =>
	`<div style="margin:0;padding:0;background:#ebe6ff;font-family:${SANS}">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;background:#ebe6ff"><tr>
<td align="center" style="padding:36px 14px">
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:520px;width:100%">
    <tr><td style="padding:0 4px 20px">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
        <td width="36" height="36" align="center" valign="middle" bgcolor="${MARCA}" style="width:36px;height:36px;border-radius:12px;background:${MARCA};color:#ffffff;font:700 19px/36px ${SANS};text-align:center">P</td>
        <td style="padding-left:12px;font:700 20px/1.2 ${SANS};color:${MARCA};letter-spacing:-.01em">Posta</td>
      </tr></table>
    </td></tr>
    <tr><td style="background:#ffffff;border:1px solid ${BORDE};border-radius:20px;padding:32px 30px">
      <h1 style="margin:0 0 16px;font:700 24px/1.3 ${SANS};color:${TINTA};letter-spacing:-.02em">${titulo}</h1>
      ${cuerpo}
      ${destacado}
    </td></tr>
    <tr><td style="padding:20px 6px 0;font:400 12px/1.7 ${SANS};color:${MEDIO}">
      Posta · Trabajo Final Integrador — UTN FRT.<br>Este correo se genera automáticamente: no respondas.
    </td></tr>
  </table>
</td></tr></table>
</div>`;

/** Catálogo de plantillas en español, una por clave. */
export const PLANTILLAS: Record<PlantillaKey, Template> = {
	verificar_email: {
		asunto: 'Tu código de Posta',
		cuerpo: () => 'Ingresá este código en Posta para confirmar tu email. Vence en 10 minutos y sirve una sola vez.',
		texto: (d) => `Tu código de verificación es ${d.codigo}. Vence en 10 minutos.`,
		destacado: (d) => bloqueDeCodigo(d.codigo ?? ''),
		secreto: 'codigo'
	},
	recovery: {
		asunto: 'Recuperá tu cuenta de Posta',
		cuerpo: () =>
			'Pediste elegir una clave nueva para tu cuenta. El enlace vale 60 minutos y sirve una sola vez. Si no fuiste vos, ignorá este correo.',
		texto: (d) => `Abrí este enlace para elegir una clave nueva (vale 60 minutos): ${d.enlace}`,
		destacado: (d) => boton(d.enlace ?? '', 'Elegir una clave nueva'),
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
	const text = (p.texto ?? p.cuerpo)(datos);
	const cuerpo = p.cuerpo(datos);
	const sucio = /\{\{|\}\}|\$\{|undefined|null/;
	if (sucio.test(text) || sucio.test(cuerpo)) throw new Error(`Template ${key}: marcador sin reemplazar`);
	const html = marco(TITULOS[key], parrafo(cuerpo), p.destacado(datos));
	return { asunto: p.asunto, text, html };
};
