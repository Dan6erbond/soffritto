import {
	Archive,
	type LucideIcon,
	PencilLine,
	Plus,
	RotateCcw,
} from "lucide-react";
import { m } from "#/paraglide/messages";
import type { ChatActionType } from "../schemas/chat";
import type { ChatTool } from "../schemas/chat-tool";

/** What the AI does with a tool, for the line that shows it. */
export const chatToolLabels: Record<ChatTool, () => string> = {
	list_ingredients: m.chat_tool_list_ingredients,
	find_ingredients: m.chat_tool_find_ingredients,
	get_ingredient: m.chat_tool_get_ingredient,
	create_ingredient: m.chat_tool_create_ingredient,
	update_ingredient: m.chat_tool_update_ingredient,
	archive_ingredient: m.chat_tool_archive_ingredient,
};

export const chatActionLabels: Record<ChatActionType, () => string> = {
	created: m.chat_action_created,
	changed: m.chat_action_changed,
	archived: m.chat_action_archived,
	restored: m.chat_action_restored,
};

export const chatActionIcons: Record<ChatActionType, LucideIcon> = {
	created: Plus,
	changed: PencilLine,
	archived: Archive,
	restored: RotateCcw,
};
