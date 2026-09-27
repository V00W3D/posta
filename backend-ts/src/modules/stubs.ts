// TYPE: Functional
// ROLE: Spec OpenAPI mínima del backend-ts: lista solo lo implementado.
// RESPONSIBILITY: Exponer el documento de /openapi.json sin pudrirse.
// MAIN OPERATION: openApiDoc arma paths con método+resumen por ruta migrada.

const RUTAS: Array<[string, string, string]> = [
  ["post", "/register", "Crea una cuenta (sin sesión)"],
  ["post", "/login", "Abre una sesión de 15 min con username o email más clave"],
  ["post", "/logout", "Cierra la sesión del portador y limpia el refresh"],
  ["post", "/auth/refresh", "Rota el refresh de la cookie y devuelve un access nuevo"],
  ["post", "/verify/email/request", "Pide un código para el email"],
  ["post", "/verify/email/confirm", "Confirma el código del email"],
  ["post", "/verify/phone/request", "Pide un código para el teléfono"],
  ["post", "/verify/phone/confirm", "Confirma el código del teléfono"],
  ["post", "/recovery/request", "Pide un token de recovery para el email"],
  ["post", "/recovery/reset", "Resetea la clave con el token de recovery"],
  ["get", "/postas", "Lista la cartelera activa"],
  ["post", "/postas", "Publica una posta"],
  ["get", "/postas/{id}", "Detalle público de la posta"],
  ["patch", "/postas/{id}", "Edita la posta propia"],
  ["delete", "/postas/{id}", "Archiva la posta propia"],
  ["patch", "/postas/{id}/posicion", "Mueve el papelito propio"],
  ["patch", "/postas/{id}/resolver", "Marca la posta propia como resuelta"],
  ["patch", "/postas/{id}/reservar", "Reserva una posta claim ajena"],
  ["get", "/postas/{id}/mensajes", "Lista el chat de la posta"],
  ["post", "/postas/{id}/mensajes", "Publica en el chat (con detecciones del lector)"],
  ["post", "/postas/{id}/encuentro", "Fija el encuentro de la posta"],
  ["get", "/categorias", "Catálogo de categorías"],
  ["get", "/plantillas/{categoria}", "Esquema de items de la categoría"],
  ["get", "/zonas", "Catálogo de zonas"],
  ["get", "/zona/verificar", "Verifica un punto contra los polígonos"],
  ["get", "/tablero/vivo", "Tablero en vivo (websocket de solo lectura)"],
  ["post", "/borradores", "Abre un borrador con el primer texto"],
  ["post", "/borradores/{id}/turno", "Suma un turno al borrador"],
  ["post", "/borradores/{id}/publicar", "Publica el borrador completo"],
  ["delete", "/borradores/{id}", "Descarta el borrador"],
  ["post", "/voz/transcribir", "Transcribe un audio WAV a texto"],
  ["get", "/admin/users", "Lista usuarios con rol"],
  ["patch", "/admin/users/{id}/rol", "Cambia el rol"],
  ["delete", "/admin/users/{id}", "Baja lógica de usuario"],
];

/** OpenAPI mínima manual: no se pudre porque lista solo lo implementado. */
export function openApiDoc(): Record<string, unknown> {
  const paths: Record<string, Record<string, unknown>> = {
    "/": { get: { summary: "Liveness: proceso vivo", responses: { "200": { description: "Proceso vivo." } } } },
    "/lista": {
      get: {
        summary: "Readiness: servicio y base",
        responses: { "200": { description: "Servicio y base operativos." }, "503": { description: "La base no responde." } },
      },
    },
    "/openapi.json": { get: { summary: "Spec OpenAPI", responses: { "200": { description: "Spec." } } } },
  };
  for (const [method, path, summary] of RUTAS) {
    const p = (paths[path] ??= {});
    p[method] = { summary, responses: { "200": { description: summary }, default: { description: "Envelope {error:{code,message}}." } } };
  }
  return {
    openapi: "3.1.0",
    info: { title: "posta-backend-ts", version: "0.1.0" },
    paths,
  };
}
