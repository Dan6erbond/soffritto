import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

const atNight = { hourUTC: 3, minuteUTC: 0 };
crons.daily("delete removed files", atNight, internal.files.deleteRemoved, {});
crons.daily(
	"delete abandoned uploads",
	atNight,
	internal.files.deleteAbandoned,
	{},
);

export default crons;
