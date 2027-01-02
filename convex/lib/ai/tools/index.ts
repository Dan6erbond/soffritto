import type { ConvexTool } from "../convex_tool";
import { askUser } from "./ask_user";
import { ingredientTools } from "./ingredients";
import { recipeTools } from "./recipes";
import { suggestReply } from "./suggest_reply";
import { tagTools } from "./tags";

/** The tools that belong to the chat itself. */
export const talkingTools = [askUser, suggestReply];

/** Every feature adds its tools here. */
export const chatTools: ConvexTool[] = [
	...ingredientTools,
	...recipeTools,
	...tagTools,
];
