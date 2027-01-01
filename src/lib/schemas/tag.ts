import { z } from "zod";
import { idField } from "./common/id";
import { searchableSchema } from "./common/searchable";
import { validationKey } from "./common/validation";

export const tagNameSchema = z
	.string()
	.trim()
	.min(1, validationKey("required"))
	.max(40, validationKey("tag_length"));

/** For any record that people tag. Its `searchText` also keeps the names apart. */
export const tagSchema = searchableSchema.extend({
	workspaceId: idField("workspaces"),
	name: tagNameSchema,
});

export const listedTagSchema = tagSchema
	.pick({ name: true })
	.extend({ _id: idField("tags") });
export type ListedTag = z.infer<typeof listedTagSchema>;

/** Which tags of an imported recipe the form takes over: those that exist, or all. */
export const importTagsSchema = z.enum(["existing", "all"]);
export type ImportTags = z.infer<typeof importTagsSchema>;

/** The tags of a record as people hand them in: names, also of tags that don't exist yet. */
export const tagNamesSchema = z
	.array(tagNameSchema)
	.max(30, validationKey("tags_too_many"));
