import { convexQuery } from "@convex-dev/react-query";
import { api } from "../../convex/_generated/api";

export const isSetUpQuery = convexQuery(api.instance.isSetUp, {});

/** Whether the signed-in admin is the only one. */
export const isLastAdminQuery = convexQuery(api.admin.isLastAdmin, {});
