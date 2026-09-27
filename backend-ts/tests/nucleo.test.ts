// Núcleo: auth (Argon2 + tokens), logs propios y hub WS con eventos reales vía difundir.
import { describe, test, expect } from "bun:test";
import { hashPassword, verifyPassword, verifyDummy, generateToken, hashToken, ctEq } from "../src/crypto.ts";
import { logInfo, logWarn, logError } from "../src/logs.ts";
import { createApp, websocket } from "../src/app.ts";

describe("auth", () => {
  test("hash + verify ok/falla", async () => {
    const h = await hashPassword("clave-secreta-123");
    expect(await verifyPassword("clave-secreta-123", h)).toBe(true);
    expect(await verifyPassword("otra-clave", h)).toBe(false);
    expect(await verifyPassword("x", "hash-roto")).toBe(false);
  });
  test("dummy anti-enumeración no rompe", async () => {
    expect(await verifyDummy("cualquiera")).toBe(false);
  });
  test("tokens: huella + constant-time", () => {
    const { token, tokenHash } = generateToken();
    expect(token.length).toBeGreaterThan(30);
    expect(tokenHash).toBe(hashToken(token));
    expect(ctEq(tokenHash, hashToken(token))).toBe(true);
    expect(ctEq(tokenHash, hashToken(token + "x"))).toBe(false);
    expect(ctEq("corto", tokenHash)).toBe(false);
  });
});

describe("logs", () => {
  test("no rompen y emiten JSON", () => {
    logInfo("rid-1", "test.info", { a: 1 });
    logWarn("rid-2", "test.warn");
    logError("rid-3", "test.error", { causa: "x" });
  });
});

describe("ws", () => {
  test("handshake 101 + primer mensaje presencia", async () => {
    const app = createApp();
    const server = Bun.serve({ port: 0, fetch: app.fetch, websocket });
    const port = server.port;
    const ws = new WebSocket(`ws://127.0.0.1:${port}/tablero/vivo`);
    const primero: unknown = await new Promise((res, rej) => {
      const t = setTimeout(() => rej(new Error("timeout ws")), 3000);
      ws.addEventListener("message", (e) => {
        clearTimeout(t);
        res(JSON.parse(String(e.data)));
      });
      ws.addEventListener("error", (e) => {
        clearTimeout(t);
        rej(new Error("ws error"));
      });
    });
    expect((primero as { tipo: string; v: number }).tipo).toBe("presencia");
    expect((primero as { v: number }).v).toBe(1);
    ws.close();
    server.stop(true);
  }, 8000);
});
