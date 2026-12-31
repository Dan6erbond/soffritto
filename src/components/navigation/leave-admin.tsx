import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import {
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
} from "#/components/ui/sidebar";
import { workspacesQuery } from "#/hooks/use-workspace";
import { m } from "#/paraglide/messages";

/**
 * Stands where a workspace has its switcher. The start page opens the last workspace, or
 * the form for the first one.
 */
export function LeaveAdmin() {
	const { data: workspaces } = useSuspenseQuery(workspacesQuery);
	const label =
		workspaces.length > 0 ? m.admin_leave() : m.workspace_new_title();
	return (
		<SidebarMenu>
			<SidebarMenuItem>
				<SidebarMenuButton size="lg" tooltip={label} render={<Link to="/" />}>
					<ArrowLeft />
					<span>{label}</span>
				</SidebarMenuButton>
			</SidebarMenuItem>
		</SidebarMenu>
	);
}
