import { Router } from "express";
import healthRouter from "./health.js";
import authRouter from "./auth.js";
import usersRouter from "./users.js";
import contactsRouter from "./contacts.js";
import appointmentsRouter from "./appointments.js";
import availabilityRouter from "./availability.js";
import calendarRouter from "./calendar.js";
import mapRouter from "./map.js";
import dashboardRouter from "./dashboard.js";
import invitesRouter from "./invites.js";
import notificationsRouter from "./notifications.js";

const router = Router();

router.use(healthRouter);
router.use("/auth", authRouter);
router.use("/users", usersRouter);
router.use("/contacts", contactsRouter);
router.use("/appointments", appointmentsRouter);
router.use("/availability", availabilityRouter);
router.use("/calendar", calendarRouter);
router.use("/map", mapRouter);
router.use("/dashboard", dashboardRouter);
router.use("/invites", invitesRouter);
router.use("/notifications", notificationsRouter);

export default router;
