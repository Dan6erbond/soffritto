import { useConvexMutation } from "@convex-dev/react-query";
import { useMutation } from "@tanstack/react-query";
import type { OptimisticUpdate } from "convex/browser";
import type {
	FunctionArgs,
	FunctionReference,
	OptionalRestArgs,
} from "convex/server";
import { toast } from "sonner";
import { errorText } from "#/components/error-text";
import { m } from "#/paraglide/messages";

/**
 * Every change to our data goes through this hook. It says when something is saved
 * or has failed, so no component handles errors by itself.
 */
export function useSave<Mutation extends FunctionReference<"mutation">>(
	mutation: Mutation,
	{
		saved,
		optimistic,
		undo,
	}: {
		/** Nothing if the page shows it well enough by itself, such as a card that gets a tick. */
		saved: (args: FunctionArgs<Mutation>) => string | undefined;
		/** Shows the change at once, by changing the queries that will show it. */
		optimistic?: OptimisticUpdate<FunctionArgs<Mutation>>;
		/** The same change with these arguments takes it back, which the message offers. */
		undo?: (args: FunctionArgs<Mutation>) => FunctionArgs<Mutation> | false;
	},
) {
	const mutate = useConvexMutation(mutation);
	const run = optimistic ? mutate.withOptimisticUpdate(optimistic) : mutate;
	const save = useMutation({
		mutationFn: (args: FunctionArgs<Mutation>) =>
			run(...([args] as OptionalRestArgs<Mutation>)),
		onSuccess: (_, args: FunctionArgs<Mutation>) => {
			const back = undo?.(args);
			const action = back && {
				label: m.undo(),
				onClick: () => save.mutate(back),
			};
			const text = saved(args);
			if (text) toast.success(text, action ? { action } : undefined);
		},
		onError: (error) => toast.error(errorText(error)),
	});
	return save;
}
