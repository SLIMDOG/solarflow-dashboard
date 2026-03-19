import { pgTable, serial, text, integer, real, timestamp, json } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const contactsTable = pgTable("contacts", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  address: text("address").notNull(),
  phone: text("phone"),
  email: text("email"),
  homeowner_name: text("homeowner_name"),
  average_bill: real("average_bill"),
  roof_material: text("roof_material"),
  notes: text("notes"),
  images: json("images").$type<string[]>().default([]),
  disposition: text("disposition"),
  latitude: real("latitude"),
  longitude: real("longitude"),
  created_by: integer("created_by"),
  created_at: timestamp("created_at").defaultNow().notNull(),
});

export const insertContactSchema = createInsertSchema(contactsTable).omit({ id: true, created_at: true });
export type InsertContact = z.infer<typeof insertContactSchema>;
export type Contact = typeof contactsTable.$inferSelect;
