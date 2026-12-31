import { useNavigate } from "@tanstack/react-router";
import { compact } from "es-toolkit";
import { ShieldCheck, ShieldOff, Undo2 } from "lucide-react";
import type { RecordAction } from "#/components/action-buttons";
import { useMe } from "#/hooks/use-me";
import { useSave } from "#/hooks/use-save";
import type { ListedUser } from "#/lib/schemas/user";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";

/**
 * What an admin can do with someone on the instance. Suspending asks for a reason, so it
 * has a dialog of its own.
 */
export function useUserActions(user: ListedUser): RecordAction[] {
	const { _id: userId, username, role, isSuspended } = user;
	const isMe = useMe().id === userId;
	const navigate = useNavigate();
	const setRole = useSave(api.admin.setRole, { saved: m.saved });
	const restore = useSave(api.admin.restore, {
		saved: () => m.user_restored({ username }),
	});

	return compact([
		role !== "admin" &&
			!isSuspended && {
				label: m.user_make_admin(),
				icon: ShieldCheck,
				isPending: setRole.isPending,
				run: () => setRole.mutate({ userId, role: "admin" }),
			},
		role === "admin" && {
			label: m.user_remove_admin(),
			icon: ShieldOff,
			isPending: setRole.isPending,
			confirm: isMe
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
		isSuspended && {
			label: m.user_restore(),
			icon: Undo2,
			isPending: restore.isPending,
			run: () => restore.mutate({ userId }),
		},
	]);
}
