import { useEffect, useState } from "react";

/**
 * For a `Sheet` with an address of its own, which is a child route of the page behind
 * it. `leave` navigates back to that page, after the closing animation.
 */
export function useRouteDrawer(leave: () => void) {
	// Opens after the first render, or it would appear without its animation.
	const [open, setOpen] = useState(false);
	useEffect(() => setOpen(true), []);

	return {
		open,
		onOpenChange: setOpen,
		onOpenChangeComplete: (isOpen: boolean) => {
			if (!isOpen) leave();
		},
	};
}
