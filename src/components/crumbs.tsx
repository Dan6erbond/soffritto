import { Link, useMatches } from "@tanstack/react-router";
import { Fragment } from "react";
import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbPage,
	BreadcrumbSeparator,
} from "#/components/ui/breadcrumb";
import { crumbsOf } from "#/lib/crumbs";
import { m } from "#/paraglide/messages";

/** The way to the open page. Each page names itself with the `crumb` of its loader. */
export function Crumbs() {
	const crumbs = useMatches({ select: crumbsOf });

	return (
		<Breadcrumb aria-label={m.breadcrumbs_label()}>
			<BreadcrumbList>
				{crumbs.map(({ crumb, pathname }, index) => (
					<Fragment key={pathname}>
						{index > 0 && <BreadcrumbSeparator />}
						<BreadcrumbItem>
							{index === crumbs.length - 1 ? (
								<BreadcrumbPage>{crumb}</BreadcrumbPage>
							) : (
								<BreadcrumbLink render={<Link to={pathname} />}>
									{crumb}
								</BreadcrumbLink>
							)}
						</BreadcrumbItem>
					</Fragment>
				))}
			</BreadcrumbList>
		</Breadcrumb>
	);
}
