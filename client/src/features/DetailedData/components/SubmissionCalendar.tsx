"use client";

import ChartCard from "../../../components/ChartContainer";
import { axis, grid, cursor } from "../../../components/chartStyle";
import { ChartTooltip } from "../../../components/CustomTooltip";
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

  const noActivity = data.every(day => day.submissions === 0);
  return (
    <ChartCard title={title + " activity"} subtitle={"Past " + days + " days"}
      loading={loading} emptyState={error ? (
        <p role="alert" className="text-sm text-rose-800">Could not load {title} submissions: {error.message}</p>
      ) : !data.length ? <p>No {title} activity found.</p> : null}>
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
          <CartesianGrid {...grid} />
          <XAxis {...axis} dataKey="date" minTickGap={18} />
          <YAxis {...axis} allowDecimals={false} width={38} />
          <Tooltip cursor={cursor} content={<ChartTooltip />} isAnimationActive={false} />
          <Legend />
          {(overview || platform === "github") && (
            <Bar isAnimationActive={false} maxBarSize={30}
              dataKey="submissions"
              name={platform === "github" ? "Public pushes" : "Submissions"}
              fill={"var(--" + platform + ")"}
              radius={[4, 4, 0, 0]}
            />
          )}
          {!overview && platform !== "github" && (
            <Bar isAnimationActive={false} maxBarSize={30}
              dataKey="acceptedSubmissions"
              name="Accepted"
              fill="#059669"
              radius={[4, 4, 0, 0]}
            />
          )}
          {!overview && platform !== "github" && (
            <Bar isAnimationActive={false} maxBarSize={30}
              dataKey="nonAcceptedSubmissions"
              name="Non-accepted"
              fill="#e11d48"
              radius={[4, 4, 0, 0]}
            />
          )}
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export default SubmissionCalendar;
