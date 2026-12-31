import type { ComponentType } from "react";
import type { OnboardingStep } from "#/lib/schemas/onboarding";
import { FoodsScreen } from "./foods-screen";

/** Each screen saves its own part, and then calls `onDone`. */
export type OnboardingScreenProps = { onDone: () => Promise<void> };

export const onboardingScreens: Record<
	OnboardingStep,
	ComponentType<OnboardingScreenProps>
> = {
	foods: FoodsScreen,
};
