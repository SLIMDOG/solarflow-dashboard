import { Router } from "express";
import { db } from "@workspace/db";
import { appointmentsTable, contactsTable, usersTable } from "@workspace/db";
import { and, gte, lte, eq } from "drizzle-orm";
import { requireAuth, AuthRequest } from "../lib/auth.js";

const router = Router();

function getEventColor(status: string, disposition: string | null): string {
  if (status === "completed" && disposition) {
    switch (disposition) {
      case "sale": return "#4ADE80";
      case "no_sale": return "#F87171";
      case "follow_up": return "#FB923C";
      case "not_home": return "#FCD34D";
    }
  }
  switch (status) {
    case "new": return "#93C5FD";
    case "confirmed": return "#C4B5FD";
    case "completed": return "#86EFAC";
    case "canceled": return "#D1D5DB";
    default: return "#93C5FD";
  }
}

router.get("/", requireAuth, async (req: AuthRequest, res) => {
  const { start, end } = req.query as Record<string, string>;
  if (!start || !end) {
    res.status(400).json({ error: "Bad Request", message: "start and end required" });
    return;
  }

  try {
    let appts = await db.select().from(appointmentsTable);
    appts = appts.filter(a => a.date >= start && a.date <= end);

    if (req.user!.role === "closer") {
      appts = appts.filter(a => a.assigned_closer_id === req.user!.id);
    } else if (req.user!.role === "setter") {
      appts = appts.filter(a => a.created_by_setter_id === req.user!.id);
    }

    const events = await Promise.all(appts.map(async appt => {
      const [contact] = appt.contact_id
        ? await db.select().from(contactsTable).where(eq(contactsTable.id, appt.contact_id))
        : [null];
      const [closer] = appt.assigned_closer_id
        ? await db.select().from(usersTable).where(eq(usersTable.id, appt.assigned_closer_id))
        : [null];
      const [setter] = appt.created_by_setter_id
        ? await db.select().from(usersTable).where(eq(usersTable.id, appt.created_by_setter_id))
        : [null];

      return {
        id: appt.id,
        appointment_id: appt.id,
        title: contact ? `${contact.name} - ${appt.time_slot}` : `Appointment - ${appt.time_slot}`,
        date: appt.date,
        time_slot: appt.time_slot,
        status: appt.status,
        disposition: appt.disposition,
        color: getEventColor(appt.status, appt.disposition),
        contact_id: appt.contact_id,
        contact_name: contact?.name || "Unknown",
        contact: contact ? {
          id: contact.id, name: contact.name, address: contact.address,
          phone: contact.phone, email: contact.email, images: contact.images || [],
        } : null,
        closer_name: closer?.name || null,
        setter_name: setter?.name || null,
      };
    }));

    res.json(events);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

export default router;
