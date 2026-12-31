import { createFileRoute, redirect } from "@tanstack/react-router";
import { onboardingStepsQuery } from "#/hooks/use-onboarding";
import { onboardingLink } from "#/lib/links";
import { onboardingStepSchema } from "#/lib/schemas/onboarding";

export const Route = createFileRoute("/_authed/$workspace/welcome/")({
	loader: async ({ context: { queryClient, workspace } }) => {
		const steps = await queryClient.ensureQueryData(
			onboardingStepsQuery(workspace),
		);
		throw redirect({
			...onboardingLink(workspace, steps[0] ?? onboardingStepSchema.options[0]),
			replace: true,
		});
	},
});
