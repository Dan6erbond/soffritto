import { cn } from "cn";
import { isEqual } from "es-toolkit";
import {
	type BeautifulMentionsMenuItemProps,
	type BeautifulMentionsMenuProps,
	BeautifulMentionsPlugin,
} from "lexical-beautiful-mentions";
import { AtSign } from "lucide-react";
import {
	Children,
	createContext,
	type PropsWithChildren,
	useCallback,
	useContext,
	useState,
} from "react";
import { entityTypes } from "#/components/entities/entity-types";
import { useEntitySearch } from "#/components/entities/use-entity-search";
import { LoadMore } from "#/components/lists/list-view";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "#/components/ui/popover";
import { useLocalized } from "#/hooks/use-localized";
import { entityKindSchema } from "#/lib/schemas/entity";
import { m } from "#/paraglide/messages";
import { LocalMentionsContext } from "./local-mentions";

export const MENTION_TRIGGER = "@";

const triggers = [MENTION_TRIGGER];

type Search = Pick<
	ReturnType<typeof useEntitySearch>,
	"isSearching" | "isDone" | "canLoadMore" | "loadMore"
>;
/** For the parts of the menu, which the plugin renders. */
const SearchContext = createContext<Search | undefined>(undefined);

/** Offers the records of the workspace after an "@". */
export function MentionMenu() {
	const localize = useLocalized();
	const local = useContext(LocalMentionsContext);
	/** Undefined until someone types the first "@". */
	const [typed, setTyped] = useState<string>();
	const { found, ...search } = useEntitySearch(entityKindSchema.options, typed);

	const offered = local?.offer?.(typed?.trim() ?? "") ?? [];
	const others = found.filter(
		({ _id }) => !offered.some(({ record }) => record === _id),
	);
	const items = [
		...offered.map(({ record: _, ...mention }) => mention),
		...others.map(({ _id: id, name, kind }) => ({
			value: localize(name)?.value ?? "",
			kind,
			id,
		})),
	];
	// The plugin asks again whenever it gets another function, so it has to stay the same
	// until there is something else to offer.
	const [shown, setShown] = useState(items);
	if (!isEqual(shown, items)) setShown(items);
	const offer = useCallback(
		async (_trigger: string, text?: string | null) => {
			setTyped(text ?? "");
			return shown;
		},
		[shown],
	);

	return (
		<SearchContext value={search}>
			<BeautifulMentionsPlugin
				triggers={triggers}
				onSearch={offer}
				onMenuItemSelect={({ data }) => local?.onPick?.(String(data?.id))}
				searchDelay={0}
				creatable={false}
				insertOnBlur={false}
				menuItemLimit={false}
				showCurrentMentionsAsSuggestions={false}
				menuAnchorClassName="z-50"
				menuComponent={Menu}
				menuItemComponent={MenuItem}
				emptyComponent={Empty}
			/>
		</SearchContext>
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
				className="max-h-[min(--spacing(72),var(--available-height))] w-64 overflow-y-auto p-1"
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
	const search = useContext(SearchContext);
	if (Children.count(children) === 0) return null;
	return (
		<MenuPopover>
			<ul {...props} aria-label={m.editor_mention()} aria-busy={loading}>
				{children}
			</ul>
			{search && !search.isDone && <LoadMore list={search} />}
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
	const search = useContext(SearchContext);
	return (
		<MenuPopover>
			<p className="px-1.5 py-1 text-muted-foreground">
				{search?.isSearching ? m.searching() : m.filter_option_none()}
			</p>
		</MenuPopover>
	);
}
