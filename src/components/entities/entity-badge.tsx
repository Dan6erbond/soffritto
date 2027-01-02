import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import type { ComponentProps } from "react";
import { PreviewBadge } from "#/components/preview-badge";
import { Badge } from "#/components/ui/badge";
import { useLocalized } from "#/hooks/use-localized";
import { useWorkspace } from "#/hooks/use-workspace";
import type { Language } from "#/lib/schemas/common/localized";
import type { EntityKind } from "#/lib/schemas/entity";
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

	if (isGone) return props.name;
	return (
		<PreviewBadge
			to={to}
			title={name}
			lang={lang}
			trigger={<EntityChip {...props} render={<Link {...to} />} />}
		>
			<Preview id={id} />
		</PreviewBadge>
	);
}
