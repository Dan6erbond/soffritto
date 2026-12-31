import type { ConvexTool } from "../convex_tool";
import { ingredientTools } from "./ingredients";

/** Every feature adds its tools here. */
export const chatTools: ConvexTool[] = [...ingredientTools];
