// TYPE: Contract
// ROLE: Error único del backend-ts con envelope {error:{code,message}}.
// RESPONSIBILITY: Definir AppError y el mapeo a HTTP espejo del Rust.
// DEFINED: AppError, errorEnvelope, códigos y estados HTTP.

/** Códigos espejo de `backend/src/utils/error.rs`. */
export type ErrorCode =
  | "NOT_FOUND"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "CONFLICT"
  | "VALIDATION"
  | "TOO_MANY_REQUESTS"
  | "UNAVAILABLE"
  | "PAYLOAD_TOO_LARGE"
  | "INTERNAL";

/** Error único: del fallo al HTTP en un solo lugar. */
export class AppError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly status: number,
    public readonly retryAfterSecs?: number,
  ) {
    super(message);
  }
  static notFound(msg = "No encontrado"): AppError {
    return new AppError("NOT_FOUND", msg, 404);
  }
  static unauthorized(msg = "Credenciales inválidas"): AppError {
    return new AppError("UNAUTHORIZED", msg, 401);
  }
  static forbidden(msg = "Prohibido"): AppError {
    return new AppError("FORBIDDEN", msg, 403);
  }
  static conflict(msg: string): AppError {
    return new AppError("CONFLICT", msg, 409);
  }
  // El cliente mandó datos inválidos; lleva el motivo.
  static validation(msg: string): AppError {
    return new AppError("VALIDATION", `Datos inválidos: ${msg}`, 400);
  }
  static rateLimited(secs: number): AppError {
    return new AppError("TOO_MANY_REQUESTS", "Demasiados intentos", 429, secs);
  }
  static unavailable(msg: string): AppError {
    // Capacidad apagada o base caída: el mensaje propio viaja al cliente.
    return new AppError("UNAVAILABLE", msg, 503);
  }
  static tooLarge(): AppError {
    return new AppError("PAYLOAD_TOO_LARGE", "Cuerpo demasiado grande", 413);
  }
  // Fallo interno: se loguea completo, al cliente va genérico.
  static internal(_detalle: string): AppError {
    return new AppError("INTERNAL", "Error interno del servidor", 500);
  }
}

/** Mapea errores de postgres (porsager) una sola vez: unique → 409, check/FK → 400. */
export function fromDbError(e: unknown): AppError {
  const err = e as { code?: string; constraint_name?: string; message?: string };
  const code = err?.code ?? "";
  if (code === "23505") {
    const c = err.constraint_name ?? "";
    if (c.includes("username")) return AppError.conflict("El username ya existe");
    if (c.includes("email")) return AppError.conflict("El email ya existe");
    return AppError.conflict("El recurso ya existe");
  }
  if (code === "23503" || code === "23502" || code === "23514") {
    return AppError.validation(`dato inválido (${err.constraint_name ?? code})`);
  }
  return AppError.internal(String((e as Error)?.message ?? e));
}

export function errorEnvelope(err: AppError): { error: { code: string; message: string } } {
  return { error: { code: err.code, message: err.message } };
}
