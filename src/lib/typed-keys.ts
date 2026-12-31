/** `Object.keys` with the type of the keys. Only for objects that have no others. */
export function typedKeys<T extends object>(object: T) {
	return Object.keys(object) as Extract<keyof T, string>[];
}
