"use client";

import { useActionState, useState } from "react";
import { staffLogin, type FormState } from "@/lib/staff/actions";

export function StaffLoginForm() {
  const [state, formAction, pending] = useActionState(staffLogin, { error: null } as FormState);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1">
        <span className="font-medium">E-mel</span>
        <input
          name="email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-3 text-lg"
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-medium">Kata laluan</span>
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-3 text-lg"
        />
      </label>
      {state.error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-red-800">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-emerald-700 px-4 py-3 text-lg font-semibold text-white disabled:opacity-60"
      >
        {pending ? "Menyemak..." : "Log masuk"}
      </button>
    </form>
  );
}
