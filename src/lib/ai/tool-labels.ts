import {
	Archive,
	type LucideIcon,
	PencilLine,
	Plus,
	RotateCcw,
} from "lucide-react";
import { m } from "#/paraglide/messages";
import type { ChatActionType, NotRun } from "../schemas/chat";
import type { ChatTool } from "../schemas/chat-tool";

/** What the AI does with a tool, for the line that shows it. */
export const chatToolLabels: Record<ChatTool, () => string> = {
	list_ingredients: m.chat_tool_list_ingredients,
	find_ingredients: m.chat_tool_find_ingredients,
	get_ingredient: m.chat_tool_get_ingredient,
	create_ingredient: m.chat_tool_create_ingredient,
	update_ingredient: m.chat_tool_update_ingredient,
	update_ingredients: m.chat_tool_update_ingredients,
	archive_ingredients: m.chat_tool_archive_ingredients,
	list_recipes: m.chat_tool_list_recipes,
	get_recipe: m.chat_tool_get_recipe,
	create_recipe: m.chat_tool_create_recipe,
	update_recipe: m.chat_tool_update_recipe,
	archive_recipe: m.chat_tool_archive_recipe,
	list_tags: m.chat_tool_list_tags,
	ask_user: m.chat_tool_ask_user,
	suggest_reply: m.chat_tool_suggest_reply,
};

/** Why a tool that asked first never ran. */
export const notRunLabels: Record<NotRun, () => string> = {
	declined: m.chat_declined,
	cancelled: m.chat_cancelled,
	brokeOff: m.chat_broke_off,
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
