import { randomBytes } from "node:crypto";

/** The secrets that the Convex functions need, each a new one. Never replace a saved one. */
export const newSecrets = () => ({
	/** Signs sessions. */
	BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
	/** Encrypts the keys of AI providers. Has to be 32 bytes. */
	AI_KEYS_SECRET: randomBytes(32).toString("base64url"),
});
