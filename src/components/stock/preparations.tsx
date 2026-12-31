import { MappedIcon } from "#/components/choices/mapped-icon";
import { useWorkspace } from "#/hooks/use-workspace";
import { formatNumber } from "#/lib/format-number";
import type { Preparation } from "#/lib/schemas/product";
import {
	preparationMethodIcons,
	preparationMethodLabels,
} from "#/lib/stock-labels";
import { convertTemperature, temperatureUnitOf } from "#/lib/temperature";
import { m } from "#/paraglide/messages";

/** What the box says about each way to prepare it. */
export function Preparations({
	preparations,
}: {
	preparations: Preparation[];
}) {
	const { measureRegion } = useWorkspace();
	const unit = temperatureUnitOf(measureRegion);

	return (
		<ul className="flex flex-col gap-2">
			{preparations.map(({ id, method, temperature, minutes, note }) => {
				const shown = temperature && convertTemperature(temperature, unit);
				return (
					<li
						key={id}
						className="flex items-start gap-3 rounded-lg bg-muted p-3"
					>
						<MappedIcon icons={preparationMethodIcons} value={method} />
						<div className="flex flex-col">
							<span className="font-medium">
								{[
									preparationMethodLabels[method](),
									shown &&
										`${formatNumber(Math.round(shown.value))} ${unit === "celsius" ? "°C" : "°F"}`,
									minutes &&
										m.preparation_minutes({
											minutes: [minutes.from, minutes.to]
												.filter((value) => value !== undefined)
												.map((value) => formatNumber(value))
												.join("–"),
										}),
								]
									.filter(Boolean)
									.join(" · ")}
							</span>
							{note && (
								<span className="text-sm text-muted-foreground">{note}</span>
							)}
						</div>
					</li>
				);
			})}
		</ul>
	);
}
