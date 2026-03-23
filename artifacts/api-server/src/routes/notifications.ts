import { Router } from "express";
import { db } from "@workspace/db";
import { notificationsTable } from "@workspace/db";
import { eq, desc, and } from "drizzle-orm";
import { requireAuth, AuthRequest } from "../lib/auth.js";

const router = Router();

router.get("/", requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const notifs = await db
      .select()
      .from(notificationsTable)
      .where(eq(notificationsTable.user_id, userId))
      .orderBy(desc(notificationsTable.created_at))
      .limit(50);
    res.json(notifs);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.get("/unread-count", requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const notifs = await db
      .select()
      .from(notificationsTable)
      .where(and(eq(notificationsTable.user_id, userId), eq(notificationsTable.is_read, false)));
    res.json({ count: notifs.length });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.patch("/:id/read", requireAuth, async (req: AuthRequest, res) => {
  const id = parseInt(req.params.id);
  try {
    const [notif] = await db
      .update(notificationsTable)
      .set({ is_read: true })
      .where(and(eq(notificationsTable.id, id), eq(notificationsTable.user_id, req.user!.id)))
      .returning();
    if (!notif) {
      res.status(404).json({ error: "Not Found" });
      return;
    }
    res.json(notif);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.post("/read-all", requireAuth, async (req: AuthRequest, res) => {
  try {
    await db
      .update(notificationsTable)
      .set({ is_read: true })
      .where(and(eq(notificationsTable.user_id, req.user!.id), eq(notificationsTable.is_read, false)));
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

export default router;
