// TYPE: Functional
// ROLE: Índice de repositorios — todo acceso a datos por dominio.
// RESPONSIBILITY: postas, zones y session. Reexporta lo común para
//                  imports de una línea en handlers y contratos.
// MAIN OPERATION: (módulo).

pub mod postas;
pub mod session;
pub mod zones;

pub use postas::*;
pub use session::*;
pub use zones::*;
