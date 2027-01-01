import type { ConvexTool } from "../convex_tool";
import { askUser } from "./ask_user";
import { ingredientTools } from "./ingredients";
import { suggestReply } from "./suggest_reply";

/** The tools that belong to the chat itself. */
export const talkingTools = [askUser, suggestReply];

/** Every feature adds its tools here. */
export const chatTools: ConvexTool[] = [...ingredientTools];
