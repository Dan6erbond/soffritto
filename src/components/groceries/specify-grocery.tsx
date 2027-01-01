import { convexQuery } from "@convex-dev/react-query";
import { useQuery } from "@tanstack/react-query";
import { isEqual, uniqBy } from "es-toolkit";
import { CopyPlus } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { useUnmount } from "usehooks-ts";
import { AmountText } from "#/components/foods/amount-text";
import { Button } from "#/components/ui/button";
import {
	TagsInput,
	TagsInputInput,
	TagsInputItem,
	TagsInputLabel,
	TagsInputList,
} from "#/components/ui/tags-input";
import { Toggle } from "#/components/ui/toggle";
import { useGroceryActions } from "#/hooks/use-groceries";
import { useWorkspace } from "#/hooks/use-workspace";
import { foldText } from "#/lib/fold-text";
import { commonAmounts } from "#/lib/groceries/common-amounts";
import { hasSameDetails } from "#/lib/groceries/details";
import { splitNeeds, withOwnAmounts } from "#/lib/groceries/needs";
import { totalOf } from "#/lib/groceries/total";
import { readTag } from "#/lib/groceries/typed";
import type { Amount } from "#/lib/schemas/common/amount";
import { groceryItemSchema, type ShownGrocery } from "#/lib/schemas/grocery";
import { m } from "#/paraglide/messages";
import { getLocale } from "#/paraglide/runtime";
import { api } from "#convex/api";

const commonDetails = [
	m.grocery_detail_organic,
	m.grocery_detail_fresh,
	m.grocery_detail_large,
	m.grocery_detail_small,
	m.grocery_detail_on_offer,
];

const MAX_DETAILS = 10;
const amountKey = (amount: Amount) => `amount:${JSON.stringify(amount)}`;

/**
 * How much of something, and what it should be like. Everything is a tag to tap or type.
 * Saved on leaving, because half of a change could be the same as another card.
 */
export function SpecifyGrocery({
	card,
	onDone,
}: {
	card: ShownGrocery;
	onDone: () => void;
}) {
	const { _id: workspaceId, measureRegion } = useWorkspace();
	const { add, specify } = useGroceryActions();
	const label = useId();
	const { measures = [] } = card;
	const [before] = useState(() => ({
		details: card.details,
		amounts: totalOf(splitNeeds(card.needs)[0], card, [], measureRegion),
	}));
	const [now, setNow] = useState(before);
	const { data: used = [] } = useQuery(
		convexQuery(api.groceries.usedDetails, {
			workspaceId,
			clientId: card.clientId,
		}),
	);
	const isOther = !hasSameDetails(before.details, now.details);

	useUnmount(() => {
		const hasNewAmounts = !isEqual(before.amounts, now.amounts);
		if (!isOther && !hasNewAmounts) return;
		specify(card, {
			...(isOther && { details: now.details }),
			...(hasNewAmounts && {
				needs: withOwnAmounts(card.needs, now.amounts),
			}),
		});
	});

	/** Takes what is in the input: the tags that are still there, and new ones. */
	function takeTags(tags: string[]) {
		const known = new Set(now.amounts.map(amountKey));
		const kept = now.amounts.filter((amount) =>
			tags.includes(amountKey(amount)),
		);
		const read = tags
			.filter((tag) => !known.has(tag))
			.map((tag) =>
				now.details.includes(tag)
					? { details: [tag] }
					: readTag(tag, measures, getLocale()),
			);
		const typed = read.flatMap(({ amount }) => amount ?? []);
		setNow({
			details: uniqBy(
				read.flatMap(({ details }) => details),
				foldText,
			).slice(0, MAX_DETAILS),
			// There is one amount, so a new one replaces it.
			amounts: typed.length > 0 ? typed.slice(-1) : kept,
		});
	}

	const isPicked = (detail: string) =>
		now.details.some((other) => foldText(other) === foldText(detail));
	const offered = uniqBy(
		[...before.details, ...used, ...commonDetails.map((name) => name())],
		foldText,
	);

	return (
		<div className="flex flex-col gap-6">
			<TagsInput
				className="w-full"
				value={[...now.amounts.map(amountKey), ...now.details]}
				onValueChange={takeTags}
				onValidate={(tag) =>
					groceryItemSchema.shape.details.element.safeParse(tag).success
				}
				addOnPaste
				blurBehavior="add"
			>
				<TagsInputLabel>{m.groceries_tags()}</TagsInputLabel>
				<TagsInputList className="min-h-11">
					{now.amounts.map((amount) => (
						<TagsInputItem key={amountKey(amount)} value={amountKey(amount)}>
							<AmountText amount={amount} measures={measures} withoutPiece />
						</TagsInputItem>
					))}
					{now.details.map((detail) => (
						<TagsInputItem key={detail} value={detail}>
							{detail}
						</TagsInputItem>
					))}
					<TagsInputInput
						placeholder={m.groceries_tags_hint()}
						enterKeyHint="done"
					/>
				</TagsInputList>
			</TagsInput>
			<TagChoices id={`${label}-details`} title={m.groceries_details()}>
				{offered.map((detail) => (
					<TagToggle
						key={detail}
						isPicked={isPicked(detail)}
						onPick={(isNow) =>
							setNow({
								...now,
								details: isNow
									? [...now.details, detail].slice(-MAX_DETAILS)
									: now.details.filter(
											(other) => foldText(other) !== foldText(detail),
										),
							})
						}
					>
						{detail}
					</TagToggle>
				))}
			</TagChoices>
			<TagChoices id={`${label}-amounts`} title={m.groceries_amount()}>
				{commonAmounts(card.category).map((amount) => (
					<TagToggle
						key={amountKey(amount)}
						isPicked={now.amounts.some((other) => isEqual(other, amount))}
						onPick={(isNow) =>
							setNow({ ...now, amounts: isNow ? [amount] : [] })
						}
					>
						<AmountText amount={amount} withoutPiece />
					</TagToggle>
				))}
			</TagChoices>
			<div className="flex flex-wrap gap-2">
				<Button size="lg" onClick={onDone}>
					{m.done()}
				</Button>
				{isOther && (
					<Button
						size="lg"
						variant="outline"
						onClick={() => {
							const { listId, item } = card;
							const [amount] = now.amounts;
							add({ listId, item, details: now.details, amount });
							// This card stays as it was.
							setNow(before);
							onDone();
						}}
					>
						<CopyPlus />
						{m.groceries_add_another()}
					</Button>
				)}
			</div>
		</div>
	);
}

function TagChoices({
	id,
	title,
	children,
}: {
	id: string;
	title: string;
	children: ReactNode;
}) {
	return (
		<section aria-labelledby={id} className="flex flex-col gap-2">
			<h3 id={id} className="font-medium">
				{title}
			</h3>
			<div className="flex flex-wrap gap-2">{children}</div>
		</section>
	);
}

function TagToggle({
	isPicked,
	onPick,
	children,
}: {
	isPicked: boolean;
	onPick: (isPicked: boolean) => void;
	children: ReactNode;
}) {
	return (
		<Toggle
			variant="outline"
			pressed={isPicked}
			onPressedChange={onPick}
			className="h-10 px-4 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
		>
			{children}
		</Toggle>
	);
}
