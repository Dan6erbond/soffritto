import { formatNumber } from "./format-number";

const inUnit = (value: number, unit: "day" | "hour" | "minute") =>
	formatNumber(value, { style: "unit", unit, unitDisplay: "short" });

/** A length of time as people say it, such as "1 hr 20 min". */
export function formatMinutes(total: number) {
	const days = Math.floor(total / (24 * 60));
	const hours = Math.floor((total % (24 * 60)) / 60);
	const minutes = total % 60;
	return [
		days > 0 && inUnit(days, "day"),
		hours > 0 && inUnit(hours, "hour"),
		minutes > 0 && inUnit(minutes, "minute"),
	]
		.filter(Boolean)
		.join(" ");
}
