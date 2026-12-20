import { useState } from "react";
import { toast } from "sonner";

import { exportCourseLearners, useCourseLearners } from "@/api/coursesApi";

const reasons = {
  PURCHASE: "Purchase",
  ENROLLED_WHILE_FREE: "Enrolled while free",
  FREE_COURSE: "Free course",
};

export const CourseLearnersPanel = ({ courseId }: { courseId: string }) => {
  const [search, setSearch] = useState("");
  const { data, isError, isLoading } = useCourseLearners(courseId);
  if (isLoading) return <p role="status">Loading learners…</p>;
  if (isError || !data) return <p role="alert">Could not load learners.</p>;
  const filtered = data.filter((row) =>
    `${row.name} ${row.email}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  return (
    <section className="space-y-4">
      <div className="flex justify-between gap-3">
        <input
          type="search"
          aria-label="Search learners"
          placeholder="Name or email"
          className="rounded border px-3 py-2"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button
          className="rounded border px-4"
          onClick={() =>
            void exportCourseLearners(courseId).catch(() =>
              toast.error("Could not export learners"),
            )
          }
        >
          Export CSV
        </button>
      </div>
      {!filtered.length ? (
        <p>No matching learners.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr>
                {[
                  "Learner",
                  "Enrolled",
                  "Full Access",
                  "Required steps",
                  "Projects Built",
                  "Submissions",
                ].map((label) => (
                  <th key={label} className="p-2">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.userId} className="border-t">
                  <td className="p-2">
                    {row.name}
                    <br />
                    {row.email}
                  </td>
                  <td>
                    {row.enrolledAt
                      ? new Date(row.enrolledAt).toLocaleDateString()
                      : "—"}
                  </td>
                  <td>
                    {row.fullAccessReason
                      ? reasons[row.fullAccessReason]
                      : "None"}
                  </td>
                  <td>
                    {row.progress.completedRequired} of{" "}
                    {row.progress.totalRequired}
                  </td>
                  <td>
                    {row.progress.projectsBuilt} of {row.progress.projectsTotal}
                  </td>
                  <td>
                    {row.projects.map(({ stepId, name, submission }) => (
                      <div key={stepId}>
                        {name}:{" "}
                        {submission ? (
                          <>
                            <a
                              className="underline"
                              href={submission.repoUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Repo
                            </a>{" "}
                            {submission.liveUrl && (
                              <a
                                className="underline"
                                href={submission.liveUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                Live
                              </a>
                            )}
                          </>
                        ) : (
                          "Not submitted"
                        )}
                      </div>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
