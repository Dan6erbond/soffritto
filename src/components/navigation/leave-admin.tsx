import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import {
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
} from "#/components/ui/sidebar";
import { m } from "#/paraglide/messages";

/** Stands where a workspace has its switcher. The start page opens the last workspace. */
export function LeaveAdmin() {
	return (
		<SidebarMenu>
			<SidebarMenuItem>
				<SidebarMenuButton
					size="lg"
					tooltip={m.admin_leave()}
					render={<Link to="/" />}
				>
					<ArrowLeft />
					<span>{m.admin_leave()}</span>
				</SidebarMenuButton>
			</SidebarMenuItem>
		</SidebarMenu>
	);
}
