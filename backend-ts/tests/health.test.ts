// Harness contra DB real: usa TEST_DATABASE_URL; skip si ausente.
import { describe, test, expect } from "bun:test";
import { createApp } from "../src/app.ts";

process.env.DATABASE_URL ??= process.env.TEST_DATABASE_URL ?? "postgres://posta:posta_dev_2026@localhost:5432/posta";

const app = createApp();
const HAS_DB = Boolean(process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL);

describe("salud", () => {
  test("GET / liveness sin DB: 200 objeto plano sin db", async () => {
    const res = await app.request("/");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("x-request-id")).toBeTruthy();
    const body = await res.json();
    expect(body.status).toBe("ok");
    expect(body.service).toBe("posta-backend-ts");
    expect(body.db).toBeUndefined();
  });

  test("HEAD / liveness sin cuerpo", async () => {
    const res = await app.request("/", { method: "HEAD" });
    expect(res.status).toBe(200);
  });

  test("ruta inexistente: envelope 404", async () => {
    const res = await app.request("/no-existe-xyz");
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.error.code).toBe("NOT_FOUND");
  });

  test("ruta migrada: register ya no es 501", async () => {
    const res = await app.request("/register", { method: "POST", body: JSON.stringify({}), headers: { "content-type": "application/json" } });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error.code).toBe("VALIDATION");
  });
});

describe("readiness", () => {
  test(HAS_DB ? "GET /lista contra DB real" : "GET /lista (skip sin TEST_DATABASE_URL)", async () => {
    if (!HAS_DB) return;
    const res = await app.request("/lista");
    const body = await res.json();
    expect([200, 503]).toContain(res.status);
    expect(body.db.status).toMatch(/ok|error/);
  });
});
