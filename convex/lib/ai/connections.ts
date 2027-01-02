import type {
	AiConnection,
	AvailableModel,
	SavedConnection,
} from "#/lib/schemas/ai-provider";
import type { Id } from "../../_generated/dataModel";
import { decryptSecret, encryptSecret } from "../secrets";
import { requireAllowedAddress } from "./addresses";
import { fetchModels } from "./models";

const baseUrlOf = (connection: AiConnection | SavedConnection) =>
	"baseUrl" in connection ? connection.baseUrl : undefined;

/** A key opens only for its workspace, and is only sent to where it was meant for. */
const usedFor = (
	workspaceId: Id<"workspaces">,
	connection: AiConnection | SavedConnection,
) => `${workspaceId} ${connection.type} ${baseUrlOf(connection) ?? ""}`;

/** For a short key, the end would give away too much of it. */
const hintOf = (key: string) => (key.length < 16 ? "" : key.slice(-4));

export async function lockConnection(
	workspaceId: Id<"workspaces">,
	connection: AiConnection,
): Promise<SavedConnection> {
	const { apiKey, ...rest } = connection;
	if (apiKey === undefined) return rest as SavedConnection;
	return {
		...rest,
		encryptedKey: await encryptSecret(apiKey, usedFor(workspaceId, connection)),
		keyHint: hintOf(apiKey),
	} as SavedConnection;
}

export async function openConnection(
	workspaceId: Id<"workspaces">,
	saved: SavedConnection,
): Promise<AiConnection> {
	const { encryptedKey } = saved;
	const apiKey =
		encryptedKey &&
		(await decryptSecret(encryptedKey, usedFor(workspaceId, saved)));
	const baseUrl = baseUrlOf(saved);
	if (baseUrl) requireAllowedAddress(baseUrl);
	return { type: saved.type, baseUrl, apiKey } as AiConnection;
}

/**
 * The models of a provider, which also tests the key. Null if it gave no list, whatever
 * the reason: a server that is down looks the same as one without a list, so that this
 * tells nothing about the network. Fails if the key was rejected.
 */
export function checkConnection(
	connection: AiConnection,
): Promise<AvailableModel[] | null> {
	const baseUrl = baseUrlOf(connection);
	if (baseUrl) requireAllowedAddress(baseUrl);
	return fetchModels(connection);
}
