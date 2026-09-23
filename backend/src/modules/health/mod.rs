// TYPE: Functional
// ROLE: Módulo health — expone GET y HEAD /.
// RESPONSIBILITY: Registrar la ruta de salud en el registro único.

pub mod contracts {
    pub mod health;
}
pub mod handlers {
    pub mod health;
}

use crate::utils::logfmt::{Access, DocResponse};
use crate::utils::routes::{Entry, get, head};

pub fn routes() -> Vec<Entry> {
    vec![
        get(
            "/",
            Access::Public,
            "Salud del servicio y la base",
            "salud",
            Some("`200` si la base responde, `503` si no. En ambos casos devuelve el mismo objeto para diagnosticar."),
            None,
            None,
            &[
                DocResponse {
                    code: 200,
                    schema: "Health",
                    about: "Servicio y base operativos.",
                    example: Some(r#"{"status":"ok","service":"posta-backend","version":"0.1.0","uptime_s":513,"db":{"status":"ok","latency_ms":1,"error":null}}"#),
                },
                DocResponse {
                    code: 503,
                    schema: "Health",
                    about: "La base no responde; el servicio sigue vivo.",
                    example: Some(r#"{"status":"degraded","service":"posta-backend","version":"0.1.0","uptime_s":513,"db":{"status":"error","latency_ms":null,"error":"timeout"}}"#),
                },
            ],
            handlers::health::handle,
        ),
        head(
            "/",
            Access::Public,
            "Salud del servicio y la base",
            "salud",
            Some("`200` si la base responde, `503` si no. En ambos casos devuelve el mismo objeto para diagnosticar."),
            None,
            None,
            &[
                DocResponse {
                    code: 200,
                    schema: "Health",
                    about: "Servicio y base operativos.",
                    example: Some(r#"{"status":"ok","service":"posta-backend","version":"0.1.0","uptime_s":513,"db":{"status":"ok","latency_ms":1,"error":null}}"#),
                },
                DocResponse {
                    code: 503,
                    schema: "Health",
                    about: "La base no responde; el servicio sigue vivo.",
                    example: Some(r#"{"status":"degraded","service":"posta-backend","version":"0.1.0","uptime_s":513,"db":{"status":"error","latency_ms":null,"error":"timeout"}}"#),
                },
            ],
            handlers::health::handle,
        ),
    ]
}
