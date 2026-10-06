// TYPE: Functional
// ROLE: Pure math for post metrics charts (POST-21)
// RESPONSIBILITY: Build rows and pie slices from frontend counts
// MAIN OPERATION: buildMetricRows + pieSlices

/** One visible metric in the chart. */
export type MetricRow = {
	/** Stable key. */
	key: string;
	/** Spanish label. */
	label: string;
	/** Non-negative integer value. */
	value: number;
};

/** Raw input: what the frontend already carries from the detail. */
export type MetricInput = {
	comments: number;
	views: number;
	reactions: Record<string, number>;
	responseCounts: Record<string, number>;
};

const asInt = (n: unknown): number => {
	const v = typeof n === 'number' && Number.isFinite(n) ? Math.floor(n) : 0;
	return v < 0 ? 0 : v;
};

const sumCounts = (r: Record<string, number>): number =>
	Object.values(r).reduce((acc, n) => acc + asInt(n), 0);

/**
 * Builds the requested metric rows (2 to 4 of the 4 known keys).
 * @param input - Counts the frontend already carries.
 * @param keys - Keys to include (comments, reactions, views, responses).
 */
/** Símbolo exportado `buildMetricRows`. */
export const buildMetricRows = (input: MetricInput, keys: readonly string[]): MetricRow[] => {
	const all: Record<string, MetricRow> = {
		comments: { key: 'comments', label: 'Comentarios', value: asInt(input.comments) },
		reactions: { key: 'reactions', label: 'Reacciones', value: sumCounts(input.reactions) },
		views: { key: 'views', label: 'Vistos', value: asInt(input.views) },
		responses: { key: 'responses', label: 'Adhesiones', value: sumCounts(input.responseCounts) }
	};
	const wanted = keys.filter((k) => k in all).slice(0, 4);
	const rows = wanted.map((k) => all[k] as MetricRow);
	if (rows.length >= 2) return rows;
	return ['comments', 'reactions'].map((k) => all[k] as MetricRow);
};

/** Pie slice with precomputed angles. */
export type PieSlice = MetricRow & { from: number; to: number };

/**
 * Splits 360 degrees across rows by value.
 * @param rows - Rows with values already built.
 */
export const pieSlices = (rows: MetricRow[]): PieSlice[] => {
	const total = rows.reduce((acc, r) => acc + r.value, 0);
	if (total <= 0) return rows.map((r) => ({ ...r, from: 0, to: 0 }));
	let acc = 0;
	return rows.map((r) => {
		const span = (r.value / total) * 360;
		const s = { ...r, from: acc, to: acc + span };
		acc += span;
		return s;
	});
};
