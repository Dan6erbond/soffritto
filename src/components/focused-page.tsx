import type { ReactNode } from "react";
import LocaleSwitcher from "#/components/LocaleSwitcher";
import { Logo } from "#/components/Logo";
import ThemeSwitcher from "#/components/ThemeSwitcher";
import {
	Card,
	CardContent,
	CardFooter,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";

type FocusedPageProps = {
	title: string;
	children: ReactNode;
	footer?: ReactNode;
};

/** A page with one task and no navigation, such as signing in. */
export function FocusedPage({ title, children, footer }: FocusedPageProps) {
	return (
		<main className="mx-auto flex min-h-svh w-full max-w-md flex-col justify-center gap-6 p-6">
			<Logo className="mx-auto" />
			<Card>
				<CardHeader>
					<CardTitle>
						<h1>{title}</h1>
					</CardTitle>
				</CardHeader>
				<CardContent>{children}</CardContent>
				{footer && <CardFooter className="gap-1 text-sm">{footer}</CardFooter>}
			</Card>
			<div className="flex justify-center gap-6">
				<LocaleSwitcher />
				<ThemeSwitcher />
			</div>
		</main>
	);
}
