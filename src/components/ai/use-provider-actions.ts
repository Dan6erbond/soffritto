import { Trash2 } from "lucide-react";
import type { RecordAction } from "#/components/action-buttons";
import { useSave } from "#/hooks/use-save";
import { useWorkspace } from "#/hooks/use-workspace";
import type { ListedAiProvider } from "#/lib/schemas/ai-provider";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";

export function useProviderActions(
	{ _id: providerId, name }: ListedAiProvider,
	{ onRemoved }: { onRemoved: () => void },
): RecordAction[] {
	const { _id: workspaceId } = useWorkspace();
	const remove = useSave(api.aiProviders.remove, {
		saved: m.ai_provider_removed,
	});
	return [
		{
			label: m.ai_provider_remove(),
			icon: Trash2,
			isPending: remove.isPending,
			confirm: {
				title: m.ai_provider_remove_title({ name }),
				description: m.ai_provider_remove_hint(),
			},
			run: () =>
				remove.mutate({ workspaceId, providerId }, { onSuccess: onRemoved }),
		},
	];
}
