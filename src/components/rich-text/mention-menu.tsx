import { useQueryClient } from "@tanstack/react-query";
import { cn } from "cn";
import {
	type BeautifulMentionsMenuItemProps,
	type BeautifulMentionsMenuProps,
	BeautifulMentionsPlugin,
} from "lexical-beautiful-mentions";
import { AtSign } from "lucide-react";
import { Children, type PropsWithChildren, useContext } from "react";
import { entityTypes } from "#/components/entities/entity-types";
import { entitySearchQuery } from "#/components/entities/use-entity-search";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "#/components/ui/popover";
import { useLocalized } from "#/hooks/use-localized";
import { useWorkspace } from "#/hooks/use-workspace";
import { entityKindSchema } from "#/lib/schemas/entity";
import { m } from "#/paraglide/messages";
import { LocalMentionsContext } from "./local-mentions";

export const MENTION_TRIGGER = "@";

const triggers = [MENTION_TRIGGER];

/** Offers the records of the workspace after an "@". */
export function MentionMenu() {
	const workspace = useWorkspace();
	const queryClient = useQueryClient();
	const localize = useLocalized();
	const local = useContext(LocalMentionsContext);

	async function search(_trigger: string, text?: string | null) {
		const offered = local?.offer?.(text?.trim() ?? "") ?? [];
		const found = await Promise.all(
			entityKindSchema.options.map(async (kind) => {
				const entities = await queryClient.ensureQueryData(
					entitySearchQuery(kind, workspace, text?.trim() ?? ""),
				);
				const others = entities.filter(
					({ _id }) => !offered.some(({ record }) => record === _id),
				);
				return others.map(({ _id: id, name }) => ({
					value: localize(name)?.value ?? "",
					kind,
					id,
				}));
			}),
		);
		return [
			...offered.map(({ record: _, ...mention }) => mention),
			...found.flat(),
		];
	}

	return (
		<BeautifulMentionsPlugin
			triggers={triggers}
			onSearch={search}
			onMenuItemSelect={({ data }) => local?.onPick?.(String(data?.id))}
			searchDelay={150}
			creatable={false}
			insertOnBlur={false}
			menuItemLimit={false}
			showCurrentMentionsAsSuggestions={false}
			menuAnchorClassName="z-50"
			menuComponent={Menu}
			menuItemComponent={MenuItem}
			emptyComponent={Empty}
		/>
	);
}

/** Goes above the text where there's no room below, such as on a phone while typing. */
function MenuPopover({ children }: PropsWithChildren) {
	return (
		<Popover open>
			{/* As high as the line of text above it, and only there to say where the menu goes. */}
			<PopoverTrigger
				nativeButton={false}
				render={<span aria-hidden tabIndex={-1} className="-mt-6 block h-6" />}
			/>
			<PopoverContent
				align="start"
				className="max-h-(--available-height) w-64 overflow-y-auto p-1"
				// The cursor stays in the text.
				initialFocus={false}
				finalFocus={false}
			>
				{children}
			</PopoverContent>
		</Popover>
	);
}

function Menu({ loading, children, ...props }: BeautifulMentionsMenuProps) {
	if (Children.count(children) === 0) return null;
	return (
		<MenuPopover>
			<ul {...props} aria-label={m.editor_mention()} aria-busy={loading}>
				{children}
			</ul>
		</MenuPopover>
	);
}

function MenuItem({
	item,
	selected,
	itemValue: _value,
	label: _label,
	kind: _kind,
	id: _id,
	children: _children,
	...props
}: BeautifulMentionsMenuItemProps) {
	const local = useContext(LocalMentionsContext);
	const { data: kind } = entityKindSchema.safeParse(item.data?.kind);
	const Icon = kind ? entityTypes[kind].icon : (local?.icon ?? AtSign);
	return (
		<li
			{...props}
			aria-label={item.value}
			className={cn(
				"flex cursor-default items-center gap-1.5 rounded-md px-1.5 py-1",
				selected && "bg-accent text-accent-foreground",
			)}
		>
			<Icon className="size-4 shrink-0" aria-hidden />
			<span className="truncate">{item.value}</span>
		</li>
	);
}

function Empty() {
	return (
		<MenuPopover>
			<p className="px-1.5 py-1 text-muted-foreground">
				{m.filter_option_none()}
			</p>
		</MenuPopover>
	);
}
