// TYPE: Service
// ROLE: MCP server (stdio) so external agents use Posta via CLI/MCP, not a custom agent (R2').
// RESPONSIBILITY: Minimal JSON-RPC (initialize, tools/list, tools/call) over cli/client.ts.
// MAIN OPERATION: feed/ver_posta/publicar/responder as MCP tools.
// DEFINES: nada (solo uso como servidor stdio).

import { feed, publish, reply, show } from './client.ts';

type Rpc = { jsonrpc: '2.0'; id?: number | string; method?: string; params?: { name?: string; arguments?: Record<string, unknown> } };

const TOOLS = [
	{ name: 'feed', description: 'Latest postas. Optional query like "limit=10&canal=mercado".', inputSchema: { type: 'object', properties: { query: { type: 'string' } } } },
	{ name: 'ver_posta', description: 'Single posta detail by id.', inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] } },
	{ name: 'publicar', description: 'Publish a posta: canal, titulo, cuerpo.', inputSchema: { type: 'object', properties: { canal: { type: 'string' }, titulo: { type: 'string' }, cuerpo: { type: 'string' } }, required: ['canal', 'titulo', 'cuerpo'] } },
	{ name: 'responder', description: 'Reply to a posta: id, cuerpo.', inputSchema: { type: 'object', properties: { id: { type: 'string' }, cuerpo: { type: 'string' } }, required: ['id', 'cuerpo'] } }
];

const text = (value: unknown): { content: Array<{ type: 'string'; text: string }> } => ({
	content: [{ type: 'text' as const, text: typeof value === 'string' ? value : JSON.stringify(value) }]
});

const call = async (name: string, args: Record<string, unknown>): Promise<unknown> => {
	if (name === 'feed') return text(await feed(typeof args['query'] === 'string' ? args['query'] : 'limit=10'));
	if (name === 'ver_posta') return text(await show(String(args['id'])));
	if (name === 'publicar')
		return text(await publish({ canal: String(args['canal']), titulo: String(args['titulo']), cuerpo: String(args['cuerpo']) }));
	if (name === 'responder') return text(await reply(String(args['id']), String(args['cuerpo'])));
	throw new Error(`herramienta desconocida: ${name}`);
};

const send = (id: number | string | undefined, result: unknown): void => {
	console.log(JSON.stringify({ jsonrpc: '2.0', id, result }));
};

let buffer = '';
for await (const chunk of Bun.stdin.stream()) {
	buffer += new TextDecoder().decode(chunk);
	const lines = buffer.split('\n');
	buffer = lines.pop() ?? '';
	for (const line of lines) {
		if (!line.trim()) continue;
		let rpc: Rpc;
		try {
			rpc = JSON.parse(line) as Rpc;
		} catch {
			continue;
		}
		try {
			if (rpc.method === 'initialize') {
				send(rpc.id, { protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'posta', version: '0.1.0' } });
			} else if (rpc.method === 'tools/list') {
				send(rpc.id, { tools: TOOLS });
			} else if (rpc.method === 'tools/call') {
				send(rpc.id, await call(String(rpc.params?.name), rpc.params?.arguments ?? {}));
			} else if (typeof rpc.id !== 'undefined' && (rpc.method ?? '').startsWith('notifications/')) {
				// Sin respuesta para notificaciones.
			} else if (typeof rpc.id !== 'undefined') {
				console.log(JSON.stringify({ jsonrpc: '2.0', id: rpc.id, error: { code: -32601, message: `método desconocido: ${rpc.method}` } }));
			}
		} catch (e) {
			console.log(JSON.stringify({ jsonrpc: '2.0', id: rpc.id, error: { code: -32603, message: e instanceof Error ? e.message : String(e) } }));
		}
	}
}
