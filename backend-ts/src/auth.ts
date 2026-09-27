// TYPE: Functional
// ROLE: Infra de auth del backend-ts: Argon2 + tokens opacos hasheados.
// RESPONSIBILITY: Hasear/verificar claves y emitir/comparar tokens sin guardar crudos.
// MAIN OPERATION: hashPassword/verifyPassword/generateToken/hashToken/ctEq/dummyHash.

import { createHash, randomUUID, timingSafeEqual } from "node:crypto";

// Hash dummy precomputado (Argon2id válido) para logins de cuentas
// inexistentes: iguala el timing sin tocar la DB. Espejo del Rust.
const DUMMY_HASH =
  "$argon2id$v=19$m=19456,t=2,p=1$cG9zdGEtZHVtbXktc2FsdA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

/** Hashea una clave con Argon2id (Bun nativo). */
export async function hashPassword(plain: string): Promise<string> {
  return Bun.password.hash(plain, { algorithm: "argon2id" });
}

// Verifica clave contra hash; cualquier fallo (hash roto o distinta)
// responde false, para no filtrar por error si la cuenta existe o no.
export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  try {
    return await Bun.password.verify(plain, hash);
  } catch {
    return false;
  }
}

/** Verifica contra el dummy cuando la cuenta no existe (anti-enumeración). */
export async function verifyDummy(plain: string): Promise<boolean> {
  return verifyPassword(plain, DUMMY_HASH);
}

/** Hash dummy para tests/comparación. */
export function dummyHash(): string {
  return DUMMY_HASH;
}

/** SHA-256 hex: huella para guardar tokens sin guardar el crudo. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

// Compara huellas en tiempo constante, sin cortocircuito.
// Distinta longitud también es false.
export function ctEq(a: string, b: string): boolean {
  const x = Buffer.from(a, "utf8");
  const y = Buffer.from(b, "utf8");
  if (x.length !== y.length) return false;
  return timingSafeEqual(x, y);
}

/** Genera token opaco (UUID crudo) + su huella SHA-256 para persistir. */
export function generateToken(): { token: string; tokenHash: string } {
  const token = randomUUID().replaceAll("-", "") + randomUUID().replaceAll("-", "");
  return { token, tokenHash: hashToken(token) };
}
