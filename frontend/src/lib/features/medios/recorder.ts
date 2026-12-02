// TYPE: Functional
// ROLE: Grabación de voz y video del dispositivo con MediaRecorder.
// RESPONSIBILITY: Elegir el MIME que soporte el navegador, grabar y devolver
//                  un File listo para subirMedio. Sin transcripción: el medio
//                  se manda, no se convierte a texto.
// DEFINES: canRecord, recordVoice, recordVideo, Grabacion.

/** MIMEs probados en orden; el primero soportado gana (Opus, como WhatsApp). */
const MIMES_AUDIO = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
const MIMES_VIDEO = ['video/webm;codecs=vp9,opus', 'video/webm', 'video/mp4'];

/** Extensión según el MIME elegido (el backend valida por firma, no por nombre). */
const EXT = (mime: string): string => (mime.includes('mp4') ? 'mp4' : 'webm');

/** Control de una grabación en curso: parar resuelve el archivo. */
export type Grabacion = {
	parar: () => Promise<File>;
	cancelar: () => void;
};

/** Primer MIME que el navegador acepta, o cadena vacía para que elija él. */
const mimeSoportado = (candidatos: string[]): string => {
	if (typeof window === 'undefined' || typeof window.MediaRecorder === 'undefined') return '';
	for (const m of candidatos) {
		try {
			if (window.MediaRecorder.isTypeSupported(m)) return m;
		} catch {
			// isTypeSupported ausente: sigue con el próximo candidato.
		}
	}
	return '';
};

/** True si el navegador puede grabar (micrófono y MediaRecorder disponibles). */
export const canRecord = (): boolean =>
	typeof window !== 'undefined' &&
	typeof window.MediaRecorder !== 'undefined' &&
	!!navigator.mediaDevices?.getUserMedia;

/**
 * Abre el dispositivo y empieza a grabar. Único camino de grabación: audio y
 * video solo cambian el pedido, los MIMEs y el tipo por defecto del blob.
 * @param pedido Restricciones de `getUserMedia` (audio, video o ambos).
 * @param candidatos MIMEs a probar en orden.
 * @param base Nombre base del archivo resultante.
 * @param tipoPorDefecto MIME usado si el grabador no informa el suyo.
 * @returns Control con parar (resuelve File) y cancelar.
 * @throws Error si no hay dispositivo o se niega el permiso.
 */
const grabar = async (
	pedido: MediaStreamConstraints,
	candidatos: string[],
	base: string,
	tipoPorDefecto: string
): Promise<Grabacion> => {
	const flujo = await navigator.mediaDevices.getUserMedia(pedido);
	const mime = mimeSoportado(candidatos);
	const rec = mime ? new MediaRecorder(flujo, { mimeType: mime }) : new MediaRecorder(flujo);
	const partes: BlobPart[] = [];
	rec.ondataavailable = (e: BlobEvent) => {
		if (e.data.size > 0) partes.push(e.data);
	};
	const fin = new Promise<Blob>((res) => {
		rec.onstop = () => res(new Blob(partes, { type: rec.mimeType || tipoPorDefecto }));
	});
	rec.start();
	const soltarPistas = () => flujo.getTracks().forEach((t) => t.stop());
	return {
		parar: async () => {
			const listo = fin;
			rec.stop();
			const blob = await listo;
			soltarPistas();
			return new File([blob], `${base}.${EXT(rec.mimeType || '')}`, { type: blob.type });
		},
		cancelar: () => {
			try {
				rec.stop();
			} catch {
				// Ya estaba detenido: igual se liberan las pistas.
			}
			soltarPistas();
		}
	};
};

/**
 * Pide cámara y micrófono y empieza a grabar video.
 * @param base Nombre base del archivo resultante.
 * @returns Control con parar (resuelve File) y cancelar.
 */
export const recordVideo = (base = 'video'): Promise<Grabacion> =>
	grabar({ video: true, audio: true }, MIMES_VIDEO, base, 'video/webm');

/**
 * Pide el micrófono y empieza a grabar una nota de voz.
 * @param base Nombre base del archivo resultante.
 * @returns Control con parar (resuelve File) y cancelar.
 */
export const recordVoice = (base = 'nota-de-voz'): Promise<Grabacion> =>
	grabar({ audio: true }, MIMES_AUDIO, base, 'audio/webm');
