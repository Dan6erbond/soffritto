/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as admin from "../admin.js";
import type * as aiProviders from "../aiProviders.js";
import type * as auth from "../auth.js";
import type * as chatActions from "../chatActions.js";
import type * as chatAnswers from "../chatAnswers.js";
import type * as chatRuns from "../chatRuns.js";
import type * as chats from "../chats.js";
import type * as crons from "../crons.js";
import type * as files from "../files.js";
import type * as foodImports from "../foodImports.js";
import type * as foods from "../foods.js";
import type * as http from "../http.js";
import type * as ingredients from "../ingredients.js";
import type * as instance from "../instance.js";
import type * as invites from "../invites.js";
import type * as jobs from "../jobs.js";
import type * as lib_ai_adapters from "../lib/ai/adapters.js";
import type * as lib_ai_addresses from "../lib/ai/addresses.js";
import type * as lib_ai_agent from "../lib/ai/agent.js";
import type * as lib_ai_connections from "../lib/ai/connections.js";
import type * as lib_ai_context from "../lib/ai/context.js";
import type * as lib_ai_convex_tool from "../lib/ai/convex_tool.js";
import type * as lib_ai_extract from "../lib/ai/extract.js";
import type * as lib_ai_failures from "../lib/ai/failures.js";
import type * as lib_ai_files from "../lib/ai/files.js";
import type * as lib_ai_models from "../lib/ai/models.js";
import type * as lib_ai_openrouter from "../lib/ai/openrouter.js";
import type * as lib_ai_openrouter_sources from "../lib/ai/openrouter_sources.js";
import type * as lib_ai_persistence from "../lib/ai/persistence.js";
import type * as lib_ai_prompts_chat from "../lib/ai/prompts/chat.js";
import type * as lib_ai_prompts_mentions from "../lib/ai/prompts/mentions.js";
import type * as lib_ai_prompts_recipe_import from "../lib/ai/prompts/recipe_import.js";
import type * as lib_ai_prompts_search from "../lib/ai/prompts/search.js";
import type * as lib_ai_prompts_title from "../lib/ai/prompts/title.js";
import type * as lib_ai_prompts_tools from "../lib/ai/prompts/tools.js";
import type * as lib_ai_providers from "../lib/ai/providers.js";
import type * as lib_ai_search from "../lib/ai/search.js";
import type * as lib_ai_stream from "../lib/ai/stream.js";
import type * as lib_ai_tools_ask_user from "../lib/ai/tools/ask_user.js";
import type * as lib_ai_tools_index from "../lib/ai/tools/index.js";
import type * as lib_ai_tools_ingredients from "../lib/ai/tools/ingredients.js";
import type * as lib_ai_tools_recipes from "../lib/ai/tools/recipes.js";
import type * as lib_ai_tools_suggest_reply from "../lib/ai/tools/suggest_reply.js";
import type * as lib_ai_tools_tags from "../lib/ai/tools/tags.js";
import type * as lib_audit from "../lib/audit.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_auth_config from "../lib/auth_config.js";
import type * as lib_chat_questions from "../lib/chat_questions.js";
import type * as lib_chat_runs from "../lib/chat_runs.js";
import type * as lib_chats from "../lib/chats.js";
import type * as lib_context from "../lib/context.js";
import type * as lib_counts from "../lib/counts.js";
import type * as lib_errors from "../lib/errors.js";
import type * as lib_fetch_page from "../lib/fetch_page.js";
import type * as lib_files from "../lib/files.js";
import type * as lib_food_imports from "../lib/food_imports.js";
import type * as lib_food_sources_index from "../lib/food_sources/index.js";
import type * as lib_food_sources_tandoor from "../lib/food_sources/tandoor.js";
import type * as lib_foods from "../lib/foods.js";
import type * as lib_functions from "../lib/functions.js";
import type * as lib_history from "../lib/history.js";
import type * as lib_ingredients from "../lib/ingredients.js";
import type * as lib_instance from "../lib/instance.js";
import type * as lib_invites from "../lib/invites.js";
import type * as lib_jobs from "../lib/jobs.js";
import type * as lib_lists from "../lib/lists.js";
import type * as lib_members from "../lib/members.js";
import type * as lib_mentions from "../lib/mentions.js";
import type * as lib_migrations from "../lib/migrations.js";
import type * as lib_named from "../lib/named.js";
import type * as lib_offers from "../lib/offers.js";
import type * as lib_onboarding from "../lib/onboarding.js";
import type * as lib_recipe_contents from "../lib/recipe_contents.js";
import type * as lib_recipe_drafts from "../lib/recipe_drafts.js";
import type * as lib_recipe_history from "../lib/recipe_history.js";
import type * as lib_recipe_imports from "../lib/recipe_imports.js";
import type * as lib_recipe_lines from "../lib/recipe_lines.js";
import type * as lib_recipe_page_uses from "../lib/recipe_page_uses.js";
import type * as lib_recipe_pages from "../lib/recipe_pages.js";
import type * as lib_recipe_search from "../lib/recipe_search.js";
import type * as lib_recipe_uses from "../lib/recipe_uses.js";
import type * as lib_recipes from "../lib/recipes.js";
import type * as lib_search from "../lib/search.js";
import type * as lib_secrets from "../lib/secrets.js";
import type * as lib_tags from "../lib/tags.js";
import type * as lib_triggers from "../lib/triggers.js";
import type * as lib_undo from "../lib/undo.js";
import type * as lib_users from "../lib/users.js";
import type * as lib_workspace_lists from "../lib/workspace_lists.js";
import type * as lib_workspaces from "../lib/workspaces.js";
import type * as members from "../members.js";
import type * as mentions from "../mentions.js";
import type * as migrations from "../migrations.js";
import type * as recipeImportAnswers from "../recipeImportAnswers.js";
import type * as recipeImports from "../recipeImports.js";
import type * as recipePages from "../recipePages.js";
import type * as recipes from "../recipes.js";
import type * as search from "../search.js";
import type * as tags from "../tags.js";
import type * as users from "../users.js";
import type * as workspaces from "../workspaces.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  admin: typeof admin;
  aiProviders: typeof aiProviders;
  auth: typeof auth;
  chatActions: typeof chatActions;
  chatAnswers: typeof chatAnswers;
  chatRuns: typeof chatRuns;
  chats: typeof chats;
  crons: typeof crons;
  files: typeof files;
  foodImports: typeof foodImports;
  foods: typeof foods;
  http: typeof http;
  ingredients: typeof ingredients;
  instance: typeof instance;
  invites: typeof invites;
  jobs: typeof jobs;
  "lib/ai/adapters": typeof lib_ai_adapters;
  "lib/ai/addresses": typeof lib_ai_addresses;
  "lib/ai/agent": typeof lib_ai_agent;
  "lib/ai/connections": typeof lib_ai_connections;
  "lib/ai/context": typeof lib_ai_context;
  "lib/ai/convex_tool": typeof lib_ai_convex_tool;
  "lib/ai/extract": typeof lib_ai_extract;
  "lib/ai/failures": typeof lib_ai_failures;
  "lib/ai/files": typeof lib_ai_files;
  "lib/ai/models": typeof lib_ai_models;
  "lib/ai/openrouter": typeof lib_ai_openrouter;
  "lib/ai/openrouter_sources": typeof lib_ai_openrouter_sources;
  "lib/ai/persistence": typeof lib_ai_persistence;
  "lib/ai/prompts/chat": typeof lib_ai_prompts_chat;
  "lib/ai/prompts/mentions": typeof lib_ai_prompts_mentions;
  "lib/ai/prompts/recipe_import": typeof lib_ai_prompts_recipe_import;
  "lib/ai/prompts/search": typeof lib_ai_prompts_search;
  "lib/ai/prompts/title": typeof lib_ai_prompts_title;
  "lib/ai/prompts/tools": typeof lib_ai_prompts_tools;
  "lib/ai/providers": typeof lib_ai_providers;
  "lib/ai/search": typeof lib_ai_search;
  "lib/ai/stream": typeof lib_ai_stream;
  "lib/ai/tools/ask_user": typeof lib_ai_tools_ask_user;
  "lib/ai/tools/index": typeof lib_ai_tools_index;
  "lib/ai/tools/ingredients": typeof lib_ai_tools_ingredients;
  "lib/ai/tools/recipes": typeof lib_ai_tools_recipes;
  "lib/ai/tools/suggest_reply": typeof lib_ai_tools_suggest_reply;
  "lib/ai/tools/tags": typeof lib_ai_tools_tags;
  "lib/audit": typeof lib_audit;
  "lib/auth": typeof lib_auth;
  "lib/auth_config": typeof lib_auth_config;
  "lib/chat_questions": typeof lib_chat_questions;
  "lib/chat_runs": typeof lib_chat_runs;
  "lib/chats": typeof lib_chats;
  "lib/context": typeof lib_context;
  "lib/counts": typeof lib_counts;
  "lib/errors": typeof lib_errors;
  "lib/fetch_page": typeof lib_fetch_page;
  "lib/files": typeof lib_files;
  "lib/food_imports": typeof lib_food_imports;
  "lib/food_sources/index": typeof lib_food_sources_index;
  "lib/food_sources/tandoor": typeof lib_food_sources_tandoor;
  "lib/foods": typeof lib_foods;
  "lib/functions": typeof lib_functions;
  "lib/history": typeof lib_history;
  "lib/ingredients": typeof lib_ingredients;
  "lib/instance": typeof lib_instance;
  "lib/invites": typeof lib_invites;
  "lib/jobs": typeof lib_jobs;
  "lib/lists": typeof lib_lists;
  "lib/members": typeof lib_members;
  "lib/mentions": typeof lib_mentions;
  "lib/migrations": typeof lib_migrations;
  "lib/named": typeof lib_named;
  "lib/offers": typeof lib_offers;
  "lib/onboarding": typeof lib_onboarding;
  "lib/recipe_contents": typeof lib_recipe_contents;
  "lib/recipe_drafts": typeof lib_recipe_drafts;
  "lib/recipe_history": typeof lib_recipe_history;
  "lib/recipe_imports": typeof lib_recipe_imports;
  "lib/recipe_lines": typeof lib_recipe_lines;
  "lib/recipe_page_uses": typeof lib_recipe_page_uses;
  "lib/recipe_pages": typeof lib_recipe_pages;
  "lib/recipe_search": typeof lib_recipe_search;
  "lib/recipe_uses": typeof lib_recipe_uses;
  "lib/recipes": typeof lib_recipes;
  "lib/search": typeof lib_search;
  "lib/secrets": typeof lib_secrets;
  "lib/tags": typeof lib_tags;
  "lib/triggers": typeof lib_triggers;
  "lib/undo": typeof lib_undo;
  "lib/users": typeof lib_users;
  "lib/workspace_lists": typeof lib_workspace_lists;
  "lib/workspaces": typeof lib_workspaces;
  members: typeof members;
  mentions: typeof mentions;
  migrations: typeof migrations;
  recipeImportAnswers: typeof recipeImportAnswers;
  recipeImports: typeof recipeImports;
  recipePages: typeof recipePages;
  recipes: typeof recipes;
  search: typeof search;
  tags: typeof tags;
  users: typeof users;
  workspaces: typeof workspaces;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  betterAuth: import("../betterAuth/_generated/component.js").ComponentApi<"betterAuth">;
  history: import("@convex-dev/table-history/_generated/component.js").ComponentApi<"history">;
  workflow: import("@convex-dev/workflow/_generated/component.js").ComponentApi<"workflow">;
  aggregate: import("@convex-dev/aggregate/_generated/component.js").ComponentApi<"aggregate">;
  migrations: import("@convex-dev/migrations/_generated/component.js").ComponentApi<"migrations">;
};
