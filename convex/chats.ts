import { z } from "zod";
import { pageOf, paginationOptsSchema } from "#/lib/lists/query";
import {
	chatIdSchema,
	chatMetadataSchema,
	chatRunIdSchema,
	chatSchema,
	listedChatSchema,
	listedMessageSchema,
	openChatSchema,
	sendMessageSchema,
	sentSchema,
} from "#/lib/schemas/chat";
import { fileSchema } from "#/lib/schemas/file";
import {
	deleteOldImports as deleteOldImportChats,
	getChat,
	listChats,
	listMessages,
	pickModel as pickChatModel,
	readMetadata,
	readTranscript as readTranscriptPage,
	renameChat,
	requireChat,
	saveMetadata as saveChatMetadata,
	saveTranscript as saveChatTranscript,
	sendMessage,
} from "./lib/chats";
import {
	internalMutation,
	internalWorkspaceMutation,
	internalWorkspaceQuery,
	workspaceMutation,
	workspaceQuery,
} from "./lib/functions";

const pageArgs = z.object({ paginationOpts: paginationOptsSchema });
const entrySchema = chatIdSchema.extend(
	chatMetadataSchema.pick({ namespace: true, key: true }).shape,
);

export const list = workspaceQuery({
	args: pageArgs,
	returns: pageOf(listedChatSchema),
	handler: (ctx, { paginationOpts }) =>
		listChats(ctx, ctx.workspace, paginationOpts),
});

export const get = workspaceQuery({
	args: chatIdSchema,
	returns: openChatSchema.nullable(),
	handler: (ctx, { chatId }) => getChat(ctx, ctx.workspace, chatId),
});

export const messages = workspaceQuery({
	args: chatIdSchema.extend(pageArgs.shape),
	returns: pageOf(listedMessageSchema),
	handler: async (ctx, { chatId, paginationOpts }) =>
		listMessages(
			ctx,
			await requireChat(ctx, ctx.workspace, chatId),
			paginationOpts,
		),
});

export const send = workspaceMutation({
	args: sendMessageSchema,
	returns: chatIdSchema.extend(chatRunIdSchema.shape),
	handler: (ctx, message) => sendMessage(ctx, ctx.workspace, message),
});

export const pickModel = workspaceMutation({
	args: sendMessageSchema.pick({ model: true }),
	returns: z.null(),
	handler: async (ctx, { model }) => {
		await pickChatModel(ctx, ctx.workspace, ctx.member, model);
		return null;
	},
});

export const readTranscript = internalWorkspaceQuery({
	args: chatIdSchema.extend({ from: z.number() }),
	returns: z.object({
		messages: z
			.object({
				message: z.string(),
				sent: sentSchema.optional(),
				files: fileSchema
					.pick({
						storageId: true,
						contentType: true,
						size: true,
						name: true,
					})
					.array(),
			})
			.array(),
		isDone: z.boolean(),
	}),
	handler: async (ctx, { chatId, from }) =>
		readTranscriptPage(
			ctx,
			await requireChat(ctx, ctx.workspace, chatId),
			from,
		),
});

export const saveTranscript = internalWorkspaceMutation({
	args: chatIdSchema.extend(chatRunIdSchema.shape).extend({
		changed: z.object({ position: z.number(), message: z.string() }).array(),
		length: z.number(),
	}),
	returns: z.null(),
	handler: async (ctx, { chatId, ...transcript }) => {
		const chat = await requireChat(ctx, ctx.workspace, chatId);
		await saveChatTranscript(ctx, chat, transcript);
		return null;
	},
});

export const saveTitle = internalWorkspaceMutation({
	args: chatIdSchema.extend(chatSchema.pick({ title: true }).shape),
	returns: z.null(),
	handler: async (ctx, { chatId, title }) => {
		const chat = await requireChat(ctx, ctx.workspace, chatId);
		await renameChat(ctx, chat, title);
		return null;
	},
});

export const getMetadata = internalWorkspaceQuery({
	args: entrySchema,
	returns: z.string().nullable(),
	handler: async (ctx, { chatId, ...entry }) =>
		readMetadata(ctx, await requireChat(ctx, ctx.workspace, chatId), entry),
});

export const saveMetadata = internalWorkspaceMutation({
	args: entrySchema.extend({ value: z.string().optional() }),
	returns: z.null(),
	handler: async (ctx, { chatId, ...entry }) => {
		const chat = await requireChat(ctx, ctx.workspace, chatId);
		await saveChatMetadata(ctx, chat, entry);
		return null;
	},
});

export const deleteOldImports = internalMutation({
	args: {},
	returns: z.null(),
	handler: async (ctx) => {
		await deleteOldImportChats(ctx);
		return null;
	},
});
