import { z } from "zod";
import { errorCodeSchema } from "../errors";
import { modelChoiceSchema } from "./ai-provider";
import { auditableSchema } from "./common/auditable";
import { idField } from "./common/id";
import { validationKey } from "./common/validation";
import { entityKindSchema } from "./entity";
import { fileSchema, MAX_ATTACHMENTS, uploadedFileSchema } from "./file";
import { publicUserSchema } from "./user";

export const CHAT_TITLE_LENGTH = 80;

/** Why a chat exists outside the normal chat list. Normal chats have none. */
export const chatPurposeSchema = z.enum(["recipeImport"]);
export type ChatPurpose = z.infer<typeof chatPurposeSchema>;

const timeZoneSchema = z
	.string()
	.max(100)
	.refine((timeZone) => {
		try {
			return Boolean(new Intl.DateTimeFormat("en", { timeZone }));
		} catch {
			return false;
		}
	});

/** A conversation with the AI, which everyone in the workspace can read and continue. */
export const chatSchema = auditableSchema.extend({
	workspaceId: idField("workspaces"),
	/** Missing for a normal chat. Other purposes stay out of the chat list and belong to `createdBy`. */
	purpose: chatPurposeSchema.optional(),
	/** The recipe that was saved from an import, once someone has saved the form. */
	recipeId: idField("recipes").optional(),
	/** The start of the first message, until the AI has found a better one. */
	title: z.string().min(1).max(CHAT_TITLE_LENGTH),
	/** The one that answered last. The next message uses it again. */
	model: modelChoiceSchema,
});

export const chatMessageSchema = auditableSchema.extend({
	chatId: idField("chats"),
	/** Its place in the chat, counted from 0. */
	position: z.number().int(),
	/** The answer that it belongs to. A message of a person has none. */
	runId: idField("chatRuns").optional(),
	/** Where its author was, because the AI reads the time of each message. */
	timeZone: timeZoneSchema.optional(),
	/** What was attached to it. */
	fileIds: idField("files").array().optional(),
	/** A `ModelMessage` as JSON, because it can be nested deeper than Convex allows. */
	message: z.string(),
});

/** One answer of the AI, from the question until it's saved. */
export const chatRunSchema = auditableSchema.extend({
	chatId: idField("chats"),
	model: modelChoiceSchema,
	/** Missing until its action has begun, which happens only once. */
	startedAt: z.number().optional(),
	stopRequestedAt: z.number().optional(),
	/** Missing while it's being written, and a chat has only one of those. */
	finishedAt: z.number().optional(),
	/** Why it ended early. */
	error: errorCodeSchema.optional(),
	/** What the AI got instead of the older messages, if they were too long for it. */
	summary: z.string().optional(),
	/** The tool calls that asked first and got a yes. */
	approvedCalls: z.string().array().optional(),
	/** The answer that had asked something, if this one goes on with it. */
	continues: idField("chatRuns").optional(),
});

/** A part of an answer that is being written. Deleted when the answer is saved. */
export const chatPieceSchema = auditableSchema.extend({
	runId: idField("chatRuns"),
	/** Counts the pieces of an answer from 1. */
	number: z.number().int(),
	/** The `StreamChunk`s as JSON. */
	chunks: z.string(),
});

/** What the packages of TanStack AI remember about a chat, such as its token count. */
export const chatMetadataSchema = auditableSchema.extend({
	chatId: idField("chats"),
	namespace: z.string(),
	key: z.string(),
	value: z.string(),
});

/** What a tool did to a record. */
export const chatActionTypeSchema = z.enum([
	"created",
	"changed",
	"archived",
	"restored",
]);
export type ChatActionType = z.infer<typeof chatActionTypeSchema>;

/** A record that a tool changed, with what it takes to undo that. */
export const chatActionSchema = auditableSchema.extend({
	runId: idField("chatRuns"),
	toolCallId: z.string(),
	table: z.string(),
	recordId: z.string(),
	type: chatActionTypeSchema,
	/** The names of the fields that changed. */
	fields: z.string().array(),
	/** The record as it was, as JSON. Missing if the tool created it. */
	before: z.string().optional(),
	/** The `updatedAt` that the change gave the record, to notice later ones. */
	changedAt: z.number(),
	undoneAt: z.number().optional(),
});

export const toolCallSchema = chatActionSchema.pick({
	runId: true,
	toolCallId: true,
});

/** A no, a yes, or the answer to a question. */
export const callReplySchema = z.union([
	z.object({ approved: z.boolean() }),
	z.object({ answer: z.string().trim().min(1).max(1000) }),
]);
export type CallReply = z.infer<typeof callReplySchema>;

export const callStateSchema = z.enum(["open", "approved"]);
export type CallState = z.infer<typeof callStateSchema>;

/** Stands in for the result of a tool that never ran, with a reason for the AI. */
export const notRunSchema = z.object({
	notRun: z.enum(["declined", "cancelled", "brokeOff"]),
	reason: z.string(),
});
export type NotRun = z.infer<typeof notRunSchema>["notRun"];

/** What the chat shows of a change. */
export const listedActionSchema = chatActionSchema
	.pick({ type: true, fields: true, undoneAt: true })
	.extend({
		_id: idField("chatActions"),
		kind: entityKindSchema,
		recordId: z.string(),
	});
export type ListedAction = z.infer<typeof listedActionSchema>;

export const chatIdSchema = z.object({ chatId: idField("chats") });
export const chatRunIdSchema = z.object({ runId: idField("chatRuns") });

export const chatTextSchema = z
	.string()
	.trim()
	.min(1, validationKey("required"))
	.max(20_000, validationKey("text_too_long"));

export const sendMessageSchema = z.object({
	/** Missing for the first message of a new chat. */
	chatId: idField("chats").optional(),
	/** Missing to have the last question answered again, after that has failed. */
	text: chatTextSchema.optional(),
	/** Only together with a text. */
	files: uploadedFileSchema.array().max(MAX_ATTACHMENTS).optional(),
	model: modelChoiceSchema,
	timeZone: timeZoneSchema,
});

/** Who sent a message, and when it was there. */
export const sentSchema = z.object({
	by: z.string(),
	at: z.number(),
	timeZone: z.string().optional(),
});
export type Sent = z.infer<typeof sentSchema>;

export const listedChatSchema = chatSchema.pick({ title: true }).extend({
	_id: idField("chats"),
});
export type ListedChat = z.infer<typeof listedChatSchema>;

export const listedRunSchema = chatRunSchema
	.pick({
		startedAt: true,
		stopRequestedAt: true,
		finishedAt: true,
		error: true,
		summary: true,
	})
	.extend({ _id: idField("chatRuns") });
export type ListedRun = z.infer<typeof listedRunSchema>;

export const openChatSchema = listedChatSchema.extend({
	model: modelChoiceSchema,
	creator: publicUserSchema,
	/** The last answer, also while it's being written. */
	lastRun: listedRunSchema.optional(),
});
export type OpenChat = z.infer<typeof openChatSchema>;

export const listedMessageSchema = chatMessageSchema
	.pick({ position: true, message: true })
	.extend({
		_id: idField("chatMessages"),
		sentAt: z.number(),
		/** Missing for what the AI wrote. */
		author: publicUserSchema.optional(),
		run: listedRunSchema.optional(),
		files: fileSchema
			.pick({ contentType: true })
			.extend({
				_id: idField("files"),
				name: z.string(),
				url: z.string().optional(),
			})
			.array()
			.optional(),
	});
export type ListedMessage = z.infer<typeof listedMessageSchema>;

export const listedPieceSchema = chatPieceSchema.pick({
	number: true,
	chunks: true,
});
export type ListedPiece = z.infer<typeof listedPieceSchema>;
