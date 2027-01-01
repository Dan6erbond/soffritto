import { expect, it } from "vitest";
import { timeOf } from "./minutes";

it("tells the active time from the waiting", () => {
	const steps = [
		{ kind: "prep", minutes: 10 },
		{ kind: "bake", minutes: 40 },
		// Without a kind, someone is probably busy.
		{ minutes: 5 },
	] as const;
	expect(timeOf({ steps: [...steps], extraMinutes: { cook: 15 } })).toEqual({
		totalMinutes: 70,
		activeMinutes: 30,
		startsAhead: false,
	});
});

it("counts a stew that simmers as waiting", () => {
	const steps = [
		{ kind: "cook", minutes: 15 },
		{ kind: "cook", minutes: 180, isHandsOff: true },
	] as const;
	expect(timeOf({ steps: [...steps] })).toEqual({
		totalMinutes: 195,
		activeMinutes: 15,
		startsAhead: false,
	});
});

it("knows what has to start ahead", () => {
	const startsAhead = (kind: "marinate" | "rest" | "bake", minutes: number) =>
		timeOf({ steps: [{ kind, minutes }] }).startsAhead;
	expect(startsAhead("marinate", 120)).toBe(true);
	expect(startsAhead("rest", 720)).toBe(true);
	expect(startsAhead("rest", 60)).toBe(false);
	expect(startsAhead("bake", 180)).toBe(false);
	const twice = { kind: "rest", minutes: 60 } as const;
	expect(timeOf({ steps: [twice, twice] }).startsAhead).toBe(false);
});

it("says nothing without a time", () => {
	expect(timeOf({ steps: [{ kind: "cook" }] })).toEqual({
		totalMinutes: undefined,
		activeMinutes: undefined,
		startsAhead: false,
	});
});
