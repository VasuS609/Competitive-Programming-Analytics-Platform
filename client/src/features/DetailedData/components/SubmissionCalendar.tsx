import type { ProfilePanelProps } from "../../../contracts";
import {
  Legend,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { usePlatformActivity } from "../../../hooks/usePlatformActivity";

function SubmissionCalendar({
  handle,
  platform,
  title,
  days = 7,
  overview = false,
}: ProfilePanelProps & { days?: number; overview?: boolean }) {
  const { data: activity, loading, error } = usePlatformActivity(handle, platform, days);
  const data = activity?.daily || [];

  if (loading) return <p className="text-sm text-ink/50">Loading {title} activity...</p>;
  if (error)
    return (
      <p className="text-sm text-red-600">
        Could not load {title} submissions: {error.message}
      </p>
    );
  if (!data.length) return <p className="text-sm text-ink/50">No {title} submissions found.</p>;

  const noActivity = data.every((day) => day.submissions === 0);
  return (
    <section className="content-panel chart-panel">
      <h3>
        {title} activity, past {days} days
      </h3>

      {platform === "github" && (
        <p>
          {data.filter((day) => day.submissions > 0).length} recorded push days ·{" "}
          {data.reduce((sum, day) => sum + day.submissions, 0)} observed public pushes. Public event
          coverage starts {activity?.availableFrom ?? "at the earliest available event"}.
        </p>
      )}
      {platform === "leetcode" && !overview && (
        <p>Verdicts are shown only for days with complete submission details.</p>
      )}
      {noActivity && <p>No recorded activity in the available dates.</p>}
      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e0" />
          <XAxis dataKey="date" stroke="#1f1f1f" fontSize={12} />
          <YAxis allowDecimals={false} stroke="#1f1f1f" fontSize={12} />
          <Tooltip />
          <Legend />
          {(overview || platform === "github") && (
            <Bar
              dataKey="submissions"
              name={platform === "github" ? "Public pushes" : "Submissions"}
              fill="#2f80ed"
              radius={[4, 4, 0, 0]}
            />
          )}
          {!overview && platform !== "github" && (
            <Bar
              dataKey="acceptedSubmissions"
              name="Accepted"
              fill="#899e20"
              radius={[4, 4, 0, 0]}
            />
          )}
          {!overview && platform !== "github" && (
            <Bar
              dataKey="nonAcceptedSubmissions"
              name="Non-accepted"
              fill="#e4572e"
              radius={[4, 4, 0, 0]}
            />
          )}
        </BarChart>
      </ResponsiveContainer>
    </section>
  );
}

export default SubmissionCalendar;
