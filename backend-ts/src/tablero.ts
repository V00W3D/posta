// TYPE: Functional
// ROLE: Hub del canal vivo: sockets en memoria + protocolo de eventos.
// RESPONSIBILITY: Broadcast versionado a los sockets vivos (sin HTTP: la
// ruta vive en postas/controllers/vivo.ts).
// MAIN OPERATION: difundir publica a los sockets; registrar/quitar llevan presencia.

import { logInfo } from "./logs.ts";

export type Enchufe = { send: (d: string) => void; close?: () => void };

type Evento = { v: 1; ts: number; seq: number; tipo: string; [k: string]: unknown };

let seq = 0;
const sockets = new Set<Enchufe>();

/** Hub listo; los endpoints publican eventos reales (creada/movida/resuelta/borrada). */
export function difundir(tipo: string, datos: Record<string, unknown> = {}): void {
  const evento: Evento = { v: 1, ts: Date.now(), seq: ++seq, tipo, ...datos };
  const linea = JSON.stringify(evento);
  for (const s of sockets) {
    try {
      s.send(linea);
    } catch {
      sockets.delete(s);
    }
  }
}

/** Siguiente número de secuencia del protocolo (monótono por proceso). */
export function proximoSeq(): number {
  return ++seq;
}

/** Arma un evento versionado listo para enviar. */
export function evento(tipo: string, datos: Record<string, unknown> = {}): string {
  return JSON.stringify({ v: 1, ts: Date.now(), seq: ++seq, tipo, ...datos });
}

/** Registra un socket y devuelve la presencia actual. */
export function registrar(sock: Enchufe): number {
  sockets.add(sock);
  return sockets.size;
}

/** Quita un socket y devuelve la presencia actual. */
export function quitar(sock: Enchufe): number {
  sockets.delete(sock);
  return sockets.size;
}
