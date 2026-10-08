// TYPE: Functional
// ROLE: Resetea la clave de un usuario en dev (testing manual de handshakes).
// RESPONSIBILITY: Hashear argon2id y actualizar users.pass_hash por username.
// MAIN OPERATION: bun run src/scripts/dev-reset-password.ts <username> <password>

import postgres from 'postgres';
import { env } from '../env.ts';
import { log } from '../api/telemetry.ts';

const [username, password] = Bun.argv.slice(2);
if (!username || !password) {
	log.error('reset-password: uso <username> <password>');
	process.exit(1);
}
const hash = await Bun.password.hash(password, { algorithm: 'argon2id' });
const sql = postgres(env.PG_URL);
const rows = await sql`UPDATE users SET pass_hash = ${hash} WHERE username = ${username} RETURNING id`;
await sql.end();
if (rows.length === 0) {
	log.error('reset-password: sin usuario', { username });
	process.exit(1);
}
log.info('reset-password: clave actualizada', { username });
