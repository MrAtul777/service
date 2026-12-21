import { PrismaClient } from "@prisma/client";
import { randomBytes } from "node:crypto";

const prisma = new PrismaClient();
const token = () => randomBytes(18).toString("base64url");

/** Date `n` days from today at 09:00 local. */
function inDays(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + n);
  d.setHours(9, 0, 0, 0);
  return d;
}

/** Birthday/anniversary whose next occurrence is `n` days from now (year in the past). */
function eventIn(n: number, year: number): Date {
  const d = inDays(n);
  d.setFullYear(year);
  return d;
}

async function main() {
  // Clean slate (cascade removes all children)
  await prisma.household.deleteMany({ where: { name: "The Mehta Household" } });

  const household = await prisma.household.create({ data: { name: "The Mehta Household" } });
  const hid = household.id;

  const city = await prisma.property.create({
    data: {
      householdId: hid,
      name: "City Residence",
      type: "CITY_RESIDENCE",
      address: "14, Altamount Road, Malabar Hill",
      city: "Mumbai",
    },
  });
  const farm = await prisma.property.create({
    data: {
      householdId: hid,
      name: "Weekend Farmhouse",
      type: "FARMHOUSE",
      address: "Survey 112, Karjat-Khopoli Road",
      city: "Karjat",
    },
  });

  const [driver, cook, caretaker] = await Promise.all([
    prisma.staffMember.create({
      data: {
        householdId: hid,
        propertyId: city.id,
        name: "Ramesh Yadav",
        role: "DRIVER",
        phone: "+91 98200 11122",
        offDay: "Sunday",
        salaryNote: "₹38,000/mo + ₹4,000 fuel allowance. Diwali bonus: 1 month. Advance of ₹15,000 pending recovery.",
        accessToken: token(),
      },
    }),
    prisma.staffMember.create({
      data: {
        householdId: hid,
        propertyId: city.id,
        name: "Lakshmi Devi",
        role: "COOK",
        phone: "+91 98330 22233",
        offDay: "Thursday",
        salaryNote: "₹32,000/mo. Annual raise due April (8%). Child's school fees support ₹20,000/yr.",
        accessToken: token(),
      },
    }),
    prisma.staffMember.create({
      data: {
        householdId: hid,
        propertyId: farm.id,
        name: "Bhaskar Patil",
        role: "CARETAKER",
        phone: "+91 98900 33344",
        offDay: "Wednesday",
        salaryNote: "₹28,000/mo + family quarters at farmhouse. Review after monsoon.",
        accessToken: token(),
      },
    }),
  ]);

  await prisma.task.createMany({
    data: [
      {
        householdId: hid, propertyId: city.id, staffId: driver.id,
        title: "Service the Mercedes GLE at authorised workshop",
        category: "VEHICLE", dueDate: inDays(0), recurrence: "YEARLY",
        notes: "Pick up at 10am; carry service booklet from glove box.",
      },
      {
        householdId: hid, propertyId: city.id, staffId: driver.id,
        title: "Airport pickup: Mrs. Mehta, Terminal 2 (AI 131)",
        category: "FAMILY", dueDate: inDays(0),
      },
      {
        householdId: hid, propertyId: city.id, staffId: cook.id,
        title: "Prepare Jain, nut-free dinner for 8 guests",
        category: "KITCHEN", dueDate: inDays(0),
        notes: "No onion/garlic. Guest Mr. Shah is allergic to peanuts.",
      },
      {
        householdId: hid, propertyId: city.id, staffId: cook.id,
        title: "Weekly pantry & grocery check",
        category: "KITCHEN", dueDate: inDays(1), recurrence: "WEEKLY",
      },
      {
        householdId: hid, propertyId: farm.id, staffId: caretaker.id,
        title: "Clean and aerate main house before weekend arrival",
        category: "HOUSEHOLD", dueDate: inDays(2), recurrence: "WEEKLY",
      },
      {
        householdId: hid, propertyId: farm.id, staffId: caretaker.id,
        title: "Check borewell pump & water tank level",
        category: "MAINTENANCE", dueDate: inDays(0), recurrence: "WEEKLY",
      },
      {
        householdId: hid, propertyId: farm.id, staffId: caretaker.id,
        title: "Mango orchard irrigation round",
        category: "GARDEN", dueDate: inDays(1), recurrence: "DAILY",
      },
      {
        householdId: hid, propertyId: city.id,
        title: "Book Diwali gift hampers for 12 business associates",
        category: "GIFTING", dueDate: inDays(5),
      },
    ],
  });

  await prisma.asset.createMany({
    data: [
      {
        householdId: hid, propertyId: city.id, name: "Split ACs (6 units)", category: "APPLIANCE",
        brand: "Daikin", vendorName: "CoolAir Services", vendorPhone: "+91 99870 55501",
        lastServiceDate: inDays(-170), nextServiceDate: inDays(6),
        notes: "Annual contract AMC-2291. Ask for gas top-up check in master bedroom.",
      },
      {
        householdId: hid, propertyId: city.id, name: "Water purifier (RO)", category: "APPLIANCE",
        brand: "Kent", vendorName: "Kent Care Andheri", vendorPhone: "+91 99200 66602",
        lastServiceDate: inDays(-80), nextServiceDate: inDays(12),
      },
      {
        householdId: hid, propertyId: farm.id, name: "Solar water heater + 10kW inverter", category: "PROPERTY_SYSTEM",
        brand: "Luminous", vendorName: "SunGrid Energy", vendorPhone: "+91 98190 77703",
        lastServiceDate: inDays(-300), nextServiceDate: inDays(18),
        notes: "Battery bank water top-up due.",
      },
      {
        householdId: hid, propertyId: farm.id, name: "Swimming pool filtration", category: "PROPERTY_SYSTEM",
        vendorName: "BlueWave Pools", vendorPhone: "+91 98211 88804",
        lastServiceDate: inDays(-25), nextServiceDate: inDays(4),
      },
      {
        householdId: hid, propertyId: city.id, name: "Mercedes GLE 400d", category: "VEHICLE",
        brand: "Mercedes-Benz", vendorName: "Star Hi-Tech Worli", vendorPhone: "+91 22 4000 1200",
        lastServiceDate: inDays(-365), nextServiceDate: inDays(0),
      },
    ],
  });

  await prisma.personNote.createMany({
    data: [
      {
        householdId: hid, name: "Aarav Mehta", relation: "Son", eventType: "BIRTHDAY",
        eventDate: eventIn(8, 2012), allergies: "Peanuts, tree nuts (carries EpiPen)",
        giftingPreferences: "LEGO Technic sets, cricket gear. No chocolates with nuts.",
      },
      {
        householdId: hid, name: "Rajiv & Sunita Shah", relation: "Family friends", eventType: "ANNIVERSARY",
        eventDate: eventIn(3, 1998), allergies: "Mr. Shah: peanuts. Mrs. Shah: shellfish.",
        giftingPreferences: "Single-malt whisky (Mr.), orchids & Kashmiri pashmina (Mrs.). Avoid sweets.",
      },
      {
        householdId: hid, name: "Dr. Kavita Rao", relation: "Family physician", eventType: "BIRTHDAY",
        eventDate: eventIn(21, 1971), allergies: "Lactose intolerant",
        giftingPreferences: "Handloom silk stoles; premium dry-fruit box (no cashews).",
      },
      {
        householdId: hid, name: "Anjali Mehta", relation: "Wife", eventType: "BIRTHDAY",
        eventDate: eventIn(45, 1981), allergies: "Penicillin (medicine)",
        giftingPreferences: "Jasmine & sandalwood perfumes, Kanjeevaram sarees in deep green.",
      },
    ],
  });

  const tokens = await prisma.staffMember.findMany({
    where: { householdId: hid },
    select: { name: true, accessToken: true },
  });
  console.log(`\n✔ Seeded "${household.name}" (id: ${hid})`);
  for (const s of tokens) console.log(`  ${s.name.padEnd(14)} → /s/${s.accessToken}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
