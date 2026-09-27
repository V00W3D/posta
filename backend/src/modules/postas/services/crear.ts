// TYPE: Functional
// ROLE: Alta de postas espejo de services/crear.rs (autor dado, idempotente en el controller).
// RESPONSIBILITY: Publicar la posta vía store, sin nada de HTTP.
// MAIN OPERATION: publicarPosta — publica; devuelve posta, cuerpo serializado y Location.

import { crearPosta } from './store.ts';

// Publica una posta (autor dado). Devuelve la posta, el cuerpo serializado y el Location.
export async function publicarPosta(
	userId: string,
	raw: Parameters<typeof crearPosta>[1]
): Promise<{ out: Record<string, unknown>; cuerpo: string; location: string }> {
	const out = await crearPosta(userId, raw as Parameters<typeof crearPosta>[1]);
	const cuerpo = JSON.stringify(out);
	return { out, cuerpo, location: `/postas/${out['id']}` };
}
