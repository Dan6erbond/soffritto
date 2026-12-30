import { useCallback, useSyncExternalStore } from "react";
import {
	type Preference,
	type PreferenceName,
	readPreference,
	subscribeToPreferences,
	writePreference,
} from "#/lib/cookies";

/** Like `useState`, for a preference in `src/lib/cookies.ts`. The server knows it, too. */
export function useCookieState<Name extends PreferenceName>(name: Name) {
	const read = () => readPreference(name);
	const value = useSyncExternalStore(subscribeToPreferences, read, read);
	const setValue = useCallback(
		(next: Preference<Name>) => writePreference(name, next),
		[name],
	);
	return [value, setValue] as const;
}
