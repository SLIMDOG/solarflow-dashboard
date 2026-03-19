import { db } from "@workspace/db";
import {
  usersTable,
  contactsTable,
  appointmentsTable,
  closerAvailabilityTable,
  mapPinsTable,
  activityTable,
} from "@workspace/db";
import bcrypt from "bcryptjs";

const ALL_SLOTS = [
  "9:00 AM", "10:00 AM", "11:00 AM", "12:00 PM",
  "1:00 PM", "2:00 PM", "3:00 PM", "4:00 PM",
  "5:00 PM", "6:00 PM", "7:00 PM"
];

async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

async function main() {
  console.log("🌱 Seeding database...");

  await db.delete(activityTable);
  await db.delete(mapPinsTable);
  await db.delete(appointmentsTable);
  await db.delete(closerAvailabilityTable);
  await db.delete(contactsTable);
  await db.delete(usersTable);

  console.log("Creating users...");

  const [manager] = await db.insert(usersTable).values({
    name: "Alex Morgan",
    email: "manager@solarflow.com",
    password_hash: await hashPassword("password123"),
    role: "manager",
    team_type: null,
    manager_id: null,
  }).returning();

  const [teamLead] = await db.insert(usersTable).values({
    name: "Jordan Rivers",
    email: "teamlead@solarflow.com",
    password_hash: await hashPassword("password123"),
    role: "team_lead",
    team_type: "closer_team",
    manager_id: manager.id,
  }).returning();

  const closerUsers = await db.insert(usersTable).values([
    {
      name: "Marcus Williams",
      email: "marcus@solarflow.com",
      password_hash: await hashPassword("password123"),
      role: "closer" as const,
      team_type: "closer_team" as const,
      manager_id: teamLead.id,
    },
    {
      name: "Priya Patel",
      email: "priya@solarflow.com",
      password_hash: await hashPassword("password123"),
      role: "closer" as const,
      team_type: "closer_team" as const,
      manager_id: teamLead.id,
    },
    {
      name: "Derek Johnson",
      email: "derek@solarflow.com",
      password_hash: await hashPassword("password123"),
      role: "closer" as const,
      team_type: "closer_team" as const,
      manager_id: teamLead.id,
    },
  ]).returning();

  const setterUsers = await db.insert(usersTable).values([
    {
      name: "Sam Chen",
      email: "setter@solarflow.com",
      password_hash: await hashPassword("password123"),
      role: "setter" as const,
      team_type: "setter_team" as const,
      manager_id: manager.id,
    },
    {
      name: "Maria Garcia",
      email: "maria@solarflow.com",
      password_hash: await hashPassword("password123"),
      role: "setter" as const,
      team_type: "setter_team" as const,
      manager_id: manager.id,
    },
  ]).returning();

  const [closer1, closer2, closer3] = closerUsers;
  const [setter1, setter2] = setterUsers;

  console.log("Setting up availability...");
  await db.insert(closerAvailabilityTable).values([
    {
      closer_id: closer1.id,
      working_days: [1, 2, 3, 4, 5, 6],
      available_slots: ALL_SLOTS,
    },
    {
      closer_id: closer2.id,
      working_days: [1, 2, 3, 4, 5],
      available_slots: ["10:00 AM", "11:00 AM", "12:00 PM", "1:00 PM", "2:00 PM", "3:00 PM", "4:00 PM", "5:00 PM"],
    },
    {
      closer_id: closer3.id,
      working_days: [2, 3, 4, 5, 6],
      available_slots: ["9:00 AM", "10:00 AM", "11:00 AM", "12:00 PM", "1:00 PM", "2:00 PM", "3:00 PM", "4:00 PM"],
    },
  ]);

  console.log("Creating contacts...");
  const contacts = await db.insert(contactsTable).values([
    {
      name: "Robert Thompson",
      address: "1234 Oak Street, Phoenix, AZ 85001",
      phone: "(602) 555-0101",
      email: "rthompson@email.com",
      homeowner_name: "Robert Thompson",
      average_bill: 285,
      roof_material: "Composite Shingle",
      notes: "Homeowner is very interested. Has a large south-facing roof.",
      images: [],
      disposition: "interested",
      latitude: 33.4484,
      longitude: -112.0740,
      created_by: setter1.id,
    },
    {
      name: "Linda Martinez",
      address: "5678 Elm Ave, Scottsdale, AZ 85251",
      phone: "(480) 555-0202",
      email: "lmartinez@email.com",
      homeowner_name: "Linda Martinez",
      average_bill: 320,
      roof_material: "Tile",
      notes: "Recently retired, interested in savings. Good credit.",
      images: [],
      disposition: null,
      latitude: 33.4942,
      longitude: -111.9261,
      created_by: setter1.id,
    },
    {
      name: "James Wilson",
      address: "910 Maple Drive, Tempe, AZ 85281",
      phone: "(480) 555-0303",
      email: "jwilson@email.com",
      homeowner_name: "James Wilson",
      average_bill: 195,
      roof_material: "Metal",
      notes: "Engineer, very technical. Will want to see all the numbers.",
      images: [],
      disposition: null,
      latitude: 33.4255,
      longitude: -111.9400,
      created_by: setter2.id,
    },
    {
      name: "Sarah Johnson",
      address: "2345 Pine Blvd, Mesa, AZ 85201",
      phone: "(480) 555-0404",
      email: "sjohnson@email.com",
      homeowner_name: "Sarah Johnson",
      average_bill: 410,
      roof_material: "Composite Shingle",
      notes: "Large home. Very high electricity bills. Very motivated buyer.",
      images: [],
      disposition: null,
      latitude: 33.4152,
      longitude: -111.8315,
      created_by: setter2.id,
    },
    {
      name: "Michael Chen",
      address: "6789 Cedar Way, Chandler, AZ 85225",
      phone: "(480) 555-0505",
      email: "mchen@email.com",
      homeowner_name: "Michael Chen",
      average_bill: 250,
      roof_material: "Tile",
      notes: "Tech professional, wants smart home integration.",
      images: [],
      disposition: null,
      latitude: 33.3062,
      longitude: -111.8413,
      created_by: setter1.id,
    },
    {
      name: "Emily Davis",
      address: "3456 Birch Lane, Gilbert, AZ 85233",
      phone: "(480) 555-0606",
      email: "edavis@email.com",
      homeowner_name: "Emily Davis",
      average_bill: 175,
      roof_material: "Composite Shingle",
      notes: "Young family. Interested in environmental impact.",
      images: [],
      disposition: null,
      latitude: 33.3528,
      longitude: -111.7890,
      created_by: setter2.id,
    },
  ]).returning();

  const [c1, c2, c3, c4, c5, c6] = contacts;

  console.log("Creating appointments...");
  const today = new Date();
  const todayStr = today.toISOString().split("T")[0];

  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().split("T")[0];

  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = tomorrow.toISOString().split("T")[0];

  const dayAfter = new Date(today);
  dayAfter.setDate(dayAfter.getDate() + 2);
  const dayAfterStr = dayAfter.toISOString().split("T")[0];

  const threeDays = new Date(today);
  threeDays.setDate(threeDays.getDate() + 3);
  const threeDaysStr = threeDays.toISOString().split("T")[0];

  const fiveDaysAgo = new Date(today);
  fiveDaysAgo.setDate(fiveDaysAgo.getDate() - 5);
  const fiveDaysAgoStr = fiveDaysAgo.toISOString().split("T")[0];

  const appointments = await db.insert(appointmentsTable).values([
    {
      contact_id: c1.id,
      assigned_closer_id: closer1.id,
      created_by_setter_id: setter1.id,
      date: todayStr,
      time_slot: "10:00 AM",
      status: "confirmed" as const,
      disposition: null,
      check_in_status: false,
      notes: "Customer confirmed via text",
    },
    {
      contact_id: c2.id,
      assigned_closer_id: closer2.id,
      created_by_setter_id: setter1.id,
      date: todayStr,
      time_slot: "2:00 PM",
      status: "new" as const,
      disposition: null,
      check_in_status: false,
      notes: null,
    },
    {
      contact_id: c3.id,
      assigned_closer_id: closer1.id,
      created_by_setter_id: setter2.id,
      date: tomorrowStr,
      time_slot: "11:00 AM",
      status: "new" as const,
      disposition: null,
      check_in_status: false,
      notes: "Bring technical specs",
    },
    {
      contact_id: c4.id,
      assigned_closer_id: closer3.id,
      created_by_setter_id: setter2.id,
      date: tomorrowStr,
      time_slot: "3:00 PM",
      status: "new" as const,
      disposition: null,
      check_in_status: false,
      notes: null,
    },
    {
      contact_id: c5.id,
      assigned_closer_id: closer2.id,
      created_by_setter_id: setter1.id,
      date: dayAfterStr,
      time_slot: "1:00 PM",
      status: "new" as const,
      disposition: null,
      check_in_status: false,
      notes: null,
    },
    {
      contact_id: c6.id,
      assigned_closer_id: closer1.id,
      created_by_setter_id: setter2.id,
      date: threeDaysStr,
      time_slot: "4:00 PM",
      status: "new" as const,
      disposition: null,
      check_in_status: false,
      notes: null,
    },
    {
      contact_id: c1.id,
      assigned_closer_id: closer1.id,
      created_by_setter_id: setter1.id,
      date: yesterdayStr,
      time_slot: "10:00 AM",
      status: "completed" as const,
      disposition: "sale" as const,
      check_in_status: true,
      check_in_time: new Date(yesterday.setHours(10, 5)),
      notes: "Signed 25kW system",
    },
    {
      contact_id: c2.id,
      assigned_closer_id: closer2.id,
      created_by_setter_id: setter2.id,
      date: yesterdayStr,
      time_slot: "2:00 PM",
      status: "completed" as const,
      disposition: "no_sale" as const,
      check_in_status: true,
      notes: "Customer not ready to buy",
    },
    {
      contact_id: c3.id,
      assigned_closer_id: closer3.id,
      created_by_setter_id: setter1.id,
      date: fiveDaysAgoStr,
      time_slot: "11:00 AM",
      status: "completed" as const,
      disposition: "follow_up" as const,
      check_in_status: true,
      notes: "Needs to talk to spouse",
    },
    {
      contact_id: c4.id,
      assigned_closer_id: closer1.id,
      created_by_setter_id: setter2.id,
      date: fiveDaysAgoStr,
      time_slot: "3:00 PM",
      status: "completed" as const,
      disposition: "sale" as const,
      check_in_status: true,
      notes: "Sold 20kW system with battery",
    },
    {
      contact_id: c5.id,
      assigned_closer_id: closer2.id,
      created_by_setter_id: setter1.id,
      date: fiveDaysAgoStr,
      time_slot: "1:00 PM",
      status: "canceled" as const,
      disposition: null,
      check_in_status: false,
      notes: "Customer canceled day of",
    },
  ]).returning();

  console.log("Creating map pins...");
  await db.insert(mapPinsTable).values([
    {
      latitude: 33.4484,
      longitude: -112.0740,
      address: "1234 Oak Street, Phoenix, AZ",
      homeowner_name: "Robert Thompson",
      property_type: "Single Family",
      status: "interested" as const,
      notes: "Set appointment",
      created_by: setter1.id,
    },
    {
      latitude: 33.4498,
      longitude: -112.0752,
      address: "1236 Oak Street, Phoenix, AZ",
      homeowner_name: null,
      property_type: "Single Family",
      status: "not_home" as const,
      notes: "Try again evening",
      created_by: setter1.id,
    },
    {
      latitude: 33.4470,
      longitude: -112.0730,
      address: "1230 Oak Street, Phoenix, AZ",
      homeowner_name: "Martinez Family",
      property_type: "Single Family",
      status: "come_back" as const,
      notes: "Spouse not home",
      created_by: setter2.id,
    },
    {
      latitude: 33.4460,
      longitude: -112.0760,
      address: "1225 Elm Street, Phoenix, AZ",
      homeowner_name: null,
      property_type: "Single Family",
      status: "not_interested" as const,
      notes: "Already has solar",
      created_by: setter1.id,
    },
  ]);

  console.log("Creating activity log...");
  await db.insert(activityTable).values([
    {
      user_id: setter1.id,
      type: "appointment_created",
      message: "New appointment scheduled for Robert Thompson",
      metadata: { contact: "Robert Thompson", time: "10:00 AM" },
      created_at: new Date(Date.now() - 1000 * 60 * 30),
    },
    {
      user_id: closer1.id,
      type: "check_in",
      message: "Checked in to appointment with Robert Thompson",
      metadata: { contact: "Robert Thompson" },
      created_at: new Date(Date.now() - 1000 * 60 * 60 * 2),
    },
    {
      user_id: closer1.id,
      type: "appointment_updated",
      message: "Sale closed: Robert Thompson - 25kW system",
      metadata: { disposition: "sale", contact: "Robert Thompson" },
      created_at: new Date(Date.now() - 1000 * 60 * 60 * 26),
    },
    {
      user_id: setter2.id,
      type: "contact_created",
      message: "New lead added: Emily Davis",
      metadata: { contact: "Emily Davis" },
      created_at: new Date(Date.now() - 1000 * 60 * 60 * 4),
    },
    {
      user_id: closer1.id,
      type: "appointment_updated",
      message: "Sale closed: Sarah Johnson - 20kW system with battery",
      metadata: { disposition: "sale", contact: "Sarah Johnson" },
      created_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 5),
    },
    {
      user_id: closer3.id,
      type: "appointment_updated",
      message: "Follow-up scheduled: James Wilson",
      metadata: { disposition: "follow_up", contact: "James Wilson" },
      created_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 5 + 1000 * 60 * 30),
    },
  ]);

  console.log("✅ Seeding complete!");
  console.log("\n📋 Login credentials:");
  console.log("  Manager:   manager@solarflow.com / password123");
  console.log("  Team Lead: teamlead@solarflow.com / password123");
  console.log("  Closer 1:  marcus@solarflow.com / password123");
  console.log("  Closer 2:  priya@solarflow.com / password123");
  console.log("  Closer 3:  derek@solarflow.com / password123");
  console.log("  Setter 1:  setter@solarflow.com / password123");
  console.log("  Setter 2:  maria@solarflow.com / password123");

  process.exit(0);
}

main().catch(err => {
  console.error("Seed failed:", err);
  process.exit(1);
});
