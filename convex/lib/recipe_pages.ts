"use node";

import { uniqBy } from "es-toolkit";
import { type RecipeObject, scrapeRecipe } from "recipe-scrapers";
import { readYield } from "recipe-scrapers/utils";
import { z } from "zod";
import { foldText } from "#/lib/fold-text";
import { sourceUrl } from "#/lib/recipes/source-url";
import { languageSchema } from "#/lib/schemas/common/localized";
import { MAX_PHOTO_BYTES } from "#/lib/schemas/file";
import { minutesSchema } from "#/lib/schemas/recipe";
import {
	MAX_IMPORT_TEXT,
	pagePhotoSchema,
	type PageText,
	type RecipeDraft,
	type RecipePage,
	recipeDraftSchema,
} from "#/lib/schemas/recipe-draft";
import { tagNameSchema } from "#/lib/schemas/tag";
import { guessMeasureRegion } from "#/lib/units";
import { fail } from "./errors";
import { fetchPublic } from "./fetch_page";
import { readPageUses } from "./recipe_page_uses";

const MAX_PAGE_BYTES = 5 * 1024 * 1024;
/** The library wants a photo. This stands for a page without one. */
const NO_PHOTO = "https://example.com/none.png";

/** The library's own check refuses a whole recipe for one bad address in it. */
const anyRecipe = z.custom<RecipeObject>();

const MAX_TAGS = 30;

/** Without what is too long for a tag, which is a sentence for search engines. */
const tagsOf = ({ category, cuisine, keywords }: RecipeObject) =>
	uniqBy(
		[...category, ...cuisine, ...keywords].flatMap(
			(name) => tagNameSchema.safeParse(name).data ?? [],
		),
		foldText,
	).slice(0, MAX_TAGS);

const isEmptyDraft = ({ lines, steps }: RecipeDraft) =>
	lines.length + steps.length === 0;

const shorten = (text: string) => text.trim().slice(0, 200);
const minutesOf = (minutes: number | null) =>
	minutesSchema.safeParse(minutes).data;

function servingsOf(yields: string | null) {
	const read = yields && readYield(yields);
	return read && read.kind !== "measure" && read.quantity > 0
		? read.quantity
		: undefined;
}

/** Whose cups a page means. Most pages in English that don't say it are from the US. */
const regionOf = (language: string) =>
	guessMeasureRegion(language.toLowerCase() === "en" ? "en-US" : language);

/** What a page says, in our words. */
function draftOf(recipe: RecipeObject, url: string) {
	const { author, siteName, description, ingredients, instructions } = recipe;
	const language = recipe.language?.replace("_", "-");
	const isGrouped = ingredients.length > 1;
	return recipeDraftSchema.safeParse({
		language: languageSchema.safeParse(language?.slice(0, 2).toLowerCase())
			.data,
		measureRegion: language ? regionOf(language) : undefined,
		title: shorten(recipe.title),
		description: description?.trim() || undefined,
		servings: servingsOf(recipe.yields),
		lines: ingredients.flatMap(({ name, items }) =>
			items.map(({ value }) => ({
				text: shorten(value),
				group: (isGrouped && name && shorten(name)) || undefined,
			})),
		),
		steps: instructions.flatMap(({ name, items }) =>
			items.map(({ value }, index) => ({
				title: (index === 0 && name && shorten(name)) || undefined,
				text: value,
			})),
		),
		tags: tagsOf(recipe),
		minutes: {
			prep: minutesOf(recipe.prepTime),
			cook: minutesOf(recipe.cookTime),
			total: minutesOf(recipe.totalTime),
		},
		source: { url, author: shorten(author ?? siteName ?? "") || undefined },
	});
}

function withUses(draft: RecipeDraft, html: string): RecipeDraft {
	const { lines, steps } = draft;
	const uses = readPageUses(html, {
		lines: lines.length,
		steps: steps.length,
	});
	return {
		...draft,
		steps: steps.map((step, index) =>
			uses[index]?.length ? { ...step, uses: uses[index] } : step,
		),
	};
}

async function loadPhoto(address: string) {
	const photo = await fetchPublic(address, {
		maxBytes: MAX_PHOTO_BYTES,
		read: async (response) => ({
			type: response.headers.get("Content-Type")?.split(";")[0],
			bytes: await response.arrayBuffer(),
		}),
	});
	return pagePhotoSchema.safeParse(photo).data;
}

/** The recipe on a web page. Without its photo, if that can't be loaded. */
export async function readRecipePage(address: string): Promise<RecipePage> {
	const page = await fetchPublic(address, {
		maxBytes: MAX_PAGE_BYTES,
		read: async (response) => ({
			html: await response.text(),
			url: sourceUrl(response.url) ?? address,
		}),
	});
	const result = await scrapeRecipe(page.html, page.url, {
		safeParse: true,
		fallbackImage: NO_PHOTO,
		schema: anyRecipe,
	});
	const read = result.success ? draftOf(result.data, page.url).data : undefined;
	if (!result.success || !read || isEmptyDraft(read)) {
		return fail("page_without_recipe");
	}
	const draft = withUses(read, page.html);
	if (result.data.image === NO_PHOTO) return { draft };
	try {
		return { draft, photo: await loadPhoto(result.data.image) };
	} catch (error) {
		// A recipe without its photo is better than none.
		console.warn(error);
		return { draft };
	}
}

/** Strips scripts, styles and markup to hand a page's readable text to the AI. */
function htmlToPlainText(html: string) {
	return html
		.replace(
			/<(script|style|noscript|svg|template)\b[^>]*>[\s\S]*?<\/\1>/gi,
			" ",
		)
		.replace(
			/<\/?(?:p|div|br|li|h[1-6]|tr|section|article|header|footer)\b[^>]*>/gi,
			"\n",
		)
		.replace(/<[^>]+>/g, " ")
		.replace(/&nbsp;/gi, " ")
		.replace(/&amp;/gi, "&")
		.replace(/&lt;/gi, "<")
		.replace(/&gt;/gi, ">")
		.replace(/&quot;/gi, '"')
		.replace(/&#39;/gi, "'")
		.replace(/[ \t]+\n/g, "\n")
		.replace(/\n{3,}/g, "\n\n")
		.replace(/[ \t]{2,}/g, " ")
		.trim()
		.slice(0, MAX_IMPORT_TEXT);
}

/** Reads the plain text of a web page that had no structured recipe data. */
export async function readRecipePageText(address: string): Promise<PageText> {
	const page = await fetchPublic(address, {
		maxBytes: MAX_PAGE_BYTES,
		read: async (response) => ({
			html: await response.text(),
			url: sourceUrl(response.url) ?? address,
		}),
	});
	const text = htmlToPlainText(page.html);
	if (!text) return fail("page_without_recipe");
	return { url: page.url, text };
}
