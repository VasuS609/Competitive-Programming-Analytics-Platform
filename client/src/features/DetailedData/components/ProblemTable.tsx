"use client";

import { Skeleton } from "../../../components/PageHeader";
import SegmentedControl from "../../../components/SegmentedControl";
import type { PlatformId } from "../../../config/platforms";
import type { Problem } from "../../../contracts";
import { useEffect, useState } from "react";
import { request } from "../../../api";

function ProblemTable({
  platform,
  handle,
  refreshedAt,
  problems,
  totalSolved,
  heading = "Solved problems",
}: {
  platform: PlatformId;
  handle: string;
  refreshedAt?: string;
  problems: Problem[];
  totalSolved?: number | null;
  heading?: string;
}) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const remote = platform === "codeforces";
  const totalRows = remote ? (totalSolved ?? 0) : problems.length;
  const pageCount = Math.max(1, Math.ceil(totalRows / pageSize));
  const currentPage = Math.min(page, pageCount);

  const [result, setResult] = useState<{ key: string; rows?: Problem[]; error?: Error } | null>(
    null,
  );
  const [revision, setRevision] = useState(0);
  const path = `/codeforces/problems/${encodeURIComponent(handle)}?page=${currentPage}&size=${pageSize}`;
  const requestKey = JSON.stringify([path, refreshedAt, revision]);
  useEffect(() => {
    if (!remote || !totalRows) return;
    const controller = new AbortController();
    request<Problem[]>(path, { signal: controller.signal })
      .then((rows) => {
        if (!Array.isArray(rows)) throw new Error("The API returned an invalid problem page");
        if (!controller.signal.aborted) setResult({ key: requestKey, rows });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ key: requestKey, error });
      });
    return () => controller.abort();
  }, [path, remote, requestKey, totalRows]);

  const currentResult = result?.key === requestKey ? result : null;
  const visibleProblems = remote
    ? currentResult?.rows || []
    : problems.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <section className="table-panel">
      <div className="table-heading">
        <h3>{heading}</h3>

        <SegmentedControl label="Rows per page" value={pageSize}
          options={[{ value: 10, label: "10 rows" }, { value: 20, label: "20 rows" }]}
          onChange={size => { setPageSize(size); setPage(1); }} />
      </div>

      {platform === "leetcode" && (
        <p className="muted coverage-note">
          {problems.length} recent problems available.
          {totalSolved != null && ` ${totalSolved} solved overall.`}
        </p>
      )}
      {!totalRows ? (
        <p className="muted">Problem details are not available for this platform.</p>
      ) : (
        <>
          {remote && !currentResult && (
            <Skeleton label="Loading solved problems" height={Math.min(totalRows, pageSize) * 46} />
          )}
          {currentResult?.error && (
            <div role="alert">
              {currentResult.error.message}
              <button type="button" onClick={() => setRevision((value) => value + 1)}>
                Retry problems
              </button>
            </div>
          )}

          <div className="problem-list">
            {visibleProblems.map((problem, index) => {
              const problemName = problem.url ? (
                <a href={problem.url} target="_blank" rel="noopener noreferrer">
                  {problem.name}
                </a>
              ) : (
                <span>{problem.name}</span>
              );

              return (
                <div
                  className="problem-row"
                  key={`${platform}-${problem.id}-${problem.index || index}`}
                >
                  {problemName}
                  {problem.solvedAt && (
                    <time dateTime={problem.solvedAt}>
                      {problem.solvedAt.slice(0, 10) === new Date().toISOString().slice(0, 10)
                        ? "Today (UTC)"
                        : problem.solvedAt.slice(0, 10)}
                    </time>
                  )}

                  <small>
                    {platform === "github"
                      ? `${problem.stars || 0} stars`
                      : `${problem.difficulty || problem.level || problem.rating || "Unrated"}

                                ${problem.tags?.length ? ` · ${problem.tags.join(", ")}` : ""}`}
                  </small>
                </div>
              );
            })}
          </div>

          <div className="pagination">
            <button disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>
              Previous
            </button>

            <span>
              Page {currentPage} of {pageCount}
            </span>

            <button disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}>
              Next
            </button>
          </div>
        </>
      )}
    </section>
  );
}

export default ProblemTable;
