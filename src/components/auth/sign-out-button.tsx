import { Button } from "#/components/ui/button";
import { authClient } from "#/lib/auth-client";
import { openLogin } from "#/lib/redirect";
import { m } from "#/paraglide/messages";

export function SignOutButton() {
	return (
		<Button
			variant="outline"
			size="sm"
			onClick={async () => {
				const { error } = await authClient.signOut();
				if (!error) openLogin();
			}}
		>
			{m.sign_out()}
		</Button>
	);
}
