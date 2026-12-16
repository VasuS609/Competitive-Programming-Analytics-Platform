"use client";

import { CheckCircle2, Flame } from "lucide-react";
import { Chip } from "../../../components/PageHeader";
import { PLATFORM_IDS } from "../../../config/platforms";
import { activityPoints } from "./history";
import { observedStreak } from "./plotRows";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { completed, loadGoals, planKey, type Goal } from "./goals";
import type { Handles } from "../../../contracts";
import type { Series } from "./history";

const suggestions: Omit<Goal, "id" | "done">[] = [
  { title: "Codeforces · 1400 rated", target: 3, track: "rating", rating: 1400 },
  { title: "LeetCode · Daily problem", target: 1, track: "daily" },
  { title: "LeetCode · Medium DP", target: 2 },
];

type PlanProps = { day: string; handles: Handles; activity: Series };

export default function DailyPlan({ day, handles, activity }: PlanProps) {
  const key = planKey(day, handles);
  const legacyKey = "practice:plan:" + day;

  const [goals, setGoals] = useState(() => loadGoals(key, legacyKey));
  const [temporary, setTemporary] = useState(false);

  useEffect(() => {
    try {
      const old = localStorage.getItem(legacyKey);
      if (old !== null && localStorage.getItem(key) === null) {
        localStorage.setItem(key, old);
        localStorage.removeItem(legacyKey);
      }
    } catch {
      // Saving a task will show the storage warning when storage is blocked.
    }
  }, [key, legacyKey]);

  const [editing, setEditing] = useState<Partial<Goal> | null>(null);

  const total = goals.reduce((sum, g) => sum + g.target, 0);
  const done = goals.reduce((sum, g) => sum + completed(g, activity), 0);
  const percent = total ? Math.round(100 * done / total) : 0;

  function save(next: Goal[]) {
    setGoals(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      setTemporary(true);
    }
  }

  function add(goal: Omit<Goal, "id" | "done">) {
    save([...goals, { ...goal, id: crypto.randomUUID(), done: 0 }]);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const title = String(data.get("title")).trim();
    const target = Number(data.get("target"));
    if (!title || !Number.isInteger(target) || target < 1 || target > 999) return;
    const rating = editing?.track === "rating" ? Number(data.get("rating")) : undefined;
    const track = editing?.track;

    const values = {
      title: track === "rating" ? `Codeforces · ${rating} rated` : title,
      target, track, rating,
    };

    if (editing?.id) {
      save(goals.map(g => g.id === editing.id ? { ...g, ...values, done: track === "rating" && g.rating !== rating ? 0 : Math.min(g.done, target) } : g));
    } else add(values);

    setEditing(null);
  }

  const streak = useMemo(() => observedStreak(activityPoints(activity, day), PLATFORM_IDS), [activity, day]);

  return (
    <section className="analytics-card pg-card pg-plan">
      <div className="pg-row">
        <div className="pg-row">
          <h2>Today’s plan</h2>
          {Object.keys(activity).length > 0 && <Chip><Flame size={14} aria-hidden />{streak}-day streak</Chip>}
        </div>
        <button className="pg-primary" onClick={() => setEditing({ target: 1 })}>+ Add task</button>
      </div>
      <div className="pg-progress">
        <progress max={total || 1} value={done} aria-label="Daily target" />
        <span aria-live="polite">{total > 0 && done === total && <CheckCircle2 className="inline mr-1" size={16} aria-label="Complete" />}{done} / {total} · {percent}%</span>
      </div>
      {goals.map(goal => {
        const count = completed(goal, activity);
        const full = count === goal.target;
        const auto = completed({ ...goal, done: 0 }, activity);
        const change = (done: number) => save(goals.map(g => g.id === goal.id ? { ...g, done } : g));

        return (
          <div key={goal.id} className={full ? "pg-task complete" : "pg-task"}>
            <input type="checkbox" checked={full} disabled={auto === goal.target}
              aria-label={goal.title} onChange={() => change(full ? 0 : goal.target)} />
            <button className="pg-title" onClick={() => setEditing(goal)} title="Edit task">
              {goal.title}{((goal.track === "rating" && activity.codeforces) ||
                (goal.track === "daily" && activity.leetcode)) && <> <Chip>Auto</Chip></>}
            </button>
            <div className="pg-count">
              {goal.target > 1 && <button disabled={count <= auto} aria-label={"Decrease " + goal.title} onClick={() => change(count - 1)}>−</button>}
              <span>{count}/{goal.target}</span>
              {goal.target > 1 && <button disabled={full} aria-label={"Increase " + goal.title} onClick={() => change(count + 1)}>+</button>}
            </div>
            <button className="pg-remove" aria-label={"Remove " + goal.title}
              onClick={() => { save(goals.filter(g => g.id !== goal.id)); setEditing(null); }}>×</button>
          </div>
        );

      })}
      {editing ? (
        <form className="pg-form" onSubmit={submit} key={editing.id ?? "new"}>
          <label>Task<input name="title" placeholder="e.g. Review graph problems" maxLength={90}
            required pattern=".*\S.*" readOnly={!!editing.track} defaultValue={editing.title} autoFocus /></label>
          {editing.track === "rating" && <label>Rating<input name="rating" type="number" min={800} max={4000}
            step={100} defaultValue={editing.rating} required /></label>}
          <label>Target<input name="target" type="number" min={1} max={999} required
            readOnly={editing.track === "daily"} defaultValue={editing.target} /></label>
          <button className="pg-primary">Save</button>
          <button type="button" onClick={() => setEditing(null)}>Cancel</button>
        </form>
      ) : (
        <div className="pg-suggestions">
          {!goals.length && <p>Pick a starting point or add your own task.</p>}
          {suggestions.filter(s => !goals.some(g => g.title === s.title || (s.track && s.track === g.track)))
            .map(s => <button key={s.title} onClick={() => add(s)}>+ {s.title}{s.target > 1 && " × " + s.target}</button>)}
        </div>
      )}
      {temporary && <p role="status">Storage is blocked. This plan lasts until you leave the page.</p>}
    </section>
  );
}
