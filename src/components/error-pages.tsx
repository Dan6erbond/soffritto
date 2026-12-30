import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Button, buttonVariants } from "#/components/ui/button";
import { m } from "#/paraglide/messages";

function MessagePage({
	title,
	children,
}: {
	title: string;
	children: ReactNode;
}) {
	return (
		<main className="mx-auto flex min-h-svh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
			<h1 className="text-2xl font-semibold">{title}</h1>
			{children}
		</main>
	);
}

export function ErrorPage() {
	return (
		<MessagePage title={m.error_title()}>
			{/* A failed Convex subscription keeps its error until the page loads anew. */}
			<Button onClick={() => window.location.reload()}>
				{m.error_retry()}
			</Button>
		</MessagePage>
	);
}

export function NotFoundPage() {
	return (
		<MessagePage title={m.not_found_title()}>
			<Link to="/" className={buttonVariants()}>
				{m.not_found_home()}
			</Link>
		</MessagePage>
	);
}
