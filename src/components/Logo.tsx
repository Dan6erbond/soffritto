import { cn } from "#/lib/utils";

/** The logo with the name. Shows the version that fits light or dark mode. */
export function Logo({ className }: { className?: string }) {
	return (
		<>
			<img
				src="/logo-light.svg"
				alt="Soffritto"
				width={166}
				height={40}
				className={cn("dark:hidden", className)}
			/>
			<img
				src="/logo-dark.svg"
				alt="Soffritto"
				width={166}
				height={40}
				className={cn("hidden dark:block", className)}
			/>
		</>
	);
}
