import { db } from "@workspace/db";
import { notificationsTable } from "@workspace/db";

export async function notify(
  userId: number,
  type: string,
  title: string,
  message: string,
  data?: Record<string, unknown>
) {
  try {
    await db.insert(notificationsTable).values({
      user_id: userId,
      type,
      title,
      message,
      data: data || {},
      is_read: false,
    });
  } catch (err) {
    console.error("Failed to create notification:", err);
  }
}
