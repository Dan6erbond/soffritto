const tracking = /^(?:utm_|fbclid$|gclid$|mc_)/;

/**
 * The address of a page without what differs from visit to visit, so that the same recipe
 * is found again. Undefined for a text that isn't a web address.
 */
export function sourceUrl(text: string) {
	const url = URL.parse(text.trim());
	if (!url || !/^https?:$/.test(url.protocol)) return undefined;
	url.hash = "";
	for (const name of [...url.searchParams.keys()]) {
		if (tracking.test(name)) url.searchParams.delete(name);
	}
	return url.href;
}
