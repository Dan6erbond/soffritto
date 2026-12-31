import { createFileRoute, notFound } from "@tanstack/react-router";
import { FocusedPage } from "#/components/focused-page";
import { onboardingScreens } from "#/components/onboarding/screens";
import { StepBar } from "#/components/onboarding/step-bar";
import { Button } from "#/components/ui/button";
import { onboardingStepsQuery, useOnboarding } from "#/hooks/use-onboarding";
import { onboardingStepLabels } from "#/lib/onboarding";
import { onboardingStepSchema } from "#/lib/schemas/onboarding";
import { m } from "#/paraglide/messages";

export const Route = createFileRoute("/_authed/$workspace/welcome/$step")({
	params: {
		parse: ({ step }) => {
			const { data } = onboardingStepSchema.safeParse(step);
			if (!data) throw notFound();
			return { step: data };
		},
	},
	loader: async ({ context: { queryClient, workspace }, params }) => {
		await queryClient.ensureQueryData(onboardingStepsQuery(workspace));
		return { crumb: onboardingStepLabels[params.step]() };
	},
	component: Welcome,
});

function Welcome() {
	const { step } = Route.useParams();
	const { steps, next, isPending } = useOnboarding(step);
	const Screen = onboardingScreens[step];

	return (
		<FocusedPage
			title={onboardingStepLabels[step]()}
			footer={
				<Button variant="ghost" disabled={isPending} onClick={next}>
					{m.onboarding_skip()}
				</Button>
			}
		>
			<div className="flex flex-col gap-6">
				{steps.length > 1 && <StepBar steps={steps} step={step} />}
				<Screen onDone={next} />
			</div>
		</FocusedPage>
	);
}
