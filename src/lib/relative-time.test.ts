import { subDays, subHours, subMinutes, subSeconds } from "date-fns";
import { expect, test } from "vitest";
import { relativeTime } from "./relative-time";

const now = new Date(2026, 11, 31, 12).getTime();

test.each([
	[subSeconds(now, 59), "now"],
	[now + 5000, "now"],
	[subMinutes(now, 5), "5 minutes ago"],
	[subHours(now, 3), "3 hours ago"],
	[subDays(now, 1), "yesterday"],
	[subDays(now, 21), "3 weeks ago"],
])("says how long ago %s was: %s", (moment, text) => {
	expect(relativeTime(moment.valueOf(), now)).toBe(text);
});
