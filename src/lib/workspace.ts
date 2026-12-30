import type { IconName } from "lucide-react/dynamic";
import { m } from "#/paraglide/messages";
import type { WorkspaceRole } from "./schemas/workspace";

export const roleLabels: Record<WorkspaceRole, () => string> = {
	owner: m.role_owner,
	member: m.role_member,
};

export const roleIcons: Record<WorkspaceRole, IconName> = {
	owner: "crown",
	member: "user",
};
