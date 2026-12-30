import { linkOptions } from "@tanstack/react-router";
import type { ListedFood } from "./schemas/food-data";
import type { ListedInvite } from "./schemas/invite";
import type { MemberWorkspace } from "./schemas/workspace";

/** Where our records live, for `<Link>`, `navigate` and `redirect`. */
export const workspaceLink = ({ slug }: Pick<MemberWorkspace, "slug">) =>
	linkOptions({ to: "/$workspace", params: { workspace: slug } });

export const workspaceSettingsLink = ({
	slug,
}: Pick<MemberWorkspace, "slug">) =>
	linkOptions({ to: "/$workspace/settings", params: { workspace: slug } });

export const membersLink = ({ slug }: Pick<MemberWorkspace, "slug">) =>
	linkOptions({
		to: "/$workspace/settings/members",
		params: { workspace: slug },
	});

export const newInviteLink = ({ slug }: Pick<MemberWorkspace, "slug">) =>
	linkOptions({
		to: "/$workspace/settings/members/invite",
		params: { workspace: slug },
	});

export const inviteLink = ({ token }: Pick<ListedInvite, "token">) =>
	linkOptions({ to: "/invite/$token", params: { token } });

export const adminLink = linkOptions({ to: "/admin" });

// The table keeps its filters while a food is open.
export const adminFoodsLink = linkOptions({ to: "/admin/foods", search: true });

export const adminFoodLink = ({ _id }: Pick<ListedFood, "_id">) =>
	linkOptions({
		to: "/admin/foods/$foodId",
		params: { foodId: _id },
		search: true,
	});

export const usersLink = linkOptions({ to: "/admin/users" });

export const newWorkspaceLink = linkOptions({ to: "/workspaces/new" });
