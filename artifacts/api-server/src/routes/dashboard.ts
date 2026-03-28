import { Router } from "express";
import { db } from "@workspace/db";
import { appointmentsTable, usersTable, activityTable } from "@workspace/db";
import { eq, and, gte } from "drizzle-orm";
import { requireAuth, AuthRequest } from "../lib/auth.js";

const router = Router();

function getPeriodStart(period: string): string {
  const now = new Date();
  if (period === "today") {
    return now.toISOString().split("T")[0];
  } else if (period === "week") {
    const d = new Date(now);
    d.setDate(d.getDate() - 7);
    return d.toISOString().split("T")[0];
  } else {
    const d = new Date(now);
    d.setDate(d.getDate() - 30);
    return d.toISOString().split("T")[0];
  }
}

router.get("/stats", requireAuth, async (req: AuthRequest, res) => {
  const period = (req.query.period as string) || "week";
  const startDate = getPeriodStart(period);

  try {
    let appts = await db.select().from(appointmentsTable);
    appts = appts.filter(a => a.date >= startDate);

    if (req.user!.role === "closer") {
      appts = appts.filter(a => a.assigned_closer_id === req.user!.id);
    } else if (req.user!.role === "setter") {
      appts = appts.filter(a => a.created_by_setter_id === req.user!.id);
    }

    const total = appts.length;
    const completed = appts.filter(a => a.status === "completed").length;
    const sales = appts.filter(a => a.disposition === "sale").length;
    const canceled = appts.filter(a => a.status === "canceled").length;
    const newAppts = appts.filter(a => a.status === "new").length;

    const closeRate = completed > 0 ? (sales / completed) * 100 : 0;
    const sitRate = total > 0 ? (completed / total) * 100 : 0;

    res.json({
      total_appointments: total,
      completed_appointments: completed,
      sales,
      close_rate: Math.round(closeRate * 10) / 10,
      sit_rate: Math.round(sitRate * 10) / 10,
      new_appointments: newAppts,
      canceled_appointments: canceled,
      period,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.get("/standings", requireAuth, async (req: AuthRequest, res) => {
  const period = (req.query.period as string) || "week";
  const startDate = getPeriodStart(period);

  try {
    let appts = await db.select().from(appointmentsTable);
    appts = appts.filter(a => a.date >= startDate);

    const closers = await db.select().from(usersTable).where(eq(usersTable.role, "closer"));
    const setters = await db.select().from(usersTable).where(eq(usersTable.role, "setter"));

    const closerStandings = closers.map((closer, idx) => {
      const closerAppts = appts.filter(a => a.assigned_closer_id === closer.id);
      const total = closerAppts.length;
      const completed = closerAppts.filter(a => a.status === "completed").length;
      const sales = closerAppts.filter(a => a.disposition === "sale").length;
      return {
        user_id: closer.id,
        user_name: closer.name,
        role: closer.role,
        total,
        sales,
        close_rate: completed > 0 ? Math.round((sales / completed) * 1000) / 10 : 0,
        sit_rate: total > 0 ? Math.round((completed / total) * 1000) / 10 : 0,
        rank: 0,
      };
    }).sort((a, b) => b.sales - a.sales).map((e, i) => ({ ...e, rank: i + 1 }));

    const SIT_DISPOSITIONS = ["pitched_prop_shown", "pitched_prop_not_shown"];

    const setterStandings = setters.map((setter) => {
      const setterAppts = appts.filter(a => a.created_by_setter_id === setter.id);
      const total = setterAppts.length;
      const completed = setterAppts.filter(a => a.status === "completed").length;
      const sales = setterAppts.filter(a => a.disposition === "sale").length;
      const sits = setterAppts.filter(a => a.disposition && SIT_DISPOSITIONS.includes(a.disposition)).length;
      return {
        user_id: setter.id,
        user_name: setter.name,
        role: setter.role,
        total,
        sits,
        sales,
        close_rate: completed > 0 ? Math.round((sales / completed) * 1000) / 10 : 0,
        sit_rate: total > 0 ? Math.round((sits / total) * 1000) / 10 : 0,
        rank: 0,
      };
    }).sort((a, b) => b.total - a.total).map((e, i) => ({ ...e, rank: i + 1 }));

    res.json({ closers: closerStandings, setters: setterStandings });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.get("/activity", requireAuth, async (req: AuthRequest, res) => {
  const limit = parseInt((req.query.limit as string) || "20");
  try {
    const activities = await db.select().from(activityTable);
    const sorted = activities.sort((a, b) => b.created_at.getTime() - a.created_at.getTime()).slice(0, limit);

    const userIds = [...new Set(sorted.map(a => a.user_id))];
    const users = await db.select().from(usersTable);
    const userMap = new Map(users.map(u => [u.id, u]));

    const items = sorted.map(act => {
      const user = userMap.get(act.user_id);
      return {
        id: act.id,
        type: act.type,
        message: act.message,
        user_name: user?.name || "Unknown",
        user_role: user?.role || "unknown",
        timestamp: act.created_at.toISOString(),
        metadata: act.metadata || null,
      };
    });

    res.json(items);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

export default router;
