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

type AuthCardProps = { title: string; children: ReactNode; footer: ReactNode };

export function AuthCard({ title, children, footer }: AuthCardProps) {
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
				<CardFooter className="gap-1 text-sm">{footer}</CardFooter>
			</Card>
			<div className="flex justify-center gap-6">
				<LocaleSwitcher />
				<ThemeSwitcher />
			</div>
		</main>
	);
}
