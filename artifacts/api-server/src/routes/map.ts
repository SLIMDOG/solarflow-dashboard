import { Router } from "express";
import { db } from "@workspace/db";
import { mapPinsTable } from "@workspace/db";
import { eq, and, gte, lte } from "drizzle-orm";
import { requireAuth, AuthRequest } from "../lib/auth.js";

const router = Router();

function formatPin(p: typeof mapPinsTable.$inferSelect) {
  return {
    id: p.id,
    latitude: p.latitude,
    longitude: p.longitude,
    address: p.address,
    homeowner_name: p.homeowner_name,
    property_type: p.property_type,
    status: p.status,
    notes: p.notes,
    created_by: p.created_by,
    updated_at: p.updated_at.toISOString(),
  };
}

router.get("/pins", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { lat_min, lat_max, lng_min, lng_max } = req.query as Record<string, string>;
    let pins = await db.select().from(mapPinsTable);

    if (lat_min) pins = pins.filter(p => p.latitude >= parseFloat(lat_min));
    if (lat_max) pins = pins.filter(p => p.latitude <= parseFloat(lat_max));
    if (lng_min) pins = pins.filter(p => p.longitude >= parseFloat(lng_min));
    if (lng_max) pins = pins.filter(p => p.longitude <= parseFloat(lng_max));

    res.json(pins.map(formatPin));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.post("/pins", requireAuth, async (req: AuthRequest, res) => {
  const { latitude, longitude, address, homeowner_name, property_type, status, notes } = req.body;
  if (latitude === undefined || longitude === undefined || !status) {
    res.status(400).json({ error: "Bad Request", message: "latitude, longitude, status required" });
    return;
  }

  try {
    const [pin] = await db.insert(mapPinsTable).values({
      latitude,
      longitude,
      address: address || null,
      homeowner_name: homeowner_name || null,
      property_type: property_type || null,
      status,
      notes: notes || null,
      created_by: req.user!.id,
    }).returning();
    res.status(201).json(formatPin(pin));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.patch("/pins/:id", requireAuth, async (req: AuthRequest, res) => {
  const id = parseInt(req.params.id);
  const { status, notes, homeowner_name } = req.body;
  try {
    const updates: Record<string, unknown> = { updated_at: new Date() };
    if (status) updates.status = status;
    if (notes !== undefined) updates.notes = notes;
    if (homeowner_name !== undefined) updates.homeowner_name = homeowner_name;

    const [pin] = await db.update(mapPinsTable).set(updates).where(eq(mapPinsTable.id, id)).returning();
    if (!pin) {
      res.status(404).json({ error: "Not Found" });
      return;
    }
    res.json(formatPin(pin));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.delete("/pins/:id", requireAuth, async (req: AuthRequest, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) {
    res.status(400).json({ error: "Bad Request", message: "Invalid pin id" });
    return;
  }
  try {
    const [pin] = await db.delete(mapPinsTable).where(eq(mapPinsTable.id, id)).returning();
    if (!pin) {
      res.status(404).json({ error: "Not Found" });
      return;
    }
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

export default router;
