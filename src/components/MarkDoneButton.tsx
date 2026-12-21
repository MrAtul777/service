"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function MarkDoneButton({ taskId, token }: { taskId: string; token: string }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "saving" | "error">("idle");

  async function done() {
    setState("saving");
    const res = await fetch(`/api/tasks/${taskId}/complete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
    if (res.ok) router.refresh();
    else setState("error");
  }

  return (
    <button
      onClick={done}
      disabled={state === "saving"}
      className="mt-3 w-full rounded-xl bg-ink py-3.5 text-base font-medium text-white active:scale-[0.98] disabled:opacity-50"
    >
      {state === "saving" ? "Saving…" : state === "error" ? "Failed, tap to retry" : "Mark Done"}
    </button>
  );
}
