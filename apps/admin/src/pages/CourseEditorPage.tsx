import { isPaidCourse } from "@tbe/constants";
import { ArrowLeft } from "lucide-react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { toast } from "sonner";

import { useCourse, useUpdateCourseStatus } from "@/api/coursesApi";
import { CourseCouponsPanel } from "@/components/courses/CourseCouponsPanel";
import { CourseDetailsForm } from "@/components/courses/CourseDetailsForm";
import { CourseLearnersPanel } from "@/components/courses/CourseLearnersPanel";
import { CourseStepsPanel } from "@/components/courses/CourseStepsPanel";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Course } from "@/types";

type CourseStatus = Course["status"];

export const COURSE_EDITOR_TABS = [
  { id: "details", label: "Details & Price" },
  { id: "landing", label: "Landing Page", comingIn: "C11" },
  { id: "steps", label: "Steps" },
  { id: "coupons", label: "Coupons" },
  { id: "learners", label: "Learners & Submissions" },
] as const;

type TabId = (typeof COURSE_EDITOR_TABS)[number]["id"];

const isTabId = (value: string | null): value is TabId =>
  COURSE_EDITOR_TABS.some((tab) => tab.id === value);

const ComingSoon = ({ label, slice }: { label: string; slice: string }) => (
  <div className="rounded-lg border-2 border-dashed p-12 text-center">
    <p className="font-medium text-gray-700">{label}: coming soon</p>
    <p className="mt-1 text-sm text-gray-500">
      Added by Shiksha Paid Courses slice {slice}.
    </p>
  </div>
);

const CourseStatusControl = ({ course }: { course: Course }) => {
  const updateStatus = useUpdateCourseStatus();
  const hasSteps = (course.chapters?.length ?? 0) > 0;

  const handleChange = async (status: CourseStatus) => {
    if (status === course.status) return;
    try {
      await updateStatus.mutateAsync({ courseId: course._id, status });
      toast.success(`Course is now ${status.toLowerCase()}`);
    } catch (error: unknown) {
      const message = (error as { response?: { data?: { message?: string } } })
        ?.response?.data?.message;
      toast.error(message || "Failed to update status");
    }
  };

  return (
    <Select
      value={course.status || "DRAFT"}
      onValueChange={(value: CourseStatus) => void handleChange(value)}
      disabled={updateStatus.isPending}
    >
      <SelectTrigger className="w-[150px] bg-white" aria-label="Course status">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="DRAFT">Draft</SelectItem>
        <SelectItem value="PUBLISHED" disabled={!hasSteps}>
          Published{hasSteps ? "" : " (add a step first)"}
        </SelectItem>
        <SelectItem value="ARCHIVED">Archived</SelectItem>
      </SelectContent>
    </Select>
  );
};

/** One place to edit everything about a Shiksha course: `/courses/new` and `/courses/:courseId`. */
const CourseEditorPage = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const isNew = !courseId;
  const { data: course, isLoading, isError } = useCourse(courseId);

  const requestedTab = searchParams.get("tab");
  const activeTab: TabId = isNew
    ? "details"
    : isTabId(requestedTab)
      ? requestedTab
      : "details";

  if (!isNew && isLoading) {
    return (
      <div className="p-12 text-center text-gray-400">Loading course…</div>
    );
  }

  if (!isNew && (isError || !course)) {
    return (
      <div className="space-y-4 p-12 text-center">
        <p role="alert" className="text-red-600">
          Could not load this course.
        </p>
        <Link to="/courses" className="text-blue-600 hover:underline">
          Back to courses
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <Link
            to="/courses"
            className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-900"
          >
            <ArrowLeft className="h-4 w-4" /> Courses
          </Link>
          <h1 className="text-3xl font-bold tracking-tight">
            {isNew ? "New course" : course?.name || course?.title}
          </h1>
          {course && (
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-gray-400">
                /{course.slug}
              </span>
              <Badge variant={isPaidCourse(course) ? "default" : "secondary"}>
                {isPaidCourse(course) ? "Paid Course" : "Free Course"}
              </Badge>
            </div>
          )}
        </div>
        {course && <CourseStatusControl course={course} />}
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(tab) => setSearchParams({ tab }, { replace: true })}
      >
        <TabsList className="flex h-auto flex-wrap justify-start">
          {COURSE_EDITOR_TABS.map((tab) => (
            <TabsTrigger
              key={tab.id}
              value={tab.id}
              disabled={isNew && tab.id !== "details"}
            >
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="details" className="pt-4">
          <div className="rounded-lg border bg-white p-6 shadow-sm">
            <CourseDetailsForm
              key={course?._id ?? "new"}
              course={course}
              onSaved={(saved) => {
                if (isNew && saved?._id)
                  navigate(`/courses/${saved._id}?tab=steps`);
              }}
            />
          </div>
        </TabsContent>

        <TabsContent value="steps" className="pt-4">
          {course && (
            <div className="rounded-lg border bg-white p-6 shadow-sm">
              <CourseStepsPanel course={course} />
            </div>
          )}
        </TabsContent>

        <TabsContent value="coupons" className="pt-4">
          {course && <CourseCouponsPanel key={course._id} course={course} />}
        </TabsContent>

        <TabsContent value="learners" className="pt-4">
          {course && <CourseLearnersPanel courseId={course._id} />}
        </TabsContent>
        {COURSE_EDITOR_TABS.filter(
          (
            tab,
          ): tab is Extract<
            (typeof COURSE_EDITOR_TABS)[number],
            { comingIn: string }
          > => "comingIn" in tab,
        ).map((tab) => (
          <TabsContent key={tab.id} value={tab.id} className="pt-4">
            <ComingSoon label={tab.label} slice={tab.comingIn} />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
};

export default CourseEditorPage;
