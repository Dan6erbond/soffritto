import { convexQuery } from "@convex-dev/react-query";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { useState } from "react";
import { Button } from "#/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "#/components/ui/dialog";
import { Spinner } from "#/components/ui/spinner";
import { useAddAllFoods } from "#/hooks/use-add-all-foods";
import { useWorkspace } from "#/hooks/use-workspace";
import { formatNumber } from "#/lib/format-number";
import type { MemberWorkspace } from "#/lib/schemas/workspace";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";

export const hasFoodsQuery = ({ _id }: Pick<MemberWorkspace, "_id">) =>
	convexQuery(api.ingredients.hasFoods, { workspaceId: _id });

/** Adds all foods as ingredients. Hidden while the instance has none. */
export function AddAllFoods() {
	const { data: hasFoods } = useSuspenseQuery(hasFoodsQuery(useWorkspace()));
	const [open, setOpen] = useState(false);
	if (!hasFoods) return null;

	return (
		<Dialog open={open} onOpenChange={setOpen}>
			<DialogTrigger render={<Button variant="outline" />}>
				<Download />
				{m.foods_add_all()}
			</DialogTrigger>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>{m.foods_add_all()}</DialogTitle>
				</DialogHeader>
				<Confirmation close={() => setOpen(false)} />
			</DialogContent>
		</Dialog>
	);
}

/** Counts only while the dialog is open. */
function Confirmation({ close }: { close: () => void }) {
	const { count, addAll, isPending } = useAddAllFoods();
	if (count === undefined) return <Spinner className="mx-auto" />;

	if (count === null) {
		return <DialogDescription>{m.foods_still_importing()}</DialogDescription>;
	}

	return (
		<>
			<DialogDescription>
				{count === 0
					? m.foods_add_all_none()
					: m.foods_add_all_text({ count: formatNumber(count) })}
			</DialogDescription>
			{count > 0 && (
				<DialogFooter>
					<Button
						disabled={isPending}
						onClick={async () => {
							await addAll();
							close();
						}}
					>
						{m.food_import()}
					</Button>
				</DialogFooter>
			)}
		</>
	);
}
