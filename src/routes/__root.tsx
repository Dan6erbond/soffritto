import { ConvexBetterAuthProvider } from "@convex-dev/better-auth/react";
import type { ConvexQueryClient } from "@convex-dev/react-query";
import { TanStackDevtools } from "@tanstack/react-devtools";
import type { QueryClient } from "@tanstack/react-query";
import {
	createRootRouteWithContext,
	HeadContent,
	Outlet,
	ScriptOnce,
	Scripts,
} from "@tanstack/react-router";
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools";

import { createServerFn } from "@tanstack/react-start";
import { ConvexQueryCacheProvider } from "convex-helpers/react/cache";
import { useEffect } from "react";
import { ErrorPage, NotFoundPage } from "#/components/error-pages";
import { Toaster } from "#/components/ui/sonner";
import { TooltipProvider } from "#/components/ui/tooltip";
import { useCookieState } from "#/hooks/use-cookie-state";
import { authClient } from "#/lib/auth-client";
import { getToken } from "#/lib/auth-server";
import { pageTitle } from "#/lib/crumbs";
import { themeScript } from "#/lib/theme";
import { getLocale } from "#/paraglide/runtime";
import { NuqsAdapter } from "../integrations/nuqs/adapter";
import TanStackQueryDevtools from "../integrations/tanstack-query/devtools";
import appCss from "../styles.css?url";

interface RouterContext {
	queryClient: QueryClient;
	convexQueryClient: ConvexQueryClient;
}

const fetchToken = createServerFn({ method: "GET" }).handler(async () =>
	getToken(),
);

export const Route = createRootRouteWithContext<RouterContext>()({
	beforeLoad: async ({ context }) => {
		if (typeof document !== "undefined") {
			document.documentElement.setAttribute("lang", getLocale());
		}
		const token = await fetchToken();
		// Lets loaders on the server query Convex as the signed-in user.
		if (token) context.convexQueryClient.serverHttpClient?.setAuth(token);
		return { token };
	},

	head: ({ matches }) => ({
		meta: [
			{
				charSet: "utf-8",
			},
			{
				name: "viewport",
				// The keyboard of a phone makes the page smaller, instead of covering its end.
				content:
					"width=device-width, initial-scale=1, interactive-widget=resizes-content",
			},
			{
				title: pageTitle(matches),
			},
		],
		links: [
			{ rel: "icon", href: "/favicon.ico", sizes: "32x32" },
			{ rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
			{ rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
			{
				rel: "stylesheet",
				href: appCss,
			},
		],
	}),
	shellComponent: RootDocument,
	component: Root,
	errorComponent: ErrorPage,
	notFoundComponent: NotFoundPage,
});

function Root() {
	const { convexQueryClient, token } = Route.useRouteContext();
	const { convexClient } = convexQueryClient;

	// The client waits for a sign-in before it connects (expectAuth). Without
	// one, tell it to go ahead, or public queries would never load.
	const signedOut = !token;
	useEffect(() => {
		if (signedOut) convexClient.setAuth(async () => null);
	}, [signedOut, convexClient]);

	return (
		<ConvexBetterAuthProvider
			client={convexClient}
			authClient={authClient}
			initialToken={token}
		>
			<ConvexQueryCacheProvider>
				<NuqsAdapter>
					<TooltipProvider>
						<Outlet />
					</TooltipProvider>
				</NuqsAdapter>
			</ConvexQueryCacheProvider>
		</ConvexBetterAuthProvider>
	);
}

function RootDocument({ children }: { children: React.ReactNode }) {
	const [theme] = useCookieState("theme");

	return (
		<html lang={getLocale()} data-theme={theme} suppressHydrationWarning>
			<head>
				<HeadContent />
				<ScriptOnce>{themeScript}</ScriptOnce>
			</head>
			<body>
				{children}
				<Toaster />
				<TanStackDevtools
					config={{
						position: "bottom-right",
					}}
					plugins={[
						{
							name: "Tanstack Router",
							render: <TanStackRouterDevtoolsPanel />,
						},
						TanStackQueryDevtools,
					]}
				/>
				<Scripts />
			</body>
		</html>
	);
}
