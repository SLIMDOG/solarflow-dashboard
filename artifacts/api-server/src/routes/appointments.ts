import { Router } from "express";
import { db } from "@workspace/db";
import { appointmentsTable, contactsTable, usersTable, closerAvailabilityTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth, requireRole, AuthRequest } from "../lib/auth.js";
import { logActivity } from "../lib/activity.js";
import { notify } from "../lib/notify.js";
import { sendSms, smsEnabled } from "../lib/sms.js";

const router = Router();

const VALID_SLOTS = [
  "9:00 AM", "10:00 AM", "11:00 AM", "12:00 PM",
  "1:00 PM", "2:00 PM", "3:00 PM", "4:00 PM",
  "5:00 PM", "6:00 PM", "7:00 PM"
];

async function isCloserBlockedAtSlot(closerId: number, date: string, timeSlot: string): Promise<boolean> {
  const blocked = await db.select().from(appointmentsTable)
    .where(and(
      eq(appointmentsTable.assigned_closer_id, closerId),
      eq(appointmentsTable.date, date),
      eq(appointmentsTable.time_slot, timeSlot),
      eq(appointmentsTable.appointment_type, "blocked")
    ));
  return blocked.length > 0;
}

async function getNextCloserRoundRobin(date: string, timeSlot: string, excludeCloserId?: number): Promise<number | null> {
  const allClosers = await db.select().from(usersTable).where(eq(usersTable.role, "closer"));
  if (allClosers.length === 0) return null;

  const dateObj = new Date(date + "T12:00:00");
  const dayOfWeek = dateObj.getDay();

  const availabilities = await db.select().from(closerAvailabilityTable);
  const availMap = new Map(availabilities.map(a => [a.closer_id, a]));

  const existingAppts = await db.select().from(appointmentsTable)
    .where(and(eq(appointmentsTable.date, date), eq(appointmentsTable.time_slot, timeSlot)));
  const bookedCloserIds = new Set(existingAppts.map(a => a.assigned_closer_id).filter(Boolean));

  const eligible = allClosers.filter(closer => {
    if (excludeCloserId && closer.id === excludeCloserId) return false;
    if (bookedCloserIds.has(closer.id)) return false;

    const avail = availMap.get(closer.id);
    if (!avail) return true;

    const daySlots: Record<string, string[]> | null = (avail as any).day_slots || null;
    if (daySlots) {
      const slotsForDay: string[] = daySlots[String(dayOfWeek)] || [];
      if (!slotsForDay.includes(timeSlot)) return false;
    } else {
      const workingDays: number[] = (avail.working_days as number[]) || [1, 2, 3, 4, 5];
      if (!workingDays.includes(dayOfWeek)) return false;
      const availableSlots: string[] = (avail.available_slots as string[]) || VALID_SLOTS;
      if (!availableSlots.includes(timeSlot)) return false;
    }

    return true;
  });

  if (eligible.length === 0) return null;

  const recentAppts = await db.select().from(appointmentsTable).where(eq(appointmentsTable.date, date));
  const closerApptCount = new Map<number, number>();
  for (const appt of recentAppts) {
    if (appt.assigned_closer_id) {
      closerApptCount.set(appt.assigned_closer_id, (closerApptCount.get(appt.assigned_closer_id) || 0) + 1);
    }
  }

  eligible.sort((a, b) => (closerApptCount.get(a.id) || 0) - (closerApptCount.get(b.id) || 0));
  return eligible[0].id;
}

async function formatAppointment(appt: typeof appointmentsTable.$inferSelect) {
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
    contact_id: appt.contact_id,
    assigned_closer_id: appt.assigned_closer_id,
    created_by_setter_id: appt.created_by_setter_id,
    date: appt.date,
    time_slot: appt.time_slot,
    status: appt.status,
    disposition: appt.disposition,
    check_in_status: appt.check_in_status,
    check_in_time: appt.check_in_time?.toISOString() || null,
    notes: appt.notes,
    appointment_type: appt.appointment_type,
    created_at: appt.created_at.toISOString(),
    contact: contact ? {
      id: contact.id, name: contact.name, address: contact.address,
      phone: contact.phone, email: contact.email, homeowner_name: contact.homeowner_name,
      average_bill: contact.average_bill, roof_material: contact.roof_material,
      notes: contact.notes, images: contact.images || [],
      disposition: contact.disposition, latitude: contact.latitude,
      longitude: contact.longitude, created_by: contact.created_by,
      created_at: contact.created_at.toISOString(),
    } : null,
    closer: closer ? {
      id: closer.id, name: closer.name, email: closer.email,
      role: closer.role, team_type: closer.team_type,
      manager_id: closer.manager_id, created_at: closer.created_at.toISOString()
    } : null,
    setter: setter ? {
      id: setter.id, name: setter.name, email: setter.email,
      role: setter.role, team_type: setter.team_type,
      manager_id: setter.manager_id, created_at: setter.created_at.toISOString()
    } : null,
  };
}

router.get("/", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { date_from, date_to, status, closer_id, setter_id } = req.query as Record<string, string>;
    let appts = await db.select().from(appointmentsTable);

    if (date_from) appts = appts.filter(a => a.date >= date_from);
    if (date_to) appts = appts.filter(a => a.date <= date_to);
    if (status) appts = appts.filter(a => a.status === status);
    if (closer_id) appts = appts.filter(a => a.assigned_closer_id === parseInt(closer_id));
    if (setter_id) appts = appts.filter(a => a.created_by_setter_id === parseInt(setter_id));

    if (req.user!.role === "closer") {
      appts = appts.filter(a => a.assigned_closer_id === req.user!.id);
    } else if (req.user!.role === "setter") {
      appts = appts.filter(a => a.created_by_setter_id === req.user!.id);
    }

    const formatted = await Promise.all(appts.map(formatAppointment));
    res.json(formatted);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.post("/", requireAuth, async (req: AuthRequest, res) => {
  const user = req.user!;
  const { contact_id, date, time_slot, notes, self_assign } = req.body;

  if (!contact_id || !date || !time_slot) {
    res.status(400).json({ error: "Bad Request", message: "contact_id, date, time_slot required" });
    return;
  }

  if (!VALID_SLOTS.includes(time_slot)) {
    res.status(400).json({ error: "Bad Request", message: "Invalid time slot" });
    return;
  }

  if (self_assign && user.role !== "closer" && user.role !== "owner" && user.role !== "manager") {
    res.status(403).json({ error: "Forbidden", message: "Only closers, managers, and owners can self-assign appointments" });
    return;
  }

  try {
    let closerId: number | null = null;
    if (self_assign && (user.role === "closer" || user.role === "owner" || user.role === "manager")) {
      closerId = user.id;
    } else {
      closerId = await getNextCloserRoundRobin(date, time_slot);
      if (closerId === null) {
        res.status(409).json({ error: "No Availability", message: "No closers are available at this date and time. Please choose a different slot." });
        return;
      }
    }

    const [appt] = await db.insert(appointmentsTable).values({
      contact_id,
      created_by_setter_id: user.id,
      assigned_closer_id: closerId,
      date,
      time_slot,
      status: "new",
      appointment_type: "appointment",
      notes: notes || null,
    }).returning();

    await logActivity(user.id, "appointment_created", `New appointment scheduled for ${date} at ${time_slot}`, { appointment_id: appt.id });

    if (closerId && closerId !== user.id) {
      const [contact] = contact_id ? await db.select().from(contactsTable).where(eq(contactsTable.id, contact_id)) : [null];
      await notify(
        closerId,
        "appointment_assigned",
        "New Appointment Assigned",
        `You have a new appointment on ${date} at ${time_slot}${contact ? ` — ${contact.name}` : ""}`,
        { appointment_id: appt.id, contact_id }
      );
      const [closer] = await db.select().from(usersTable).where(eq(usersTable.id, closerId));
      console.log(`[SMS] Assignment — closer: "${closer?.name}" (id ${closerId}), phone: ${closer?.phone_number || "none"}, lead: "${contact?.name || "N/A"}", date: ${date} ${time_slot}`);
      if (smsEnabled()) {
        try {
          if (closer?.phone_number) {
            const homeowner = contact?.homeowner_name || contact?.name || "Unknown Homeowner";
            const address = contact?.address || "Address not provided";
            const message = `SolarFlow: New appointment!\nHomeowner: ${homeowner}\nAddress: ${address}\nDate: ${date} at ${time_slot}\nLog in to the app for full details.`;
            console.log(`[SMS] Sending to "${closer.name}" at ${closer.phone_number}`);
            await sendSms(closer.phone_number, message);
          } else {
            console.log(`[SMS] Skipped — closer "${closer?.name}" has no phone number on file`);
          }
        } catch (smsErr) {
          console.error("[SMS] Failed to send appointment notification:", smsErr);
        }
      } else {
        console.log("[SMS] NOT SENT — Twilio not configured (set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER)");
      }
    }

    res.status(201).json(await formatAppointment(appt));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.post("/blocked", requireAuth, requireRole("closer", "team_lead", "manager"), async (req: AuthRequest, res) => {
  const user = req.user!;
  const { dates, time_slots, notes } = req.body;

  if (!dates || !Array.isArray(dates) || dates.length === 0) {
    res.status(400).json({ error: "Bad Request", message: "dates array required" });
    return;
  }
  if (!time_slots || !Array.isArray(time_slots) || time_slots.length === 0) {
    res.status(400).json({ error: "Bad Request", message: "time_slots array required" });
    return;
  }

  const invalidSlots = time_slots.filter(s => !VALID_SLOTS.includes(s));
  if (invalidSlots.length > 0) {
    res.status(400).json({ error: "Bad Request", message: `Invalid time slots: ${invalidSlots.join(", ")}` });
    return;
  }

  try {
    const created = [];
    for (const date of dates) {
      for (const slot of time_slots) {
        const existing = await db.select().from(appointmentsTable).where(and(
          eq(appointmentsTable.assigned_closer_id, user.id),
          eq(appointmentsTable.date, date),
          eq(appointmentsTable.time_slot, slot),
          eq(appointmentsTable.appointment_type, "blocked")
        ));
        if (existing.length > 0) continue;

        const [appt] = await db.insert(appointmentsTable).values({
          contact_id: null,
          created_by_setter_id: null,
          assigned_closer_id: user.id,
          date,
          time_slot: slot,
          status: "confirmed",
          appointment_type: "blocked",
          notes: notes || "Time off",
        }).returning();
        created.push(appt);
      }
    }

    await logActivity(user.id, "time_blocked", `Blocked ${created.length} time slots`, {});
    res.status(201).json({ created: created.length, appointments: created });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.delete("/blocked/:id", requireAuth, requireRole("closer", "team_lead", "manager"), async (req: AuthRequest, res) => {
  const id = parseInt(req.params.id);
  try {
    const [appt] = await db.select().from(appointmentsTable).where(eq(appointmentsTable.id, id));
    if (!appt || (appt as any).appointment_type !== "blocked") {
      res.status(404).json({ error: "Not Found" });
      return;
    }
    if (appt.assigned_closer_id !== req.user!.id && !["manager", "team_lead"].includes(req.user!.role)) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    await db.delete(appointmentsTable).where(eq(appointmentsTable.id, id));
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.get("/:id", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const [appt] = await db.select().from(appointmentsTable).where(eq(appointmentsTable.id, id));
    if (!appt) {
      res.status(404).json({ error: "Not Found" });
      return;
    }
    res.json(await formatAppointment(appt));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.patch("/:id", requireAuth, async (req: AuthRequest, res) => {
  const id = parseInt(req.params.id);
  const { status, disposition, notes, assigned_closer_id } = req.body;
  try {
    const updates: Record<string, unknown> = {};
    if (status) updates.status = status;
    if (disposition !== undefined) updates.disposition = disposition;
    if (notes !== undefined) updates.notes = notes;
    if (assigned_closer_id !== undefined) updates.assigned_closer_id = assigned_closer_id;

    const [appt] = await db.update(appointmentsTable).set(updates).where(eq(appointmentsTable.id, id)).returning();
    if (!appt) {
      res.status(404).json({ error: "Not Found" });
      return;
    }
    await logActivity(req.user!.id, "appointment_updated", `Appointment ${id} updated`, { appointment_id: id });

    if (disposition !== undefined && appt.created_by_setter_id && appt.created_by_setter_id !== req.user!.id) {
      try {
        const [contact] = appt.contact_id
          ? await db.select().from(contactsTable).where(eq(contactsTable.id, appt.contact_id))
          : [null];
        const dispLabel = String(disposition).replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
        await notify(
          appt.created_by_setter_id,
          "disposition_updated",
          "Lead Disposition Updated",
          `Lead${contact ? ` "${contact.name}"` : ""} has been updated: ${dispLabel}`,
          { appointment_id: id, contact_id: appt.contact_id }
        );
      } catch (notifyErr) {
        console.error("[Notify] Failed to notify setter:", notifyErr);
      }
    }

    res.json(await formatAppointment(appt));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.post("/:id/check-in", requireAuth, async (req: AuthRequest, res) => {
  const id = parseInt(req.params.id);
  const { latitude, longitude } = req.body;

  if (latitude === undefined || longitude === undefined) {
    res.status(400).json({ error: "Bad Request", message: "latitude and longitude required" });
    return;
  }

  try {
    const [appt] = await db.select().from(appointmentsTable).where(eq(appointmentsTable.id, id));
    if (!appt) {
      res.status(404).json({ error: "Not Found" });
      return;
    }

    if (!appt.contact_id) {
      res.status(400).json({ error: "Bad Request", message: "Cannot check in to a blocked slot." });
      return;
    }

    const [contact] = await db.select().from(contactsTable).where(eq(contactsTable.id, appt.contact_id));
    if (!contact || !contact.latitude || !contact.longitude) {
      res.status(400).json({ error: "Bad Request", message: "Contact has no location set. Check-in not available." });
      return;
    }

    const R = 6371000;
    const dLat = ((contact.latitude - latitude) * Math.PI) / 180;
    const dLon = ((contact.longitude - longitude) * Math.PI) / 180;
    const a = Math.sin(dLat / 2) ** 2 +
      Math.cos((latitude * Math.PI) / 180) * Math.cos((contact.latitude * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
    const distance = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    const FIFTY_FEET_IN_METERS = 15.24;
    if (distance > FIFTY_FEET_IN_METERS) {
      res.status(400).json({
        error: "Too Far",
        message: `You are ${Math.round(distance)} meters away. Must be within 50 feet (${FIFTY_FEET_IN_METERS}m).`
      });
      return;
    }

    const [updated] = await db.update(appointmentsTable)
      .set({ check_in_status: true, check_in_time: new Date(), status: "confirmed" })
      .where(eq(appointmentsTable.id, id))
      .returning();

    await logActivity(req.user!.id, "check_in", `Checked in to appointment ${id}`, { appointment_id: id });
    res.json(await formatAppointment(updated));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.post("/:id/swap", requireAuth, requireRole("closer", "team_lead", "manager"), async (req: AuthRequest, res) => {
  const id = parseInt(req.params.id);
  const { target_closer_id } = req.body;

  try {
    const [appt] = await db.select().from(appointmentsTable).where(eq(appointmentsTable.id, id));
    if (!appt) {
      res.status(404).json({ error: "Not Found" });
      return;
    }

    const conflict = await db.select().from(appointmentsTable)
      .where(and(
        eq(appointmentsTable.assigned_closer_id, target_closer_id),
        eq(appointmentsTable.date, appt.date),
        eq(appointmentsTable.time_slot, appt.time_slot)
      ));

    if (conflict.length > 0) {
      res.status(409).json({ error: "Conflict", message: "Target closer already has an appointment at this time" });
      return;
    }

    const [updated] = await db.update(appointmentsTable)
      .set({ assigned_closer_id: target_closer_id })
      .where(eq(appointmentsTable.id, id))
      .returning();

    await logActivity(req.user!.id, "appointment_swapped", `Appointment ${id} swapped to closer ${target_closer_id}`, { appointment_id: id });
    res.json(await formatAppointment(updated));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.post("/:id/return-to-pool", requireAuth, requireRole("closer", "team_lead", "manager"), async (req: AuthRequest, res) => {
  const id = parseInt(req.params.id);
  try {
    const [appt] = await db.select().from(appointmentsTable).where(eq(appointmentsTable.id, id));
    if (!appt) {
      res.status(404).json({ error: "Not Found" });
      return;
    }

    const newCloserId = await getNextCloserRoundRobin(appt.date, appt.time_slot, appt.assigned_closer_id || undefined);
    const [updated] = await db.update(appointmentsTable)
      .set({ assigned_closer_id: newCloserId })
      .where(eq(appointmentsTable.id, id))
      .returning();

    await logActivity(req.user!.id, "appointment_returned_to_pool", `Appointment ${id} returned to pool`, { appointment_id: id });
    res.json(await formatAppointment(updated));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

export default router;
