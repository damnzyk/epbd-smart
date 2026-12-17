"use client";

import { useActionState, useState } from "react";
import { parentLogin, type LoginState } from "@/lib/parent/actions";

const initialState: LoginState = { error: null };

export function LoginForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState(parentLogin.bind(null, token), initialState);
  // Controlled inputs, so a failed attempt does not wipe what the parent typed (React resets forms after actions).
  const [childIc, setChildIc] = useState("");
  const [guardianIc, setGuardianIc] = useState("");

  return (
    <form action={formAction} className="flex flex-col gap-4" autoComplete="off">
      <label className="flex flex-col gap-1">
        <span className="font-medium">No. MyKad / MyKid anak</span>
        <input
          name="childIc"
          value={childIc}
          onChange={(e) => setChildIc(e.target.value)}
          inputMode="numeric"
          placeholder="Contoh: 120415-14-5021"
          required
          maxLength={20}
          className="rounded-lg border border-slate-300 bg-white px-3 py-3 text-lg"
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-medium">No. KP penuh penjaga</span>
        <input
          name="guardianIc"
          value={guardianIc}
          onChange={(e) => setGuardianIc(e.target.value)}
          inputMode="numeric"
          placeholder="Contoh: 830512-14-8830"
          required
          maxLength={20}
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
