// TYPE: Contract
// ROLE: Compositor de los contratos de auth (re-exporta un archivo por endpoint).
// RESPONSIBILITY: Preservar los imports existentes y los re-exports de compatibilidad.
// DEFINED: Re-exports de auth/postas/admin/borradores, parseBody y normalizarRegister.

export { parseBody } from "./_compartido.ts";
export { RegisterInput, normalizarRegister } from "./register.ts";
export { LoginInput } from "./login.ts";
export { VerifyRequestInput, VerifyConfirmInput } from "./verify.ts";
export { RecoveryRequestInput, RecoveryResetInput } from "./recovery.ts";

// Re-exports de compatibilidad: la fuente de verdad vive en cada módulo.
export {
  CrearPostaInput, EditarPostaInput, PosicionInput, CrearMensajeInput,
  EncuentroInput, ZonaQuery,
} from "../../postas/contracts/postas.ts";
export { CambiarRolInput } from "../../admin/contracts/admin.ts";
export { BorradorTurnoInput } from "../../borradores/contracts/borradores.ts";
