import { uniqBy } from "es-toolkit";
import { z } from "zod";

/** A page that a search of the web has found. */
const sourceSchema = z.object({
	url: z.url({ protocol: /^https?$/ }),
	title: z.string().optional().catch(undefined),
	excerpt: z.string().optional().catch(undefined),
});
export type SearchSource = z.infer<typeof sourceSchema>;

/** Where TanStack AI keeps them. Anthropic hands over its own results instead. */
const metadataSchema = z.object({
	sources: z.unknown().array().optional().catch(undefined),
	anthropic: z
		.object({ result: z.unknown().array() })
		.optional()
		.catch(undefined),
});

/** What a search of a provider found, from the metadata of its tool call. */
export function sourcesOf(metadata: unknown): SearchSource[] {
	const { data } = metadataSchema.safeParse(metadata);
	const found = data?.sources ?? data?.anthropic?.result ?? [];
	return uniqBy(
		found.flatMap((source) => sourceSchema.safeParse(source).data ?? []),
		({ url }) => url,
	);
}

const inputSchema = z.object({
	query: z.string().optional(),
	queries: z.string().array().optional(),
});

/** What was searched for. Undefined if the provider doesn't say it. */
export function searchedFor(input: unknown) {
	const { query, queries } = inputSchema.safeParse(input).data ?? {};
	return query || queries?.join(", ") || undefined;
}
