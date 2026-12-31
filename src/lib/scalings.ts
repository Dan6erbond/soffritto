import type { IconName } from "lucide-react/dynamic";
import { m } from "#/paraglide/messages";
import type { Scaling } from "./schemas/common/scaling";

export const scalingLabels: Record<Scaling, () => string> = {
	normal: m.scaling_normal,
	gentle: m.scaling_gentle,
	very_gentle: m.scaling_very_gentle,
};

export const scalingIcons: Record<Scaling, IconName> = {
	normal: "trending-up",
	gentle: "chevrons-down",
	very_gentle: "minus",
};
