import type { IconName } from "lucide-react/dynamic";
import { m } from "#/paraglide/messages";
import type { InstanceRole } from "./schemas/user";

export const instanceRoleLabels: Record<InstanceRole, () => string> = {
	admin: m.instance_role_admin,
	user: m.instance_role_user,
};

export const instanceRoleIcons: Record<InstanceRole, IconName> = {
	admin: "shield",
	user: "user",
};
