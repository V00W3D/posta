// TYPE: Functional
// ROLE: Audio del agente — convierte lo grabado a WAV 16 kHz mono.
// RESPONSIBILITY: Solo decodificar el blob del micrófono y re-codificarlo
//                  como WAV PCM 16 bit a 16 kHz (lo que pide POST
//                  /voz/transcribir). Sin estado ni UI.
// MAIN OPERATION: mediaBlobAWav16k.

/**
 * Convierte el blob que entrega MediaRecorder (webm/opus, mp4, ...) a WAV
 * PCM mono de 16 bit a 16 kHz, que es lo que el backend transcribe.
 * Decodifica con WebAudio y remuestrea a mano (promedio por ventana).
 *
 * @param blob - Audio tal cual lo grabó el micrófono.
 * @returns Blob `audio/wav` listo para `vozApi.transcribir`.
 */
export async function mediaBlobAWav16k(blob: Blob): Promise<Blob> {
	const ctx = new AudioContext();
	try {
		const buf = await blob.arrayBuffer();
		const audio = await ctx.decodeAudioData(buf);
		const origen = audio.getChannelData(0);
		const ratio = audio.sampleRate / 16000;
		const largo = Math.floor(origen.length / ratio);
		const pcm = new Int16Array(largo);
		for (let i = 0; i < largo; i++) {
			const desde = Math.floor(i * ratio);
			const hasta = Math.min(Math.floor((i + 1) * ratio), origen.length);
			let suma = 0;
			for (let j = desde; j < hasta; j++) suma += origen[j] ?? 0;
			const media = suma / Math.max(1, hasta - desde);
			const recortada = Math.max(-1, Math.min(1, media));
			pcm[i] = Math.round(recortada * 32767);
		}
		return codificarWav(pcm, 16000);
	} finally {
		void ctx.close();
	}
}

/** Arma el WAV (header RIFF de 44 bytes + PCM) desde las muestras. */
function codificarWav(pcm: Int16Array, sampleRate: number): Blob {
	const buffer = new ArrayBuffer(44 + pcm.length * 2);
	const vista = new DataView(buffer);
	escribirTexto(vista, 0, 'RIFF');
	vista.setUint32(4, 36 + pcm.length * 2, true);
	escribirTexto(vista, 8, 'WAVE');
	escribirTexto(vista, 12, 'fmt ');
	vista.setUint32(16, 16, true);
	vista.setUint16(20, 1, true);
	vista.setUint16(22, 1, true);
	vista.setUint32(24, sampleRate, true);
	vista.setUint32(28, sampleRate * 2, true);
	vista.setUint16(32, 2, true);
	vista.setUint16(34, 16, true);
	escribirTexto(vista, 36, 'data');
	vista.setUint32(40, pcm.length * 2, true);
	for (let i = 0; i < pcm.length; i++) vista.setInt16(44 + i * 2, pcm[i] ?? 0, true);
	return new Blob([buffer], { type: 'audio/wav' });
}

/** Escribe ASCII en el DataView (solo para las marcas del header WAV). */
function escribirTexto(vista: DataView, offset: number, texto: string): void {
	for (let i = 0; i < texto.length; i++) vista.setUint8(offset + i, texto.charCodeAt(i));
}
