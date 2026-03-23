import { pgTable, serial, text, integer, timestamp, boolean } from "drizzle-orm/pg-core";
import { roleEnum, teamTypeEnum } from "./users";

export const inviteTokensTable = pgTable("invite_tokens", {
  id: serial("id").primaryKey(),
  email: text("email").notNull(),
  token: text("token").notNull().unique(),
  role: roleEnum("role").notNull(),
  team_type: teamTypeEnum("team_type"),
  manager_id: integer("manager_id"),
  team_lead_id: integer("team_lead_id"),
  first_name: text("first_name"),
  last_name: text("last_name"),
  expires_at: timestamp("expires_at").notNull(),
  used: boolean("used").default(false).notNull(),
  created_at: timestamp("created_at").defaultNow().notNull(),
});

export type InviteToken = typeof inviteTokensTable.$inferSelect;
