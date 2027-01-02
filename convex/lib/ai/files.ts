import {
	type ContentPart,
	defineChatMiddleware,
	type ModelMessage,
} from "@tanstack/ai";
import { arrayBufferToBase64 } from "@tanstack/ai-utils";
import type { Doc } from "../../_generated/dataModel";
import type { WorkspaceActionCtx } from "../context";

/** All files of one call. An action has 64 MB for everything it holds. */
const MAX_BYTES_OF_CALL = 10 * 1024 * 1024;

type FileType = Doc<"files">["contentType"];
export type SentFile = Pick<
	Doc<"files">,
	"storageId" | "contentType" | "name" | "size"
>;

/** What the AI reads of the files of each message, by the id of the message. */
export type FileParts = Map<string, ContentPart[]>;

const note = (content: string): ContentPart => ({ type: "text", content });

/** From a saved file to what a model reads. Base64, because a provider can't reach a storage at home. */
export async function toContentPart(
	{ storage }: Pick<WorkspaceActionCtx, "storage">,
	{ storageId, contentType, name }: SentFile,
): Promise<ContentPart> {
	const blob = await storage.get(storageId);
	if (!blob) return note(`[The file ${JSON.stringify(name)} is gone]`);
	const value = arrayBufferToBase64(await blob.arrayBuffer());
	return {
		type: contentType === "application/pdf" ? "document" : "image",
		source: { type: "data", value, mimeType: contentType },
	};
}

/**
 * Reads the files of a chat, the newest first, because models don't remember them. Those
 * that don't fit or that the model can't read are only named.
 */
export async function readFiles(
	ctx: Pick<WorkspaceActionCtx, "storage">,
	messages: { id: string; files: SentFile[] }[],
	readable: readonly FileType[],
): Promise<FileParts> {
	const parts: FileParts = new Map();
	let left = MAX_BYTES_OF_CALL;
	for (const { id, files } of [...messages].reverse()) {
		const ofMessage: ContentPart[] = [];
		for (const file of files) {
			const name = JSON.stringify(file.name);
			if (!readable.includes(file.contentType)) {
				ofMessage.push(note(`[Attached file that you can't read: ${name}]`));
			} else if (file.size > left) {
				left = 0;
				ofMessage.push(note(`[Attached file, left out for its size: ${name}]`));
			} else {
				left -= file.size;
				ofMessage.push(await toContentPart(ctx, file));
			}
		}
		if (ofMessage.length > 0) parts.set(id, ofMessage);
	}
	return parts;
}

/** Adds the files to their messages. Only for the call: the chat stores their ids. */
export const withFiles = (parts: FileParts) =>
	defineChatMiddleware({
		name: "soffritto/files",
		onConfig: (_ctx, { messages, providerMessages = messages }) => ({
			providerMessages: providerMessages.map((message) => {
				const files = parts.get((message as ModelMessage & { id: string }).id);
				// With its files, the content isn't a text any more, so a second pass adds none.
				if (!files || typeof message.content !== "string") return message;
				return { ...message, content: [note(message.content), ...files] };
			}),
		}),
	});
