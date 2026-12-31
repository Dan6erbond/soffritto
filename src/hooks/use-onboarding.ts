import { convexQuery } from "@convex-dev/react-query";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { onboardingLink, workspaceLink } from "#/lib/links";
import type { OnboardingStep } from "#/lib/schemas/onboarding";
import type { MemberWorkspace } from "#/lib/schemas/workspace";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";
import { useSave } from "./use-save";
import { useWorkspace } from "./use-workspace";

export const onboardingStepsQuery = ({ _id }: Pick<MemberWorkspace, "_id">) =>
	convexQuery(api.workspaces.onboardingSteps, { workspaceId: _id });

/** The steps of the open workspace, and `next`, which leaves `step` behind. */
export function useOnboarding(step: OnboardingStep) {
	const workspace = useWorkspace();
	const navigate = useNavigate();
	const { data: steps } = useSuspenseQuery(onboardingStepsQuery(workspace));
	const complete = useSave(api.workspaces.completeOnboarding, {
		saved: m.onboarding_done,
	});

	async function next() {
		const following = steps[steps.indexOf(step) + 1];
		if (following) return navigate(onboardingLink(workspace, following));
		await complete.mutateAsync({ workspaceId: workspace._id });
		await navigate({ ...workspaceLink(workspace), replace: true });
	}

	return { steps, next, isPending: complete.isPending };
}
