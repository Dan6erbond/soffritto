import { Copy } from "lucide-react";
import type { ComponentProps } from "react";
import { toast } from "sonner";
import { useCopyToClipboard } from "usehooks-ts";
import { Button } from "#/components/ui/button";
import { m } from "#/paraglide/messages";

interface CopyButtonProps extends ComponentProps<typeof Button> {
	text: string;
}

export function CopyButton({ text, children, ...props }: CopyButtonProps) {
	const [, copy] = useCopyToClipboard();

	return (
		<Button
			variant="outline"
			onClick={async () => {
				if (await copy(text)) toast.success(m.copied());
				else toast.error(m.error_copy());
			}}
			{...props}
		>
			<Copy />
			{children ?? m.copy()}
		</Button>
	);
}
