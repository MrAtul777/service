import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { extractStructured } from "@/lib/llm";
import { parseDate } from "@/lib/extraction";

export const runtime = "nodejs";

const BodySchema = z.object({
  householdId: z.string().min(1),
  rawText: z.string().trim().min(3).max(20000),
});

export async function POST(req: Request) {
  const body = BodySchema.safeParse(await req.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json({ error: "Expected { householdId, rawText }" }, { status: 400 });
  }
  const { householdId, rawText } = body.data;

  const household = await prisma.household.findUnique({ where: { id: householdId }, select: { id: true } });
  if (!household) return NextResponse.json({ error: "Household not found" }, { status: 404 });

  let extracted;
  try {
    extracted = await extractStructured(rawText);
  } catch (e) {
    console.error("[onboarding/parse] extraction failed", e);
    return NextResponse.json({ error: "Could not parse the text. Please try again." }, { status: 502 });
  }
  const { data, engine } = extracted;

  try {
    // Everything is written atomically: if any insert fails, nothing is saved.
    const counts = await prisma.$transaction(async (tx) => {
      // 1. Properties (reuse existing by name within this household)
      const propertyIds = new Map<string, string>();
      for (const p of await tx.property.findMany({ where: { householdId }, select: { id: true, name: true } })) {
        propertyIds.set(p.name.toLowerCase(), p.id);
      }
      let propertiesCreated = 0;
      for (const p of data.properties) {
        const key = p.name.toLowerCase();
        if (propertyIds.has(key)) continue;
        const created = await tx.property.create({
          data: { householdId, name: p.name, type: p.type, address: p.address, city: p.city },
        });
        propertyIds.set(key, created.id);
        propertiesCreated++;
      }
      const propId = (n: string | null) => (n ? (propertyIds.get(n.toLowerCase()) ?? null) : null);

      // 2. Staff (reuse existing by name; new staff get a fresh magic-link token)
      const staffIds = new Map<string, string>();
      for (const s of await tx.staffMember.findMany({ where: { householdId }, select: { id: true, name: true } })) {
        staffIds.set(s.name.toLowerCase(), s.id);
      }
      let staffCreated = 0;
      for (const s of data.staff) {
        const key = s.name.toLowerCase();
        if (staffIds.has(key)) continue;
        const created = await tx.staffMember.create({
          data: {
            householdId,
            propertyId: propId(s.propertyName),
            name: s.name,
            role: s.role,
            phone: s.phone,
            offDay: s.offDay,
            salaryNote: s.salaryNote,
            accessToken: randomBytes(18).toString("base64url"),
          },
        });
        staffIds.set(key, created.id);
        staffCreated++;
      }

      // 3. Assets
      const assets = await tx.asset.createMany({
        data: data.assets.map((a) => ({
          householdId,
          propertyId: propId(a.propertyName),
          name: a.name,
          category: a.category,
          brand: a.brand,
          vendorName: a.vendorName,
          vendorPhone: a.vendorPhone,
          nextServiceDate: parseDate(a.nextServiceDate),
          notes: a.notes,
        })),
      });

      // 4. Tasks
      const tasks = await tx.task.createMany({
        data: data.tasks.map((t) => ({
          householdId,
          propertyId: propId(t.propertyName),
          staffId: t.staffName ? (staffIds.get(t.staffName.toLowerCase()) ?? null) : null,
          title: t.title,
          notes: t.notes,
          category: t.category,
          dueDate: parseDate(t.dueDate),
          recurrence: t.recurrence,
        })),
      });

      // 5. People / contacts
      const people = await tx.personNote.createMany({
        data: data.contacts.map((c) => ({
          householdId,
          name: c.name,
          relation: c.relation,
          eventType: c.eventType,
          eventDate: parseDate(c.eventDate),
          allergies: c.allergies,
          giftingPreferences: c.giftingPreferences,
          notes: c.notes,
        })),
      });

      return {
        properties: propertiesCreated,
        staff: staffCreated,
        assets: assets.count,
        tasks: tasks.count,
        contacts: people.count,
      };
    });

    return NextResponse.json({ ok: true, engine, created: counts });
  } catch (e) {
    console.error("[onboarding/parse] transaction failed", e);
    return NextResponse.json({ error: "Saving failed; no records were created." }, { status: 500 });
  }
}
