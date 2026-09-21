// TYPE: Functional
// ROLE: Config directa sin let cfg = Config::load().
// RESPONSIBILITY: Exponer CONFIG como OnceLock para uso directo.

use std::sync::OnceLock;

use crate::config::Config;

static CFG: OnceLock<Config> = OnceLock::new();

pub fn get() -> &'static Config {
    CFG.get_or_init(Config::load)
}
