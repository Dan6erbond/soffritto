import { ExternalLink } from "#/components/external-link";
import { foodSources } from "#/lib/food-sources";
import type { FoodSource } from "#/lib/schemas/food-data";
import { m } from "#/paraglide/messages";

const licenceLabels = {
	database: m.licence_database,
	contents: m.licence_contents,
};

/** The terms of a source, which have to stand wherever its data is shown. */
export function SourceLicences({ source }: { source: FoodSource }) {
	return (
		<div className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
			{foodSources[source].licences.map(({ covers, name, link }) => (
				<span key={covers}>
					{licenceLabels[covers]()}{" "}
					<ExternalLink href={link}>{name}</ExternalLink>
				</span>
			))}
		</div>
	);
}
