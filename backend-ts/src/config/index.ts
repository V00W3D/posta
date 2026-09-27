// TYPE: Contract
// ROLE: Configuración del backend-ts leída del entorno.
// RESPONSIBILITY: Cargar env con defaults espejo del Rust y exponer Config.
// DEFINED: loadConfig, Config, DEFAULT_ORIGINS.

/**
 * Config espejo de `backend/src/config/mod.rs`.
 * Misma semántica: DATABASE_URL obligatoria, resto con default.
 */
export interface Config {
  databaseUrl: string;
  bindAddr: string;
  port: number;
  poolMax: number;
  corsOrigins: string[];
  vozModel?: string;
  logLevel: string;
}

export const DEFAULT_ORIGINS = ["http://localhost:1420", "http://127.0.0.1:1420"];

function required(key: string): string {
  const v = process.env[key];
  if (!v) throw new Error(`${key} debe estar definida en el entorno`);
  return v;
}

function optional(key: string, def: string): string {
  return process.env[key] ?? def;
}

export function loadConfig(): Config {
  const cors = optional("CORS_ORIGINS", DEFAULT_ORIGINS.join(","))
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const bindAddr = optional("BIND_ADDR", "127.0.0.1:8081");
  const port = Number(bindAddr.split(":").pop() ?? 8081);
  return {
    databaseUrl: required("DATABASE_URL"),
    bindAddr,
    port: Number.isFinite(port) ? port : 8081,
    poolMax: Number(optional("POOL_MAX", "5")),
    corsOrigins: cors,
    vozModel: process.env.VOZ_MODEL || undefined,
    logLevel: optional("LOG_LEVEL", "info"),
  };
}

export function isCorsOpen(origins: string[]): boolean {
  return origins.includes("*");
}

export function origenPermitido(origins: string[], origin?: string | null): boolean {
  if (!origin) return true;
  return isCorsOpen(origins) || origins.includes(origin);
}
