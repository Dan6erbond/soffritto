import { createFileRoute } from "@tanstack/react-router";

/** The recipe without a drawer in front of it. */
export const Route = createFileRoute(
	"/_authed/$workspace/recipes/$id/_page/",
)();
