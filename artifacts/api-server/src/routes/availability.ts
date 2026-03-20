import { Router } from "express";
import { db } from "@workspace/db";
import { closerAvailabilityTable, appointmentsTable, usersTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth, requireRole, AuthRequest } from "../lib/auth.js";

const router = Router();

const ALL_SLOTS = [
  "9:00 AM", "10:00 AM", "11:00 AM", "12:00 PM",
  "1:00 PM", "2:00 PM", "3:00 PM", "4:00 PM",
  "5:00 PM", "6:00 PM", "7:00 PM"
];

function defaultDaySlots(): Record<string, string[]> {
  return { "1": ALL_SLOTS, "2": ALL_SLOTS, "3": ALL_SLOTS, "4": ALL_SLOTS, "5": ALL_SLOTS };
}

function formatAvailRecord(avail: typeof closerAvailabilityTable.$inferSelect) {
  const daySlots = (avail as any).day_slots || null;
  return {
    id: avail.id,
    closer_id: avail.closer_id,
    day_slots: daySlots || defaultDaySlots(),
    working_days: avail.working_days,
    available_slots: avail.available_slots,
    updated_at: avail.updated_at.toISOString(),
  };
}

router.get("/", requireAuth, async (req: AuthRequest, res) => {
  const { date } = req.query as Record<string, string>;
  if (!date) {
    res.status(400).json({ error: "Bad Request", message: "date required" });
    return;
  }

  try {
    const dateObj = new Date(date + "T12:00:00");
    const dayOfWeek = dateObj.getDay();

    const closers = await db.select().from(usersTable).where(eq(usersTable.role, "closer"));
    const availabilities = await db.select().from(closerAvailabilityTable);
    const availMap = new Map(availabilities.map(a => [a.closer_id, a]));

    const existingAppts = await db.select().from(appointmentsTable).where(eq(appointmentsTable.date, date));

    const slots = ALL_SLOTS.map(slot => {
      let availableCloserCount = 0;
      for (const closer of closers) {
        const avail = availMap.get(closer.id);

        const daySlots: Record<string, string[]> | null = avail ? ((avail as any).day_slots || null) : null;
        let isAvailableThisSlot: boolean;

        if (daySlots) {
          const slotsForDay: string[] = daySlots[String(dayOfWeek)] || [];
          isAvailableThisSlot = slotsForDay.includes(slot);
        } else if (avail) {
          const workingDays: number[] = (avail.working_days as number[]) || [1, 2, 3, 4, 5];
          const availableSlots: string[] = (avail.available_slots as string[]) || ALL_SLOTS;
          isAvailableThisSlot = workingDays.includes(dayOfWeek) && availableSlots.includes(slot);
        } else {
          isAvailableThisSlot = true;
        }

        if (!isAvailableThisSlot) continue;

        const closerBooked = existingAppts.some(a => a.assigned_closer_id === closer.id && a.time_slot === slot);
        if (!closerBooked) availableCloserCount++;
      }
      return {
        time_slot: slot,
        available: availableCloserCount > 0,
        closer_count: availableCloserCount,
      };
    });

    res.json({ date, slots });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.get("/my", requireAuth, requireRole("closer"), async (req: AuthRequest, res) => {
  try {
    const [avail] = await db.select().from(closerAvailabilityTable).where(eq(closerAvailabilityTable.closer_id, req.user!.id));
    if (!avail) {
      const daySlots = defaultDaySlots();
      const [created] = await db.insert(closerAvailabilityTable).values({
        closer_id: req.user!.id,
        working_days: [1, 2, 3, 4, 5],
        available_slots: ALL_SLOTS,
        day_slots: daySlots,
      } as any).returning();
      res.json(formatAvailRecord(created));
      return;
    }
    res.json(formatAvailRecord(avail));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.put("/my", requireAuth, requireRole("closer"), async (req: AuthRequest, res) => {
  const { day_slots, working_days, available_slots } = req.body;
  try {
    const existing = await db.select().from(closerAvailabilityTable).where(eq(closerAvailabilityTable.closer_id, req.user!.id));
    let avail;
    const updateData: Record<string, unknown> = { updated_at: new Date() };
    if (day_slots !== undefined) updateData.day_slots = day_slots;
    if (working_days !== undefined) updateData.working_days = working_days;
    if (available_slots !== undefined) updateData.available_slots = available_slots;

    if (existing.length === 0) {
      [avail] = await db.insert(closerAvailabilityTable).values({
        closer_id: req.user!.id,
        working_days: working_days || [1, 2, 3, 4, 5],
        available_slots: available_slots || ALL_SLOTS,
        day_slots: day_slots || defaultDaySlots(),
      } as any).returning();
    } else {
      [avail] = await db.update(closerAvailabilityTable)
        .set(updateData as any)
        .where(eq(closerAvailabilityTable.closer_id, req.user!.id))
        .returning();
    }
    res.json(formatAvailRecord(avail!));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

export default router;
