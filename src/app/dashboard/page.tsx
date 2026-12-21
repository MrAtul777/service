import { prisma } from "@/lib/prisma";
import type { DashboardData } from "@/lib/types";
import DashboardClient from "@/components/DashboardClient";

export const dynamic = "force-dynamic";

function daysUntilNext(date: Date): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const next = new Date(today.getFullYear(), date.getMonth(), date.getDate());
  if (next < today) next.setFullYear(today.getFullYear() + 1);
  return Math.round((next.getTime() - today.getTime()) / 86_400_000);
}

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ household?: string }> }) {
  const { household: requested } = await searchParams;

  // MVP: no owner login yet. Pick ?household=<id> or the first household. Add auth (e.g. NextAuth) before production.
  const household = requested
    ? await prisma.household.findUnique({ where: { id: requested } })
    : await prisma.household.findFirst({ orderBy: { createdAt: "asc" } });

  if (!household) {
    return (
      <main className="mx-auto max-w-xl p-10 text-center">
        <h1 className="font-serif text-2xl">No household found</h1>
        <p className="mt-2 text-stone-500">
          Run <code>npx prisma db seed</code> to load the demo household.
        </p>
      </main>
    );
  }

  const where = { householdId: household.id };
  const [properties, tasks, staff, assets, people] = await Promise.all([
    prisma.property.findMany({ where, orderBy: { name: "asc" } }),
    prisma.task.findMany({
      where: { ...where, status: "PENDING" },
      include: { property: true, staff: true },
      orderBy: { dueDate: "asc" },
    }),
    prisma.staffMember.findMany({ where, include: { property: true }, orderBy: { name: "asc" } }),
    prisma.asset.findMany({
      where: { ...where, nextServiceDate: { not: null } },
      include: { property: true },
      orderBy: { nextServiceDate: "asc" },
    }),
    prisma.personNote.findMany({ where }),
  ]);

  const data: DashboardData = {
    householdId: household.id,
    householdName: household.name,
    properties: properties.map((p) => ({ id: p.id, name: p.name, city: p.city })),
    tasks: tasks.map((t) => ({
      id: t.id,
      title: t.title,
      category: t.category,
      dueDate: t.dueDate?.toISOString() ?? null,
      status: t.status,
      propertyId: t.propertyId,
      propertyName: t.property?.name ?? null,
      staffName: t.staff?.name ?? null,
    })),
    staff: staff.map((s) => ({
      id: s.id,
      name: s.name,
      role: s.role,
      phone: s.phone,
      offDay: s.offDay,
      salaryNote: s.salaryNote,
      accessToken: s.accessToken,
      isActive: s.isActive,
      propertyId: s.propertyId,
      propertyName: s.property?.name ?? null,
    })),
    assets: assets.map((a) => ({
      id: a.id,
      name: a.name,
      vendorName: a.vendorName,
      vendorPhone: a.vendorPhone,
      nextServiceDate: a.nextServiceDate?.toISOString() ?? null,
      propertyId: a.propertyId,
      propertyName: a.property?.name ?? null,
    })),
    people: people
      .map((p) => ({
        id: p.id,
        name: p.name,
        relation: p.relation,
        eventType: p.eventType,
        eventDate: p.eventDate?.toISOString() ?? null,
        daysUntil: p.eventDate ? daysUntilNext(p.eventDate) : null,
        allergies: p.allergies,
        giftingPreferences: p.giftingPreferences,
      }))
      .sort((a, b) => (a.daysUntil ?? 9999) - (b.daysUntil ?? 9999)),
  };

  return <DashboardClient data={data} />;
}
