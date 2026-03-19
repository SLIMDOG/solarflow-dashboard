import { Router } from "express";
import { db } from "@workspace/db";
import { contactsTable } from "@workspace/db";
import { eq, like, and, sql } from "drizzle-orm";
import { requireAuth, AuthRequest } from "../lib/auth.js";
import { logActivity } from "../lib/activity.js";

const router = Router();

function formatContact(c: typeof contactsTable.$inferSelect) {
  return {
    id: c.id,
    name: c.name,
    address: c.address,
    phone: c.phone,
    email: c.email,
    homeowner_name: c.homeowner_name,
    average_bill: c.average_bill,
    roof_material: c.roof_material,
    notes: c.notes,
    images: c.images || [],
    disposition: c.disposition,
    latitude: c.latitude,
    longitude: c.longitude,
    created_by: c.created_by,
    created_at: c.created_at.toISOString(),
  };
}

router.get("/", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { search, disposition, page = "1", limit = "20" } = req.query as Record<string, string>;
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const offset = (pageNum - 1) * limitNum;

    let contacts = await db.select().from(contactsTable);

    if (search) {
      contacts = contacts.filter(c =>
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.address.toLowerCase().includes(search.toLowerCase()) ||
        c.phone?.includes(search) ||
        c.email?.toLowerCase().includes(search.toLowerCase())
      );
    }
    if (disposition) {
      contacts = contacts.filter(c => c.disposition === disposition);
    }

    const total = contacts.length;
    const paginated = contacts.slice(offset, offset + limitNum);

    res.json({
      contacts: paginated.map(formatContact),
      total,
      page: pageNum,
      limit: limitNum,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.post("/", requireAuth, async (req: AuthRequest, res) => {
  const { name, address, phone, email, homeowner_name, average_bill, roof_material, notes, images, disposition, latitude, longitude } = req.body;
  if (!name || !address) {
    res.status(400).json({ error: "Bad Request", message: "Name and address required" });
    return;
  }
  try {
    const [contact] = await db.insert(contactsTable).values({
      name, address,
      phone: phone || null,
      email: email || null,
      homeowner_name: homeowner_name || null,
      average_bill: average_bill || null,
      roof_material: roof_material || null,
      notes: notes || null,
      images: images || [],
      disposition: disposition || null,
      latitude: latitude || null,
      longitude: longitude || null,
      created_by: req.user!.id,
    }).returning();
    await logActivity(req.user!.id, "contact_created", `Created contact: ${name}`, { contact_id: contact.id });
    res.status(201).json(formatContact(contact));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.get("/:id", requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const [contact] = await db.select().from(contactsTable).where(eq(contactsTable.id, id));
    if (!contact) {
      res.status(404).json({ error: "Not Found" });
      return;
    }
    res.json(formatContact(contact));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.patch("/:id", requireAuth, async (req: AuthRequest, res) => {
  const id = parseInt(req.params.id);
  const updates = req.body;
  try {
    const [contact] = await db.update(contactsTable)
      .set(updates)
      .where(eq(contactsTable.id, id))
      .returning();
    if (!contact) {
      res.status(404).json({ error: "Not Found" });
      return;
    }
    res.json(formatContact(contact));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.delete("/:id", requireAuth, async (req: AuthRequest, res) => {
  const id = parseInt(req.params.id);
  try {
    await db.delete(contactsTable).where(eq(contactsTable.id, id));
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

export default router;
