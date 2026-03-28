import { pgTable, serial, integer, text, date, boolean, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const appointmentStatusEnum = pgEnum("appointment_status", ["new", "confirmed", "completed", "canceled"]);
export const dispositionEnum = pgEnum("disposition", [
  "sale", "no_sale", "follow_up", "not_home",
  "cancelled_door", "setter_cancelled", "not_pitched_other",
  "pitched_prop_shown", "pitched_prop_not_shown",
  "homeowner_not_interested", "homeowner_rescheduled", "closer_missed",
]);
export const appointmentTypeEnum = pgEnum("appointment_type", ["appointment", "blocked"]);

export const appointmentsTable = pgTable("appointments", {
  id: serial("id").primaryKey(),
  contact_id: integer("contact_id"),
  assigned_closer_id: integer("assigned_closer_id"),
  created_by_setter_id: integer("created_by_setter_id"),
  date: date("date").notNull(),
  time_slot: text("time_slot").notNull(),
  status: appointmentStatusEnum("status").notNull().default("new"),
  disposition: dispositionEnum("disposition"),
  check_in_status: boolean("check_in_status").notNull().default(false),
  check_in_time: timestamp("check_in_time"),
  notes: text("notes"),
  appointment_type: text("appointment_type").notNull().default("appointment"),
  created_at: timestamp("created_at").defaultNow().notNull(),
});

export const insertAppointmentSchema = createInsertSchema(appointmentsTable).omit({ id: true, created_at: true, check_in_status: true, check_in_time: true });
export type InsertAppointment = z.infer<typeof insertAppointmentSchema>;
export type Appointment = typeof appointmentsTable.$inferSelect;
