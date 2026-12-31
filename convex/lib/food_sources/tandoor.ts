import { convert } from "convert";
import { groupBy, mapValues } from "es-toolkit";
import { z } from "zod";
import {
	type Language,
	type Localized,
	languageSchema,
} from "#/lib/schemas/common/localized";
import {
	type FoodCategory,
	type FoodFields,
	type Nutrition,
	nutritionSchema,
} from "#/lib/schemas/food";
import type { SourceFood } from "#/lib/schemas/food-data";
import { env } from "../../_generated/server";

const DEFAULT_URL =
	"https://raw.githubusercontent.com/TandoorRecipes/open-tandoor-data/main/build";

/** Tells the source who downloads, and where to reach us. */
const USER_AGENT = "Soffritto (+https://github.com/Dan6erbond/soffritto)";

/** The source has one file per language, each with all foods that have a name in it. */
const fileOf = (language: Language) =>
	`${env.OPEN_TANDOOR_DATA_URL ?? DEFAULT_URL}/${language}.json`;

const fileSchema = z.object({
	food: z.record(
		z.string(),
		z.object({
			name: z.string(),
			plural_name: z.string(),
			store_category: z.string(),
			properties: z.object({
				food_amount: z.number(),
				food_unit: z.string(),
				type_values: z.array(
					z.object({ property_type: z.string(), property_value: z.number() }),
				),
			}),
		}),
	),
	conversion: z.record(
		z.string(),
		z.object({
			food: z.string(),
			base_amount: z.number(),
			base_unit: z.string(),
			converted_amount: z.number(),
			converted_unit: z.string(),
		}),
	),
});
type File = z.infer<typeof fileSchema>;
type Entry = File["food"][string];
type Conversion = File["conversion"][string];

const categories: Record<string, FoodCategory> = {
	"category-alcohol": "alcohol",
	"category-bakery": "bakery",
	"category-baking": "baking",
	"category-canned": "canned",
	"category-cereal": "cereal",
	"category-cheese": "cheese",
	"category-coffee": "coffee_and_tea",
	"category-condiments-sauces": "condiments_and_sauces",
	"category-dairy": "dairy",
	"category-deli": "deli",
	"category-dry-goods": "dry_goods",
	"category-fish": "fish_and_seafood",
	"category-frozen": "frozen",
	"category-herbs-spices": "herbs_and_spices",
	"category-juices": "juices_and_soft_drinks",
	"category-meat": "meat",
	"category-noodles": "noodles",
	"category-oil-vinegar": "oil_and_vinegar",
	"category-produce": "produce",
	"category-savory-spreads": "spreads",
	"category-sweet-spreads": "spreads",
	"category-sweets": "sweets",
};

const properties: Record<keyof Nutrition, string> = {
	kcal: "property-calories",
	protein: "property-proteins",
	fat: "property-fats",
	carbs: "property-carbohydrates",
};

const masses: Record<string, "g" | "kg" | "oz" | "lb"> = {
	"unit-g": "g",
	"unit-kg": "kg",
	"unit-oz": "oz",
	"unit-lbs": "lb",
};
const volumes: Record<string, "ml" | "l" | "tsp" | "tbsp" | "fl oz" | "cup"> = {
	"unit-ml": "ml",
	"unit-l": "l",
	"unit-tsp": "tsp",
	"unit-tbsp": "tbsp",
	"unit-floz": "fl oz",
	"unit-c": "cup",
};
const PIECE = "unit-pcs";
/** The source calls it "pcs", which doesn't read well as the name of a measure. */
const pieceNames: Record<Language, string> = { en: "Piece", de: "Stück" };

const round = (value: number) => Number(value.toPrecision(4));

const toGrams = (amount: number, unit: string) =>
	unit in masses ? convert(amount, masses[unit]).to("g") : undefined;
const toMl = (amount: number, unit: string) =>
	unit in volumes ? convert(amount, volumes[unit]).to("ml") : undefined;

/** The weights are written in either direction, as "1 cup is 85 g" or "80 g are ¼ cup". */
const bothWays = (conversion: Conversion) => {
	const { base_amount, base_unit, converted_amount, converted_unit } =
		conversion;
	return [
		{
			amount: base_amount,
			unit: base_unit,
			grams: toGrams(converted_amount, converted_unit),
		},
		{
			amount: converted_amount,
			unit: converted_unit,
			grams: toGrams(base_amount, base_unit),
		},
	];
};

function weightsOf(conversions: Conversion[]) {
	let gramsPerMl: number | undefined;
	let gramsPerPiece: number | undefined;
	for (const { amount, unit, grams } of conversions.flatMap(bothWays)) {
		if (!grams) continue;
		const ml = toMl(amount, unit);
		if (ml) gramsPerMl ??= round(grams / ml);
		if (unit === PIECE) gramsPerPiece ??= round(grams / amount);
	}
	return { gramsPerMl, gramsPerPiece };
}

function nutritionOf(
	{ food_amount, food_unit, type_values }: Entry["properties"],
	gramsPerMl: number | undefined,
) {
	const grams =
		toGrams(food_amount, food_unit) ??
		(toMl(food_amount, food_unit) ?? Number.NaN) * (gramsPerMl ?? Number.NaN);
	const values = mapValues(properties, (property, key) => {
		const entry = type_values.find((value) => value.property_type === property);
		// Some values can't be true, such as 125 g of carbs in 100 g. They count as unknown.
		return nutritionSchema.shape[key].safeParse(
			entry && round((entry.property_value * 100) / grams),
		).data;
	});
	return nutritionSchema.safeParse(values).data;
}

/** Makes our foods from the source's files. */
export function toFoods(files: Record<Language, File>): SourceFood[] {
	// The numbers are the same in every language, and the English file has every food.
	const { food: foods, conversion } = files.en;
	const conversions = groupBy(Object.values(conversion), ({ food }) => food);

	/** Reads a text from the file of each language that has it. */
	function inEveryLanguage(read: (file: File) => string | undefined) {
		// Some names contain soft hyphens, which nobody sees but which break the order.
		const clean = (text = "") => text.replace(/\p{Cf}/gu, "").trim();
		return mapValues(
			files,
			(file) => clean(read(file)) || undefined,
		) as Localized<string>;
	}

	return Object.entries(foods).map(([sourceId, entry]) => {
		const { gramsPerMl, gramsPerPiece } = weightsOf(
			conversions[sourceId] ?? [],
		);
		const measures: FoodFields["measures"] = gramsPerPiece
			? [
					{
						id: "piece",
						name: pieceNames,
						amount: { value: gramsPerPiece, unit: "g" },
					},
				]
			: undefined;
		return {
			sourceId,
			name: inEveryLanguage(({ food }) => food[sourceId]?.name),
			pluralName: inEveryLanguage(({ food }) => food[sourceId]?.plural_name),
			category: categories[entry.store_category] ?? "other",
			nutrition: nutritionOf(entry.properties, gramsPerMl),
			gramsPerMl,
			measures,
		};
	});
}

async function download(language: Language) {
	const response = await fetch(fileOf(language), {
		headers: { "User-Agent": USER_AGENT },
	});
	if (!response.ok) {
		throw new Error(`${response.url} answered with ${response.status}`);
	}
	return [language, fileSchema.parse(await response.json())] as const;
}

export async function loadTandoorFoods() {
	const files = await Promise.all(languageSchema.options.map(download));
	return toFoods(Object.fromEntries(files) as Record<Language, File>);
}
