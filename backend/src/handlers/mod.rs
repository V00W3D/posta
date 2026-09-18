// TYPE: Functional
// ROLE: Índice de handlers — el negocio de cada intención.
// RESPONSIBILITY: Declarar los módulos. Cada handler cumple el contrato
//                  de contracts/* con el mismo nombre.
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
