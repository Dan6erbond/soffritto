import type { Version, VersionEvent } from "#/lib/schemas/history";
import { m } from "#/paraglide/messages";

const eventLabels: Record<Exclude<VersionEvent, "changed">, () => string> = {
	created: m.version_created,
	archived: m.version_archived,
	restored: m.version_restored,
};

/** What happened in a version, such as "Changed: Portions, Steps". */
export function versionTitle(
	{ event, changed }: Pick<Version, "event" | "changed">,
	fields: Record<string, { label: () => string } | "ignore">,
) {
	if (event !== "changed") return eventLabels[event]();
	const labels = changed.flatMap((name) => {
		const field = fields[name];
		return field && field !== "ignore" ? [field.label()] : [];
	});
	return m.version_changed_fields({ fields: labels.join(", ") });
}
