import { Plug } from "lucide-react";
import { MappedIcon } from "#/components/choices/mapped-icon";
import { StretchedLink } from "#/components/lists/stretched-link";
import { Badge } from "#/components/ui/badge";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "#/components/ui/empty";
import {
	Item,
	ItemActions,
	ItemContent,
	ItemDescription,
	ItemGroup,
	ItemMedia,
	ItemTitle,
} from "#/components/ui/item";
import { useAiProviders } from "#/hooks/use-ai-providers";
import { useWorkspace } from "#/hooks/use-workspace";
import { aiProviderIcons, aiProviderLabels } from "#/lib/ai/providers";
import { aiProviderLink, behindDrawer } from "#/lib/links";
import type { ListedAiProvider } from "#/lib/schemas/ai-provider";
import { m } from "#/paraglide/messages";

/** The connected providers, one line each. */
export function ProviderList() {
	const workspace = useWorkspace();
	const providers = useAiProviders();

	if (providers.length === 0) {
		return (
			<Empty className="border">
				<EmptyHeader>
					<EmptyMedia variant="icon">
						<Plug />
					</EmptyMedia>
					<EmptyTitle>{m.ai_providers_none()}</EmptyTitle>
					<EmptyDescription>{m.ai_providers_none_hint()}</EmptyDescription>
				</EmptyHeader>
			</Empty>
		);
	}
	return (
		<ItemGroup aria-label={m.ai_providers()}>
			{providers.map((provider) => (
				<Item
					key={provider._id}
					role="listitem"
					variant="outline"
					className="relative hover:bg-muted/50"
				>
					<ItemMedia variant="icon">
						<MappedIcon icons={aiProviderIcons} value={provider.type} />
					</ItemMedia>
					<ItemContent>
						<ItemTitle>
							<StretchedLink
								{...aiProviderLink(workspace, provider)}
								{...behindDrawer}
							>
								{provider.name}
							</StretchedLink>
						</ItemTitle>
						<ItemDescription className="wrap-anywhere">
							{connectionText(provider)}
						</ItemDescription>
					</ItemContent>
					<ItemActions>
						<VerifiedBadge provider={provider} />
					</ItemActions>
				</Item>
			))}
		</ItemGroup>
	);
}

/** Where a provider is, and the end of its key. */
const connectionText = ({ type, baseUrl, keyHint }: ListedAiProvider) =>
	[baseUrl ?? aiProviderLabels[type](), keyHint && `•••• ${keyHint}`]
		.filter(Boolean)
		.join(" · ");

export function VerifiedBadge({ provider }: { provider: ListedAiProvider }) {
	return provider.verifiedAt ? (
		<Badge variant="secondary">{m.ai_provider_verified()}</Badge>
	) : (
		<Badge variant="outline">{m.ai_provider_unverified()}</Badge>
	);
}
