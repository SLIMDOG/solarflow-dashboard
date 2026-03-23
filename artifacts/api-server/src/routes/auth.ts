import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable, inviteTokensTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, signToken, comparePassword, hashPassword, AuthRequest } from "../lib/auth.js";

const router = Router();

router.post("/login", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    res.status(400).json({ error: "Bad Request", message: "Email and password required" });
    return;
  }

  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.email, email));
    if (!user) {
      res.status(401).json({ error: "Unauthorized", message: "Invalid credentials" });
      return;
    }

    const valid = await comparePassword(password, user.password_hash);
    if (!valid) {
      res.status(401).json({ error: "Unauthorized", message: "Invalid credentials" });
      return;
    }

    const token = signToken({ userId: user.id, role: user.role });
    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        team_type: user.team_type,
        manager_id: user.manager_id,
        created_at: user.created_at.toISOString(),
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error", message: "Login failed" });
  }
});

router.post("/signup", async (req, res) => {
  const { token, password, phone } = req.body;
  if (!token || !password) {
    res.status(400).json({ error: "Bad Request", message: "Token and password are required" });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: "Bad Request", message: "Password must be at least 8 characters" });
    return;
  }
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

    const [existingUser] = await db.select().from(usersTable).where(eq(usersTable.email, invite.email));
    if (existingUser) {
      res.status(409).json({ error: "Conflict", message: "An account already exists for this email" });
      return;
    }

    const password_hash = await hashPassword(password);
    const firstName = invite.first_name || "";
    const lastName = invite.last_name || "";
    const fullName = [firstName, lastName].filter(Boolean).join(" ") || invite.email.split("@")[0];

    const [user] = await db.insert(usersTable).values({
      name: fullName,
      email: invite.email,
      password_hash,
      role: invite.role,
      team_type: invite.team_type || null,
      manager_id: invite.manager_id || null,
      team_lead_id: invite.team_lead_id || null,
    }).returning();

    await db.update(inviteTokensTable)
      .set({ used: true })
      .where(eq(inviteTokensTable.token, token));

    const jwtToken = signToken({ userId: user.id, role: user.role });
    res.status(201).json({
      token: jwtToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        team_type: user.team_type,
        manager_id: user.manager_id,
        team_lead_id: user.team_lead_id,
        created_at: user.created_at.toISOString(),
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error", message: "Signup failed" });
  }
});

router.get("/me", requireAuth, async (req: AuthRequest, res) => {
  const user = req.user!;
  try {
    const [dbUser] = await db.select().from(usersTable).where(eq(usersTable.id, user.id));
    if (!dbUser) {
      res.status(404).json({ error: "Not Found", message: "User not found" });
      return;
    }
    res.json({
      id: dbUser.id,
      name: dbUser.name,
      email: dbUser.email,
      role: dbUser.role,
      team_type: dbUser.team_type,
      manager_id: dbUser.manager_id,
      created_at: dbUser.created_at.toISOString(),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

export default router;
