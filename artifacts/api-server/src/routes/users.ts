import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, requireRole, hashPassword, AuthRequest } from "../lib/auth.js";

const router = Router();

function formatUser(u: typeof usersTable.$inferSelect) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    team_type: u.team_type,
    manager_id: u.manager_id,
    team_lead_id: u.team_lead_id,
    phone_number: u.phone_number || null,
    created_at: u.created_at.toISOString(),
  };
}

router.get("/", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { role, team_type } = req.query as Record<string, string>;
    let users = await db.select().from(usersTable);

    if (role) users = users.filter(u => u.role === role);
    if (team_type) users = users.filter(u => u.team_type === team_type);

    res.json(users.map(formatUser));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.post("/", requireAuth, requireRole("manager"), async (req: AuthRequest, res) => {
  const { name, email, password, role, team_type, manager_id } = req.body;
  if (!name || !email || !password || !role) {
    res.status(400).json({ error: "Bad Request", message: "Missing required fields" });
    return;
  }
  try {
    const password_hash = await hashPassword(password);
    const [user] = await db.insert(usersTable).values({
      name, email, password_hash,
      role,
      team_type: team_type || null,
      manager_id: manager_id || null,
    }).returning();
    res.status(201).json(formatUser(user));
  } catch (err: unknown) {
    if ((err as { code?: string }).code === "23505") {
      res.status(409).json({ error: "Conflict", message: "Email already exists" });
    } else {
      console.error(err);
      res.status(500).json({ error: "Internal Server Error" });
    }
  }
});

router.get("/:id", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, id));
    if (!user) {
      res.status(404).json({ error: "Not Found" });
      return;
    }
    res.json(formatUser(user));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.patch("/:id", requireAuth, requireRole("manager"), async (req: AuthRequest, res) => {
  const id = parseInt(req.params.id);
  const { name, email, role, team_type, manager_id, team_lead_id, phone_number } = req.body;
  try {
    const [user] = await db.update(usersTable)
      .set({
        ...(name && { name }),
        ...(email && { email }),
        ...(role && { role }),
        ...(team_type !== undefined && { team_type }),
        ...(manager_id !== undefined && { manager_id: manager_id || null }),
        ...(team_lead_id !== undefined && { team_lead_id: team_lead_id || null }),
        ...(phone_number !== undefined && { phone_number: phone_number || null }),
      })
      .where(eq(usersTable.id, id))
      .returning();
    if (!user) {
      res.status(404).json({ error: "Not Found" });
      return;
    }
    res.json(formatUser(user));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

export default router;
