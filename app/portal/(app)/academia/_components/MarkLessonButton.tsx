"use client";

/**
 * Botón "Marcar como completada" del reproductor (SDD-0093, Slice D.2).
 * Optimista: refleja el nuevo estado al instante y llama a la server action; ante
 * error, revierte y muestra el motivo. La action revalida → el server component
 * recalcula el progreso.
 */

import { useRef, useState, useTransition } from "react";
import { setLessonComplete } from "../actions";
import { IconCheck } from "./icons";

export function MarkLessonButton({
  courseId,
  lessonId,
  initialDone,
}: {
  courseId: string;
  lessonId: string;
  initialDone: boolean;
}) {
  const [done, setDone] = useState(initialDone);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const waiting = useRef(false);

  function toggle() {
    if (waiting.current) return;
    waiting.current = true;
    const next = !done;
    setError(null);
    setDone(next); // optimista
    startTransition(async () => {
      try {
        const res = await setLessonComplete(courseId, lessonId, next);
        if (!res.ok) throw new Error("guardado fallido");
      } catch {
        setDone(!next);
        setError("No pudimos guardar el cambio de esta lección. Intenta de nuevo.");
      } finally {
        waiting.current = false;
      }
    });
  }

  return (
    <div className="flex flex-col gap-2">
      {error ? <p role="alert" className="text-status-danger">{error}</p> : null}
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        aria-busy={pending}
        aria-pressed={done}
        className={`${done ? "btn btn-ghost" : "btn btn-primary"} text-sm disabled:opacity-60`}
      >
        {pending ? (
          "Guardando…"
        ) : done ? (
          <span className="inline-flex items-center gap-1.5">
            <IconCheck className="w-3.5 h-3.5" /> Lección completada
          </span>
        ) : (
          "Marcar como completada"
        )}
      </button>
    </div>
  );
}
