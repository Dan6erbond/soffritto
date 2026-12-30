import { useNavigate } from "@tanstack/react-router";
import { type LucideIcon, ShieldCheck, ShieldOff, Undo2 } from "lucide-react";
import { useMe } from "#/hooks/use-me";
import { useSave } from "#/hooks/use-save";
import type { ListedUser } from "#/lib/schemas/user";
import { m } from "#/paraglide/messages";
import { api } from "../../../convex/_generated/api";

export type UserAction = {
	label: string;
	icon: LucideIcon;
	isOffered: boolean;
	/** Left out, it happens without asking, because it can be undone. */
	question?: { title: string; description: string };
	run: () => void;
};

/**
 * What an admin can do with someone on the instance. Every menu and button shows this
 * list. Suspending asks for a reason, so it has a dialog of its own.
 */
export function useUserActions(user: ListedUser) {
	const { _id: userId, username, role, isSuspended } = user;
	const isMe = useMe().id === userId;
	const navigate = useNavigate();
	const setRole = useSave(api.admin.setRole, { saved: m.saved });
	const restore = useSave(api.admin.restore, {
		saved: () => m.user_restored({ username }),
	});

	const actions: UserAction[] = [
		{
			label: m.user_make_admin(),
			icon: ShieldCheck,
			isOffered: role !== "admin" && !isSuspended,
			run: () => setRole.mutate({ userId, role: "admin" }),
		},
		{
			label: m.user_remove_admin(),
			icon: ShieldOff,
			isOffered: role === "admin",
			question: isMe
				? {
						title: m.user_leave_admin_title(),
						description: m.user_leave_admin_description(),
					}
				: undefined,
			run: () =>
				setRole.mutate(
					{ userId, role: "user" },
					// This page is closed to them from now on.
					{ onSuccess: () => isMe && navigate({ to: "/" }) },
				),
		},
		{
			label: m.user_restore(),
			icon: Undo2,
			isOffered: isSuspended,
			run: () => restore.mutate({ userId }),
		},
	];
	return actions.filter(({ isOffered }) => isOffered);
}
