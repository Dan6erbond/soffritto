import { type ComponentType, createContext } from "react";
import type { EntityKind } from "#/lib/schemas/entity";

export interface CreateEntityProps {
	/** What someone typed while looking for it. */
	name: string;
	onCreated: (id: string) => void;
	leave: () => void;
}

/**
 * The drawer that creates a record of each kind, while someone is picking one. The
 * route of the workspace provides them, because their forms pick entities themselves,
 * so `entityTypes` can't import them.
 */
export const CreateEntityContext = createContext<
	Partial<Record<EntityKind, ComponentType<CreateEntityProps>>>
>({});
