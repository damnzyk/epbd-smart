"use client";

import { useActionState, useState } from "react";
import { recordTp, type FormState } from "@/lib/staff/actions";
import type { StandardOption } from "@/lib/staff/data";

interface Props {
  classId: string;
  subjectCode: string;
  studentId: string;
  standards: StandardOption[];
  defaultStandardId: string;
}

export function TpForm({ classId, subjectCode, studentId, standards, defaultStandardId }: Props) {
  const [state, formAction, pending] = useActionState(recordTp, { error: null } as FormState);
  const [standardId, setStandardId] = useState(defaultStandardId);
  const [tp, setTp] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const standard = standards.find((s) => s.id === standardId) ?? standards[0];

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="classId" value={classId} />
      <input type="hidden" name="subjectCode" value={subjectCode} />
      <input type="hidden" name="studentId" value={studentId} />

      {standards.length > 1 ? (
        <label className="flex flex-col gap-1">
          <span className="font-medium">Standard</span>
          <select
            name="standardId"
            value={standardId}
            onChange={(e) => setStandardId(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-3"
          >
            {standards.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} {s.title}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <>
          <input type="hidden" name="standardId" value={standard.id} />
          <p className="text-sm text-slate-600">
            Standard {standard.code}: {standard.title}
          </p>
        </>
      )}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-medium">Pilih tahap penguasaan</legend>
        {standard.rubric.map((level) => {
          const selected = tp === level.tp;
          return (
            <label
              key={level.tp}
              className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-3 ${
                selected ? "border-emerald-600 bg-emerald-50" : "border-slate-200 bg-white"
              }`}
            >
              <input
                type="radio"
                name="tp"
                value={level.tp}
                checked={selected}
                onChange={() => setTp(level.tp)}
                className="sr-only"
              />
              <span
                className={`shrink-0 rounded-lg px-3 py-2 text-lg font-bold ${
                  selected ? "bg-emerald-600 text-white" : "bg-slate-100"
                }`}
              >
                TP{level.tp}
              </span>
              <span className="text-sm text-slate-800">{level.criterion}</span>
            </label>
          );
        })}
      </fieldset>

      <label className="flex flex-col gap-1">
        <span className="font-medium">Ulasan (pilihan)</span>
        <textarea
          name="note"
          rows={3}
          maxLength={1000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2"
        />
      </label>

      {state.error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-red-800">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending || tp === null}
        className="sticky bottom-3 rounded-lg bg-emerald-700 px-4 py-3 text-lg font-semibold text-white shadow-lg disabled:opacity-50"
      >
        {pending ? "Menyimpan..." : tp === null ? "Pilih TP dahulu" : `Simpan TP${tp}`}
      </button>
    </form>
  );
}
