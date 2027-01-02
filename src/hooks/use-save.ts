import { useConvexAction, useConvexMutation } from "@convex-dev/react-query";
import { useMutation } from "@tanstack/react-query";
import type { OptimisticUpdate } from "convex/browser";
import type {
	FunctionArgs,
	FunctionReference,
	FunctionReturnType,
	OptionalRestArgs,
} from "convex/server";
import { toast } from "sonner";
import { errorText } from "#/components/error-text";

const showError = (error: unknown) => toast.error(errorText(error));

/**
 * Every change to our data goes through this hook. It says when something is saved
 * or has failed, so no component handles errors by itself.
 */
export function useSave<Mutation extends FunctionReference<"mutation">>(
	mutation: Mutation,
	{
		saving,
		saved,
		optimistic,
	}: {
		saving?: () => string;
		/** Left out only for what people see at once where they did it, such as a message. */
		saved?: () => string;
		/** Shows the change at once, by changing the queries that will show it. */
		optimistic?: OptimisticUpdate<FunctionArgs<Mutation>>;
	} = {},
) {
	const mutate = useConvexMutation(mutation);
	const run = optimistic ? mutate.withOptimisticUpdate(optimistic) : mutate;
	return useMutation({
		mutationFn: (
			args: FunctionArgs<Mutation>,
		): Promise<FunctionReturnType<Mutation>> =>
			run(...([args] as OptionalRestArgs<Mutation>)),
		onMutate: saving ? () => toast.loading(saving()) : undefined,
		onSuccess: (_data, _args, id) => {
			if (saved) toast.success(saved(), { id });
			else if (id !== undefined) toast.dismiss(id);
		},
		onError: (error, _args, id) => toast.error(errorText(error), { id }),
	});
}

/** The same for an action, which talks to another server first. `saved` is for those that save. */
export function useSaveAction<Action extends FunctionReference<"action">>(
	action: Action,
	{ saved }: { saved?: () => string } = {},
) {
	const run = useConvexAction(action);
	return useMutation({
		mutationFn: (
			args: FunctionArgs<Action>,
		): Promise<FunctionReturnType<Action>> =>
			run(...([args] as OptionalRestArgs<Action>)),
		onSuccess: () => {
			if (saved) toast.success(saved());
		},
		onError: showError,
	});
}
