import { defineSchema } from "convex/server";
import { tables } from "./generatedSchema";

/** The generated tables, with the indexes that our list of users needs. */
export default defineSchema({
	...tables,
	user: tables.user
		.index("role", ["role"])
		.searchIndex("search_username", { searchField: "username" })
		.searchIndex("search_email", { searchField: "email" }),
});
