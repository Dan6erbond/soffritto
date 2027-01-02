import type { ReactNode } from "react";

const column = "mx-auto w-full max-w-3xl px-4 md:px-6";

/** The frame of a chat: as high as the screen, with only the messages scrolling. */
export function ChatPage({ children }: { children: ReactNode }) {
	return (
		<main data-fills-screen className="flex min-h-0 flex-1 flex-col">
			{children}
		</main>
	);
}

export const ChatColumn = ({ children }: { children: ReactNode }) => (
	<div className={column}>{children}</div>
);
