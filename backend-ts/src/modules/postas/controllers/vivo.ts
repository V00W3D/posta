// TYPE: Functional
// ROLE: Handler del canal vivo (hola de solo lectura + heartbeat).
// RESPONSIBILITY: Negociar el socket y delegar el hub a tablero.ts; la ruta
// se declara en postas/routes.ts, acá no hay paths.
// MAIN OPERATION: manejarVivo atiende el upgrade y registra el socket.

import { createBunWebSocket } from "hono/bun";
import { logInfo } from "../../../logs.ts";
import { proximoSeq, quitar, registrar } from "../../../tablero.ts";

const { upgradeWebSocket, websocket } = createBunWebSocket();
export { websocket };

type Crudo = { send: (d: string) => void; __ping?: ReturnType<typeof setInterval> };

/** Hola de solo lectura: presencia + heartbeat 25s; los eventos los publican los servicios vía difundir. */
export function manejarVivo() {
  return upgradeWebSocket(() => ({
    onOpen(_e, ws) {
      const sock = ws as unknown as Crudo;
      const presencia = registrar(sock);
      logInfo(undefined, "ws.open", { presencia });
      ws.send(
        JSON.stringify({
          v: 1,
          ts: new Date().toISOString(),
          seq: proximoSeq(),
          tipo: "presencia",
          conectados: presencia,
        }),
      );
      const ping = setInterval(() => {
        try {
          ws.send(JSON.stringify({ v: 1, tipo: "ping", ts: new Date().toISOString(), seq: 0 }));
        } catch {
          clearInterval(ping);
        }
      }, 25_000);
      sock.__ping = ping;
    },
    onClose(_e, ws) {
      const sock = ws as unknown as Crudo;
      clearInterval(sock.__ping);
      const presencia = quitar(sock);
      // Fallback: si el wrapper difiere de identidad, limpiar por tamaño
      // (el Set se reconcilia en el próximo broadcast por send fallido).
      logInfo(undefined, "ws.close", { presencia });
    },
    onMessage(e, ws) {
      if (String(e.data) === "ping")
        ws.send(JSON.stringify({ v: 1, tipo: "pong", ts: new Date().toISOString(), seq: 0 }));
    },
  }));
}
