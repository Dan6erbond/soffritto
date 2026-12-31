import { Link } from "@tanstack/react-router";
import { usePaginatedQuery } from "convex-helpers/react/cache";
import {
	SidebarMenuSub,
	SidebarMenuSubButton,
	SidebarMenuSubItem,
} from "#/components/ui/sidebar";
import { useWorkspace } from "#/hooks/use-workspace";
import { chatLink } from "#/lib/links";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";

const AT_ONCE = 5;

/** The chats that were used last, under "Chat" in the sidebar. */
export function RecentChats() {
	const workspace = useWorkspace();
	const { results, status, loadMore } = usePaginatedQuery(
		api.chats.list,
		{ workspaceId: workspace._id },
		{ initialNumItems: AT_ONCE },
	);
	if (results.length === 0) return null;
	return (
		<SidebarMenuSub aria-label={m.chat_recent()}>
			{results.map((chat) => (
				<SidebarMenuSubItem key={chat._id}>
					<SidebarMenuSubButton
						render={
							<Link
								{...chatLink(workspace, chat)}
								activeProps={{ "data-active": true }}
							/>
						}
					>
						<span>{chat.title}</span>
					</SidebarMenuSubButton>
				</SidebarMenuSubItem>
			))}
			{status === "CanLoadMore" && (
				<SidebarMenuSubItem>
					<SidebarMenuSubButton
						render={
							<button type="button" onClick={() => loadMore(AT_ONCE * 2)} />
						}
						className="w-full text-muted-foreground"
					>
						{m.list_load_more()}
					</SidebarMenuSubButton>
				</SidebarMenuSubItem>
			)}
		</SidebarMenuSub>
	);
}
