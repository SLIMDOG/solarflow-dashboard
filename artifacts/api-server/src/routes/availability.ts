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

router.get("/", requireAuth, async (req: AuthRequest, res) => {
  const { date } = req.query as Record<string, string>;
  if (!date) {
    res.status(400).json({ error: "Bad Request", message: "date required" });
    return;
  }

  try {
    const dateObj = new Date(date);
    const dayOfWeek = dateObj.getDay();

    const closers = await db.select().from(usersTable).where(eq(usersTable.role, "closer"));
    const availabilities = await db.select().from(closerAvailabilityTable);
    const availMap = new Map(availabilities.map(a => [a.closer_id, a]));

    const existingAppts = await db.select().from(appointmentsTable).where(eq(appointmentsTable.date, date));
    const bookedMap = new Map<string, number>();
    for (const appt of existingAppts) {
      bookedMap.set(appt.time_slot, (bookedMap.get(appt.time_slot) || 0) + 1);
    }

    const slots = ALL_SLOTS.map(slot => {
      let availableCloserCount = 0;
      for (const closer of closers) {
        const avail = availMap.get(closer.id);
        if (!avail) {
          availableCloserCount++;
          continue;
        }
        const workingDays: number[] = (avail.working_days as number[]) || [1, 2, 3, 4, 5];
        const availableSlots: string[] = (avail.available_slots as string[]) || ALL_SLOTS;
        if (workingDays.includes(dayOfWeek) && availableSlots.includes(slot)) {
          const bookedInSlot = bookedMap.get(slot) || 0;
          const closerBooked = existingAppts.some(a => a.assigned_closer_id === closer.id && a.time_slot === slot);
          if (!closerBooked) availableCloserCount++;
        }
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
      const [created] = await db.insert(closerAvailabilityTable).values({
        closer_id: req.user!.id,
        working_days: [1, 2, 3, 4, 5],
        available_slots: ALL_SLOTS,
      }).returning();
      res.json({
        id: created.id,
        closer_id: created.closer_id,
        working_days: created.working_days,
        available_slots: created.available_slots,
        updated_at: created.updated_at.toISOString(),
      });
      return;
    }
    res.json({
      id: avail.id,
      closer_id: avail.closer_id,
      working_days: avail.working_days,
      available_slots: avail.available_slots,
      updated_at: avail.updated_at.toISOString(),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.put("/my", requireAuth, requireRole("closer"), async (req: AuthRequest, res) => {
  const { working_days, available_slots } = req.body;
  try {
    const existing = await db.select().from(closerAvailabilityTable).where(eq(closerAvailabilityTable.closer_id, req.user!.id));
    let avail;
    if (existing.length === 0) {
      [avail] = await db.insert(closerAvailabilityTable).values({
        closer_id: req.user!.id,
        working_days,
        available_slots,
      }).returning();
    } else {
      [avail] = await db.update(closerAvailabilityTable)
        .set({ working_days, available_slots, updated_at: new Date() })
        .where(eq(closerAvailabilityTable.closer_id, req.user!.id))
        .returning();
    }
    res.json({
      id: avail!.id,
      closer_id: avail!.closer_id,
      working_days: avail!.working_days,
      available_slots: avail!.available_slots,
      updated_at: avail!.updated_at.toISOString(),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

export default router;
