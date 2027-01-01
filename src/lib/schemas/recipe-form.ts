import { z } from "zod";
import { amountInput, NEW_MEASURE } from "./common/amount";
import { filledInput } from "./common/filled";
import { everyLanguage, localized, localizedInput } from "./common/localized";
import { numberInput } from "./common/number";
import { scalingSchema } from "./common/scaling";
import { validationKey } from "./common/validation";
import { entityKindSchema } from "./entity";
import { filesInput, filesInputOf, photoInput } from "./file";
import { foodCategorySchema, foodText } from "./food";
import {
	minutesSchema,
	recipeFieldsSchema,
	recipeLineSchema,
	recipeStepSchema,
	type ShownRecipe,
	stepKindSchema,
	stepUseSchema,
	type WrittenLine,
	writtenLineSchema,
} from "./recipe";
import { richTextCodec } from "./rich-text";
import { tagNamesSchema } from "./tag";

const minutesInput = numberInput.pipe(minutesSchema.optional());

const nameSchema = localized(foodText);
/** Without the languages that were left empty. */
const filled = (name: Record<string, string | undefined> = {}) =>
	Object.fromEntries(Object.entries(name).filter(([, text]) => text?.trim()));

const typedLineSchema = z
	.object({
		id: z.string(),
		item: z.object({
			kind: entityKindSchema,
			/** Missing for an ingredient that is only created when the recipe is saved. */
			id: z.string().optional(),
			/** Of a known one, only to show it at once. */
			name: everyLanguage(z.string().optional()),
			category: foodCategorySchema,
		}),
		amount: amountInput,
		/** What the unit `NEW_MEASURE` stands for. */
		newMeasure: z
			.object({
				name: everyLanguage(z.string().optional()),
				grams: numberInput.refine(
					(grams) => grams === undefined || grams > 0,
					validationKey("number_invalid"),
				),
			})
			.optional(),
		note: localizedInput(z.string(), recipeLineSchema.shape.note),
		isOptional: z.boolean(),
		scaling: scalingSchema.optional(),
		/** What a web page said, if it isn't sure that this is the ingredient it meant. */
		check: z.string().optional(),
	})
	.superRefine(({ item, amount, newMeasure }, ctx) => {
		const check = (schema: z.ZodType, value: unknown, path: string[]) => {
			for (const { message } of schema.safeParse(value).error?.issues ?? []) {
				ctx.addIssue({ code: "custom", message, path });
			}
		};
		if (!item.id) {
			check(nameSchema, filled(item.name), ["item"]);
		}
		if (amount && "measureId" in amount && amount.measureId === NEW_MEASURE) {
			check(nameSchema, filled(newMeasure?.name), ["newMeasure", "name"]);
		}
	});
export type LineInput = z.input<typeof typedLineSchema>;

/** Between a line in the form and the line that is handed in. */
const lineInput = z.codec(typedLineSchema, writtenLineSchema, {
	decode: ({ item, amount, newMeasure, ...line }) => {
		const isCountedNew =
			amount && "measureId" in amount && amount.measureId === NEW_MEASURE;
		return {
			...line,
			item: item.id
				? item.kind === "recipe"
					? { recipeId: item.id }
					: { ingredientId: item.id }
				: {
						newIngredient: {
							name: filled(item.name),
							category: item.category,
						},
					},
			amount: isCountedNew
				? {
						value: amount.value,
						newMeasure: {
							name: filled(newMeasure?.name),
							amount: newMeasure?.grams
								? ({ value: newMeasure.grams, unit: "g" } as const)
								: undefined,
						},
					}
				: amount,
		};
	},
	encode: ({ item, amount, ...line }) => ({
		...line,
		item: {
			...("recipeId" in item
				? { kind: "recipe" as const, id: item.recipeId }
				: {
						kind: "ingredient" as const,
						id: "ingredientId" in item ? item.ingredientId : undefined,
					}),
			name: {},
			category: "other" as const,
		},
		// Only a line that isn't saved yet has a new measure.
		amount: amount && !("newMeasure" in amount) ? amount : undefined,
		newMeasure: undefined,
	}),
});

const typedUseSchema = stepUseSchema.extend({
	amount: amountInput,
	note: localizedInput(z.string(), stepUseSchema.shape.note),
});
export type UseInput = z.input<typeof typedUseSchema>;

const typedStepSchema = z
	.object({
		id: z.string(),
		title: localizedInput(z.string(), recipeStepSchema.shape.title),
		text: localizedInput(richTextCodec, recipeStepSchema.shape.text.optional()),
		kind: stepKindSchema.optional(),
		minutes: minutesInput,
		isHandsOff: recipeStepSchema.shape.isHandsOff,
		uses: z.array(typedUseSchema).optional(),
	})
	.superRefine(({ title, text, minutes, uses }, ctx) => {
		if (text || (!title && !minutes && !uses?.length)) return;
		const message = validationKey("required");
		ctx.addIssue({ code: "custom", message, path: ["text"] });
	});
export type StepInput = z.input<typeof typedStepSchema>;

type Step = z.output<typeof recipeStepSchema>;

/** A step that nothing was written in is left out. */
const stepsInput = z.codec(
	z.array(typedStepSchema),
	recipeFieldsSchema.shape.steps,
	{
		decode: (steps) => steps.filter((step) => step.text) as Step[],
		// Zod takes a missing field for a mistake here, but not an empty one.
		encode: (steps) =>
			steps.map(({ uses, ...step }) => ({
				minutes: undefined,
				...step,
				uses: uses?.map((use) => ({ amount: undefined, ...use })),
			})),
	},
);

const optionalText = z.string().optional();

export const recipeFormSchema = z.object({
	title: localizedInput(z.string(), recipeFieldsSchema.shape.title),
	description: localizedInput(
		richTextCodec,
		recipeFieldsSchema.shape.description,
	),
	photo: photoInput,
	servings: numberInput.pipe(recipeFieldsSchema.shape.servings),
	yield: amountInput.pipe(recipeFieldsSchema.shape.yield),
	lines: z.array(lineInput),
	steps: stepsInput,
	tags: tagNamesSchema,
	extraMinutes: filledInput(
		z.object({
			prep: minutesInput.optional(),
			cook: minutesInput.optional(),
			bake: minutesInput.optional(),
			marinate: minutesInput.optional(),
			rest: minutesInput.optional(),
		}),
		recipeFieldsSchema.shape.extraMinutes,
	),
	source: filledInput(
		z.object({ url: optionalText, author: optionalText }),
		recipeFieldsSchema.shape.source,
	),
	sourceFiles: filesInput,
});
export type RecipeInput = z.input<typeof recipeFormSchema>;

/** What the form for changing a recipe starts with. */
export function recipeInputOf({
	photoUrl,
	ingredients,
	recipes,
	tags,
	sourceFiles,
	...recipe
}: ShownRecipe): RecipeInput {
	const input = z.encode(recipeFormSchema, {
		...recipe,
		lines: recipe.lines as WrittenLine[],
		tags: tags.map(({ name }) => name),
		photo: undefined,
		sourceFiles: undefined,
		yield: recipe.yield,
	});
	const nameOf = (id: string | undefined) =>
		[...ingredients, ...recipes].find(({ _id }) => _id === id)?.name ?? {};
	return {
		...input,
		photo: photoUrl ? { url: photoUrl } : undefined,
		sourceFiles: filesInputOf(sourceFiles),
		lines: input.lines.map((line) => ({
			...line,
			item: { ...line.item, name: nameOf(line.item.id) },
		})),
	};
}
