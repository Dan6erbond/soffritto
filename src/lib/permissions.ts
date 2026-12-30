import type { WorkspaceRole } from "./schemas/workspace";

/** What is not open to every member, with the roles that may do it. */
const permissions = {
	"invites.manage": ["owner"],
	"members.manage": ["owner"],
	"workspace.rename": ["owner"],
} satisfies Record<string, WorkspaceRole[]>;

export type Permission = keyof typeof permissions;

/** Convex checks this, and the interface hides what it refuses. */
export function can(role: WorkspaceRole, permission: Permission) {
	const roles: WorkspaceRole[] = permissions[permission];
	return roles.includes(role);
}
