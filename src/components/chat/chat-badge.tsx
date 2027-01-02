import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { useQuery } from "convex/react";
import { MessageSquare } from "lucide-react";
import { PreviewBadge } from "#/components/preview-badge";
import { Badge } from "#/components/ui/badge";
import { UserAvatar } from "#/components/user-avatar";
import { useWorkspace } from "#/hooks/use-workspace";
import { chatLink } from "#/lib/links";
import { api } from "#convex/api";
import type { Id } from "#convex/dataModel";

/** Links to a chat with a hover preview (or bottom sheet on touchscreens). */
export function ChatBadge({
	chatId,
	className,
}: {
	chatId: Id<"chats">;
	className?: string;
}) {
	const workspace = useWorkspace();
	const chat = useQuery(api.chats.get, {
		workspaceId: workspace._id,
		chatId,
	});

	if (!chat) return null;
	const to = chatLink(workspace, { _id: chat._id });

	return (
		<PreviewBadge
			to={to}
			title={chat.title}
			trigger={
				<Badge
					variant="secondary"
					className={cn("max-w-full shrink align-middle", className)}
					render={<Link {...to} />}
				>
					<MessageSquare aria-hidden />
					<span className="truncate">{chat.title}</span>
				</Badge>
			}
		>
			<div className="flex flex-col gap-2 text-sm text-muted-foreground">
				<div className="flex items-center gap-2">
					<UserAvatar username={chat.creator.username} size="sm" />
					<span className="wrap-anywhere">{chat.creator.username}</span>
				</div>
				<p className="truncate text-xs">{chat.model.model}</p>
			</div>
		</PreviewBadge>
	);
}
