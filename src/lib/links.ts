import { linkOptions } from "@tanstack/react-router";
import type { MemberWorkspace } from "./schemas/workspace";

/** Where our records live, for `<Link>`, `navigate` and `redirect`. */
export const workspaceLink = ({ slug }: Pick<MemberWorkspace, "slug">) =>
	linkOptions({ to: "/$workspace", params: { workspace: slug } });

export const workspaceSettingsLink = ({
	slug,
}: Pick<MemberWorkspace, "slug">) =>
	linkOptions({ to: "/$workspace/settings", params: { workspace: slug } });

export const newWorkspaceLink = linkOptions({ to: "/workspaces/new" });
