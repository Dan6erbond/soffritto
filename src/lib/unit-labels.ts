import { m } from "#/paraglide/messages";
import type { Unit } from "./schemas/common/amount";

/** Each unit for an amount, as in 1 cup and 2 cups. */
export const unitLabels: Record<Unit, (amount: { count: number }) => string> = {
	g: m.unit_g,
	kg: m.unit_kg,
	ml: m.unit_ml,
	cl: m.unit_cl,
	dl: m.unit_dl,
	l: m.unit_l,
	tsp: m.unit_tsp,
	tbsp: m.unit_tbsp,
	cup: m.unit_cup,
	oz: m.unit_oz,
	lb: m.unit_lb,
	fl_oz: m.unit_fl_oz,
	pinch: m.unit_pinch,
	piece: m.unit_piece,
};
