import { Router } from "express";
import { randomBytes } from "crypto";
import { db } from "@workspace/db";
import { inviteTokensTable, usersTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { requireAuth, requireRole, AuthRequest } from "../lib/auth.js";

const router = Router();

function formatInvite(inv: typeof inviteTokensTable.$inferSelect, users: typeof usersTable.$inferSelect[]) {
  const manager = users.find(u => u.id === inv.manager_id);
  const teamLead = users.find(u => u.id === inv.team_lead_id);

  const now = new Date();
  let status: "pending" | "accepted" | "expired";
  if (inv.used) status = "accepted";
  else if (inv.expires_at < now) status = "expired";
  else status = "pending";

  return {
    id: inv.id,
    email: inv.email,
    token: inv.token,
    role: inv.role,
    team_type: inv.team_type,
    manager_id: inv.manager_id,
    manager_name: manager?.name || null,
    team_lead_id: inv.team_lead_id,
    team_lead_name: teamLead?.name || null,
    first_name: inv.first_name,
    last_name: inv.last_name,
    expires_at: inv.expires_at.toISOString(),
    used: inv.used,
    status,
    created_at: inv.created_at.toISOString(),
  };
}

router.get("/", requireAuth, requireRole("manager"), async (_req, res) => {
  try {
    const invites = await db.select().from(inviteTokensTable).orderBy(desc(inviteTokensTable.created_at));
    const users = await db.select().from(usersTable);
    res.json(invites.map(inv => formatInvite(inv, users)));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.post("/", requireAuth, requireRole("manager"), async (req: AuthRequest, res) => {
  const { email, first_name, last_name, role, team_type, manager_id, team_lead_id } = req.body;

  if (!email || !role) {
    res.status(400).json({ error: "Bad Request", message: "Email and role are required" });
    return;
  }

  try {
    const [existing] = await db.select().from(usersTable).where(eq(usersTable.email, email));
    if (existing) {
      res.status(409).json({ error: "Conflict", message: "A user with this email already exists" });
      return;
    }

    const [existingPending] = await db.select().from(inviteTokensTable).where(eq(inviteTokensTable.email, email));
    if (existingPending && !existingPending.used && existingPending.expires_at > new Date()) {
      res.status(409).json({ error: "Conflict", message: "An active invite already exists for this email" });
      return;
    }

    const token = randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);

    const [invite] = await db.insert(inviteTokensTable).values({
      email,
      token,
      role,
      team_type: team_type || null,
      manager_id: manager_id ? parseInt(manager_id) : null,
      team_lead_id: team_lead_id ? parseInt(team_lead_id) : null,
      first_name: first_name || null,
      last_name: last_name || null,
      expires_at: expiresAt,
      used: false,
    }).returning();

    const users = await db.select().from(usersTable);
    res.status(201).json(formatInvite(invite, users));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.get("/:token", async (req, res) => {
  const { token } = req.params;
  try {
    const [invite] = await db.select().from(inviteTokensTable).where(eq(inviteTokensTable.token, token));
    if (!invite) {
      res.status(404).json({ error: "Not Found", message: "Invite not found" });
      return;
    }
    if (invite.used) {
      res.status(410).json({ error: "Gone", message: "This invite has already been used" });
      return;
    }
    if (invite.expires_at < new Date()) {
      res.status(410).json({ error: "Gone", message: "This invite has expired" });
      return;
    }
    res.json({
      email: invite.email,
      first_name: invite.first_name,
      last_name: invite.last_name,
      role: invite.role,
      team_type: invite.team_type,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.post("/:id/resend", requireAuth, requireRole("manager"), async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const [invite] = await db.select().from(inviteTokensTable).where(eq(inviteTokensTable.id, id));
    if (!invite) {
      res.status(404).json({ error: "Not Found" });
      return;
    }
    if (invite.used) {
      res.status(400).json({ error: "Bad Request", message: "This invite has already been accepted" });
      return;
    }

    const newToken = randomBytes(32).toString("hex");
    const newExpiry = new Date(Date.now() + 48 * 60 * 60 * 1000);

    const [updated] = await db.update(inviteTokensTable)
      .set({ token: newToken, expires_at: newExpiry })
      .where(eq(inviteTokensTable.id, id))
      .returning();

    const users = await db.select().from(usersTable);
    res.json(formatInvite(updated, users));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.delete("/:id", requireAuth, requireRole("manager"), async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    await db.delete(inviteTokensTable).where(eq(inviteTokensTable.id, id));
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

export default router;
