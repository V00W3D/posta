use std::sync::OnceLock;

use crate::config::Config;

static CFG: OnceLock<Config> = OnceLock::new();

/// Devuelve la configuración global, cargada una sola vez con `Config::load`.
pub fn get() -> &'static Config {
    CFG.get_or_init(Config::load)
}
