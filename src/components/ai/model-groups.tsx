import { groupBy } from "es-toolkit";
import { Fragment, type ReactNode } from "react";
import {
	DropdownMenuGroup,
	DropdownMenuLabel,
	DropdownMenuSeparator,
} from "#/components/ui/dropdown-menu";
import type { OfferedModel } from "#/lib/schemas/ai-provider";

/** The models in a menu, below the names of their providers. */
export const ModelGroups = ({
	models,
	children,
}: {
	models: OfferedModel[];
	/** The menu item of a model. */
	children: (model: OfferedModel) => ReactNode;
}) =>
	Object.values(groupBy(models, ({ providerId }) => providerId)).map(
		(group, index) => (
			<Fragment key={group[0].providerId}>
				{index > 0 && <DropdownMenuSeparator />}
				<DropdownMenuGroup>
					<DropdownMenuLabel>{group[0].provider}</DropdownMenuLabel>
					{group.map(children)}
				</DropdownMenuGroup>
			</Fragment>
		),
	);
