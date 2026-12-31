import { z } from "zod";

/** What a new workspace asks its owner, in this order. */
export const onboardingStepSchema = z.enum(["foods"]);
export type OnboardingStep = z.infer<typeof onboardingStepSchema>;
