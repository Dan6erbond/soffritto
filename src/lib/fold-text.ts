import { deburr } from "es-toolkit";

/** Text as people search for it: "creme" finds "Crème". */
export function foldText(text: string) {
	return deburr(text).toLowerCase();
}
