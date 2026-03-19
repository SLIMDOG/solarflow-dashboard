import { pgTable, serial, integer, json, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const closerAvailabilityTable = pgTable("closer_availability", {
  id: serial("id").primaryKey(),
  closer_id: integer("closer_id").notNull().unique(),
  working_days: json("working_days").$type<number[]>().default([1, 2, 3, 4, 5]),
  available_slots: json("available_slots").$type<string[]>().default([
    "9:00 AM", "10:00 AM", "11:00 AM", "12:00 PM",
    "1:00 PM", "2:00 PM", "3:00 PM", "4:00 PM",
    "5:00 PM", "6:00 PM", "7:00 PM"
  ]),
  updated_at: timestamp("updated_at").defaultNow().notNull(),
});

export const insertCloserAvailabilitySchema = createInsertSchema(closerAvailabilityTable).omit({ id: true, updated_at: true });
export type InsertCloserAvailability = z.infer<typeof insertCloserAvailabilitySchema>;
export type CloserAvailability = typeof closerAvailabilityTable.$inferSelect;
