import type { IconName } from "lucide-react/dynamic";
import type { StepKind } from "#/lib/schemas/recipe";
import { m } from "#/paraglide/messages";

export const stepKindLabels: Record<StepKind, () => string> = {
	prep: m.step_kind_prep,
	cook: m.step_kind_cook,
	rest: m.step_kind_rest,
};

export const stepKindIcons: Record<StepKind, IconName> = {
	prep: "chef-hat",
	cook: "cooking-pot",
	rest: "hourglass",
};
