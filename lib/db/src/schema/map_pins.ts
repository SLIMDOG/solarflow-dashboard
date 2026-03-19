import { pgTable, serial, real, text, integer, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const mapPinStatusEnum = pgEnum("map_pin_status", ["not_home", "come_back", "not_interested", "ignored", "interested", "none"]);

export const mapPinsTable = pgTable("map_pins", {
  id: serial("id").primaryKey(),
  latitude: real("latitude").notNull(),
  longitude: real("longitude").notNull(),
  address: text("address"),
  homeowner_name: text("homeowner_name"),
  property_type: text("property_type"),
  status: mapPinStatusEnum("status").notNull().default("none"),
  notes: text("notes"),
  created_by: integer("created_by").notNull(),
  updated_at: timestamp("updated_at").defaultNow().notNull(),
});

export const insertMapPinSchema = createInsertSchema(mapPinsTable).omit({ id: true, updated_at: true });
export type InsertMapPin = z.infer<typeof insertMapPinSchema>;
export type MapPin = typeof mapPinsTable.$inferSelect;
