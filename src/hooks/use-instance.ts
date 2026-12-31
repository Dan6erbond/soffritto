import { convexQuery } from "@convex-dev/react-query";
import { api } from "#convex/api";

export const isSetUpQuery = convexQuery(api.instance.isSetUp, {});
