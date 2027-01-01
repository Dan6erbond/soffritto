import type { Reporter, TestCase } from "@playwright/test/reporter";

export default class ShardOrderReporter implements Reporter {
	private readonly runningChromium = new Set<TestCase>();
	private foodsStarted = false;
	private orderViolation: string | undefined;

	onTestBegin(test: TestCase) {
		const project = test.parent.project()?.name;
		if (project === "chromium") {
			this.runningChromium.add(test);
			if (this.foodsStarted) {
				this.orderViolation ??= `Chromium started after foods: ${test.title}`;
			}
		}
		if (project === "foods") {
			this.foodsStarted = true;
			if (this.runningChromium.size > 0) {
				this.orderViolation ??=
					"Foods started while Chromium was still running.";
			}
		}
	}

	onTestEnd(test: TestCase) {
		this.runningChromium.delete(test);
	}

	onEnd() {
		if (this.orderViolation) {
			console.error(this.orderViolation);
			return Promise.resolve({ status: "failed" as const });
		}
	}
}
