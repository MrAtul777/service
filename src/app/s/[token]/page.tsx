import { prisma } from "@/lib/prisma";
import MarkDoneButton from "@/components/MarkDoneButton";

export const dynamic = "force-dynamic";

function Unavailable() {
  return (
    <main className="flex min-h-screen items-center justify-center p-8 text-center">
      <div>
        <h1 className="font-serif text-xl">This link is no longer active</h1>
        <p className="mt-2 text-sm text-stone-500">Please contact the household for a new link.</p>
      </div>
    </main>
  );
}

export default async function StaffPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;

  // Privacy: select ONLY non-sensitive fields. Salary, other staff and family notes are never queried.
  const staff = await prisma.staffMember.findUnique({
    where: { accessToken: token },
    select: { id: true, name: true, isActive: true, householdId: true },
  });
  if (!staff || !staff.isActive) return <Unavailable />;

  const tasks = await prisma.task.findMany({
    where: { staffId: staff.id, householdId: staff.householdId, status: "PENDING" },
    select: {
      id: true,
      title: true,
      notes: true,
      dueDate: true,
      property: { select: { name: true } },
    },
    orderBy: [{ dueDate: "asc" }, { createdAt: "asc" }],
  });

  const startOfToday = new Date().setHours(0, 0, 0, 0);

  return (
    <main className="mx-auto min-h-screen max-w-md px-4 py-6">
      <p className="text-[11px] uppercase tracking-[0.25em] text-brass-500">DomusBrief</p>
      <h1 className="font-serif text-2xl">Namaste, {staff.name.split(" ")[0]}</h1>
      <p className="mb-5 text-sm text-stone-500">
        {tasks.length === 0 ? "All done for now. Thank you!" : `${tasks.length} task${tasks.length > 1 ? "s" : ""} to do`}
      </p>

      <ul className="space-y-3">
        {tasks.map((t) => {
          const overdue = t.dueDate && t.dueDate.getTime() < startOfToday;
          return (
            <li key={t.id} className="rounded-2xl border border-stone-200 bg-white p-4">
              <p className="text-base font-medium leading-snug">{t.title}</p>
              <p className="mt-1 text-xs text-stone-500">
                {t.property?.name ?? "Household"}
                {t.dueDate && (
                  <>
                    {" · "}
                    <span className={overdue ? "font-medium text-red-600" : ""}>
                      {overdue ? "Overdue " : "Due "}
                      {t.dueDate.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                    </span>
                  </>
                )}
              </p>
              {t.notes && <p className="mt-2 rounded-lg bg-stone-50 p-2 text-sm text-stone-700">{t.notes}</p>}
              <MarkDoneButton taskId={t.id} token={token} />
            </li>
          );
        })}
      </ul>
    </main>
  );
}
