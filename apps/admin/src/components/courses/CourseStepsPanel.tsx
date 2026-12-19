import { Clock, Edit, FileText, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { useContentOrder } from "@/api/contentOrderApi";
import { useDeleteChapter } from "@/api/coursesApi";
import { ReorderableList } from "@/components/ReorderableList";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Course, CourseChapter } from "@/types";

import { ChapterModal } from "./ChapterModal";

interface CourseStepsPanelProps {
  course: Course;
}

/** The editor's Steps tab: add, edit, delete and reorder a course's steps. */
export const CourseStepsPanel = ({ course }: CourseStepsPanelProps) => {
  const [selectedChapter, setSelectedChapter] = useState<CourseChapter | null>(
    null,
  );
  const [isChapterModalOpen, setIsChapterModalOpen] = useState(false);
  const [chapterToDelete, setChapterToDelete] = useState<CourseChapter | null>(
    null,
  );

  const deleteChapter = useDeleteChapter();
  // One atomic write of the whole order, refused if someone else reordered first.
  const reorder = useContentOrder("course-chapters", course._id);
  const chapters = course.chapters || [];

  const openChapter = (chapter: CourseChapter | null) => {
    setSelectedChapter(chapter);
    setIsChapterModalOpen(true);
  };

  const handleDeleteChapterConfirm = async () => {
    if (!chapterToDelete?._id) return;
    try {
      await deleteChapter.mutateAsync({
        courseId: course._id,
        chapterId: chapterToDelete._id,
      });
      toast.success("Step deleted");
      setChapterToDelete(null);
    } catch (error: unknown) {
      const message = (error as { response?: { data?: { message?: string } } })
        ?.response?.data?.message;
      toast.error(message || "Failed to delete step");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">
          {chapters.length} {chapters.length === 1 ? "step" : "steps"}
        </p>
        <Button
          onClick={() => openChapter(null)}
          size="sm"
          disabled={reorder.isPending}
        >
          <Plus className="w-4 h-4 mr-1" /> Add step
        </Button>
      </div>

      {chapters.length === 0 ? (
        <div className="text-center py-12 border-2 border-dashed rounded-lg space-y-3">
          <FileText className="w-10 h-10 mx-auto text-gray-300 mb-2" />
          <p className="text-sm text-gray-600 font-medium">No steps yet</p>
          <p className="text-xs text-gray-400 mt-1 mb-4">
            Add the first chapter. It becomes the Free Preview of a paid course.
          </p>
          <Button onClick={() => openChapter(null)} size="sm" variant="outline">
            <Plus className="w-4 h-4 mr-1" /> Add step
          </Button>
        </div>
      ) : (
        <ReorderableList
          items={chapters}
          getId={(chapter) => chapter._id || ""}
          getLabel={(chapter) => chapter.name}
          onReorder={(order) => reorder.mutateAsync(order)}
          disabled={
            deleteChapter.isPending ||
            isChapterModalOpen ||
            Boolean(chapterToDelete)
          }
          renderItem={(chapter, idx, controls) => (
            <div className="p-4 border rounded-lg bg-white shadow-sm hover:border-gray-300 transition-colors">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-gray-700 text-sm">
                      #{idx + 1}
                    </span>
                    <span className="font-medium text-gray-900">
                      {chapter.name}
                    </span>
                    {chapter.type === "MINI_PROJECT" && (
                      <Badge>Mini Project</Badge>
                    )}
                    {chapter.isFreePreview && (
                      <Badge className="text-xs bg-emerald-100 text-emerald-800 hover:bg-emerald-100">
                        Preview
                      </Badge>
                    )}
                    {chapter.isOptional && (
                      <Badge
                        variant="outline"
                        className="text-xs text-gray-500"
                      >
                        Optional
                      </Badge>
                    )}
                    {chapter.durationMinutes ? (
                      <span className="inline-flex items-center gap-1 text-xs text-gray-500">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        {chapter.durationMinutes} min
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs font-mono text-gray-400">
                    key: {chapter.key}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {controls}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => openChapter(chapter)}
                    className="h-8 w-8 p-0"
                    aria-label={`Edit ${chapter.name}`}
                  >
                    <Edit className="w-4 h-4 text-gray-600" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setChapterToDelete(chapter)}
                    className="h-8 w-8 p-0 text-red-500 hover:text-red-700"
                    aria-label={`Delete ${chapter.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>
          )}
        />
      )}

      {isChapterModalOpen && (
        <ChapterModal
          isOpen={isChapterModalOpen}
          onClose={() => setIsChapterModalOpen(false)}
          courseId={course._id}
          chapterToEdit={selectedChapter}
        />
      )}

      <AlertDialog
        open={Boolean(chapterToDelete)}
        onOpenChange={(open) => !open && setChapterToDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete step</AlertDialogTitle>
            <AlertDialogDescription>
              Delete <strong>"{chapterToDelete?.name}"</strong>? Learners lose
              their progress on it. This can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteChapterConfirm}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
