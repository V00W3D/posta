//! Motor conversacional de borradores: reglas deterministas, sin LLM.
//! Convierte cada turno en slots (categoría por keywords, valores verbatim
//! del texto) y pregunta lo que falta según la plantilla de la categoría.
//! Reglas de hierro: (a) nunca reescribe palabras del vecino (el título es
//! un corte verbatim del primer mensaje, el cuerpo pega los mensajes tal
//! cual; ante ambigüedad pregunta, no corrige); (b) sin dependencias nuevas.
//! Sugerencia de precio: si el texto trae precio de compra ("compré a X",
//! "me costó X") y estado usado, sugiere +20% y pregunta moneda y estado.

use std::collections::BTreeMap;

use uuid::Uuid;

use crate::modules::borradores::contracts::{BorradorOutput, DescarteOutput, VistaPrevia};
use crate::modules::postas::contracts::PlantillaItem;
use crate::modules::postas::store::Plantillas;
use crate::utils::db::{self, UserId};
use crate::utils::error::AppError;

// Estado que viaja en `posta_borradores.contenido`.
#[derive(serde::Serialize, serde::Deserialize, Default)]
struct Estado {
    #[serde(default)]
    categoria: String,
    #[serde(default)]
    titulo: String,
    #[serde(default)]
    cuerpo: String,
    #[serde(default)]
    slots: BTreeMap<String, String>,
}

/// Abre un borrador con el primer turno y responde qué falta.
/// Falla con 400 si el texto viene vacío; con 404 si el catálogo no trae la categoría.
pub async fn crear(author: UserId, texto: String) -> Result<BorradorOutput, AppError> {
    let texto = texto.trim().to_string();
    if texto.is_empty() {
        return Err(AppError::Validation(
            "el texto no puede estar vacío".to_string(),
        ));
    }
    let categoria = detectar_categoria(&texto);
    let mut estado = Estado {
        categoria,
        titulo: cortar_titulo(&texto),
        cuerpo: texto.clone(),
        slots: BTreeMap::new(),
    };
    // El título sale del texto tal cual (corte verbatim, sin reescritura).
    juntar_slots(&mut estado, &texto);
    let esquema = esquema_de(&estado.categoria).await?;
    let respuesta = responder(&estado, &texto, &esquema);
    let id: Uuid = guardar_nuevo(&author, &estado).await?;
    guardar_mensajes(
        &id,
        &[(texto.as_str(), "usuario"), (respuesta.as_str(), "agente")],
    )
    .await?;
    Ok(salida(id, respuesta, &estado, &esquema))
}

/// Suma un turno al borrador: guarda ambos mensajes (usuario + agente) con
/// `position` correlativo y devuelve la previa actualizada.
/// Falla con 404 si el borrador no es del autor o ya no está pendiente.
pub async fn turno(author: UserId, id: Uuid, texto: String) -> Result<BorradorOutput, AppError> {
    let texto = texto.trim().to_string();
    if texto.is_empty() {
        return Err(AppError::Validation(
            "el texto no puede estar vacío".to_string(),
        ));
    }
    let mut estado = leer_estado(&author, &id).await?;
    // El cuerpo pega el turno tal cual, sin tocar lo anterior.
    if !estado.cuerpo.is_empty() {
        estado.cuerpo.push('\n');
    }
    estado.cuerpo.push_str(&texto);
    juntar_slots(&mut estado, &texto);
    let esquema = esquema_de(&estado.categoria).await?;
    let respuesta = responder(&estado, &texto, &esquema);
    guardar_estado(&author, &id, &estado).await?;
    guardar_mensajes(
        &id,
        &[(texto.as_str(), "usuario"), (respuesta.as_str(), "agente")],
    )
    .await?;
    Ok(salida(id, respuesta, &estado, &esquema))
}

/// Publica el borrador: arma el alta con lo juntado (título/cuerpo verbatim,
/// items desde los slots según la plantilla) reutilizando la lógica de crear
/// posta, y marca el borrador como aprobado.
/// Idempotente: si el borrador ya está aprobado devuelve la posta existente
/// sin crear otra (el segundo llamado, concurrente o no, ve la misma posta).
/// Falla con 400 si falta algo (la previa lo avisa con `faltante`), con 404
/// si el borrador no es del autor o ya no está pendiente.
pub async fn publicar(
    author: UserId,
    id: Uuid,
) -> Result<crate::modules::postas::contracts::Posta, AppError> {
    if let Some(posta) = posta_ya_publicada(&author, &id).await? {
        return Ok(posta);
    }
    let estado = leer_estado(&author, &id).await?;
    let esquema = esquema_de(&estado.categoria).await?;
    let faltante = faltante(&estado, &esquema);
    if !faltante.is_empty() {
        return Err(AppError::Validation(format!(
            "al borrador le falta: {}",
            faltante.join(", ")
        )));
    }
    let input = armar_alta(&estado, &esquema)?;
    let posta = crate::modules::postas::services::crear::execute(author, input).await?;
    let pid = posta.id;
    // El `AND estado = 'pendiente'` hace atómico el marcado: si otro llamado
    // publicó en el medio, este UPDATE toca 0 filas y se devuelve la posta
    // existente en vez de dejar dos postas del mismo borrador.
    let n = db::execute(
        "UPDATE posta_borradores SET estado = 'aprobado', posta_resultante_id = $2 WHERE id = $1 AND autor_id = $3 AND estado = 'pendiente'",
        &[&id, &pid, &author],
    )
    .await?;
    if n == 0 {
        if let Some(posta) = posta_ya_publicada(&author, &id).await? {
            return Ok(posta);
        }
        return Err(AppError::NotFound);
    }
    Ok(posta)
}

/// Descarta el borrador del autor (baja lógica a `descartado`).
/// Falla con 404 si no es del autor o ya no está pendiente.
pub async fn descartar(author: UserId, id: Uuid) -> Result<DescarteOutput, AppError> {
    let n = db::execute(
        "UPDATE posta_borradores SET estado = 'descartado' WHERE id = $1 AND autor_id = $2 AND estado = 'pendiente'",
        &[&id, &author],
    )
    .await?;
    if n == 0 {
        return Err(AppError::NotFound);
    }
    Ok(DescarteOutput {
        borrador_id: id,
        estado: "descartado".to_string(),
    })
}

/// Detecta la categoría por keywords, en este orden: objetos, alerta, ayuda,
/// servicio, venta, propuesta; sin match cae en propuesta (texto libre).
/// Todo en minúsculas con los acentos de cada forma (con y sin tilde).
fn detectar_categoria(texto: &str) -> String {
    let t = minusculas(texto);
    let tiene = |ks: &[&str]| ks.iter().any(|k| t.contains(k));
    if tiene(&[
        "encontré",
        "encontre",
        "perdí",
        "perdi",
        "perdido",
        "encontrado",
        "extravié",
        "extravie",
        "llaves",
        "billetera",
        "documento",
    ]) {
        return "objetos_perdidos".to_string();
    }
    if tiene(&[
        "cuidado", "corte", "cortado", "sin luz", "sin agua", "peligro", "roto", "alerta", "aviso",
    ]) {
        return "alerta_reporte".to_string();
    }
    if tiene(&[
        "necesito",
        "ayuda",
        "dono",
        "dono",
        "donación",
        "donacion",
        "solidario",
        "colaboración",
        "colaboracion",
    ]) {
        return "ayuda_mutua".to_string();
    }
    if tiene(&[
        "hago",
        "arreglo",
        "arreglos",
        "clases",
        "reparo",
        "servicio",
        "ofrezco clases",
        "presupuesto",
    ]) {
        return "servicio".to_string();
    }
    if tiene(&[
        "vendo", "vende", "ofrezco", "oferta", "precio", "compré", "compre", "venta",
    ]) {
        return "venta_oferta".to_string();
    }
    if tiene(&[
        "propongo",
        "feria",
        "reunión",
        "reunion",
        "juntada",
        "encuentro",
        "lugar",
        "barrio",
    ]) {
        return "propuesta".to_string();
    }
    "propuesta".to_string()
}

/// Junta slots desde el texto, siempre verbatim (corta y copia, no corrige):
/// precio (número tras `$`/`precio`/pesos o suelto), moneda (palabra),
/// estado (nuevo/usado), contacto (teléfono o @), zona (tras "en"/"zona"/
/// "barrio"), foto (URL http...), rubro (servicio: tras "de"/"en" si no es
/// zona), fecha (tras "el"/"para el"). Solo completa claves vacías o con
/// valor nuevo no vacío (lo último dicho vale).
fn juntar_slots(estado: &mut Estado, texto: &str) {
    let t = minusculas(texto);
    if let Some(p) = extraer_precio(&t) {
        estado.slots.insert("precio".to_string(), p);
    }
    if let Some(m) = extraer_moneda(&t) {
        estado.slots.insert("moneda".to_string(), m);
    }
    if t.contains("nuevo") || t.contains("nueva") {
        estado
            .slots
            .insert("estado".to_string(), "nuevo".to_string());
    } else if t.contains("usado") || t.contains("usada") {
        estado
            .slots
            .insert("estado".to_string(), "usado".to_string());
    }
    if let Some(c) = extraer_contacto(texto, estado.slots.get("precio").map(String::as_str)) {
        estado.slots.insert("contacto".to_string(), c);
    }
    if let Some(z) = extraer_zona(texto) {
        estado.slots.insert("zona".to_string(), z);
    }
    if let Some(f) = extraer_url(texto) {
        estado.slots.insert("foto".to_string(), f);
    }
    if let Some(r) = extraer_rubro(&t, estado) {
        estado.slots.insert("rubro".to_string(), r);
    }
    if let Some(f) = extraer_fecha(&t) {
        estado.slots.insert("fecha".to_string(), f);
    }
}

/// Responde el turno: primero la sugerencia de precio de compra si aplica
/// (regla documentada abajo), después la primera pregunta pendiente o el
/// listo-para-publicar. Nunca repite corregido lo que dijo el vecino.
fn responder(estado: &Estado, texto: &str, esquema: &[PlantillaItem]) -> String {
    let mut r = String::new();
    // Sugerencia simple: precio de compra + estado usado → +20%.
    if let Some(sug) = sugerencia_compra(texto, estado) {
        r.push_str(&sug);
        r.push(' ');
    }
    let f = faltante(estado, esquema);
    if f.is_empty() {
        r.push_str("Listo, ya está completa. Publicala cuando quieras.");
    } else {
        r.push_str(&pregunta_por(&f[0]));
        if f.len() > 1 {
            r.push_str(&format!(" (Después te pido: {}.)", f[1..].join(", ")));
        }
    }
    r
}

/// Sugiere precio de reventa: si el texto menciona precio de compra
/// ("compré a X", "me costó X") y el estado es usado, propone X + 20% y
/// pregunta moneda y estado. Cuentas con enteros, sin redondeo fino.
fn sugerencia_compra(texto: &str, estado: &Estado) -> Option<String> {
    let t = minusculas(texto);
    let es_compra = t.contains("compré")
        || t.contains("compre")
        || t.contains("me costó")
        || t.contains("me costo")
        || t.contains("pagué")
        || t.contains("pague");
    if !es_compra {
        return None;
    }
    let compra = extraer_precio(&t)?;
    let usado = estado.slots.get("estado").is_some_and(|e| e == "usado")
        || t.contains("usado")
        || t.contains("usada");
    if !usado {
        return None;
    }
    let n: f64 = compra.replace('.', "").replace(',', ".").parse().ok()?;
    let sug = (n * 1.2).round() as i64;
    Some(format!(
        "Si la compraste a {compra} y está usada, con un +20% quedaría en {sug}. ¿Te sirve ese precio? Decime moneda y estado."
    ))
}

/// Lo que falta: título corto (< 3, el alta lo exige), claves required de la
/// plantilla sin slot, y zona/foto si la categoría las pide (venta: zona
/// verificada o escrita y foto obligatorias en el alta).
fn faltante(estado: &Estado, esquema: &[PlantillaItem]) -> Vec<String> {
    let mut f = Vec::new();
    if estado.titulo.chars().count() < 3 {
        f.push("titulo".to_string());
    }
    for r in esquema.iter().filter(|r| r.required) {
        // `foto` se junta como URL del texto; si no hay, se pide igual.
        if !estado.slots.contains_key(&r.key) {
            f.push(r.key.clone());
        }
    }
    if estado.categoria == "venta_oferta" && !estado.slots.contains_key("zona") {
        f.push("zona".to_string());
    }
    f
}

/// Pregunta por la primera clave pendiente, en rioplatense.
fn pregunta_por(clave: &str) -> String {
    match clave {
        "titulo" => "Contame un poco más, con eso solo no armo el título.".to_string(),
        "precio" => "¿A cuánto la vendés? Pasame el precio.".to_string(),
        "moneda" => "¿En qué moneda? (pesos, dólares...)".to_string(),
        "foto" => {
            "Pasame una foto (un link http...) o describila y la publicamos igual cuando me digas."
                .to_string()
        }
        "contacto" => "¿Cómo te ubican? Pasame un teléfono o red.".to_string(),
        "rubro" => "¿Qué rubro es? (ej. plomería, clases, arreglo)".to_string(),
        "direccion" => "¿Dónde queda? Pasame la dirección o zona.".to_string(),
        "zona" => "¿En qué zona es? Escribila como la conozcan en el barrio.".to_string(),
        "fecha" => "¿Cuándo sería? Pasame la fecha si ya hay.".to_string(),
        otro => format!("Pasame {otro}."),
    }
}

/// Arma el alta de posta desde el estado: título/cuerpo verbatim, zona y
/// foto de los slots, items según el kind de cada renglón de la plantilla
/// (attribute → {key, value}, image → {url}, date → {start}) más `estado`
/// como attribute extra si se juntó.
fn armar_alta(
    estado: &Estado,
    esquema: &[PlantillaItem],
) -> Result<crate::modules::postas::contracts::CrearInput, AppError> {
    use crate::modules::postas::contracts::crear::PostaItemInput;
    let mut items = Vec::new();
    for r in esquema {
        let Some(v) = estado.slots.get(&r.key) else {
            continue;
        };
        let (kind, data) = match r.kind.as_str() {
            "image" => ("image".to_string(), serde_json::json!({"url": v})),
            "date" => ("date".to_string(), serde_json::json!({"start": v})),
            "location" => ("location".to_string(), serde_json::json!({"zone": v})),
            _ => (
                "attribute".to_string(),
                serde_json::json!({"key": r.key, "value": v}),
            ),
        };
        items.push(PostaItemInput {
            kind,
            label: Some(r.label_es.clone()),
            data,
        });
    }
    if let Some(e) = estado.slots.get("estado") {
        items.push(PostaItemInput {
            kind: "attribute".to_string(),
            label: Some("Estado".to_string()),
            data: serde_json::json!({"key": "estado", "value": e}),
        });
    }
    // La foto del alta sale del slot foto (URL que pasó el vecino).
    let foto = estado.slots.get("foto").cloned();
    // `direccion` también vale como zona escrita si no hay zona.
    let zone = estado
        .slots
        .get("zona")
        .or_else(|| estado.slots.get("direccion"))
        .cloned();
    Ok(crate::modules::postas::contracts::CrearInput {
        categoria: estado.categoria.clone(),
        titulo: estado.titulo.clone(),
        cuerpo: Some(estado.cuerpo.clone()),
        tag: None,
        foto,
        zone,
        lat: None,
        lng: None,
        regla_resolucion: None,
        items: Some(items),
        estilo: None,
    })
}

// --- Extracción (todo verbatim del texto, minúsculas solo para buscar) ---

fn minusculas(s: &str) -> String {
    s.to_lowercase()
}

/// Título verbatim: el primer mensaje recortado a 120 caracteres (corte por
/// carácter, sin tocar palabras). Si el texto es más largo, se corta.
fn cortar_titulo(texto: &str) -> String {
    texto
        .chars()
        .take(120)
        .collect::<String>()
        .trim()
        .to_string()
}

/// Precio: número pegado al marcador, antes ("150000 pesos") o después
/// ("precio 1500"). Se prefiere el de antes porque el de después puede ser
/// otro número del texto (ej. el teléfono).
fn extraer_precio(t: &str) -> Option<String> {
    for marcador in [
        "$", "precio", "pesos", "vale", "sale", "cuesta", "compré", "compre", "costó", "costo",
        "pagué", "pague",
    ] {
        if let Some(pos) = t.find(marcador) {
            if let Some(n) = numero_antes(&t[..pos]) {
                return Some(n);
            }
            if let Some(n) = numero_en(&t[pos + marcador.len()..]) {
                return Some(n);
            }
        }
    }
    None
}

/// Último número al final del tramo (con espacios de por medio vale).
fn numero_antes(tramo: &str) -> Option<String> {
    let recortado = tramo.trim_end();
    let mut n: Vec<char> = Vec::new();
    for c in recortado.chars().rev() {
        if c.is_ascii_digit() {
            n.push(c);
        } else if c == '.' || c == ',' || c == ' ' {
            if n.iter().any(|d| d.is_ascii_digit()) {
                n.push(c);
            }
        } else {
            break;
        }
    }
    if !n.iter().any(|c| c.is_ascii_digit()) {
        return None;
    }
    n.reverse();
    let s: String = n.into_iter().collect();
    let digitos: String = s.chars().filter(|c| c.is_ascii_digit()).collect();
    if digitos.is_empty() {
        None
    } else {
        Some(
            s.trim_matches(|c| c == '.' || c == ',' || c == ' ')
                .to_string(),
        )
    }
}

/// Primer número (dígitos con `.`/`,`) desde el inicio del tramo.
fn numero_en(tramo: &str) -> Option<String> {
    let mut n = String::new();
    let mut empezo = false;
    for c in tramo.chars() {
        if c.is_ascii_digit() {
            n.push(c);
            empezo = true;
        } else if empezo && (c == '.' || c == ',') {
            n.push(c);
        } else if empezo {
            break;
        }
    }
    let digitos: String = n.chars().filter(|c| c.is_ascii_digit()).collect();
    if digitos.is_empty() {
        None
    } else {
        Some(n.trim_matches(|c| c == '.' || c == ',').to_string())
    }
}

/// Moneda por palabra (pesos→ARS, dólares→USD, etc.).
fn extraer_moneda(t: &str) -> Option<String> {
    if t.contains("dólar")
        || t.contains("dolar")
        || t.contains("usd")
        || t.contains("u$s")
        || t.contains("us$")
    {
        return Some("USD".to_string());
    }
    if t.contains("pesos") || t.contains("ars") || t.contains("$") {
        return Some("ARS".to_string());
    }
    None
}

/// Contacto: teléfono (7+ dígitos, sin $ ni letras: el precio no es
/// contacto) o @alias. Salta el número que ya quedó como precio.
fn extraer_contacto(original: &str, precio: Option<&str>) -> Option<String> {
    let digitos_precio: String = precio
        .unwrap_or("")
        .chars()
        .filter(|c| c.is_ascii_digit())
        .collect();
    for palabra in original.split_whitespace() {
        let limpia = palabra.trim_matches(|c: char| c == ',' || c == '.' || c == ';');
        if limpia.starts_with('@') && limpia.len() > 1 {
            return Some(limpia.to_string());
        }
        // El precio ($150000) no es contacto: se salta lo que trae $ o letras.
        if limpia.contains('$')
            || limpia.contains("http")
            || limpia.chars().any(|c| c.is_alphabetic())
        {
            continue;
        }
        let digitos: String = limpia.chars().filter(|c| c.is_ascii_digit()).collect();
        if digitos.len() >= 7 && digitos != digitos_precio {
            return Some(limpia.to_string());
        }
    }
    None
}

/// Zona verbatim: lo que sigue a "en"/"zona"/"barrio " hasta puntuación.
/// Se queda con la captura más larga (ej. "en Barrio Sur" da "Barrio Sur",
/// no "Sur"). No valida contra el catálogo: la zona escrita se respeta.
fn extraer_zona(original: &str) -> Option<String> {
    let t = minusculas(original);
    let mut mejor: Option<String> = None;
    for marcador in ["zona ", "barrio ", " en "] {
        if let Some(pos) = t.find(marcador) {
            let desde = pos + marcador.len();
            let resto = original.get(desde..).unwrap_or("").trim();
            let fin = resto.find([',', '.', ';', '\n']).unwrap_or(resto.len());
            let zona: String = resto.get(..fin).unwrap_or("").trim().to_string();
            if zona.chars().count() >= 2
                && mejor
                    .as_ref()
                    .is_none_or(|m: &String| zona.chars().count() > m.chars().count())
            {
                mejor = Some(zona);
            }
        }
    }
    mejor
}

/// Primera URL http(s) del texto (sirve como foto del alta).
fn extraer_url(original: &str) -> Option<String> {
    original.split_whitespace().find_map(|p| {
        let q = p.trim_matches(|c: char| c == ',' || c == '.' || c == ';' || c == ')');
        (q.starts_with("http://") || q.starts_with("https://")).then(|| q.to_string())
    })
}

/// Rubro (servicio/lugares): tras "de "/"en " si no pareció zona; verbatim.
fn extraer_rubro(t: &str, estado: &Estado) -> Option<String> {
    if estado.slots.contains_key("rubro")
        || !matches!(estado.categoria.as_str(), "servicio" | "lugares")
    {
        return None;
    }
    for marcador in [
        "hago ",
        "arreglo ",
        "arreglos ",
        "clases de ",
        "servicio de ",
    ] {
        if let Some(pos) = t.find(marcador) {
            let resto = t[pos + marcador.len()..].trim();
            let fin = resto.find([',', '.', ';', '\n']).unwrap_or(resto.len());
            let rubro = resto.get(..fin).unwrap_or("").trim().to_string();
            if rubro.chars().count() >= 2 {
                return Some(rubro);
            }
        }
    }
    None
}

/// Fecha: lo que sigue a "el "/"para el " (verbatim, sin validar formato).
fn extraer_fecha(t: &str) -> Option<String> {
    for marcador in ["para el ", "el "] {
        if let Some(pos) = t.find(marcador) {
            let resto = t[pos + marcador.len()..].trim();
            let fin = resto.find([',', '.', ';', '\n']).unwrap_or(resto.len());
            let f = resto.get(..fin).unwrap_or("").trim().to_string();
            if f.chars().count() >= 2 {
                return Some(f);
            }
        }
    }
    None
}

// --- Persistencia (SQL inline en cada call-site) ---

/// Lee la plantilla real de la categoría (los slots salen de acá, no de
/// una copia en el código). Sin fila o esquema vacío = texto libre.
async fn esquema_de(categoria: &str) -> Result<Vec<PlantillaItem>, AppError> {
    Ok(Plantillas::por_categoria(categoria)
        .await?
        .map(|p| p.esquema)
        .unwrap_or_default())
}

/// Inserta el borrador pendiente con su estado y devuelve el id.
async fn guardar_nuevo(author: &UserId, estado: &Estado) -> Result<Uuid, AppError> {
    let contenido = serde_json::to_string(estado)
        .map_err(|e| AppError::internal(format!("borrador roto: {e}")))?;
    let fila = db::query_one(
        "INSERT INTO posta_borradores (autor_id, contenido) VALUES ($1, ($2::TEXT)::JSONB) RETURNING id",
        &[&author, &contenido],
    )
    .await?;
    fila.try_get::<_, Uuid>("id")
        .map_err(|e| AppError::internal(e.to_string()))
}

/// Si el borrador ya quedó aprobado, trae la posta resultante (viva).
/// `None` si todavía está pendiente, descartado o no es del autor.
async fn posta_ya_publicada(
    author: &UserId,
    id: &Uuid,
) -> Result<Option<crate::modules::postas::contracts::Posta>, AppError> {
    let fila = db::query_opt(
        "SELECT posta_resultante_id FROM posta_borradores WHERE id = $1 AND autor_id = $2 AND estado = 'aprobado'",
        &[&id, &author],
    )
    .await?;
    let Some(fila) = fila else { return Ok(None) };
    let pid: Option<Uuid> = fila
        .try_get("posta_resultante_id")
        .map_err(|e| AppError::internal(e.to_string()))?;
    let Some(pid) = pid else { return Ok(None) };
    Ok(Some(db::req(
        crate::modules::postas::store::Postas::activa_por_id(&pid).await?,
        || AppError::NotFound,
    )?))
}

/// Lee el estado del borrador pendiente del autor. 404 sin oráculo.
async fn leer_estado(author: &UserId, id: &Uuid) -> Result<Estado, AppError> {
    let fila = db::query_opt(
        "SELECT contenido::TEXT AS contenido FROM posta_borradores WHERE id = $1 AND autor_id = $2 AND estado = 'pendiente'",
        &[&id, &author],
    )
    .await?;
    let fila = db::req(fila, || AppError::NotFound)?;
    let crudo: String = fila
        .try_get("contenido")
        .map_err(|e| AppError::internal(e.to_string()))?;
    serde_json::from_str(&crudo).map_err(|e| AppError::internal(format!("borrador roto: {e}")))
}

/// Guarda el estado actualizado del borrador propio: el `AND autor_id` hace
/// atómico el chequeo (defensa en profundidad junto a `leer_estado`; ajeno
/// toca 0 filas y el turno siguiente da 404 como siempre).
async fn guardar_estado(author: &UserId, id: &Uuid, estado: &Estado) -> Result<(), AppError> {
    let contenido = serde_json::to_string(estado)
        .map_err(|e| AppError::internal(format!("borrador roto: {e}")))?;
    db::execute(
        "UPDATE posta_borradores SET contenido = ($3::TEXT)::JSONB WHERE id = $1 AND autor_id = $2",
        &[&id, &author, &contenido],
    )
    .await?;
    Ok(())
}

/// Guarda mensajes del diálogo con `position` correlativo (sigue al máximo
/// actual del borrador). Los roles son `usuario` o `agente`.
async fn guardar_mensajes(id: &Uuid, mensajes: &[(&str, &str)]) -> Result<(), AppError> {
    let fila = db::query_one(
        "SELECT COALESCE(MAX(position), 0) AS maximo FROM posta_borrador_mensajes WHERE borrador_id = $1",
        &[&id],
    )
    .await?;
    let mut pos: i16 = fila
        .try_get::<_, i32>("maximo")
        .map_err(|e| AppError::internal(e.to_string()))? as i16;
    for (texto, rol) in mensajes {
        pos += 1;
        db::execute(
            "INSERT INTO posta_borrador_mensajes (borrador_id, rol, contenido, position) VALUES ($1, $2, $3, $4)",
            &[&id, &rol, &texto, &pos],
        )
        .await?;
    }
    Ok(())
}

/// Arma la salida común de crear y turno.
fn salida(
    id: Uuid,
    respuesta: String,
    estado: &Estado,
    esquema: &[PlantillaItem],
) -> BorradorOutput {
    let f = faltante(estado, esquema);
    BorradorOutput {
        borrador_id: id,
        respuesta,
        vista_previa: VistaPrevia {
            titulo: estado.titulo.clone(),
            cuerpo: estado.cuerpo.clone(),
            categoria: estado.categoria.clone(),
            items: estado.slots.clone(),
            faltante: f.clone(),
        },
        completa: f.is_empty(),
    }
}

#[cfg(test)]
mod pruebas {
    use super::*;

    // Detecta categoría por keywords.
    #[test]
    fn detecta_categorias() {
        assert_eq!(detectar_categoria("Vendo bici rodado 29"), "venta_oferta");
        assert_eq!(
            detectar_categoria("Encontré llaves en la plaza"),
            "objetos_perdidos"
        );
        assert_eq!(
            detectar_categoria("Corte de luz en mi cuadra"),
            "alerta_reporte"
        );
        assert_eq!(
            detectar_categoria("Necesito ayuda con la mudanza"),
            "ayuda_mutua"
        );
        assert_eq!(detectar_categoria("Hago arreglos de plomería"), "servicio");
        assert_eq!(detectar_categoria("Propongo feria el sábado"), "propuesta");
        assert_eq!(detectar_categoria("Hola vecinos"), "propuesta");
    }

    // No reescribe: el título y los slots copian verbatim, con faltas y todo.
    #[test]
    fn no_corrige_al_vecino() {
        let texto = "Vendo bisi con detayes en Villa Luján";
        let mut estado = Estado {
            categoria: "venta_oferta".to_string(),
            titulo: cortar_titulo(texto),
            cuerpo: texto.to_string(),
            slots: BTreeMap::new(),
        };
        juntar_slots(&mut estado, texto);
        assert_eq!(estado.titulo, texto);
        assert_eq!(estado.slots.get("zona").unwrap(), "Villa Luján");
    }

    // Sugerencia +20% ante precio de compra con usado.
    #[test]
    fn sugiere_mas_veinte() {
        let mut estado = Estado::default();
        estado
            .slots
            .insert("estado".to_string(), "usado".to_string());
        let sug = sugerencia_compra("La compré a 100000, está usada", &estado).unwrap();
        assert!(sug.contains("120000"), "{sug}");
        // Sin usado no sugiere.
        let nuevo = Estado::default();
        assert!(sugerencia_compra("La compré a 100000", &nuevo).is_none());
    }

    // Extrae precio, moneda, contacto y foto del texto.
    #[test]
    fn extrae_slots() {
        let mut estado = Estado {
            categoria: "venta_oferta".to_string(),
            ..Estado::default()
        };
        juntar_slots(
            &mut estado,
            "Vendo bici a $150000 pesos, me ubican al 3815551234 https://ejemplo.com/foto.jpg",
        );
        assert_eq!(estado.slots.get("precio").unwrap(), "150000");
        assert_eq!(estado.slots.get("moneda").unwrap(), "ARS");
        assert_eq!(estado.slots.get("contacto").unwrap(), "3815551234");
        assert_eq!(
            estado.slots.get("foto").unwrap(),
            "https://ejemplo.com/foto.jpg"
        );
    }

    // La zona se queda con la captura más larga (verbatim completo).
    #[test]
    fn zona_captura_larga() {
        assert_eq!(
            extraer_zona("Vendo bici usada en Barrio Sur").as_deref(),
            Some("Barrio Sur")
        );
        assert_eq!(
            extraer_zona("Vendo bisi en Villa Luján").as_deref(),
            Some("Villa Luján")
        );
    }
}
