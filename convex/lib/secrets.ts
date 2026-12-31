import { base64url, EncryptJWT, jwtDecrypt } from "jose";
import { env } from "../_generated/server";

function encryptionKey() {
	if (!env.AI_KEYS_SECRET) {
		throw new Error(
			"AI_KEYS_SECRET is not set in Convex. `npm run dev` and `npm run deploy` create it.",
		);
	}
	return base64url.decode(env.AI_KEYS_SECRET);
}

/** Only for actions. `usedFor` says where the secret belongs, and it opens for nothing else. */
export function encryptSecret(secret: string, usedFor: string) {
	return new EncryptJWT({ secret })
		.setProtectedHeader({ alg: "dir", enc: "A256GCM" })
		.setAudience(usedFor)
		.encrypt(encryptionKey());
}

export async function decryptSecret(encrypted: string, usedFor: string) {
	const { payload } = await jwtDecrypt<{ secret: string }>(
		encrypted,
		encryptionKey(),
		{ audience: usedFor },
	);
	return payload.secret;
}
