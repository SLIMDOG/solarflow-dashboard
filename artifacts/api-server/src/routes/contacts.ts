import { Router } from "express";
import { db } from "@workspace/db";
import { contactsTable, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, AuthRequest } from "../lib/auth.js";
import { logActivity } from "../lib/activity.js";

async function geocodeAddress(address: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=1`;
    const res = await fetch(url, { headers: { "Accept-Language": "en", "User-Agent": "SolarFlow-CRM/1.0" } });
    const data = await res.json();
    if (data && data[0]) {
      return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
    }
  } catch (err) {
    console.error("[Geocode] Failed:", err);
  }
  return null;
}

const router = Router();

function formatContact(
  c: typeof contactsTable.$inferSelect,
  setterName?: string | null
) {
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
    created_by_name: setterName || null,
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
      if (disposition === "new") {
        contacts = contacts.filter(c => c.disposition === null);
      } else {
        contacts = contacts.filter(c => c.disposition === disposition);
      }
    }

    contacts.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    const total = contacts.length;
    const paginated = contacts.slice(offset, offset + limitNum);

    const users = await db.select().from(usersTable);
    const userMap = new Map(users.map(u => [u.id, u.name]));

    res.json({
      contacts: paginated.map(c => formatContact(c, c.created_by ? userMap.get(c.created_by) : null)),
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

    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.user!.id));
    res.status(201).json(formatContact(contact, user?.name || null));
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
    const [user] = contact.created_by
      ? await db.select().from(usersTable).where(eq(usersTable.id, contact.created_by))
      : [null];
    res.json(formatContact(contact, user?.name || null));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.patch("/:id", requireAuth, async (req: AuthRequest, res) => {
  const id = parseInt(req.params.id);
  const updates = req.body;

  if (req.user!.role === "setter" && "disposition" in updates) {
    res.status(403).json({ error: "Forbidden", message: "Setters cannot update lead disposition" });
    return;
  }

  try {
    const [contact] = await db.update(contactsTable)
      .set(updates)
      .where(eq(contactsTable.id, id))
      .returning();
    if (!contact) {
      res.status(404).json({ error: "Not Found" });
      return;
    }
    const [user] = contact.created_by
      ? await db.select().from(usersTable).where(eq(usersTable.id, contact.created_by))
      : [null];
    res.json(formatContact(contact, user?.name || null));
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
    const [rawContact] = await db.select().from(contactsTable).where(eq(contactsTable.id, id));
    if (!rawContact) {
      res.status(404).json({ error: "Not Found" });
      return;
    }
    let contact = rawContact;

    if (!contact.latitude || !contact.longitude) {
      if (contact.address) {
        console.log(`[CheckIn] No coordinates for contact ${id}, geocoding address...`);
        const coords = await geocodeAddress(contact.address);
        if (coords) {
          await db.update(contactsTable).set({ latitude: coords.lat, longitude: coords.lng }).where(eq(contactsTable.id, id));
          contact = { ...contact, latitude: coords.lat, longitude: coords.lng };
          console.log(`[CheckIn] Geocoded: ${coords.lat}, ${coords.lng}`);
        } else {
          res.status(400).json({ error: "No Location", message: "Could not determine coordinates for this address. Please update the lead with a valid address." });
          return;
        }
      } else {
        res.status(400).json({ error: "No Location", message: "This lead has no address or coordinates. Update the lead first." });
        return;
      }
    }

    const R = 6371000;
    const dLat = ((contact.latitude - latitude) * Math.PI) / 180;
    const dLon = ((contact.longitude - longitude) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos((latitude * Math.PI) / 180) *
        Math.cos((contact.latitude * Math.PI) / 180) *
        Math.sin(dLon / 2) ** 2;
    const distance = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    const FIFTY_FEET_IN_METERS = 15.24;
    if (distance > FIFTY_FEET_IN_METERS) {
      res.status(400).json({
        error: "Too Far",
        distance: Math.round(distance),
        message: `You are ${Math.round(distance)}m away. Must be within 50 feet (${FIFTY_FEET_IN_METERS}m).`,
      });
      return;
    }

    await logActivity(req.user!.id, "check_in", `Checked in at lead: ${contact.name}`, { contact_id: id });
    res.json({ success: true, distance: Math.round(distance), message: "Checked in successfully!" });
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
