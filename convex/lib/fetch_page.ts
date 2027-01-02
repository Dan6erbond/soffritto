"use node";

import fetch, { AbortError, FetchError, type Response } from "node-fetch";
import { useAgent } from "request-filtering-agent";
import { env } from "../_generated/server";
import { fail } from "./errors";

const TIMEOUT_MS = 10_000;

/**
 * Loads something from an address that a person typed. It refuses the local network, also
 * for a name that points there and after a redirect, because whoever runs the app has more
 * in it than everyone with an account may see.
 */
export async function fetchPublic<Content>(
	url: string,
	{
		maxBytes,
		read,
	}: { maxBytes: number; read: (response: Response) => Promise<Content> },
): Promise<Content> {
	const allowIPAddressList = env.IMPORT_LOCAL_ADDRESSES?.split(",") ?? [];
	try {
		const response = await fetch(url, {
			agent: ({ href }) => useAgent(href, { allowIPAddressList }),
			signal: AbortSignal.timeout(TIMEOUT_MS),
			size: maxBytes,
			headers: { "User-Agent": "Mozilla/5.0 (compatible; Soffritto)" },
		});
		if (!response.ok) fail("page_unreachable");
		return await read(response);
	} catch (error) {
		if (error instanceof AbortError) fail("page_too_slow");
		if (!(error instanceof FetchError)) throw error;
		// The library has no code for this.
		const isLocal = error.message.includes("is not allowed");
		return fail(isLocal ? "page_not_allowed" : "page_unreachable");
	}
}
