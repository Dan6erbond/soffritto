import {
	type OnboardingStep,
	onboardingStepSchema,
} from "#/lib/schemas/onboarding";
import type { Reader } from "./context";
import { hasFoods } from "./foods";

/** Whether a step has anything to offer on this instance. */
const isOffered: Record<OnboardingStep, (ctx: Reader) => Promise<boolean>> = {
	foods: hasFoods,
};

export async function listOnboardingSteps(ctx: Reader) {
	const steps = onboardingStepSchema.options;
	const offered = await Promise.all(steps.map((step) => isOffered[step](ctx)));
	return steps.filter((_, index) => offered[index]);
}
