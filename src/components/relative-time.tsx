import { useHydrated } from "@tanstack/react-router";
import { minutesToMilliseconds } from "date-fns";
import { useState } from "react";
import { useInterval } from "usehooks-ts";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "#/components/ui/popover";
import { useFormatDate } from "#/hooks/use-format-date";
import { relativeTime } from "#/lib/relative-time";

/**
 * How long ago something happened. Hovering or tapping it shows the date and the time,
 * which a tooltip couldn't do on a touchscreen.
 */
export function RelativeTime({ moment }: { moment: number }) {
	const [now, setNow] = useState(Date.now);
	useInterval(() => setNow(Date.now()), minutesToMilliseconds(1));
	const format = useFormatDate({ dateStyle: "full", timeStyle: "short" });

	return (
		<Popover>
			<PopoverTrigger
				openOnHover
				// Above the link of a card that it's in.
				className="relative z-10 cursor-default rounded-sm text-muted-foreground underline decoration-dotted underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
			>
				<time
					// The server's clock and time zone can give another text, which React keeps.
					key={String(useHydrated())}
					suppressHydrationWarning
					dateTime={new Date(moment).toISOString()}
				>
					{relativeTime(moment, now)}
				</time>
			</PopoverTrigger>
			<PopoverContent className="w-fit">{format(moment)}</PopoverContent>
		</Popover>
	);
}
