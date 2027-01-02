import type { StreamChunk } from "@tanstack/ai";
import type { ErrorCode } from "#/lib/errors";
import { failureOf } from "./failures";

const WRITE_EVERY_MS = 200;
/** Also when there's nothing to write, to say that we're alive and to hear of a stop. */
const SIGN_OF_LIFE_MS = 2000;

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

const isDelta = (chunk: StreamChunk) =>
	chunk.type === "TEXT_MESSAGE_CONTENT" ||
	chunk.type === "REASONING_MESSAGE_CONTENT" ||
	chunk.type === "TOOL_CALL_ARGS";

const targetOf = (chunk: StreamChunk) =>
	"toolCallId" in chunk
		? chunk.toolCallId
		: "messageId" in chunk
			? chunk.messageId
			: undefined;

/** Words arrive one by one, and each would carry the same names and times. */
export function joinDeltas(chunks: StreamChunk[]) {
	const joined: StreamChunk[] = [];
	for (const chunk of chunks) {
		const last = joined.at(-1);
		if (
			last &&
			isDelta(chunk) &&
			last.type === chunk.type &&
			targetOf(last) === targetOf(chunk) &&
			"delta" in last &&
			"delta" in chunk
		) {
			joined[joined.length - 1] = {
				...last,
				delta: `${last.delta}${chunk.delta}`,
			} as StreamChunk;
		} else joined.push(chunk);
	}
	return joined;
}

/**
 * Writes an answer in batches while it arrives, until it ends or `save` says to stop.
 * Returns why the provider gave none, if so.
 */
export async function saveStream(
	stream: AsyncIterable<StreamChunk>,
	abortController: AbortController,
	save: (chunks: StreamChunk[]) => Promise<boolean>,
) {
	let batch: StreamChunk[] = [];
	let failure: ErrorCode | undefined;
	let isReading = true;
	let lastWrite = Date.now();

	const reading = (async () => {
		try {
			for await (const chunk of stream) {
				failure ??= failureOf(chunk);
				batch.push(chunk);
			}
		} finally {
			isReading = false;
		}
	})();

	async function write() {
		if (batch.length === 0 && Date.now() - lastWrite < SIGN_OF_LIFE_MS) return;
		const chunks = joinDeltas(batch);
		batch = [];
		lastWrite = Date.now();
		if (!(await save(chunks))) abortController.abort();
	}

	try {
		while (isReading) {
			await Promise.race([reading, sleep(WRITE_EVERY_MS)]);
			await write();
		}
	} finally {
		// If saving failed, nobody would ever read the rest.
		if (isReading) abortController.abort();
	}
	return failure;
}
