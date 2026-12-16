"use client";

import PageHeader, { Chip, Skeleton } from "../../components/PageHeader";
import Link from "next/link";
import { useEffect, useState } from "react";
import { request } from "../../api";
import { useProfile } from "../../context/useProfile";

type Result = {
  contests: { id: string; name: string }[];
  selected?: string;
  problems: { name: string; url: string; attempted: boolean }[];
  solved?: number;
  total?: number;
  note?: string;
  contestScore?: { solved: number; total: number };
};

function ContestQueue({ platform, handle }: { platform: string; handle: string }) {
  const [contest, setContest] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; data?: Result; error?: string }>();

  const key = JSON.stringify([platform, handle, contest, attempt]);

  useEffect(() => {
    const controller = new AbortController();

    request<Result>(
      `/${platform}/upsolving/${encodeURIComponent(handle)}?contest=${encodeURIComponent(contest)}`,
      { signal: controller.signal },
    )
      .then((data) => {
        if (!controller.signal.aborted) setResult({ key, data });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ key, error: error.message });
      });

    return () => controller.abort();
  }, [platform, handle, contest, key]);

  const currentResult = result?.key === key ? result : undefined;
  const data = currentResult?.data;

  return (
    <section className="analytics-card contest-panel">
      <h2>
        <i className="inline-block size-2 rounded-full mr-2" style={{ background: "var(--" + platform + ")" }} />
        {platform === "codeforces" ? "Codeforces" : "LeetCode"} · {handle}
      </h2>

      {!currentResult && <Skeleton label="Loading contest history" height={220} />}
      {currentResult?.error && (
        <p role="alert">
          {currentResult.error} <button onClick={() => setAttempt(attempt + 1)}>Retry</button>
        </p>
      )}
      {data && (
        <>
          {data.contests.length ? (
            <label>
              Participated contest{" "}
              <select className="data-select" value={data.selected} onChange={(e) => setContest(e.target.value)}>
                {data.contests.map((contest) => (
                  <option key={contest.id} value={contest.id}>
                    {contest.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p>No attended contests found.</p>
          )}

          {data.total != null && (
            <p>
              <progress aria-label="Problems solved" max={data.total} value={data.solved} />{" "}
              {data.solved} of {data.total} solved
            </p>
          )}

          {data.contestScore && (
            <p>{data.contestScore.solved} of {data.contestScore.total} solved during the contest.</p>
          )}
          {data.note && <p>{data.note}</p>}
          {platform === "leetcode" && data.selected && data.total == null && (
            <a className="text-link" href={`https://leetcode.com/contest/${data.selected}/`}>
              View contest on LeetCode
            </a>
          )}

          <ul>
            {data.problems.map((problem) => (
              <li key={problem.url}>
                <a className="text-link" href={problem.url}>{problem.name}</a>
                <Chip>{problem.attempted ? "Retry" : "Next problem"}</Chip>
              </li>
            ))}
          </ul>

          {data.total != null && !data.problems.length && (
            <p>No recommended problems left for this contest.</p>
          )}
        </>
      )}
    </section>
  );
}

export default function UpsolvingDashboard() {
  const { handles, ready } = useProfile();

  return (
    <>
      <PageHeader title="Upsolving" subtitle="Revisit missed contest problems and choose what to practice next." />

      {!ready ? (
        <Skeleton label="Loading profiles" />
      ) : (
        <div className="panel-grid">
          {!handles.codeforces && !handles.leetcode && (
            <p className="status-panel">
              <Link className="text-link" href="/#profiles">Add a Codeforces or LeetCode profile</Link> to see missed contest problems.
            </p>
          )}

          {(["codeforces", "leetcode"] as const)
            .filter((id) => handles[id])
            .map((id) => (
              <ContestQueue key={id + handles[id]} platform={id} handle={handles[id]} />
            ))}
        </div>
      )}
    </>
  );
}
