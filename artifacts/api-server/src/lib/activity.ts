import { db } from "@workspace/db";
import { activityTable } from "@workspace/db";

export async function logActivity(userId: number, type: string, message: string, metadata?: Record<string, unknown>) {
  try {
    await db.insert(activityTable).values({
      user_id: userId,
      type,
      message,
      metadata: metadata || null,
    });
  } catch (err) {
    console.error("Failed to log activity:", err);
  }
}
