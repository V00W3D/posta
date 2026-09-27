// TYPE: Functional
// ROLE: Ayudas compartidas de los services de auth (constantes y enmascarado).
// RESPONSIBILITY: Concentrar tiempos de sesión y utilidades sin DB ni HTTP.
// MAIN OPERATION: No aplica (constantes y funciones puras para los endpoints).

export const ACCESS_MINUTOS = 15;
export const REFRESH_DIAS = 30;

export function codigo6(): string {
  return String(100000 + Math.floor(Math.random() * 900000));
}

export function enmascarar(dest: string): string {
  const at = dest.indexOf("@");
  if (at >= 0) return `${dest[0] ?? ""}***@${dest.slice(at + 1)}`;
  return dest.length <= 4 ? "***" : `***${dest.slice(-4)}`;
}
