pub mod register;
pub mod utils;

use crate::utils::routes::Entry;

pub fn routes() -> Vec<Entry> {
    vec![
        register::route(),
        // login::route(), logout::route() cuando se migren
    ]
}
