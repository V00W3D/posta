// TYPE: Service
// ROLE: Gobernador de llama.cpp: máximo rendimiento sin fundir la PC.
// RESPONSIBILITY: Lanza llama-server con flags óptimos del hardware y regula
//   su CPU en tiempo real (duty-cycle STOP/CONT, actúa en ms) según
//   temperatura (k10temp) y carga ajena. Sin root: cgroups no escribibles,
//   así que la regulación es por señales a proceso propio (permitido).
//   Uso: bun ia/gobernador.ts <modelo.gguf> [--puerto 8088]
// DEFINES: nada (solo uso CLI).
export {};
const modelo = Bun.argv[2] ?? '';
const quema = modelo === '--burn';
if (!modelo) { console.error('uso: bun ia/gobernador.ts <modelo.gguf|--burn> [--puerto 8088]'); process.exit(1); }
const puerto = Number((Bun.argv.find((a, i) => Bun.argv[i - 1] === '--puerto' && a) as string) ?? 8088);

const NCPUS = Number((await Bun.$`nproc`.text()).trim());
const HILOS = Math.max(1, NCPUS - 2); // 2 hilos libres para el escritorio.
const TEMP_PATH = '/sys/class/hwmon/hwmon1/temp1_input'; // k10temp Tdie.
const TEMP_OK = Number(process.env.GOB_OK ?? 70000); // µ°C: bajo esto, 100 % duty.
const TEMP_MAX = Number(process.env.GOB_MAX ?? 85000); // µ°C: a esto, 20 % duty.
const PERIODO_MS = 100;

const leeTemp = async (): Promise<number> => Number((await Bun.file(TEMP_PATH).text()).trim());
const leeCarga = async (): Promise<number> => Number((await Bun.file('/proc/loadavg').text()).split(' ')[0]);

const srv = quema
	? Bun.spawn(['bash', '-c', 'while true; do echo -n x; done'], { stdout: 'ignore', stderr: 'ignore' })
	: Bun.spawn(
	['llama-server', '-m', modelo, '--port', String(puerto), '-t', String(HILOS), '-tb', String(HILOS),
		'--ctx-size', '2048', '--temp', '0', '--log-disable'],
		{ stdout: 'ignore', stderr: 'ignore' }
	);
// Prioridad baja: el escritorio nunca se traba aunque el duty sea 100 %.
Bun.spawnSync(['renice', '-n', '10', '-p', String(srv.pid)]);

let duty = 1;
let parado = false;
const para = () => { if (!parado) { parado = true; try { process.kill(srv.pid, 'SIGSTOP'); } catch { } } };
const sigue = () => { if (parado) { parado = false; try { process.kill(srv.pid, 'SIGCONT'); } catch { } } };

// Lazo de control: responde en ms; la temperatura física tarda segundos
// (física, no latencia del gobernador).
(async () => {
	for (;;) {
		const [temp, carga] = await Promise.all([leeTemp().catch(() => TEMP_OK), leeCarga().catch(() => 0)]);
		// Carga ajena estimada: lo que no explica nuestro duty sobre NCPUs.
		const ajena = Math.max(0, carga - duty * HILOS);
		let objetivo = temp <= TEMP_OK ? 1 : Math.max(0.2, 1 - (temp - TEMP_OK) / (TEMP_MAX - TEMP_OK));
		if (ajena > 2) objetivo = Math.min(objetivo, 0.5); // PC ocupada: cedemos.
		duty += (objetivo - duty) * 0.3; // Suavizado: sin serrucho.
		const on = PERIODO_MS * duty;
		sigue();
		await Bun.sleep(Math.max(on, 10));
		if (duty < 0.99) { para(); await Bun.sleep(Math.max(PERIODO_MS - on, 5)); }
		if (Math.floor(Date.now() / 2000) !== Math.floor((Date.now() - 100) / 2000))
			console.log(`[gob] temp=${(temp / 1000).toFixed(0)}C carga=${carga.toFixed(1)} duty=${(duty * 100).toFixed(0)}%`);
	}
})();
await srv.exited;
sigue();
