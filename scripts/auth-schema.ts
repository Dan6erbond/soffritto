// What `npm run auth:schema` reads the tables of Better Auth and its plugins from.
// Not in convex/betterAuth/, where Convex would deploy it.
import { createAuth } from "../convex/lib/auth";

export const auth = createAuth({} as never);
