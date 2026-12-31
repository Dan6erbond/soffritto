import { ingredientTools } from "./ingredients";

/** Every feature adds its tools here. */
export const chatTools = [...ingredientTools].filter(
	// Until the chat can ask first.
	({ kind }) => kind === "read" || kind === "write",
);
