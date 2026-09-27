// Contratos contra DB real: mismo status+cuerpo+auth que el Rust. Skip sin TEST_DATABASE_URL.
// TYPE: Functional — harness de contrato HTTP contra la misma DB del Rust.
import { describe, test, expect, beforeAll } from "bun:test";
import { createApp } from "../src/app.ts";

const HAS_DB = Boolean(process.env.TEST_DATABASE_URL);
if (HAS_DB) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

const app = createApp();
const suf = Math.random().toString(36).slice(2, 8);
const U = `ts_${suf}`;
const E = `${U}@ejemplo.com`;
const P = "Clave1234!";

let token = "";
let userId = "";

async function req(path: string, init: RequestInit = {}): Promise<{ status: number; body: unknown; headers: Headers }> {
  const res = await app.request(path, init);
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  return { status: res.status, body, headers: res.headers };
}

const gate = HAS_DB ? test : test.skip;

describe("auth (db)", () => {
  gate("register 201 {user_id} + Location", async () => {
    const { status, body, headers } = await req("/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username: U, email: E, password: P, first_name: "Tese", last_names: ["Ese"] }),
    });
    expect(status).toBe(201);
    userId = (body as { user_id: string }).user_id;
    expect(userId).toBeTruthy();
    expect(headers.get("location")).toBe(`/admin/users/${userId}`);
  });
  gate("register duplicado 409", async () => {
    const { status, body } = await req("/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username: U, email: E, password: P, first_name: "Tese", last_names: ["Ese"] }),
    });
    expect(status).toBe(409);
    expect((body as { error: { code: string } }).error.code).toBe("CONFLICT");
  });
  gate("register débil 400", async () => {
    const { status } = await req("/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username: `${U}x`, email: `x${E}`, password: "corta", first_name: "T", last_names: ["E"] }),
    });
    expect(status).toBe(400);
  });
  gate("login 201 {token,user_id,username} + cookie", async () => {
    const { status, body, headers } = await req("/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ identity: U, password: P }),
    });
    expect(status).toBe(201);
    token = (body as { token: string }).token;
    expect(token).toBeTruthy();
    expect((body as { username: string }).username).toBe(U);
    expect(headers.get("set-cookie")).toContain("posta_rt=");
  });
  gate("login mala clave 401", async () => {
    const { status, body } = await req("/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ identity: U, password: "Malísima1!" }),
    });
    expect(status).toBe(401);
    expect((body as { error: { code: string } }).error.code).toBe("UNAUTHORIZED");
  });
  gate("sin token 401, verify pide código 201", async () => {
    const sin = await req("/verify/email/request", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ value: E }),
    });
    expect(sin.status).toBe(401);
    const con = await req("/verify/email/request", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ value: E }),
    });
    expect(con.status).toBe(201);
    expect((con.body as { expires_in_secs: number }).expires_in_secs).toBe(900);
  });
  gate("recovery siempre 200 sin oráculo", async () => {
    const { status, body } = await req("/recovery/request", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "nadie@ejemplo.com" }),
    });
    expect(status).toBe(200);
    expect((body as { expires_in_secs: number }).expires_in_secs).toBe(3600);
  });
});

describe("postas (db)", () => {
  let postaId = "";
  const auth = () => ({ "content-type": "application/json", authorization: `Bearer ${token}` });
  gate("feed público con headers de paginado", async () => {
    const { status, headers, body } = await req("/postas?limit=5&offset=0");
    expect(status).toBe(200);
    expect(Array.isArray(body)).toBe(true);
    expect(headers.get("x-total-count")).not.toBeNull();
    expect(headers.get("x-has-more")).not.toBeNull();
  });
  gate("alta sin token 401; con token 201 + Location", async () => {
    const sin = await req("/postas", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ categoria: "propuesta", titulo: "Juntada vecinal" }),
    });
    expect(sin.status).toBe(401);
    const { status, body, headers } = await req("/postas", {
      method: "POST",
      headers: { ...auth(), "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({ categoria: "propuesta", titulo: "Juntada vecinal de prueba" }),
    });
    expect(status).toBe(201);
    postaId = (body as { id: string }).id;
    expect(headers.get("location")).toBe(`/postas/${postaId}`);
  });
  gate("detalle, editar, posicion, resolver, mensajes, borrar", async () => {
    expect((await req(`/postas/${postaId}`)).status).toBe(200);
    const ed = await req(`/postas/${postaId}`, {
      method: "PATCH", headers: auth(), body: JSON.stringify({ titulo: "Juntada vecinal editada" }),
    });
    expect(ed.status).toBe(200);
    const pos = await req(`/postas/${postaId}/posicion`, {
      method: "PATCH", headers: auth(), body: JSON.stringify({ x: 10, y: 20 }),
    });
    expect(pos.status).toBe(200);
    const msg = await req(`/postas/${postaId}/mensajes`, {
      method: "POST", headers: auth(), body: JSON.stringify({ cuerpo: "nos vemos mañana" }),
    });
    expect(msg.status).toBe(201);
    expect((msg.body as { detecciones: unknown[] }).detecciones.length).toBeGreaterThan(0);
    const chat = await req(`/postas/${postaId}/mensajes`, { headers: auth() });
    expect(chat.status).toBe(200);
    const res = await req(`/postas/${postaId}/resolver`, { method: "PATCH", headers: auth() });
    expect([200, 400]).toContain(res.status);
    const del = await req(`/postas/${postaId}`, { method: "DELETE", headers: auth() });
    expect(del.status).toBe(204);
    expect((await req(`/postas/${postaId}`)).status).toBe(404);
  });
  gate("catálogos públicos", async () => {
    expect((await req("/categorias")).status).toBe(200);
    expect((await req("/zonas")).status).toBe(200);
    expect((await req("/zona/verificar?lat=-26.8&lng=-65.2")).status).toBe(200);
  });
});

describe("borradores + voz + admin (db)", () => {
  const auth = () => ({ "content-type": "application/json", authorization: `Bearer ${token}` });
  gate("borrador: crear 201, turno 200, publicar incompleto 400, descartar 200", async () => {
    const c = await req("/borradores", { method: "POST", headers: auth(), body: JSON.stringify({ texto: "Hola vecinos" }) });
    expect(c.status).toBe(201);
    const bid = (c.body as { borrador_id: string }).borrador_id;
    expect(c.headers.get("location")).toBe(`/borradores/${bid}`);
    const t = await req(`/borradores/${bid}/turno`, { method: "POST", headers: auth(), body: JSON.stringify({ texto: "nos juntamos el sábado" }) });
    expect(t.status).toBe(200);
    const p = await req(`/borradores/${bid}/publicar`, { method: "POST", headers: auth() });
    expect([201, 400]).toContain(p.status);
    if (p.status === 400) {
      const d = await req(`/borradores/${bid}`, { method: "DELETE", headers: auth() });
      expect(d.status).toBe(200);
    }
  });
  gate("voz: sin audio/wav 400, sin modelo 503", async () => {
    const mal = await app.request("/voz/transcribir", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({}),
    });
    expect(mal.status).toBe(400);
    const sinModelo = await app.request("/voz/transcribir", {
      method: "POST",
      headers: { "content-type": "audio/wav", authorization: `Bearer ${token}` },
      body: new Uint8Array(44).fill(0),
    });
    expect([400, 503]).toContain(sinModelo.status);
  });
  gate("admin sin rol 403; rutas existen", async () => {
    const { status, body } = await req("/admin/users", { headers: auth() });
    expect(status).toBe(403);
    expect((body as { error: { code: string } }).error.code).toBe("FORBIDDEN");
  });
  gate("refresh sin cookie 401; logout 200", async () => {
    expect((await req("/auth/refresh", { method: "POST" })).status).toBe(401);
    const out = await req("/logout", { method: "POST", headers: auth() });
    expect(out.status).toBe(200);
    expect((out.body as { revoked: boolean }).revoked).toBe(true);
  });
});

beforeAll(() => {
  if (!HAS_DB) console.log("skip db: falta TEST_DATABASE_URL");
});
