"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { DashboardData } from "@/lib/types";

const fmtDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "—";

const titleCase = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, " ");

function Card({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-stone-200 bg-white p-6 shadow-[0_1px_0_rgba(0,0,0,0.02)]">
      <header className="mb-4">
        <h2 className="font-serif text-lg tracking-tight">{title}</h2>
        {subtitle && <p className="text-xs text-stone-500">{subtitle}</p>}
      </header>
      {children}
    </section>
  );
}

function Pill({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "alert" | "ok" | "brass" }) {
  const tones = {
    neutral: "bg-stone-100 text-stone-700",
    alert: "bg-red-50 text-red-700",
    ok: "bg-emerald-50 text-emerald-700",
    brass: "bg-amber-50 text-brass-600",
  };
  return <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${tones[tone]}`}>{children}</span>;
}

export default function DashboardClient({ data }: { data: DashboardData }) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [propertyId, setPropertyId] = useState("all");
  const [query, setQuery] = useState("");
  const [rawText, setRawText] = useState("");
  const [capturing, setCapturing] = useState(false);
  const [captureMsg, setCaptureMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [showSalary, setShowSalary] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState<string | null>(null);

  const q = query.trim().toLowerCase();
  const match = (...fields: (string | null | undefined)[]) => !q || fields.some((f) => f?.toLowerCase().includes(q));
  const inProperty = (id: string | null) => propertyId === "all" || id === propertyId || id === null;

  const endOfToday = useMemo(() => {
    const d = new Date();
    d.setHours(23, 59, 59, 999);
    return d.getTime();
  }, []);

  const todayTasks = data.tasks.filter(
    (t) =>
      t.dueDate &&
      new Date(t.dueDate).getTime() <= endOfToday &&
      inProperty(t.propertyId) &&
      match(t.title, t.staffName, t.propertyName, t.category),
  );
  const staff = data.staff.filter(
    (s) => inProperty(s.propertyId) && match(s.name, s.role, s.propertyName, s.phone),
  );
  const maintenance = data.assets
    .filter((a) => inProperty(a.propertyId) && match(a.name, a.vendorName, a.propertyName))
    .slice(0, 6);
  const people = data.people.filter((p) => match(p.name, p.relation, p.allergies, p.giftingPreferences));
  const allergyPeople = people.filter((p) => p.allergies);

  async function capture() {
    if (rawText.trim().length < 3) return;
    setCapturing(true);
    setCaptureMsg(null);
    try {
      const res = await fetch("/api/onboarding/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ householdId: data.householdId, rawText }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed");
      const c = json.created as Record<string, number>;
      setCaptureMsg({
        ok: true,
        text: `Saved ${c.tasks} tasks, ${c.staff} staff, ${c.properties} properties, ${c.assets} assets, ${c.contacts} people.`,
      });
      setRawText("");
      startTransition(() => router.refresh());
    } catch (e) {
      setCaptureMsg({ ok: false, text: e instanceof Error ? e.message : "Something went wrong" });
    } finally {
      setCapturing(false);
    }
  }

  async function toggleAccess(id: string, isActive: boolean) {
    await fetch(`/api/staff/${id}/access`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ householdId: data.householdId, isActive }),
    });
    startTransition(() => router.refresh());
  }

  async function copyLink(token: string) {
    await navigator.clipboard.writeText(`${window.location.origin}/s/${token}`);
    setCopied(token);
    setTimeout(() => setCopied(null), 1500);
  }

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-5 py-8 md:px-10">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-[11px] uppercase tracking-[0.25em] text-brass-500">DomusBrief</p>
          <h1 className="font-serif text-3xl tracking-tight">{data.householdName}</h1>
          <p className="text-sm text-stone-500">
            {new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <select
            value={propertyId}
            onChange={(e) => setPropertyId(e.target.value)}
            className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
            aria-label="Filter by property"
          >
            <option value="all">All properties</option>
            {data.properties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search people, allergies, vendors…"
            className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm sm:w-72"
            aria-label="Search"
          />
        </div>
      </div>

      {/* Quick AI Capture */}
      <Card title="Quick AI Capture" subtitle="Paste a WhatsApp thread, email or CSV. We'll turn it into tasks, staff, assets and people.">
        <textarea
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          rows={4}
          placeholder={'e.g. "Ramesh off on Sundays. AC service at farmhouse due 15 Jan, vendor CoolAir 99870 55501. Aarav allergic to peanuts, birthday 3 Mar."'}
          className="w-full resize-y rounded-lg border border-stone-300 bg-stone-50 p-3 text-sm outline-none focus:border-brass-500"
        />
        <div className="mt-3 flex items-center gap-4">
          <button
            onClick={capture}
            disabled={capturing || rawText.trim().length < 3}
            className="rounded-lg bg-ink px-4 py-2 text-sm text-stone-50 transition hover:bg-stone-700 disabled:opacity-40"
          >
            {capturing ? "Parsing…" : "Parse & Save"}
          </button>
          {captureMsg && (
            <span className={`text-sm ${captureMsg.ok ? "text-emerald-700" : "text-red-600"}`}>{captureMsg.text}</span>
          )}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Today's Operations Brief */}
        <div className="lg:col-span-3">
          <Card title="Today's Operations Brief" subtitle={`${todayTasks.length} pending · due today or overdue`}>
            {todayTasks.length === 0 ? (
              <p className="text-sm text-stone-500">Nothing pending. A quiet day.</p>
            ) : (
              <ul className="divide-y divide-stone-100">
                {todayTasks.map((t) => {
                  const overdue = new Date(t.dueDate!).getTime() < new Date().setHours(0, 0, 0, 0);
                  return (
                    <li key={t.id} className="flex items-start justify-between gap-4 py-3">
                      <div>
                        <p className="text-sm font-medium">{t.title}</p>
                        <p className="text-xs text-stone-500">
                          {t.staffName ?? "Unassigned"} · {t.propertyName ?? "Household"} · {titleCase(t.category)}
                        </p>
                      </div>
                      <Pill tone={overdue ? "alert" : "brass"}>{overdue ? "Overdue" : "Pending"}</Pill>
                    </li>
                  );
                })}
              </ul>
            )}
            <h3 className="mb-2 mt-6 text-xs font-medium uppercase tracking-widest text-stone-500">Upcoming maintenance</h3>
            <ul className="space-y-2">
              {maintenance.map((a) => (
                <li key={a.id} className="flex justify-between gap-3 text-sm">
                  <span>
                    {a.name} <span className="text-xs text-stone-500">· {a.propertyName ?? "—"}</span>
                    <span className="block text-xs text-stone-500">
                      {a.vendorName ?? "No vendor"} {a.vendorPhone && `· ${a.vendorPhone}`}
                    </span>
                  </span>
                  <span className="whitespace-nowrap text-stone-700">{fmtDate(a.nextServiceDate)}</span>
                </li>
              ))}
              {maintenance.length === 0 && <li className="text-sm text-stone-500">No matches.</li>}
            </ul>
          </Card>
        </div>

        {/* People & Allergy Alerts */}
        <div className="lg:col-span-2">
          <Card title="People & Allergy Alerts" subtitle="Upcoming dates, allergies and gifting notes">
            <ul className="space-y-4">
              {people.map((p) => (
                <li key={p.id} className="text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">
                      {p.name} <span className="text-xs font-normal text-stone-500">{p.relation}</span>
                    </span>
                    {p.daysUntil !== null && (
                      <Pill tone={p.daysUntil <= 7 ? "brass" : "neutral"}>
                        {titleCase(p.eventType)} · {p.daysUntil === 0 ? "today" : `in ${p.daysUntil}d`} ({fmtDate(p.eventDate)})
                      </Pill>
                    )}
                  </div>
                  {p.allergies && <p className="mt-1 text-xs text-red-700">⚠ Allergy: {p.allergies}</p>}
                  {p.giftingPreferences && <p className="mt-0.5 text-xs text-stone-500">🎁 {p.giftingPreferences}</p>}
                </li>
              ))}
              {people.length === 0 && <li className="text-sm text-stone-500">No matches.</li>}
            </ul>
            {allergyPeople.length > 0 && (
              <p className="mt-4 border-t border-stone-100 pt-3 text-xs text-stone-500">
                {allergyPeople.length} allergy flag{allergyPeople.length > 1 ? "s" : ""} on file — share with the cook before events.
              </p>
            )}
          </Card>
        </div>
      </div>

      {/* Staff Access & Privacy Controls */}
      <Card title="Staff Access & Privacy Controls" subtitle="Staff see only their own tasks. Salary notes are visible to you alone.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="text-xs uppercase tracking-wider text-stone-500">
              <tr>
                <th className="pb-2 font-medium">Staff</th>
                <th className="pb-2 font-medium">Property</th>
                <th className="pb-2 font-medium">Off day</th>
                <th className="pb-2 font-medium">Magic link</th>
                <th className="pb-2 font-medium">Private salary note</th>
                <th className="pb-2 text-right font-medium">Access</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 align-top">
              {staff.map((s) => (
                <tr key={s.id} className={s.isActive ? "" : "opacity-60"}>
                  <td className="py-3 pr-3">
                    <p className="font-medium">{s.name}</p>
                    <p className="text-xs text-stone-500">{titleCase(s.role)}</p>
                  </td>
                  <td className="py-3 pr-3 text-stone-700">{s.propertyName ?? "—"}</td>
                  <td className="py-3 pr-3 text-stone-700">{s.offDay ?? "—"}</td>
                  <td className="py-3 pr-3">
                    <code className="block max-w-[200px] truncate text-xs text-stone-700">/s/{s.accessToken}</code>
                    <button onClick={() => copyLink(s.accessToken)} className="text-xs text-brass-600 underline">
                      {copied === s.accessToken ? "Copied" : "Copy full link"}
                    </button>
                  </td>
                  <td className="max-w-xs py-3 pr-3">
                    <button
                      onClick={() => setShowSalary((m) => ({ ...m, [s.id]: !m[s.id] }))}
                      className="text-xs text-brass-600 underline"
                    >
                      {showSalary[s.id] ? "Hide" : "Reveal"}
                    </button>
                    <p className="mt-1 text-xs text-stone-700">
                      {showSalary[s.id] ? (s.salaryNote ?? "No note") : "••••••••••"}
                    </p>
                  </td>
                  <td className="py-3 text-right">
                    <div className="mb-1">
                      <Pill tone={s.isActive ? "ok" : "alert"}>{s.isActive ? "Active" : "Revoked"}</Pill>
                    </div>
                    <button
                      onClick={() => toggleAccess(s.id, !s.isActive)}
                      className={`rounded-lg border px-3 py-1.5 text-xs transition ${
                        s.isActive
                          ? "border-red-200 text-red-700 hover:bg-red-50"
                          : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                      }`}
                    >
                      {s.isActive ? "Revoke Access" : "Restore Link"}
                    </button>
                  </td>
                </tr>
              ))}
              {staff.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-4 text-stone-500">
                    No matches.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </main>
  );
}
