import { linkOptions } from "@tanstack/react-router";
import type { AiProviderType, ListedAiProvider } from "./schemas/ai-provider";
import type { ListedChat } from "./schemas/chat";
import type { ListedFood } from "./schemas/food-data";
import type { ShownIngredient } from "./schemas/ingredient";
import type { ListedInvite } from "./schemas/invite";
import type { OnboardingStep } from "./schemas/onboarding";
import type { MemberWorkspace } from "./schemas/workspace";

/** Where our records live, for `<Link>`, `navigate` and `redirect`. */
export const workspaceLink = ({ slug }: Pick<MemberWorkspace, "slug">) =>
	linkOptions({ to: "/$workspace", params: { workspace: slug } });

/** Without a step, it opens the first one. */
export const onboardingLink = (
	{ slug }: Pick<MemberWorkspace, "slug">,
	step?: OnboardingStep,
) =>
	step
		? linkOptions({
				to: "/$workspace/welcome/$step",
				params: { workspace: slug, step },
			})
		: linkOptions({ to: "/$workspace/welcome", params: { workspace: slug } });

export const workspaceSettingsLink = ({
	slug,
}: Pick<MemberWorkspace, "slug">) =>
	linkOptions({ to: "/$workspace/settings", params: { workspace: slug } });

export const membersLink = ({ slug }: Pick<MemberWorkspace, "slug">) =>
	linkOptions({
		to: "/$workspace/settings/members",
		params: { workspace: slug },
	});

export const categoriesLink = ({ slug }: Pick<MemberWorkspace, "slug">) =>
	linkOptions({
		to: "/$workspace/settings/categories",
		params: { workspace: slug },
	});

/** Without a chat, it opens a new one. */
export const chatLink = (
	{ slug }: Pick<MemberWorkspace, "slug">,
	chat?: Pick<ListedChat, "_id">,
) =>
	chat
		? linkOptions({
				to: "/$workspace/chat/$id",
				params: { workspace: slug, id: chat._id },
			})
		: linkOptions({ to: "/$workspace/chat", params: { workspace: slug } });

export const aiLink = ({ slug }: Pick<MemberWorkspace, "slug">) =>
	linkOptions({ to: "/$workspace/settings/ai", params: { workspace: slug } });

/** Without a type, it asks for one first. */
export const newAiProviderLink = (
	{ slug }: Pick<MemberWorkspace, "slug">,
	type?: AiProviderType,
) =>
	linkOptions({
		to: "/$workspace/settings/ai/add",
		params: { workspace: slug },
		search: { type },
	});

export const aiProviderLink = (
	{ slug }: Pick<MemberWorkspace, "slug">,
	{ _id }: Pick<ListedAiProvider, "_id">,
) =>
	linkOptions({
		to: "/$workspace/settings/ai/$id",
		params: { workspace: slug, id: _id },
	});

export const newInviteLink = ({ slug }: Pick<MemberWorkspace, "slug">) =>
	linkOptions({
		to: "/$workspace/settings/members/invite",
		params: { workspace: slug },
	});

export const inviteLink = ({ token }: Pick<ListedInvite, "token">) =>
	linkOptions({ to: "/invite/$token", params: { token } });

export const adminLink = linkOptions({ to: "/admin" });

export const adminFoodsLink = linkOptions({ to: "/admin/foods" });

export const adminFoodLink = ({ _id }: Pick<ListedFood, "_id">) =>
	linkOptions({
		to: "/admin/foods/$foodId",
		params: { foodId: _id },
	});

export const usersLink = linkOptions({ to: "/admin/users" });

export const newWorkspaceLink = linkOptions({ to: "/workspaces/new" });

/**
 * For links between a page and its drawers. The page behind keeps its filters, which are
 * in the address, and its place.
 */
export const behindDrawer = { search: true, resetScroll: false } as const;

export const ingredientsLink = ({ slug }: Pick<MemberWorkspace, "slug">) =>
	linkOptions({ to: "/$workspace/ingredients", params: { workspace: slug } });

export const newIngredientLink = ({ slug }: Pick<MemberWorkspace, "slug">) =>
	linkOptions({
		to: "/$workspace/ingredients/create",
		params: { workspace: slug },
	});

export const ingredientLink = (
	{ slug }: Pick<MemberWorkspace, "slug">,
	{ _id }: Pick<ShownIngredient, "_id">,
) =>
	linkOptions({
		to: "/$workspace/ingredients/$id",
		params: { workspace: slug, id: _id },
	});

export const editIngredientLink = (
	{ slug }: Pick<MemberWorkspace, "slug">,
	{ _id }: Pick<ShownIngredient, "_id">,
) =>
	linkOptions({
		to: "/$workspace/ingredients/$id/edit",
		params: { workspace: slug, id: _id },
	});
