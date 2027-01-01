import { useHydrated } from "@tanstack/react-router";
import { useId, useRef, useState } from "react";
import { Field, FieldDescription, FieldLabel } from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import { m } from "#/paraglide/messages";

/** Takes one ingredient after the other, or a whole list from the clipboard. */
export function QuickLine({ onAdd }: { onAdd: (texts: string[]) => void }) {
	const id = useId();
	const hydrated = useHydrated();
	const input = useRef<HTMLInputElement>(null);
	const [typed, setTyped] = useState("");

	function add(text: string) {
		const lines = text.split(/\r?\n/).filter((line) => line.trim());
		if (lines.length === 0) return;
		onAdd(lines);
		setTyped("");
		if (document.activeElement !== input.current) return;
		// The new lines push it down, on a phone below the keyboard.
		requestAnimationFrame(() =>
			input.current?.scrollIntoView({ block: "nearest" }),
		);
	}

	return (
		<Field>
			<FieldLabel htmlFor={id}>{m.recipe_quick_line()}</FieldLabel>
			<Input
				ref={input}
				id={id}
				className="scroll-mt-4 scroll-mb-40"
				value={typed}
				readOnly={!hydrated}
				placeholder={m.recipe_quick_line_example()}
				autoComplete="off"
				enterKeyHint="next"
				onChange={(event) => setTyped(event.target.value)}
				onKeyDown={(event) => {
					// Enter also ends the input of an accent or a Japanese word.
					if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
					event.preventDefault();
					add(typed);
				}}
				onPaste={(event) => {
					const text = event.clipboardData.getData("text/plain");
					if (!text.trim().includes("\n")) return;
					event.preventDefault();
					add(`${typed}${text}`);
				}}
				// Nobody should lose a line because they went on without Enter.
				onBlur={() => add(typed)}
			/>
			<FieldDescription>{m.recipe_quick_line_hint()}</FieldDescription>
		</Field>
	);
}
