import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const BodySchema = z.object({ householdId: z.string().min(1), isActive: z.boolean() });

/** Owner action: one-click revoke / restore of a staff member's magic link. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const body = BodySchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Bad request" }, { status: 400 });

  // householdId in the filter enforces tenant isolation.
  const result = await prisma.staffMember.updateMany({
    where: { id, householdId: body.data.householdId },
    data: { isActive: body.data.isActive },
  });
  if (result.count === 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ok: true, isActive: body.data.isActive });
}
