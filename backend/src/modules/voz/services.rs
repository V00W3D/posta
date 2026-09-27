//! Service de voz: valida el WAV, lo pasa a 16 kHz mono y lo transcribe
//! con Whisper tiny en CPU. La inferencia bloquea el hilo, por eso corre en
//! `spawn_blocking` (igual que Argon2); el modelo se carga una sola vez bajo
//! un `Mutex` global. Sin `VOZ_MODEL` o sin sus archivos responde 503.

use std::io::Cursor;
use std::sync::{Mutex, OnceLock};

use candle::{Device, IndexOp, Tensor};
use candle_nn::VarBuilder;
use candle_transformers::models::whisper::{self as m, Config, audio};

use crate::modules::voz::contracts::{MAX_BYTES, MAX_SECS, SAMPLE_RATE, TranscribirOutput};
use crate::utils::error::AppError;

/// Filtros mel de 80 bandas del ejemplo de whisper (ver spike en
/// `/tmp/opencode/candle-spike`): sin ellos no hay espectrograma.
const MEL_80: &[u8] = include_bytes!("melfilters.bytes");

/// Modelo cargado o motivo por el que no se pudo cargar (ej. sin `VOZ_MODEL`).
enum Slot {
    Vacio,
    Listo(Box<Modelo>),
    Roto(String),
}

/// Pesos de whisper más tokenizador y config, listos para inferir.
struct Modelo {
    red: m::model::Whisper,
    tok: tokenizers::Tokenizer,
    cfg: Config,
}

static MODELO: OnceLock<Mutex<Slot>> = OnceLock::new();

fn slot() -> &'static Mutex<Slot> {
    MODELO.get_or_init(|| Mutex::new(Slot::Vacio))
}

/// Abre o reutiliza el modelo: lee `VOZ_MODEL` (dir con `config.json`,
/// `tokenizer.json` y `model.safetensors`). Si falta la variable o algún
/// archivo, guarda el motivo y falla con 503 honesto en vez de 500.
fn usar_modelo() -> Result<(), AppError> {
    let mut s = slot()
        .lock()
        .map_err(|_| AppError::internal("candado de voz"))?;
    if let Slot::Vacio = *s {
        *s = match cargar() {
            Ok(m) => Slot::Listo(Box::new(m)),
            Err(e) => Slot::Roto(e),
        };
    }
    match &*s {
        Slot::Listo(_) => Ok(()),
        Slot::Roto(e) => Err(AppError::NoDisponible(e.clone())),
        Slot::Vacio => Err(AppError::NoDisponible("voz no configurada".to_string())),
    }
}

/// Carga los tres archivos del modelo desde el dir de `VOZ_MODEL`.
/// Lee el env directo (no `Config::get`): el modelo es un recurso perezoso
/// global y sus tests unitarios no deben exigir `DATABASE_URL`; el valor
/// visible al arranque vive igual en `Config::voz_model`.
fn cargar() -> Result<Modelo, String> {
    let dir = std::env::var("VOZ_MODEL").map_err(|_| "voz no configurada".to_string())?;
    let base = std::path::Path::new(&dir);
    let leer =
        |n: &str| std::fs::read(base.join(n)).map_err(|_| format!("voz no configurada: falta {n}"));
    let cfg_txt = String::from_utf8(leer("config.json")?)
        .map_err(|_| "voz no configurada: config.json inválido".to_string())?;
    let cfg: Config = serde_json::from_str(&cfg_txt)
        .map_err(|_| "voz no configurada: config.json inválido".to_string())?;
    if cfg.num_mel_bins != 80 {
        return Err("voz no configurada: el modelo pide 80 bandas mel".to_string());
    }
    let dir_s = base.to_string_lossy().into_owned();
    let tok = tokenizers::Tokenizer::from_file(base.join("tokenizer.json"))
        .map_err(|_| format!("voz no configurada: falta tokenizer.json en {dir_s}"))?;
    let pesos = base.join("model.safetensors");
    if !pesos.exists() {
        return Err(format!(
            "voz no configurada: falta model.safetensors en {dir_s}"
        ));
    }
    let dev = Device::Cpu;
    // Inseguro solo por el mmap de solo lectura, igual que el spike viable.
    let vb = unsafe { VarBuilder::from_mmaped_safetensors(&[pesos], m::DTYPE, &dev) }
        .map_err(|e| format!("voz no configurada: pesos ilegibles ({e})"))?;
    let red = m::model::Whisper::load(&vb, cfg.clone())
        .map_err(|e| format!("voz no configurada: pesos incompatibles ({e})"))?;
    Ok(Modelo { red, tok, cfg })
}

/// Transcribe los bytes WAV ya limitados en tamaño.
/// Falla con 413 si excede `MAX_BYTES`, 400 si el WAV no se entiende o dura
/// más de `MAX_SECS`, y 503 si el modelo no está configurado.
pub async fn execute(cuerpo: Vec<u8>) -> Result<TranscribirOutput, AppError> {
    if cuerpo.len() > MAX_BYTES {
        return Err(AppError::CuerpoMuyGrande);
    }
    let (pcm, duracion_secs) = parsear_wav(&cuerpo)?;
    usar_modelo()?;
    let texto = tokio::task::spawn_blocking(move || transcribir(pcm))
        .await
        .map_err(|e| AppError::internal(format!("hilo de voz: {e}")))??;
    Ok(TranscribirOutput {
        texto,
        duracion_secs,
    })
}

/// Núcleo bloqueante: espectrograma por ventanas de 30 s y decodificación
/// golosa (temperatura 0) en español; corre fuera del runtime async.
fn transcribir(pcm: Vec<f32>) -> Result<String, AppError> {
    let mut s = slot()
        .lock()
        .map_err(|_| AppError::internal("candado de voz"))?;
    let Slot::Listo(mo) = &mut *s else {
        return Err(AppError::NoDisponible("voz no configurada".to_string()));
    };
    let mut filtros = vec![0f32; MEL_80.len() / 4];
    for (i, c) in MEL_80.as_chunks::<4>().0.iter().enumerate() {
        filtros[i] = f32::from_le_bytes([c[0], c[1], c[2], c[3]]);
    }
    let dev = Device::Cpu;
    let mut textos = Vec::new();
    for ventana in pcm.chunks(m::N_SAMPLES) {
        let mut padded = vec![0f32; m::N_SAMPLES];
        padded[..ventana.len()].copy_from_slice(ventana);
        let mel = audio::pcm_to_mel(&mo.cfg, &padded, &filtros);
        let mel_t = Tensor::from_vec(mel, (1, mo.cfg.num_mel_bins, m::N_FRAMES), &dev)
            .map_err(|e| AppError::internal(format!("mel: {e}")))?;
        textos.push(decodificar(mo, &mel_t)?);
    }
    Ok(textos.join(" ").trim().to_string())
}

/// Decodifica un mel de 30 s con búsqueda golosa: sot + idioma + transcribe
/// + sin-timestamps, y avanza por argmax hasta el fin de texto.
fn decodificar(mo: &mut Modelo, mel: &Tensor) -> Result<String, AppError> {
    let fail = |e: candle::Error| AppError::internal(format!("whisper: {e}"));
    let id = |t: &str| {
        mo.tok
            .token_to_id(t)
            .ok_or_else(|| AppError::internal(format!("sin token {t}")))
    };
    let feats = mo.red.encoder.forward(mel, true).map_err(fail)?;
    let suprimidos: Vec<f32> = (0..mo.cfg.vocab_size as u32)
        .map(|i| {
            if mo.cfg.suppress_tokens.contains(&i) {
                f32::NEG_INFINITY
            } else {
                0f32
            }
        })
        .collect();
    let suprimidos = Tensor::new(suprimidos.as_slice(), &Device::Cpu).map_err(fail)?;
    let mut tokens = vec![id(m::SOT_TOKEN)?];
    // El modelo solo-inglés no trae token de idioma: se transcribe sin él.
    if let Some(es) = mo.tok.token_to_id("<|es|>") {
        tokens.push(es);
    }
    tokens.push(id(m::TRANSCRIBE_TOKEN)?);
    tokens.push(id(m::NO_TIMESTAMPS_TOKEN)?);
    let fin = id(m::EOT_TOKEN)?;
    let tope = mo.cfg.max_target_positions / 2;
    for i in 0..tope {
        let t = Tensor::new(tokens.as_slice(), &Device::Cpu)
            .map_err(fail)?
            .unsqueeze(0)
            .map_err(fail)?;
        let ys = mo.red.decoder.forward(&t, &feats, i == 0).map_err(fail)?;
        let (_, largo, _) = ys.dims3().map_err(fail)?;
        let logits = mo
            .red
            .decoder
            .final_linear(&ys.i((..1, largo - 1..)).map_err(fail)?)
            .map_err(fail)?
            .i(0)
            .map_err(fail)?
            .i(0)
            .map_err(fail)?
            .broadcast_add(&suprimidos)
            .map_err(fail)?;
        let v: Vec<f32> = logits.to_vec1().map_err(fail)?;
        let next = v
            .iter()
            .enumerate()
            .max_by(|(_, a), (_, b)| a.total_cmp(b))
            .map(|(i, _)| i as u32)
            .unwrap_or(fin);
        tokens.push(next);
        if next == fin || tokens.len() > mo.cfg.max_target_positions {
            break;
        }
    }
    mo.tok
        .decode(&tokens, true)
        .map_err(|e| AppError::internal(format!("tokens: {e}")))
}

/// Valida el WAV y lo deja en mono a 16 kHz: canales 1–2, 16 bits o flotante
/// de 32, y duración tope `MAX_SECS`. Devuelve las muestras y su duración.
pub fn parsear_wav(cuerpo: &[u8]) -> Result<(Vec<f32>, f64), AppError> {
    let invalido = |m: &str| AppError::Validation(m.to_string());
    let mut r = hound::WavReader::new(Cursor::new(cuerpo)).map_err(|_| invalido("wav inválido"))?;
    let spec = r.spec();
    if spec.channels == 0 || spec.channels > 2 {
        return Err(invalido("el wav trae 1 o 2 canales"));
    }
    let mono: Vec<f32> = match (spec.sample_format, spec.bits_per_sample) {
        (hound::SampleFormat::Float, 32) => {
            let xs: Vec<f32> = r.samples::<f32>().map(|s| s.unwrap_or(0.0)).collect();
            a_mono(&xs, spec.channels)
        }
        (hound::SampleFormat::Int, 16) => {
            let xs: Vec<f32> = r
                .samples::<i16>()
                .map(|s| s.unwrap_or(0) as f32 / 32768.0)
                .collect();
            a_mono(&xs, spec.channels)
        }
        _ => return Err(invalido("el wav va en 16 bits o flotante de 32")),
    };
    if mono.is_empty() {
        return Err(invalido("el wav viene vacío"));
    }
    let dur = mono.len() as f64 / f64::from(spec.sample_rate);
    if dur > MAX_SECS {
        return Err(invalido("el audio supera el máximo de 120 segundos"));
    }
    Ok((remuestrear(&mono, spec.sample_rate, SAMPLE_RATE), dur))
}

/// Promedia los canales a mono.
fn a_mono(xs: &[f32], canales: u16) -> Vec<f32> {
    if canales == 1 {
        return xs.to_vec();
    }
    xs.as_chunks::<2>()
        .0
        .iter()
        .map(|p| (p[0] + p[1]) / 2.0)
        .collect()
}

/// Remuestreo lineal hasta la frecuencia destino (solo achica o agranda en
/// línea recta: alcanza para voz y evita una dependencia de DSP).
fn remuestrear(pcm: &[f32], desde: u32, hasta: u32) -> Vec<f32> {
    if desde == hasta || pcm.is_empty() {
        return pcm.to_vec();
    }
    let n = (pcm.len() as f64 * f64::from(hasta) / f64::from(desde)).round() as usize;
    (0..n.max(1))
        .map(|i| {
            let pos = i as f64 * f64::from(desde) / f64::from(hasta);
            let j = pos.floor() as usize;
            let f = (pos - j as f64) as f32;
            let a = pcm[j.min(pcm.len() - 1)];
            let b = pcm[(j + 1).min(pcm.len() - 1)];
            a + (b - a) * f
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Arma un WAV en memoria con el formato pedido.
    fn wav_bytes(canales: u16, rate: u32, muestras: &[i16]) -> Vec<u8> {
        let mut buf = Cursor::new(Vec::new());
        let spec = hound::WavSpec {
            channels: canales,
            sample_rate: rate,
            bits_per_sample: 16,
            sample_format: hound::SampleFormat::Int,
        };
        let mut w = hound::WavWriter::new(&mut buf, spec).expect("writer de prueba");
        for m in muestras {
            w.write_sample(*m).expect("muestra de prueba");
        }
        w.finalize().expect("cierre de prueba");
        buf.into_inner()
    }

    #[test]
    fn parsea_mono_16k_y_mide_duracion() {
        let b = wav_bytes(1, 16_000, &vec![0i16; 16_000]);
        let (pcm, dur) = parsear_wav(&b).expect("wav válido");
        assert_eq!(pcm.len(), 16_000);
        assert!((dur - 1.0).abs() < 1e-6);
    }

    #[test]
    fn estereo_8k_pasa_a_mono_16k() {
        let b = wav_bytes(2, 8_000, &vec![1000i16; 16_000]);
        let (pcm, _) = parsear_wav(&b).expect("wav válido");
        assert_eq!(pcm.len(), 16_000);
    }

    #[test]
    fn rechaza_bytes_que_no_son_wav() {
        assert!(parsear_wav(b"esto no es audio").is_err());
        assert!(parsear_wav(&[]).is_err());
    }

    #[test]
    fn rechaza_mas_de_120_segundos() {
        // 121 s en 8 kHz para no allocar de más en el test.
        let b = wav_bytes(1, 8_000, &vec![0i16; 8_000 * 121]);
        assert!(parsear_wav(&b).is_err());
    }

    #[test]
    fn sin_modelo_responde_503_honesto() {
        // Sin VOZ_MODEL el execute falla antes de inferir (no necesita GPU ni pesos).
        let rt = tokio::runtime::Builder::new_current_thread()
            .enable_all()
            .build()
            .expect("runtime de prueba");
        let b = wav_bytes(1, 16_000, &vec![0i16; 160]);
        let err = rt
            .block_on(execute(b))
            .expect_err("sin modelo tiene que fallar");
        assert!(matches!(err, AppError::NoDisponible(_)));
    }
}
