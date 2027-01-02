import type { CurrentUser } from "./schemas/user";
import type { WorkspaceRole } from "./schemas/workspace";

/** What is not open to every member, with the roles that may do it. */
const permissions = {
	"ai.manage": ["owner"],
	"invites.manage": ["owner"],
	"members.manage": ["owner"],
	"workspace.importTags": ["owner"],
	"workspace.onboard": ["owner"],
	"workspace.rename": ["owner"],
} satisfies Record<string, WorkspaceRole[]>;

export type Permission = keyof typeof permissions;

/** Convex checks this, and the interface hides what it refuses. */
export function can(role: WorkspaceRole, permission: Permission) {
	const roles: WorkspaceRole[] = permissions[permission];
	return roles.includes(role);
}

/**
 * Whether someone looks after the instance. It gives no access to workspaces that they
 * aren't a member of.
 */
export function isAdmin({ role }: Pick<CurrentUser, "role">) {
	return role === "admin";
}
