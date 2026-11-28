import { useState } from "react";

function ProblemTable({ platform, problems, totalSolved, heading = "Solved problems" }) {
    
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const pageCount = Math.max(1, Math.ceil(problems.length / pageSize));
    const currentPage = Math.min(page, pageCount);

    const visibleProblems = problems.slice((currentPage - 1) * pageSize, currentPage * pageSize);

    return <section className="table-panel">

        <div className="table-heading">

            <h3>{heading}</h3>

            <label>Rows 

                <select value={pageSize} onChange={(event) =>
                
                    { setPageSize(Number(event.target.value)); setPage(1); }}>
                        <option value="10">10</option>
                        <option value="20">20</option>
                
                </select>
            </label>
        </div>

        {platform === "leetcode" && (

            <p className="muted coverage-note">
                Showing {problems.length} of {totalSolved ?? problems.length} solved.
            </p>

        )}
        {!problems.length ? <p className="muted">Problem details are not available for this platform.</p> : <>

            <div className="problem-list">{visibleProblems.map((problem, index) => {
                
                const problemName = problem.url ? (

                    <a href={problem.url} target="_blank" rel="noopener noreferrer">
                        {problem.name}
                    </a>

                ) : <span>{problem.name}</span>;

                return (

                    <div className="problem-row" key={`${platform}-${problem.id}-${problem.index || index}`}>

                        {problemName}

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
                    Previous</button>

                <span>Page {currentPage} of {pageCount}</span>
                
                <button disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}>Next</button>
            </div>

        </>}
    </section>;
}

export default ProblemTable;