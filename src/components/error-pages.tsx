import { type ErrorComponentProps, Link } from "@tanstack/react-router";
import { type ReactNode, useEffect } from "react";
import { Button, buttonVariants } from "#/components/ui/button";
import { type ErrorCode, errorCodeOf } from "#/lib/errors";
import { openHome, openLogin } from "#/lib/redirect";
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

/** What people see instead of an error, if they lost access while the page was open. */
const openInstead: Partial<Record<ErrorCode, () => void>> = {
	not_signed_in: openLogin,
	workspace_not_found: openHome,
};

export function ErrorPage({ error }: Pick<ErrorComponentProps, "error">) {
	const code = errorCodeOf(error);
	const open = code && openInstead[code];
	useEffect(() => open?.(), [open]);
	if (open) return null;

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
