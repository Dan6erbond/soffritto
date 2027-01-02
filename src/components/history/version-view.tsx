import { Link, type LinkProps } from "@tanstack/react-router";
import { ArrowLeft, History } from "lucide-react";
import type { ReactNode } from "react";
import { ActionButtons } from "#/components/action-buttons";
import { AuthorLine } from "#/components/authors";
import { Badge } from "#/components/ui/badge";
import { buttonVariants } from "#/components/ui/button";
import { Separator } from "#/components/ui/separator";
import type { Version } from "#/lib/schemas/history";
import { m } from "#/paraglide/messages";
import type { Changes, Compared } from "./changes";
import { Comparison } from "./comparison";
import { versionTitle } from "./version-title";

/** What changed in a version of any record, and the whole record as it was then. */
export function VersionView<Stored extends object, Shown extends Stored>({
	version,
	fields,
	back,
	restore,
	isRestoring,
	children,
}: {
	version: Version &
		Partial<Compared<Shown>> &
		Pick<Compared<Shown>, "after"> & { isCurrent: boolean };
	fields: Changes<Stored, Shown>;
	/** The list of all versions, where it isn't next to this. */
	back: LinkProps;
	restore: () => void;
	isRestoring: boolean;
	/** The view of the record, with this version in it. */
	children: ReactNode;
}) {
	const { author, isCurrent, before, after } = version;
	return (
		<article className="flex flex-col gap-6">
			<Link
				{...back}
				className={buttonVariants({
					variant: "ghost",
					size: "sm",
					className: "self-start @4xl:hidden",
				})}
			>
				<ArrowLeft />
				{m.versions_back()}
			</Link>
			<header className="flex flex-wrap items-start justify-between gap-3">
				<div className="flex min-w-0 flex-col gap-1.5">
					<h2 className="text-lg font-semibold wrap-anywhere">
						{versionTitle(version, fields)}
					</h2>
					<AuthorLine author={author} />
				</div>
				{isCurrent ? (
					<Badge variant="secondary">{m.version_current()}</Badge>
				) : (
					<ActionButtons
						variant="default"
						actions={[
							{
								label: m.restore(),
								icon: History,
								isPending: isRestoring,
								run: restore,
								confirm: {
									title: m.version_restore_title(),
									description: m.version_restore_description(),
								},
							},
						]}
					/>
				)}
			</header>
			{before && version.changed.length > 0 && (
				<section
					aria-label={m.version_changes()}
					className="flex flex-col gap-5 rounded-lg border p-4"
				>
					<Comparison
						fields={fields}
						before={before}
						after={after}
						versions={{ before, after }}
					/>
				</section>
			)}
			<Separator />
			<section className="flex flex-col gap-4">
				<h2 className="text-sm font-medium text-muted-foreground">
					{m.version_contents()}
				</h2>
				{children}
			</section>
		</article>
	);
}
