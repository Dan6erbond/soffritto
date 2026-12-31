import type { FunctionReturnType } from "convex/server";
import { Carrot } from "lucide-react";
import { choiceItems } from "#/components/choices/choice-items";
import { MappedBadge } from "#/components/choices/mapped-badge";
import { ListTable } from "#/components/lists/list-table";
import { ListToolbar } from "#/components/lists/list-toolbar";
import { StretchedLink } from "#/components/lists/stretched-link";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "#/components/ui/empty";
import { useFormatDate } from "#/hooks/use-format-date";
import { useList } from "#/hooks/use-list";
import { useLocalized } from "#/hooks/use-localized";
import { foodCategoryIcons, foodCategoryLabels } from "#/lib/food-categories";
import { foodSourceIcons, foodSourceLabels } from "#/lib/food-sources";
import { formatNumber } from "#/lib/format-number";
import { adminFoodLink, behindDrawer } from "#/lib/links";
import { foodList } from "#/lib/lists/foods";
import { foodCategorySchema } from "#/lib/schemas/food";
import { foodSourceSchema, type ListedFood } from "#/lib/schemas/food-data";
import { m } from "#/paraglide/messages";
import { getLocale } from "#/paraglide/runtime";
import { api } from "#convex/api";

/** The names in the table are sorted in the reader's language. */
export const foodListArgs = () => ({ language: getLocale() });

const texts = {
	name: { header: m.field_name },
	category: {
		header: m.food_category,
		options: () => choiceItems(foodCategorySchema.options, foodCategoryLabels),
	},
	kcal: { header: m.nutrition_kcal },
	protein: { header: m.nutrition_protein },
	fat: { header: m.nutrition_fat },
	carbs: { header: m.nutrition_carbs },
	source: {
		header: m.food_source,
		options: () => choiceItems(foodSourceSchema.options, foodSourceLabels),
	},
	updatedAt: { header: m.food_updated },
};

const cells = {
	name: { size: 180, cell: (food: ListedFood) => <FoodLink food={food} /> },
	category: {
		size: 185,
		cell: ({ category }: ListedFood) => (
			<MappedBadge
				labels={foodCategoryLabels}
				icons={foodCategoryIcons}
				value={category}
			/>
		),
	},
	kcal: {
		size: 115,
		cell: ({ nutrition }: ListedFood) => formatNumber(nutrition?.kcal),
	},
	protein: {
		size: 95,
		cell: ({ nutrition }: ListedFood) => formatNumber(nutrition?.protein),
	},
	fat: {
		size: 70,
		cell: ({ nutrition }: ListedFood) => formatNumber(nutrition?.fat),
	},
	carbs: {
		size: 95,
		cell: ({ nutrition }: ListedFood) => formatNumber(nutrition?.carbs),
	},
	source: {
		size: 170,
		cell: ({ source }: ListedFood) => (
			<MappedBadge
				variant="outline"
				labels={foodSourceLabels}
				icons={foodSourceIcons}
				value={source}
			/>
		),
	},
	updatedAt: {
		size: 105,
		cell: ({ updatedAt }: ListedFood) => <Day moment={updatedAt} />,
	},
};

function FoodLink({ food }: { food: ListedFood }) {
	const name = useLocalized()(food.name);
	return (
		<StretchedLink
			{...adminFoodLink(food)}
			{...behindDrawer}
			lang={name?.language}
			className="font-medium"
		>
			{name?.value}
		</StretchedLink>
	);
}

const Day = ({ moment }: { moment: number }) => useFormatDate()(moment);

/** All foods of every source, for admins. */
export function FoodTable({
	firstPage,
}: {
	firstPage: FunctionReturnType<typeof api.foods.list>;
}) {
	const list = useList({
		query: api.foods.list,
		args: foodListArgs(),
		config: foodList,
		texts,
		cells,
		firstPage,
	});

	return (
		<div className="flex flex-col gap-4">
			<ListToolbar table={list.table} />
			<ListTable
				label={m.foods_title()}
				list={list}
				empty={
					<Empty>
						<EmptyHeader>
							<EmptyMedia variant="icon">
								<Carrot />
							</EmptyMedia>
							<EmptyTitle>{m.foods_none()}</EmptyTitle>
							<EmptyDescription>{m.foods_none_hint()}</EmptyDescription>
						</EmptyHeader>
					</Empty>
				}
			/>
		</div>
	);
}
