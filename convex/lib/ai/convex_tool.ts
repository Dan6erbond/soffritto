import { toolDefinition } from "@tanstack/ai";
import type {
	DefaultFunctionArgs,
	FunctionArgs,
	FunctionReference,
	FunctionReturnType,
} from "convex/server";
import { mapValues } from "es-toolkit";
import type { z } from "zod";
import { errorCodeOf } from "#/lib/errors";
import type { ChatTool } from "#/lib/schemas/chat-tool";
import type { Id } from "../../_generated/dataModel";
import type { WorkspaceActionCtx } from "../context";

/** What `serverTool` adds to every call, so the AI can never choose it. */
type AddedArgs = "workspaceId" | "toolCall";
type ToolArgs<Fn extends FunctionReference<"query" | "mutation">> = Omit<
	FunctionArgs<Fn>,
	AddedArgs
>;

type FunctionTypes = {
	read: "query";
	write: "mutation";
	bulkWrite: "mutation";
	destroy: "mutation";
};
export type ToolKind = keyof FunctionTypes;

const asksFirst: Record<ToolKind, boolean> = {
	read: false,
	write: false,
	bulkWrite: true,
	destroy: true,
};

type ToArgs<
	Input extends z.ZodType,
	Fn extends FunctionReference<"query" | "mutation">,
> = (input: z.output<Input>) => ToolArgs<Fn>;

/**
 * A tool that calls one of our functions as the person who asks. `toArgs` is needed only
 * if the input isn't what the function takes.
 */
export function convexTool<
	Name extends ChatTool,
	Kind extends ToolKind,
	Fn extends FunctionReference<FunctionTypes[Kind], "public">,
	Input extends z.ZodObject,
>({
	name,
	description,
	kind,
	fn,
	input,
	toArgs,
	toResult,
}: {
	name: Name;
	/** The first sentence says what it's for, in fewer than 120 characters. */
	description: string;
	kind: Kind;
	fn: Fn;
	input: Input;
	/** What the AI reads of the result. The provider gets it, so leave out what it doesn't need. */
	toResult?: (result: FunctionReturnType<Fn>) => unknown;
} & (z.output<Input> extends ToolArgs<Fn>
	? { toArgs?: ToArgs<Input, Fn> }
	: { toArgs: ToArgs<Input, Fn> })) {
	return {
		kind,
		fn,
		toArgs: toArgs as
			| ((input: DefaultFunctionArgs) => DefaultFunctionArgs)
			| undefined,
		toResult: toResult as ((result: unknown) => unknown) | undefined,
		definition: toolDefinition({
			name,
			description,
			// The adapters of some providers make every argument required without `$defs`.
			inputSchema: input.meta({ $defs: {} } as never) as Input,
			needsApproval: asksFirst[kind] as boolean,
		}),
	};
}
export type ConvexTool = ReturnType<typeof convexTool>;

/** Makes a tool ready for one answer. Every call runs with the rights of who asked. */
export function serverTool(
	ctx: WorkspaceActionCtx,
	runId: Id<"chatRuns">,
	{ definition, kind, fn, toArgs, toResult = (result) => result }: ConvexTool,
) {
	const workspaceId = ctx.workspace._id;
	return definition.server(async (input, call) => {
		const args = toArgs?.(input) ?? input;
		try {
			if (kind === "read") {
				return toResult(
					await ctx.runQuery(fn as FunctionReference<"query">, {
						...args,
						workspaceId,
					}),
				);
			}
			return toResult(
				await ctx.runMutation(fn as FunctionReference<"mutation">, {
					// Convex drops `undefined`, so a field that gets cleared travels as null.
					...mapValues(args, (value) => value ?? null),
					workspaceId,
					toolCall: { runId, toolCallId: call?.toolCallId ?? "" },
				}),
			);
		} catch (error) {
			const code = errorCodeOf(error);
			if (!code) console.error(`The tool ${definition.name} failed.`, error);
			// The AI reads this, and can correct itself.
			throw new Error(code ?? "This didn't work. Nothing was changed.");
		}
	});
}
