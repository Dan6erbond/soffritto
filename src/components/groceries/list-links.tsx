import { Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import {
	SidebarMenuSub,
	SidebarMenuSubButton,
	SidebarMenuSubItem,
} from "#/components/ui/sidebar";
import { useGroceryLists, useOpenCounts } from "#/hooks/use-groceries";
import { useWorkspace } from "#/hooks/use-workspace";
import { groceryListName } from "#/lib/groceries/list-name";
import { groceryListLink, newGroceryListLink } from "#/lib/links";
import { m } from "#/paraglide/messages";

/** All lists in the sidebar, each with the number of open things. */
export function GroceryListLinks() {
	const workspace = useWorkspace();
	const lists = useGroceryLists();
	const counts = useOpenCounts();
	const [first] = lists;
	if (!first) return null;

	return (
		<SidebarMenuSub aria-label={m.groceries_lists()}>
			{lists.map((list) => {
				const count = counts.get(list._id) ?? 0;
				return (
					<SidebarMenuSubItem key={list._id}>
						<SidebarMenuSubButton
							render={
								<Link
									{...groceryListLink(workspace, list)}
									activeProps={{ "data-active": true }}
								/>
							}
						>
							<span className="min-w-0 flex-1 truncate">
								{groceryListName(list)}
							</span>
							{count > 0 && (
								<span className="text-xs text-muted-foreground tabular-nums">
									<span aria-hidden>{count}</span>
									<span className="sr-only">
										{m.groceries_open_count({ count })}
									</span>
								</span>
							)}
						</SidebarMenuSubButton>
					</SidebarMenuSubItem>
				);
			})}
			<SidebarMenuSubItem>
				<SidebarMenuSubButton
					render={<Link {...newGroceryListLink(workspace, first)} />}
				>
					<Plus />
					<span>{m.groceries_list_add()}</span>
				</SidebarMenuSubButton>
			</SidebarMenuSubItem>
		</SidebarMenuSub>
	);
}
