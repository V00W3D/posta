// TYPE: Functional
// ROLE: Grabación de voz del dispositivo con MediaRecorder (Opus como WhatsApp).
// RESPONSIBILITY: Elegir el MIME con Opus que soporte el navegador, grabar y
//                  devolver un File listo para subirMedio. Sin transcripción:
//                  el audio se manda, no se convierte a texto.
// DEFINES: canRecord, recordVoice, recordVideo.

/** MIME elegido por el navegador (primero con Opus, como las notas de voz de WhatsApp). */
const MIMES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];

/** MIMEs de video que el navegador acepta (el backend valida por firma). */
const VIDEO_MIMES = ['video/webm;codecs=vp9,opus', 'video/webm', 'video/mp4'];

/** Extensión según el MIME elegido (el backend valida por firma, no por nombre). */
const EXT = (mime: string): string => (mime.includes('mp4') ? 'mp4' : 'webm');

/**
 * Pide cámara+micrófono y empieza a grabar video.
 * @param base Nombre base del archivo resultante.
 * @returns Control con parar (resuelve File) y cancelar.
 * @throws Error si no hay cámara o se niega el permiso.
 */
/** Símbolo exportado `recordVideo`. */
export const recordVideo = async (base = 'video'): Promise<Grabacion> => {
	const flujo = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
	let mime = '';
	if (typeof window !== 'undefined' && typeof window.MediaRecorder !== 'undefined') {
		for (const m of VIDEO_MIMES) {
			try {
				if (window.MediaRecorder.isTypeSupported(m)) {
					mime = m;
					break;
				}
			} catch {
				// isTypeSupported ausente: sigue al siguiente.
			}
		}
	}
	const RecorderCtor = window.MediaRecorder;
	const rec = mime ? new RecorderCtor(flujo, { mimeType: mime }) : new RecorderCtor(flujo);
	const partes: BlobPart[] = [];
	rec.ondataavailable = (e: BlobEvent) => {
		if (e.data.size > 0) partes.push(e.data);
	};
	const fin = new Promise<Blob>((res) => {
		rec.onstop = () => res(new Blob(partes, { type: rec.mimeType || 'video/webm' }));
	});
	rec.start();
	const closeTracks = () => {
		flujo.getTracks().forEach((t) => t.stop());
	};
	return {
		parar: async () => {
			const listo = fin;
			rec.stop();
			const blob = await listo;
			closeTracks();
			return new File([blob], `${base}.${(rec.mimeType || '').includes('mp4') ? 'mp4' : 'webm'}`, { type: blob.type });
		},
		cancelar: () => {
			try {
				rec.stop();
			} catch {
				// Ya parado: igual se liberan las pistas.
			}
			closeTracks();
		}
	};
}

/** Símbolo exportado `canRecord`. */
export const canRecord = (): boolean =>
	typeof window !== 'undefined' &&
	typeof window.MediaRecorder !== 'undefined' &&
	!!navigator.mediaDevices?.getUserMedia;

/** MIME que el navegador acepta, o cadena vacía para que elija él. */
const elegirMime = (): string => {
	if (typeof window === 'undefined' || typeof window.MediaRecorder === 'undefined') return '';
	for (const m of MIMES) {
		try {
			if (window.MediaRecorder.isTypeSupported(m)) return m;
		} catch {
			// isTypeSupported ausente: sigue al siguiente.
		}
	}
	return '';
};

/** Control de una grabación en curso (parar resuelve el audio). */
export type Grabacion = {
	parar: () => Promise<File>;
	cancelar: () => void;
}

/**
 * Pide el micrófono y empieza a grabar.
 * @param base Nombre base del archivo resultante.
 * @returns Control con parar (resuelve File) y cancelar.
 * @throws Error si no hay micrófono o se niega el permiso.
 */
/** Símbolo exportado `recordVoice`. */
export const recordVoice = async (base = 'nota-de-voz'): Promise<Grabacion> => {
	const flujo = await navigator.mediaDevices.getUserMedia({ audio: true });
	const mime = elegirMime();
	const RecorderCtor = window.MediaRecorder;
	const rec = mime ? new RecorderCtor(flujo, { mimeType: mime }) : new RecorderCtor(flujo);
	const partes: BlobPart[] = [];
	rec.ondataavailable = (e: BlobEvent) => {
		if (e.data.size > 0) partes.push(e.data);
	};
	const fin = new Promise<Blob>((res) => {
		rec.onstop = () => res(new Blob(partes, { type: rec.mimeType || 'audio/webm' }));
	});
	rec.start();
	const closeTracks = () => {
		flujo.getTracks().forEach((t) => t.stop());
	};
	return {
		parar: async () => {
			const listo = fin;
			rec.stop();
			const blob = await listo;
			closeTracks();
			return new File([blob], `${base}.${EXT(rec.mimeType || '')}`, { type: blob.type });
		},
		cancelar: () => {
			try {
				rec.stop();
			} catch {
				// Ya parado: igual se liberan las pistas.
			}
			closeTracks();
		}
	};
}
