import { Archive } from "lucide-react";
import { Badge } from "#/components/ui/badge";
import { m } from "#/paraglide/messages";

export function ArchivedBadge() {
	return (
		<Badge variant="outline">
			<Archive />
			{m.archived()}
		</Badge>
	);
}
