import { ExternalLink } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { useReviewSuccessStory, useSuccessStories } from "@/api/hallOfFameApi";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { AdminSuccessStory, SuccessStoryStatus } from "@/types/hallOfFame";

const TABS: { value: SuccessStoryStatus; label: string; empty: string }[] = [
  {
    value: "pending",
    label: "Pending",
    empty: "No stories are waiting for review.",
  },
  { value: "approved", label: "Approved", empty: "No approved stories yet." },
  { value: "rejected", label: "Rejected", empty: "No rejected stories." },
];

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

const SuccessStoriesPage = () => {
  const [status, setStatus] = useState<SuccessStoryStatus>("pending");
  const { data: stories = [], isLoading, isError } = useSuccessStories(status);
  const review = useReviewSuccessStory();

  const handleReview = async (
    story: AdminSuccessStory,
    next: Exclude<SuccessStoryStatus, "pending">,
  ) => {
    try {
      await review.mutateAsync({ id: story.id, status: next });
      toast.success(
        next === "approved"
          ? "Approved. It shows on the Hall of Fame within a minute."
          : "Rejected. It's hidden from the Hall of Fame.",
      );
    } catch {
      toast.error("Couldn't update the story. Please try again.");
    }
  };

  const empty = TABS.find((tab) => tab.value === status)?.empty;

  return (
    <div className="space-y-6 p-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">
          Success Stories
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Approve a story to show it on the Hall of Fame, or reject it to keep
          it hidden.
        </p>
      </div>

      <Tabs
        value={status}
        onValueChange={(value) => setStatus(value as SuccessStoryStatus)}
      >
        <TabsList>
          {TABS.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value}>
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {isLoading ? (
        <p className="text-sm text-gray-500">Loading stories…</p>
      ) : isError ? (
        <p className="text-sm text-red-600">
          Couldn&apos;t load stories. Please refresh.
        </p>
      ) : stories.length === 0 ? (
        <p className="text-sm text-gray-500">{empty}</p>
      ) : (
        <div className="space-y-4">
          {stories.map((story) => (
            <Card key={story.id}>
              <CardContent className="space-y-3 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-gray-900">{story.name}</p>
                    <p className="text-sm text-gray-500">
                      {story.email} · Submitted {formatDate(story.submittedAt)}
                    </p>
                  </div>
                  {story.reviewedAt && (
                    <Badge variant="outline">
                      {story.status === "approved" ? "Approved" : "Rejected"} by{" "}
                      {story.reviewedBy} · {formatDate(story.reviewedAt)}
                    </Badge>
                  )}
                </div>
                <h2 className="text-lg font-bold text-gray-900">
                  {story.title}
                </h2>
                <p className="whitespace-pre-line text-sm leading-relaxed text-gray-700">
                  {story.story}
                </p>
                {story.link && (
                  <a
                    className="inline-flex items-center gap-1 break-all text-sm font-medium text-purple-700 hover:underline"
                    href={story.link}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    {story.link}
                    <ExternalLink className="shrink-0" size={14} />
                  </a>
                )}
                <div className="flex gap-2 pt-1">
                  {story.status !== "approved" && (
                    <Button
                      disabled={review.isPending}
                      size="sm"
                      onClick={() => handleReview(story, "approved")}
                    >
                      Approve
                    </Button>
                  )}
                  {story.status !== "rejected" && (
                    <Button
                      disabled={review.isPending}
                      size="sm"
                      variant="outline"
                      onClick={() => handleReview(story, "rejected")}
                    >
                      {story.status === "approved" ? "Take down" : "Reject"}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default SuccessStoriesPage;
