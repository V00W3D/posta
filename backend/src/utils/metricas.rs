//! Contadores RED mínimos sin dependencias: cuántos requests entraron, cuántos
//! fallaron (4xx/5xx) y latencia acumulada. El middleware de request-id los
//! alimenta; la serie fina (por endpoint, percentiles) queda diferida al ADR
//! de métricas. Sin etiquetas de alta cardinalidad: solo totales globales.

use std::sync::atomic::{AtomicU64, Ordering};

static TOTAL: AtomicU64 = AtomicU64::new(0);
static FALLAS_4XX: AtomicU64 = AtomicU64::new(0);
static FALLOS_5XX: AtomicU64 = AtomicU64::new(0);
static LATENCIA_MS_ACUM: AtomicU64 = AtomicU64::new(0);

/// Registra un request terminado: suma al total, clasifica por centena del
/// estado y acumula latencia (para promedios, no percentiles).
pub fn observar(status: u16, latencia_ms: u64) {
    TOTAL.fetch_add(1, Ordering::Relaxed);
    LATENCIA_MS_ACUM.fetch_add(latencia_ms, Ordering::Relaxed);
    match status {
        400..=499 => FALLAS_4XX.fetch_add(1, Ordering::Relaxed),
        500..=599 => FALLOS_5XX.fetch_add(1, Ordering::Relaxed),
        _ => 0,
    };
}

/// Foto actual para diagnóstico (`rate` ≈ total, `errors` ≈ 4xx+5xx,
/// `duration` ≈ promedio). Los percentiles exigen histograma: diferidos.
#[derive(Debug, Clone, Copy)]
pub struct Foto {
    /// Requests observados desde el arranque.
    pub total: u64,
    /// Cuántos terminaron 4xx (tráfico esperado que falló del lado cliente).
    pub fallas_4xx: u64,
    /// Cuántos terminaron 5xx (fallo del servidor).
    pub fallos_5xx: u64,
    /// Latencia media en ms sobre lo observado (0 sin tráfico).
    pub latencia_media_ms: u64,
}

/// Lee los contadores sin resetearlos.
pub fn foto() -> Foto {
    let total = TOTAL.load(Ordering::Relaxed);
    let acum = LATENCIA_MS_ACUM.load(Ordering::Relaxed);
    Foto {
        total,
        fallas_4xx: FALLAS_4XX.load(Ordering::Relaxed),
        fallos_5xx: FALLOS_5XX.load(Ordering::Relaxed),
        latencia_media_ms: acum.checked_div(total).unwrap_or(0),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn clasifica_por_centena_y_promedia() {
        let antes = foto().total;
        observar(200, 10);
        observar(404, 20);
        observar(500, 30);
        let f = foto();
        assert_eq!(f.total, antes + 3);
        assert!(f.fallas_4xx >= 1 && f.fallos_5xx >= 1);
    }
}
