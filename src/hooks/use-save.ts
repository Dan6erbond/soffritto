import { useConvexMutation } from "@convex-dev/react-query";
import { useMutation } from "@tanstack/react-query";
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
	{ saved }: { saved: () => string },
) {
	const run = useConvexMutation(mutation);
	return useMutation({
		mutationFn: (args: FunctionArgs<Mutation>) =>
			run(...([args] as OptionalRestArgs<Mutation>)),
		onSuccess: () => toast.success(saved()),
		onError: (error) => toast.error(errorText(error)),
	});
}
