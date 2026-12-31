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

/**
 * Every change to our data goes through this hook. It says when something is saved
 * or has failed, so no component handles errors by itself.
 */
export function useSave<Mutation extends FunctionReference<"mutation">>(
	mutation: Mutation,
	{
		saved,
		optimistic,
	}: {
		saved: () => string;
		/** Shows the change at once, by changing the queries that will show it. */
		optimistic?: OptimisticUpdate<FunctionArgs<Mutation>>;
	},
) {
	const mutate = useConvexMutation(mutation);
	const run = optimistic ? mutate.withOptimisticUpdate(optimistic) : mutate;
	return useMutation({
		mutationFn: (args: FunctionArgs<Mutation>) =>
			run(...([args] as OptionalRestArgs<Mutation>)),
		onSuccess: () => toast.success(saved()),
		onError: (error) => toast.error(errorText(error)),
	});
}
