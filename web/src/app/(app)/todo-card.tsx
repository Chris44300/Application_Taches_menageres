"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { celebrateTaskCompletion } from "@/lib/celebrate";
import { completeTodo, deleteTodo } from "@/lib/todo-actions";
import type { TodoWithRelations } from "@/lib/data";
import { MemberBadge } from "./member-badge";

export function TodoCard({
  todo,
  currentMemberId,
}: {
  todo: TodoWithRelations;
  currentMemberId: string;
}) {
  const router = useRouter();
  const [isBusy, setIsBusy] = useState(false);
  const [justCompleted, setJustCompleted] = useState(false);

  async function handleDone() {
    setIsBusy(true);
    setJustCompleted(true);
    celebrateTaskCompletion(todo.name);
    try {
      await completeTodo(todo.id, currentMemberId);
      setTimeout(() => router.refresh(), 500);
    } catch {
      setJustCompleted(false);
      setIsBusy(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm(`Supprimer "${todo.name}" ?`)) return;
    setIsBusy(true);
    try {
      await deleteTodo(todo.id);
      router.refresh();
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <div
      className={`rounded-2xl border p-4 shadow-card transition-all duration-300 ${
        justCompleted ? "scale-[0.97] border-success bg-success-soft opacity-70" : "border-todo/30 bg-todo-soft/40"
      }`}
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <div>
          <span className="inline-block rounded-full bg-todo-soft px-2 py-0.5 text-[11px] font-medium text-todo">
            To do
          </span>
          <h3 className="mt-1.5 text-base font-semibold text-foreground">{todo.name}</h3>
          {todo.assignee && (
            <p className="mt-0.5 text-xs text-muted">
              <MemberBadge memberId={todo.assignee.id} displayName={todo.assignee.display_name} size="xs" />
            </p>
          )}
        </div>
        {justCompleted && (
          <span className="text-2xl" aria-hidden>
            ✅
          </span>
        )}
      </div>

      {!justCompleted && (
        <div className="flex gap-2">
          <button
            onClick={handleDone}
            disabled={isBusy}
            className="flex-1 rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground shadow-sm transition active:scale-[0.98] disabled:opacity-60"
          >
            ✓ Fait
          </button>
          <button
            onClick={handleDelete}
            disabled={isBusy}
            className="rounded-xl border border-border bg-background px-4 py-3 text-sm font-medium text-muted active:scale-[0.98] disabled:opacity-60"
            aria-label="Supprimer"
            title="Supprimer"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
