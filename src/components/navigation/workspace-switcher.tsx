import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Check, ChevronsUpDown, Plus, Settings } from "lucide-react";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import {
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
} from "#/components/ui/sidebar";
import { useWorkspace, workspacesQuery } from "#/hooks/use-workspace";
import {
	newWorkspaceLink,
	workspaceLink,
	workspaceSettingsLink,
} from "#/lib/links";
import { m } from "#/paraglide/messages";

export function WorkspaceSwitcher() {
	const current = useWorkspace();
	const { data: workspaces } = useSuspenseQuery(workspacesQuery);

	return (
		<SidebarMenu>
			<SidebarMenuItem>
				<DropdownMenu>
					<DropdownMenuTrigger
						render={
							<SidebarMenuButton
								size="lg"
								aria-label={m.workspace_switch({ name: current.name })}
							/>
						}
					>
						<img src="/favicon.svg" alt="" className="size-8 rounded-lg" />
						<span className="truncate font-medium">{current.name}</span>
						<ChevronsUpDown className="ml-auto" />
					</DropdownMenuTrigger>
					<DropdownMenuContent className="min-w-56">
						<DropdownMenuGroup>
							<DropdownMenuLabel>{m.workspaces_label()}</DropdownMenuLabel>
							{workspaces.map((workspace) => (
								<DropdownMenuItem
									key={workspace._id}
									render={<Link {...workspaceLink(workspace)} />}
								>
									<span className="truncate">{workspace.name}</span>
									{workspace._id === current._id && (
										<Check className="ml-auto" />
									)}
								</DropdownMenuItem>
							))}
						</DropdownMenuGroup>
						<DropdownMenuSeparator />
						<DropdownMenuItem render={<Link {...newWorkspaceLink} />}>
							<Plus />
							{m.workspace_new()}
						</DropdownMenuItem>
						<DropdownMenuItem
							render={<Link {...workspaceSettingsLink(current)} />}
						>
							<Settings />
							{m.workspace_settings()}
						</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
			</SidebarMenuItem>
		</SidebarMenu>
	);
}
