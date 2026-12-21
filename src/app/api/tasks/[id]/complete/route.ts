import { NextResponse } from "next/server";
import { z } from "zod";
import type { Recurrence } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const BodySchema = z.object({ token: z.string().min(10) });

function nextDue(from: Date, r: Recurrence): Date | null {
  const d = new Date(from);
  switch (r) {
    case "DAILY": d.setDate(d.getDate() + 1); break;
    case "WEEKLY": d.setDate(d.getDate() + 7); break;
    case "MONTHLY": d.setMonth(d.getMonth() + 1); break;
    case "QUARTERLY": d.setMonth(d.getMonth() + 3); break;
    case "YEARLY": d.setFullYear(d.getFullYear() + 1); break;
    default: return null;
  }
  return d;
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const body = BodySchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Verify the magic-link token AND that access has not been revoked.
  const staff = await prisma.staffMember.findUnique({
    where: { accessToken: body.data.token },
    select: { id: true, householdId: true, isActive: true },
  });
  if (!staff || !staff.isActive) return NextResponse.json({ error: "Link is no longer active" }, { status: 403 });

  // The task must belong to this staff member (and household).
  const task = await prisma.task.findFirst({
    where: { id, staffId: staff.id, householdId: staff.householdId },
  });
  if (!task) return NextResponse.json({ error: "Task not found" }, { status: 404 });
  if (task.status === "DONE") return NextResponse.json({ ok: true, alreadyDone: true });

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.task.update({ where: { id: task.id }, data: { status: "DONE", completedAt: now } });
    // Recurring tasks automatically spawn the next occurrence.
    const next = nextDue(task.dueDate ?? now, task.recurrence);
    if (next) {
      await tx.task.create({
        data: {
          householdId: task.householdId,
          propertyId: task.propertyId,
          staffId: task.staffId,
          title: task.title,
          notes: task.notes,
          category: task.category,
          recurrence: task.recurrence,
          dueDate: next,
        },
      });
    }
  });

  return NextResponse.json({ ok: true });
}
