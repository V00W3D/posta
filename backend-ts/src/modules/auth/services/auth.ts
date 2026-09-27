// TYPE: Functional
// ROLE: Compositor de los services de auth (re-exporta un archivo por endpoint).
// RESPONSIBILITY: Preservar los imports existentes sin lógica propia.
// MAIN OPERATION: No aplica (solo re-exports de register/login/logout/refresh/verify/recovery).

export { registrar } from "./register.ts";
export { abrirSesion } from "./login.ts";
export { cerrarSesion } from "./logout.ts";
export { rotarRefresh } from "./refresh.ts";
export { pedirVerificacion, confirmarVerificacion, type VerifyKind } from "./verify.ts";
export { pedirRecovery, resetearRecovery } from "./recovery.ts";
