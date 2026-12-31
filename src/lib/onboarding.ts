import type { IconName } from "lucide-react/dynamic";
import { m } from "#/paraglide/messages";
import { can } from "./permissions";
import type { OnboardingStep } from "./schemas/onboarding";
import type { MemberWorkspace } from "./schemas/workspace";

/** The titles of the steps. Their screens are in `src/components/onboarding/`. */
export const onboardingStepLabels: Record<OnboardingStep, () => string> = {
	foods: m.onboarding_foods_title,
};

export const onboardingStepIcons: Record<OnboardingStep, IconName> = {
	foods: "carrot",
};

/** Whether opening the workspace leads to its onboarding. */
export const needsOnboarding = ({
	role,
	completedOnboardingAt,
}: Pick<MemberWorkspace, "role" | "completedOnboardingAt">) =>
	completedOnboardingAt === undefined && can(role, "workspace.onboard");
