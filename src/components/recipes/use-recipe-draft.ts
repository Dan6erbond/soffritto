import { useDraft } from "#/components/form/use-draft";
import { useMe } from "#/hooks/use-me";
import { useWorkspace } from "#/hooks/use-workspace";

/** Keeps what someone types into a recipe. An upload is gone after a day, so no photo. */
export function useRecipeDraft(id: string) {
	const { username } = useMe();
	const { _id: workspaceId } = useWorkspace();
	return useDraft(`${username}:${workspaceId}:recipe:${id}`, {
		except: ["photo", "sourceFiles"],
	});
}
