import type { IconName } from "lucide-react/dynamic";
import { m } from "#/paraglide/messages";
import type { JobState } from "./jobs";
import type { JobKind } from "./schemas/job";

export const jobLabels: Record<JobKind, Record<JobState, () => string>> = {
	addFoods: {
		running: m.job_add_foods_running,
		finished: m.job_add_foods_finished,
		failed: m.job_add_foods_failed,
	},
	importFoods: {
		running: m.job_import_foods_running,
		finished: m.job_import_foods_finished,
		failed: m.job_import_foods_failed,
	},
};

export const jobIcons: Record<JobKind, IconName> = {
	addFoods: "carrot",
	importFoods: "database",
};
