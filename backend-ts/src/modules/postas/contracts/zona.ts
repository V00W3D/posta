// TYPE: Contract
// ROLE: Contrato de zona espejo de contracts/zona.rs (punto a verificar).
// RESPONSIBILITY: Definir el esquema de verificación geográfica.
// DEFINED: ZonaQuery.

import * as v from "valibot";
import { rango } from "../../../utils/valibot.ts";

export const ZonaQuery = v.object({
  lat: rango(-90, 90, "lat fuera de rango"),
  lng: rango(-180, 180, "lng fuera de rango"),
});
