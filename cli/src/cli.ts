#!/usr/bin/env bun
// Posta por terminal: la red social usable sin navegador.
// Uso: posta login | posta feed [--canal mercado] [--q texto] | posta ayuda
import { base, origin, call, saveSession, closeSession, sidFrom } from './api';

type Bloque = { texto?: string; data?: { spans?: Array<{ text?: string }> } };

type Post = {
	id: string;
	canal: string;
	autor?: string;
	author_username?: string;
	username?: string;
	lugar?: string | null;
	precio?: number | null;
	creado?: string;
	doc?: Bloque[];
};

/** Texto plano del primer bloque para vista previa. */
const preview = (b: Bloque): string =>
	b.texto ?? (b.data?.spans ?? []).map((s) => s.text ?? '').join(' ');

const line = (p: Post): string => {
	const texto = (p.doc ?? []).map(preview).join(' ').slice(0, 120);
	const precio = p.precio != null ? ` $${p.precio}` : '';
	return `${p.id} [${p.canal}] @${p.autor ?? p.author_username ?? p.username ?? '?'}${precio} — ${texto}`;
};

type Thread = {
	conversacion_id: string;
	con: { username: string } | null;
	ultimo_mensaje: { cuerpo: string } | null;
	no_leidos: number;
	solicitud: boolean;
};

/** Lee --clave valor y --banderas de argv. */
const flags = (args: string[]): Record<string, string | true> => {
	const out: Record<string, string | true> = {};
	for (let i = 0; i < args.length; i++) {
		const a = args[i]!;
		if (!a.startsWith('--')) continue;
		const key = a.slice(2);
		const next = args[i + 1];
		if (next === undefined || next.startsWith('--')) out[key] = true;
		else {
			out[key] = next;
			i++;
		}
	}
	return out;
};

const HELP = `posta — la red social por terminal

  posta login --user <nombre>        inicia sesión (pide la clave)
  posta logout                       cierra la sesión local
  posta feed [--canal N] [--q texto] últimas postas
  posta ver <id>                     detalle + comentarios
  posta publicar --canal <canal> --texto <t> [--precio N] [--pais P --provincia R]
  posta comentar <id> --texto <t>    comenta u oferta en mercado
  posta mensajes                     bandeja de directos
  posta leer <usuario> [--texto <t>] lee o escribe un directo
  posta notis                        notificaciones sin leer
  posta perfil [usuario]             perfil público (sin arg: el propio)
  posta seguir <usuario>             sigue a alguien
  posta dejar <usuario>              deja de seguir
  posta reportar <id> --motivo <m>   reporta una posta

Variables: POSTA_BASE (backend, defecto http://127.0.0.1:8081),
           POSTA_SESION (archivo de sesión).
`;

const main = async (): Promise<void> => {
	const [cmd, ...rest] = Bun.argv.slice(2);
	const f = flags(rest);
	const pos = rest.filter((a) => !a.startsWith('--'));
	switch (cmd) {
		case 'login': {
			const user = f['user'];
			if (typeof user !== 'string') throw new Error('falta --user <nombre>');
			process.stdout.write(`clave de ${user}: `);
			const clave = await readSecret();
			const res = await fetch(`${base()}/auth/login`, {
				method: 'POST',
				headers: { 'content-type': 'application/json', origin: origin() },
				body: JSON.stringify({ identifier: user, password: clave })
			});
			if (!res.ok) throw new Error('credenciales inválidas');
			await saveSession(sidFrom(res.headers));
			console.log(`hola, ${user}`);
			break;
		}
		case 'logout': {
			await closeSession();
			console.log('sesión cerrada');
			break;
		}
		case 'feed': {
			const q = new URLSearchParams();
			if (typeof f['canal'] === 'string') q.set('canal', f['canal']);
			if (typeof f['q'] === 'string') q.set('q', f['q']);
			const items = await call<Post[]>('GET', `/feed${q.size > 0 ? `?${q}` : ''}`);
			console.log(items.length === 0 ? '(vacío)' : items.map(line).join('\n'));
			break;
		}
		case 'ver': {
			const id = pos[0];
			if (!id) throw new Error('falta el id: posta ver <id>');
			const p = await call<Post & { mensajes?: Array<{ autor?: string; texto?: string }> }>(
				'GET',
				`/postas/${id}`
			);
			console.log(line(p));
			const mensajes = await call<Array<{ author_username?: string; cuerpo?: string }>>(
				'GET',
				`/postas/${id}/mensajes`
			);
			for (const m of mensajes) console.log(`  @${m.author_username ?? '?'}: ${m.cuerpo ?? ''}`);
			break;
		}
		case 'publicar': {
			const canal = f['canal'];
			const texto = f['texto'];
			if (typeof canal !== 'string' || typeof texto !== 'string')
				throw new Error('uso: posta publicar --canal <canal> --texto <t>');
			const items: Array<Record<string, unknown>> = [];
			if (typeof f['precio'] === 'string')
				items.push({ clave: 'precio', valor: Number(f['precio']) });
			if (typeof f['pais'] === 'string') items.push({ clave: 'pais', valor: f['pais'] });
			if (typeof f['provincia'] === 'string')
				items.push({ clave: 'provincia', valor: f['provincia'] });
			const p = await call<Post>('POST', '/postas', {
				canal,
				doc: [{ id: 'b1', type: 'text', data: { spans: [{ text: texto }] } }],
				...(items.length > 0 ? { items } : {})
			});
			console.log(`publicada: ${p.id}`);
			break;
		}
		case 'comentar': {
			const id = pos[0];
			const texto = f['texto'];
			if (!id || typeof texto !== 'string') throw new Error('uso: posta comentar <id> --texto <t>');
			await call('POST', `/postas/${id}/mensajes`, { cuerpo: texto });
			console.log('comentario enviado');
			break;
		}
		case 'mensajes': {
			const bandeja = await call<{ conversaciones: Thread[] }>('GET', '/mensajes');
			const chats = bandeja.conversaciones;
			console.log(
				chats.length === 0 ? '(sin conversaciones)' : chats.map((c) => `@${c.con?.username ?? '?'} — ${c.ultimo_mensaje?.cuerpo ?? ''}${c.no_leidos > 0 ? ` (${c.no_leidos} sin leer)` : ''}`).join('\n')
			);
			break;
		}
		case 'leer': {
			const usuario = pos[0];
			if (!usuario) throw new Error('uso: posta leer <usuario> [--texto <t>]');
			if (typeof f['texto'] === 'string')
				await call('POST', `/mensajes/directos/${usuario}`, { cuerpo: f['texto'] });
			const bandeja = await call<{ conversaciones: Thread[] }>('GET', '/mensajes');
			const conv = bandeja.conversaciones.find((c) => c.con?.username === usuario);
			if (!conv) throw new Error(`sin conversación con @${usuario}`);
			const yo = await call<{ user_id: string }>('GET', '/auth/me');
			const chat = await call<{ mensajes?: Array<{ author_id?: string; cuerpo?: string }> }>(
				'GET',
				`/mensajes/directos/${conv.conversacion_id}`
			);
			for (const m of chat.mensajes ?? []) console.log(`${m.author_id === yo.user_id ? 'yo' : `@${usuario}`}: ${m.cuerpo ?? ''}`);
			break;
		}
		case 'notis': {
			const items = await call<Array<{ tipo?: string; actor?: string | null; objeto_tipo?: string | null; objeto_id?: string | null }>>('GET', '/notificaciones');
			console.log(items.length === 0 ? '(sin notificaciones)' : items.map((n) => `[${n.tipo ?? '?'}] @${n.actor ?? '?'} → ${n.objeto_tipo ?? '?'}:${(n.objeto_id ?? '?').slice(0, 8)}`).join('\n'));
			break;
		}
		case 'perfil': {
			const quien = pos[0] ?? (await call<{ username: string }>('GET', '/auth/me')).username;
			const p = await call<{ username: string; nombre?: string; bio?: string }>(
				'GET',
				`/usuarios/${quien}/perfil`
			);
			console.log(`@${p.username}${p.nombre ? ` — ${p.nombre}` : ''}${p.bio ? `\n${p.bio}` : ''}`);
			break;
		}
		case 'seguir': {
			const usuario = pos[0];
			if (!usuario) throw new Error('falta el usuario: posta seguir <usuario>');
			await call('POST', `/usuarios/${usuario}/seguir`, {});
			console.log(`siguiendo a @${usuario}`);
			break;
		}
		case 'dejar': {
			const usuario = pos[0];
			if (!usuario) throw new Error('falta el usuario: posta dejar <usuario>');
			await call('DELETE', `/usuarios/${usuario}/seguir`);
			console.log(`dejaste a @${usuario}`);
			break;
		}
		case 'reportar': {
			const id = pos[0];
			const motivo = f['motivo'];
			if (!id || typeof motivo !== 'string')
				throw new Error('uso: posta reportar <id> --motivo <m>');
			await call('POST', '/reportes', { objeto_tipo: 'posta', objeto_id: id, motivo });
			console.log('reporte enviado');
			break;
		}
		default: {
			console.log(HELP);
			break;
		}
	}
};

/** Lee una línea de stdin sin eco (para la clave). */
const readSecret = async (): Promise<string> => {
	const proc = Bun.spawn(['sh', '-c', 'stty -echo; IFS= read -r l; stty echo; printf "%s" "$l"'], {
		stdin: 'inherit',
		stdout: 'pipe'
	});
	const out = await new Response(proc.stdout).text();
	await proc.exited;
	process.stdout.write('\n');
	return out;
};

main().catch((e: unknown) => {
	console.error(`error: ${(e as Error).message}`);
	process.exit(1);
});
