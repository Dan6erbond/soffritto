import { authComponent } from "./lib/auth";

/** Better Auth calls these after its own changes, in the same transaction. */
export const { onCreate, onUpdate, onDelete } = authComponent.triggersApi();
