// TYPE: Script
// ROLE: CLI for humans and external agents over the public REST API (R2').
// RESPONSIBILITY: Parse argv, call cli/client.ts, print JSON. No domain logic.
// MAIN OPERATION: login/inicio/ver/publicar/responder.
// DEFINES: nada (solo uso CLI).

import { feed, login, publish, reply, show } from './client.ts';

const [cmd, ...rest] = Bun.argv.slice(2);

const usage = (): void => {
	console.error('uso: bun cli/posta.ts login <usuario> | feed [query] | ver <id> | publicar <canal> <titulo> <cuerpo> | responder <id> <cuerpo>');
	process.exit(1);
};

try {
	if (cmd === 'login' && rest.length >= 1) {
		const password = prompt('clave: ') ?? '';
		await login(rest[0]!, password);
		console.log(JSON.stringify({ ok: true }));
	} else if (cmd === 'feed') {
		console.log(JSON.stringify(await feed(rest[0] ?? 'limit=10')));
	} else if (cmd === 'ver' && rest[0]) {
		console.log(JSON.stringify(await show(rest[0])));
	} else if (cmd === 'publicar' && rest.length >= 3) {
		console.log(JSON.stringify(await publish({ canal: rest[0]!, titulo: rest[1]!, cuerpo: rest.slice(2).join(' ') })));
	} else if (cmd === 'responder' && rest.length >= 2) {
		console.log(JSON.stringify(await reply(rest[0]!, rest.slice(1).join(' '))));
	} else {
		usage();
	}
} catch (e) {
	console.error(JSON.stringify({ error: e instanceof Error ? e.message : String(e) }));
	process.exit(1);
}
