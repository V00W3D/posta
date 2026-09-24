pub mod register;
pub mod users;

use crate::modules::auth::register::Register;
use crate::utils::routes::{Entry, endpoint_of};

pub fn routes() -> Vec<Entry> {
    vec![
        endpoint_of::<Register>(),
        // login::route(), logout::route() cuando se migren
    ]
}
