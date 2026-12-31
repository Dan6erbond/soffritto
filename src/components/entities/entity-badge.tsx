import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { type ComponentProps, useRef, useState } from "react";
import { Badge } from "#/components/ui/badge";
import { buttonVariants } from "#/components/ui/button";
import {
	HoverCard,
	HoverCardContent,
	HoverCardTrigger,
} from "#/components/ui/hover-card";
import {
	Sheet,
	SheetContent,
	SheetHeader,
	SheetTitle,
} from "#/components/ui/sheet";
import { useLocalized } from "#/hooks/use-localized";
import { useRouteDrawer } from "#/hooks/use-route-drawer";
import { useWorkspace } from "#/hooks/use-workspace";
import type { Language } from "#/lib/schemas/common/localized";
import type { EntityKind } from "#/lib/schemas/entity";
import { m } from "#/paraglide/messages";
import { entityTypes } from "./entity-types";

interface EntityBadgeProps {
	kind: EntityKind;
	id: string;
	/** Shown until the name is loaded, and if the record is gone. */
	name?: string;
	/** Shown instead of the name, such as its plural. */
	text?: { value: string; language: Language };
	className?: string;
}

function useEntityName({ kind, id, name, text }: EntityBadgeProps) {
	const entity = entityTypes[kind].useEntity(id);
	const localize = useLocalized();
	const current = text ?? localize(entity?.name);
	return {
		isGone: entity === null,
		name: current?.value ?? name,
		lang: current?.language,
	};
}

/** The badge without its link and preview, for places where a click means something else. */
export function EntityChip({
	kind,
	id,
	name: fallback,
	text,
	className,
	...props
}: EntityBadgeProps & Omit<ComponentProps<typeof Badge>, "id" | "children">) {
	const { icon: Icon } = entityTypes[kind];
	const { name, lang } = useEntityName({
		kind,
		id,
		name: fallback,
		text,
	});
	return (
		<Badge
			variant="secondary"
			lang={lang}
			className={cn("max-w-full shrink align-middle", className)}
			{...props}
		>
			<Icon aria-hidden />
			<span className="truncate">{name}</span>
		</Badge>
	);
}

/**
 * Names a record wherever it's mentioned, and links to it. Hovering or focusing it shows
 * a preview. On a touchscreen, a tap opens the preview as a sheet.
 */
export function EntityBadge(props: EntityBadgeProps) {
	const { kind, id } = props;
	const { link, Preview } = entityTypes[kind];
	const { isGone, name, lang } = useEntityName(props);
	const to = link(useWorkspace(), id);
	const pointer = useRef<string>(undefined);
	const [isSheetOpen, setSheetOpen] = useState(false);

	if (isGone) return props.name;
	return (
		<>
			<HoverCard>
				<HoverCardTrigger
					delay={300}
					onPointerDown={(event) => {
						pointer.current = event.pointerType;
					}}
					onKeyDown={() => {
						pointer.current = undefined;
					}}
					onClick={(event) => {
						if (pointer.current !== "touch") return;
						event.preventDefault();
						setSheetOpen(true);
					}}
					// Above the link of a card that it's in.
					render={<EntityChip {...props} render={<Link {...to} />} />}
					className="relative z-10"
				/>
				<HoverCardContent className="flex flex-col gap-3">
					<p className="font-medium wrap-anywhere" lang={lang}>
						{name}
					</p>
					<Preview id={id} />
				</HoverCardContent>
			</HoverCard>
			{isSheetOpen && (
				<PreviewSheet
					leave={() => setSheetOpen(false)}
					title={name}
					lang={lang}
				>
					<Preview id={id} />
					<Link
						{...to}
						className={buttonVariants()}
						onClick={() => setSheetOpen(false)}
					>
						{m.open()}
					</Link>
				</PreviewSheet>
			)}
		</>
	);
}

function PreviewSheet({
	leave,
	title,
	lang,
	children,
}: ComponentProps<"div"> & { leave: () => void }) {
	return (
		<Sheet {...useRouteDrawer(leave)}>
			<SheetContent side="bottom">
				<SheetHeader className="pr-12">
					<SheetTitle className="wrap-anywhere" lang={lang}>
						{title}
					</SheetTitle>
				</SheetHeader>
				<div className="flex flex-col gap-4 px-4 pb-4">{children}</div>
			</SheetContent>
		</Sheet>
	);
}
