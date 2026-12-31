import { convexQuery } from "@convex-dev/react-query";
import { useQuery } from "@tanstack/react-query";
import { usePaginatedQuery } from "convex-helpers/react/cache";
import { Check, Lightbulb, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { ActionButtons, type RecordAction } from "#/components/action-buttons";
import { RelativeTime } from "#/components/relative-time";
import { RichText } from "#/components/rich-text/rich-text";
import { Stars } from "#/components/stars";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Skeleton } from "#/components/ui/skeleton";
import { UserAvatar } from "#/components/user-avatar";
import { useMe } from "#/hooks/use-me";
import { useSave } from "#/hooks/use-save";
import { useWorkspace } from "#/hooks/use-workspace";
import { formatNumber } from "#/lib/format-number";
import { can } from "#/lib/permissions";
import type { ShownComment } from "#/lib/schemas/comment";
import type { ShownRecipe } from "#/lib/schemas/recipe";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";
import { CommentForm } from "./comment-form";

const PAGE = 10;

type RecipeId = ShownRecipe["_id"];

/** What people wrote about a recipe, and a field to write more. */
export function Comments({ recipeId }: { recipeId: RecipeId }) {
	const { _id: workspaceId } = useWorkspace();
	const { data: rating } = useQuery(
		convexQuery(api.comments.rating, { workspaceId, recipeId }),
	);
	const create = useSave(api.comments.create, { saved: m.comment_added });

	return (
		<section className="@container flex max-w-3xl flex-col gap-6">
			<div className="flex flex-wrap items-center gap-3">
				<h2 className="text-xl font-semibold tracking-tight">{m.comments()}</h2>
				{rating?.average !== undefined && (
					<span className="flex items-center gap-1.5 text-sm text-muted-foreground">
						<Stars value={rating.average} />
						{formatNumber(rating.average)} ·{" "}
						{m.comment_ratings({ count: rating.count })}
					</span>
				)}
			</div>
			<CommentForm
				onSave={({ isIdea, ...values }) =>
					create.mutateAsync({
						workspaceId,
						recipeId,
						...values,
						idea: isIdea ? "open" : undefined,
					})
				}
			/>
			<CommentList recipeId={recipeId} />
		</section>
	);
}

/** One page after another: the comments, or the answers to one of them. */
function CommentList({
	recipeId,
	parentId,
}: {
	recipeId: RecipeId;
	parentId?: ShownComment["_id"];
}) {
	const { _id: workspaceId } = useWorkspace();
	const { results, status, loadMore } = usePaginatedQuery(
		api.comments.list,
		{ workspaceId, recipeId, parentId },
		{ initialNumItems: PAGE },
	);

	if (status === "LoadingFirstPage") return <Skeleton className="h-16" />;
	return (
		<div className="flex flex-col gap-5">
			<ul className="flex flex-col gap-5">
				{results.map((comment) => (
					<li key={comment._id}>
						<Comment recipeId={recipeId} comment={comment} />
					</li>
				))}
			</ul>
			{status !== "Exhausted" && (
				<Button
					variant="ghost"
					className="self-start"
					disabled={status === "LoadingMore"}
					onClick={() => loadMore(PAGE)}
				>
					{parentId ? m.comment_more_answers() : m.comment_more()}
				</Button>
			)}
		</div>
	);
}

function Comment({
	recipeId,
	comment,
}: {
	recipeId: RecipeId;
	comment: ShownComment;
}) {
	const { _id: id, author, answerCount, text, stars, idea } = comment;
	const { _id: workspaceId, role } = useWorkspace();
	const me = useMe();
	const [isEditing, setEditing] = useState(false);
	const [isAnswering, setAnswering] = useState(false);
	const [isOpen, setOpen] = useState(false);
	const create = useSave(api.comments.create, { saved: m.comment_added });
	const update = useSave(api.comments.update, { saved: m.comment_changed });
	const setIdea = useSave(api.comments.setIdea, { saved: m.comment_changed });
	const remove = useSave(api.comments.remove, { saved: m.comment_deleted });
	const target = { workspaceId, recipeId, id };
	const isOwn = author.by.id === me?.id;
	const isAnswer = comment.parentId !== undefined;

	const actions: RecordAction[] = [];
	if (idea) {
		const isDone = idea === "done";
		actions.push({
			label: isDone ? m.comment_idea_reopen() : m.comment_idea_finish(),
			icon: isDone ? Lightbulb : Check,
			run: () => setIdea.mutate({ ...target, idea: isDone ? "open" : "done" }),
		});
	}
	if (isOwn) {
		actions.push({
			label: m.edit(),
			icon: Pencil,
			run: () => setEditing(true),
		});
	}
	if (isOwn || can(role, "comments.moderate")) {
		actions.push({
			label: m.comment_delete(),
			icon: Trash2,
			run: () => remove.mutate(target),
			confirm: {
				title: m.comment_delete_title(),
				description: m.comment_delete_description(),
			},
		});
	}

	return (
		<article className="flex gap-3">
			<UserAvatar username={author.by.username} size="sm" />
			<div className="flex min-w-0 flex-1 flex-col gap-1.5">
				<header className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
					<span className="font-medium">{author.by.username}</span>
					<span className="text-xs text-muted-foreground">
						<RelativeTime moment={author.at} />
						{comment.isEdited && ` · ${m.comment_edited()}`}
					</span>
					{stars !== undefined && <Stars value={stars} />}
					{idea && (
						<Badge variant={idea === "open" ? "secondary" : "outline"}>
							{idea === "open" ? m.comment_idea() : m.comment_idea_done()}
						</Badge>
					)}
				</header>
				{isEditing ? (
					<CommentForm
						comment={comment}
						isAnswer={isAnswer}
						onCancel={() => setEditing(false)}
						onSave={async (values) => {
							await update.mutateAsync({
								...target,
								text: values.text ?? null,
								...(!isAnswer && { stars: values.stars ?? null }),
							});
							setEditing(false);
						}}
					/>
				) : (
					<RichText text={text} />
				)}
				<div className="flex flex-wrap items-center gap-1">
					{!isAnswer && (
						<Button
							variant="ghost"
							size="sm"
							onClick={() => setAnswering(true)}
						>
							{m.comment_answer()}
						</Button>
					)}
					<ActionButtons actions={actions} variant="ghost" size="sm" />
				</div>
				{answerCount > 0 && (
					<Button
						variant="link"
						size="sm"
						className="self-start"
						aria-expanded={isOpen}
						onClick={() => setOpen(!isOpen)}
					>
						{isOpen
							? m.comment_hide_answers()
							: m.comment_show_answers({ count: answerCount })}
					</Button>
				)}
				{isOpen && answerCount > 0 && (
					<CommentList recipeId={recipeId} parentId={id} />
				)}
				{isAnswering && (
					<CommentForm
						isAnswer
						onCancel={() => setAnswering(false)}
						onSave={async ({ text }) => {
							await create.mutateAsync({
								workspaceId,
								recipeId,
								parentId: id,
								text,
							});
							setAnswering(false);
							setOpen(true);
						}}
					/>
				)}
			</div>
		</article>
	);
}
