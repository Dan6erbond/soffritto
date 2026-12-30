import { useSuspenseQuery } from "@tanstack/react-query";
import {
	createFileRoute,
	Link,
	redirect,
	useNavigate,
	useRouter,
} from "@tanstack/react-router";
import { SignOutButton } from "#/components/auth/sign-out-button";
import { errorTexts } from "#/components/error-text";
import { FocusedPage } from "#/components/focused-page";
import { Button, buttonVariants } from "#/components/ui/button";
import { invitePreviewQuery, joinedSlugQuery } from "#/hooks/use-invites";
import { useSave } from "#/hooks/use-save";
import type { ErrorCode } from "#/lib/errors";
import { inviteState } from "#/lib/invites";
import { inviteLink, workspaceLink } from "#/lib/links";
import type { ListedInvite } from "#/lib/schemas/invite";
import { m } from "#/paraglide/messages";
import { api } from "../../../convex/_generated/api";

/** What an invite link opens, also for people without an account. */
export const Route = createFileRoute("/invite/$token")({
	beforeLoad: async ({ context, params }) => {
		if (!context.token) return;
		const slug = await context.queryClient.ensureQueryData(
			joinedSlugQuery(params.token),
		);
		if (slug) throw redirect(workspaceLink({ slug }));
	},
	loader: async ({ context, params }) => {
		const invite = await context.queryClient.ensureQueryData(
			invitePreviewQuery(params.token),
		);
		return {
			crumb: invite
				? m.invite_title({ workspace: invite.workspaceName })
				: m.invite_unusable_title(),
		};
	},
	component: Invite,
});

function Invite() {
	const { token } = Route.useParams();
	const { token: session } = Route.useRouteContext();
	const { data: invite } = useSuspenseQuery(invitePreviewQuery(token));
	if (!invite) return <UnusableInvite code="invite_not_found" />;

	const state = inviteState(invite);
	if (state !== "open") return <UnusableInvite code={`invite_${state}`} />;

	return (
		<FocusedPage
			title={m.invite_title({ workspace: invite.workspaceName })}
			footer={session ? <SignOutButton /> : <SignInHint token={token} />}
		>
			<div className="flex flex-col gap-6">
				<p>{m.invite_text({ username: invite.invitedBy })}</p>
				{session ? <JoinButton token={token} /> : <SignUpLink token={token} />}
			</div>
		</FocusedPage>
	);
}

function UnusableInvite({ code }: { code: ErrorCode }) {
	return (
		<FocusedPage
			title={m.invite_unusable_title()}
			footer={
				<Link to="/" className={buttonVariants({ variant: "outline" })}>
					{m.not_found_home()}
				</Link>
			}
		>
			<p>{errorTexts[code]()}</p>
		</FocusedPage>
	);
}

type TokenProps = Pick<ListedInvite, "token">;

function JoinButton({ token }: TokenProps) {
	const navigate = useNavigate();
	const accept = useSave(api.invites.accept, { saved: m.invite_joined });

	return (
		<Button
			disabled={accept.isPending}
			onClick={async () => {
				const slug = await accept.mutateAsync({ token });
				await navigate(workspaceLink({ slug }));
			}}
		>
			{m.invite_join()}
		</Button>
	);
}

/** Signing up and signing in both lead back to the invite. */
function useReturnSearch({ token }: TokenProps) {
	return { redirect: useRouter().buildLocation(inviteLink({ token })).href };
}

function SignUpLink({ token }: TokenProps) {
	return (
		<Link
			to="/signup"
			search={useReturnSearch({ token })}
			className={buttonVariants()}
		>
			{m.signup_title()}
		</Link>
	);
}

function SignInHint({ token }: TokenProps) {
	return (
		<>
			{m.signup_has_account()}
			<Link
				to="/login"
				search={useReturnSearch({ token })}
				className="underline"
			>
				{m.login_title()}
			</Link>
		</>
	);
}
