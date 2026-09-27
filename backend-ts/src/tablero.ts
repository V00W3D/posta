// TYPE: Functional
// ROLE: Canal vivo /tablero/vivo: hub WS en memoria + protocolo de eventos.
// RESPONSIBILITY: Presencia, heartbeat y broadcast versionado sin emitir eventos reales aún.
// MAIN OPERATION: tableroVivo monta GET /tablero/vivo; difundir publica a los sockets.

import { Hono } from "hono";
import { createBunWebSocket } from "hono/bun";
import { logInfo } from "./logs.ts";

const { upgradeWebSocket, websocket } = createBunWebSocket();
export { websocket };

type Evento = { v: 1; ts: number; seq: number; tipo: string; [k: string]: unknown };

let seq = 0;
const sockets = new Set<{ send: (d: string) => void; close?: () => void }>();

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

export function presencia(): number {
  return sockets.size;
}

export function tableroVivo(): Hono {
  const app = new Hono();
  // Hola de solo lectura: presencia + heartbeat 25s; sin publicar eventos reales aún.
  app.get(
    "/tablero/vivo",
    upgradeWebSocket(() => ({
      onOpen(_e, ws) {
        const sock = ws as unknown as { send: (d: string) => void };
        sockets.add(sock);
        logInfo(undefined, "ws.open", { presencia: sockets.size });
        ws.send(JSON.stringify({ v: 1, ts: new Date().toISOString(), seq: ++seq, tipo: "presencia", conectados: sockets.size }));
        const ping = setInterval(() => {
          try {
            ws.send(JSON.stringify({ v: 1, tipo: "ping", ts: new Date().toISOString(), seq: 0 }));
          } catch {
            clearInterval(ping);
          }
        }, 25_000);
        (ws as unknown as { __ping?: unknown }).__ping = ping;
      },
      onClose(_e, ws) {
        const sock = ws as unknown as { send: (d: string) => void };
        clearInterval((sock as unknown as { __ping?: ReturnType<typeof setInterval> }).__ping);
        sockets.delete(sock);
        // Fallback: si el wrapper difiere de identidad, limpiar por tamaño
        // (el Set se reconcilia en el próximo broadcast por send fallido).
        logInfo(undefined, "ws.close", { presencia: sockets.size });
      },
      onMessage(e, ws) {
        if (String(e.data) === "ping") ws.send(JSON.stringify({ v: 1, tipo: "pong", ts: new Date().toISOString(), seq: 0 }));
      },
    })),
  );
  return app;
}
