// TYPE: Functional
// ROLE: Índice de contratos — una intención por archivo.
// RESPONSIBILITY: Declarar los módulos. Cada contrato dice qué handler
//                  lo usa; cada handler dice qué contrato cumple.
// MAIN OPERATION: (módulo).

pub mod categories;
pub mod delete_posta;
pub mod login;
pub mod logout;
pub mod read_postas;
pub mod register;
pub mod resolve_posta;
pub mod verify_zone;
pub mod write_postas;
