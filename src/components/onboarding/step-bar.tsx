import { useNavigate } from "@tanstack/react-router";
import { MappedIcon } from "#/components/choices/mapped-icon";
import {
	Stepper,
	StepperIndicator,
	StepperItem,
	StepperList,
	StepperSeparator,
	StepperTitle,
	StepperTrigger,
} from "#/components/ui/stepper";
import { useWorkspace } from "#/hooks/use-workspace";
import { onboardingLink } from "#/lib/links";
import { onboardingStepIcons, onboardingStepLabels } from "#/lib/onboarding";
import type { OnboardingStep } from "#/lib/schemas/onboarding";

/** Where someone is in the onboarding. The address decides, so Back and reload work. */
export function StepBar({
	steps,
	step,
}: {
	steps: OnboardingStep[];
	step: OnboardingStep;
}) {
	const workspace = useWorkspace();
	const navigate = useNavigate();

	return (
		<Stepper
			value={step}
			onValueChange={(value) =>
				navigate(onboardingLink(workspace, value as OnboardingStep))
			}
		>
			<StepperList>
				{steps.map((item, index) => (
					<StepperItem
						key={item}
						value={item}
						completed={index < steps.indexOf(step)}
					>
						<StepperTrigger>
							<StepperIndicator>
								<MappedIcon icons={onboardingStepIcons} value={item} />
							</StepperIndicator>
							<StepperTitle className="sr-only @md:not-sr-only">
								{onboardingStepLabels[item]()}
							</StepperTitle>
						</StepperTrigger>
						<StepperSeparator />
					</StepperItem>
				))}
			</StepperList>
		</Stepper>
	);
}
