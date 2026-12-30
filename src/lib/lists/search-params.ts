type Search = Record<string, unknown>;

/** The router's parsed search as `URLSearchParams`, for nuqs and for a list's `config.parse`. */
export function toSearchParams(search: Search) {
	const params = new URLSearchParams();
	for (const [key, value] of Object.entries(search)) {
		for (const item of Array.isArray(value) ? value : [value]) {
			if (item == null) continue;
			params.append(
				key,
				typeof item === "object" ? JSON.stringify(item) : String(item),
			);
		}
	}
	return params;
}

export function fromSearchParams(params: URLSearchParams): Search {
	return Object.fromEntries(
		[...new Set(params.keys())].map((key) => {
			const values = params.getAll(key);
			return [key, values.length > 1 ? values : values[0]];
		}),
	);
}
