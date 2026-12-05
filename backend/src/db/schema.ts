// The database tables, described in TypeScript. drizzle-kit turns this into SQL migrations.
import { pgTable, uuid, text, boolean, timestamp, integer, index, unique } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(), // never the real password
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const prompts = pgTable("prompts", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }), // delete user -> delete their prompts
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  originalInput: text("original_input").notNull().default(""),
  content: text("content").notNull(), // the current prompt text
  niche: text("niche").notNull().default(""),
  taskType: text("task_type").notNull().default(""),
  skillLevel: text("skill_level").notNull().default(""),
  category: text("category").notNull().default("Other"),
  tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
  isFavorite: boolean("is_favorite").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, t => [index("prompts_user_idx").on(t.userId, t.updatedAt)]);

export const promptVersions = pgTable("prompt_versions", {
  id: uuid("id").primaryKey().defaultRandom(),
  promptId: uuid("prompt_id").notNull().references(() => prompts.id, { onDelete: "cascade" }),
  versionNumber: integer("version_number").notNull(),
  content: text("content").notNull(),
  changeDescription: text("change_description").notNull().default(""),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, t => [unique("prompt_version_unique").on(t.promptId, t.versionNumber)]);

// userId = null means a built-in template shared with everyone; otherwise it belongs to that user.
export const promptTemplates = pgTable("prompt_templates", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  category: text("category").notNull().default("Other"),
  templateContent: text("template_content").notNull(),
  variables: text("variables").array().notNull().default(sql`'{}'::text[]`),
  isPublic: boolean("is_public").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// One row per real test run (including failures), so history is never invented.
export const promptTests = pgTable("prompt_tests", {
  id: uuid("id").primaryKey().defaultRandom(),
  promptId: uuid("prompt_id").notNull().references(() => prompts.id, { onDelete: "cascade" }),
  promptVersionId: uuid("prompt_version_id").references(() => promptVersions.id, { onDelete: "set null" }),
  modelProvider: text("model_provider").notNull(),
  modelName: text("model_name").notNull(),
  input: text("input").notNull().default(""),
  output: text("output").notNull().default(""), // on failure this holds the error message
  status: text("status").notNull(), // "ok" | "error"
  responseTimeMs: integer("response_time_ms"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, t => [index("prompt_tests_prompt_idx").on(t.promptId, t.createdAt)]);

// Thumbs up/down on a generated prompt. promptId is null when the prompt was never saved.
export const promptFeedback = pgTable("prompt_feedback", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  promptId: uuid("prompt_id").references(() => prompts.id, { onDelete: "set null" }),
  rating: integer("rating").notNull(), // 1 = thumbs up, -1 = thumbs down
  comment: text("comment").notNull().default(""),
  originalInput: text("original_input").notNull().default(""),
  promptText: text("prompt_text").notNull(),
  blueprint: text("blueprint").notNull().default(""),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, t => [index("prompt_feedback_user_idx").on(t.userId, t.createdAt)]);

// One row per successful AI call, so each user can see how much AI they used.
export const aiUsage = pgTable("ai_usage", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  route: text("route").notNull().default(""),
  provider: text("provider").notNull(),
  model: text("model").notNull(),
  inputTokens: integer("input_tokens").notNull().default(0),
  outputTokens: integer("output_tokens").notNull().default(0),
  durationMs: integer("duration_ms").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, t => [index("ai_usage_user_idx").on(t.userId, t.createdAt)]);
