import { useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";

/**
 * For a `Sheet` with an address of its own, which is a child route of the page behind
 * it. `leave` navigates back to that page, after the closing animation.
 */
export function useRouteDrawer(leave: () => void) {
	const visit = useRouterState({
		select: ({ resolvedLocation }) => resolvedLocation?.state.__TSR_key,
	});
	// Opens after the first render, or it would appear without its animation. Also opens
	// again if someone comes back before `leave` has finished, as it never went away then.
	const [open, setOpen] = useState(false);
	// biome-ignore lint/correctness/useExhaustiveDependencies: Every visit opens it.
	useEffect(() => setOpen(true), [visit]);

	return {
		open,
		onOpenChange: setOpen,
		onOpenChangeComplete: (isOpen: boolean) => {
			if (!isOpen) leave();
		},
	};
}
