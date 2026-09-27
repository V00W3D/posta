// TYPE: Functional
// ROLE: Tiempos de vida de las sesiones de auth (access y refresh).
// RESPONSIBILITY: Concentrar ACCESS_MINUTOS y REFRESH_DIAS sin DB ni HTTP.
// MAIN OPERATION: No aplica (constantes para login y refresh).

export const ACCESS_MINUTOS = 15;
export const REFRESH_DIAS = 30;
