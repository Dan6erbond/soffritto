import ipaddr from "ipaddr.js";
import { env } from "../../_generated/server";
import { fail } from "../errors";

/** Names that only mean something inside a network. */
const privateNames =
	/^[^.]+$|\.(local|localhost|internal|lan|home|home\.arpa)$/;

function isPublic({ protocol, hostname }: URL) {
	const host = hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "");
	if (ipaddr.isValid(host)) {
		// `process` also finds an IPv4 address that is written as an IPv6 one.
		return protocol === "https:" && ipaddr.process(host).range() === "unicast";
	}
	return protocol === "https:" && !privateNames.test(host);
}

/** So that nobody uses the app to look around in the network it runs in. */
export function requireAllowedAddress(address: string) {
	if (env.AI_ALLOW_PRIVATE_ADDRESSES === "true") return;
	if (!isPublic(new URL(address))) fail("ai_address_refused");
}
