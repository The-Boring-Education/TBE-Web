import React, { useEffect, useState } from "react";
import { toast } from "sonner";

import { useCreateChapter, useUpdateChapter } from "@/api/coursesApi";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { type ChapterFormData, type CourseChapter } from "@/types";

import { StepContentEditor } from "./StepContentEditor";

interface ChapterModalProps {
  isOpen: boolean;
  onClose: () => void;
  courseId: string;
  chapterToEdit?: CourseChapter | null;
}

const DEFAULT_CHAPTER_FORM: ChapterFormData = {
  key: "",
  name: "",
  content: "",
  isOptional: false,
  // New steps are written in MDX; existing chapters keep their format.
  contentFormat: "MDX",
};

export const ChapterModal: React.FC<ChapterModalProps> = ({
  isOpen,
  onClose,
  courseId,
  chapterToEdit,
}) => {
  const [formData, setFormData] =
    useState<ChapterFormData>(DEFAULT_CHAPTER_FORM);
  const [saveError, setSaveError] = useState<{
    message: string;
    line?: number;
  } | null>(null);

  const createChapter = useCreateChapter();
  const updateChapter = useUpdateChapter();

  const isEditing = Boolean(chapterToEdit);
  const project = formData.type === "MINI_PROJECT";
  const isSubmitting = createChapter.isPending || updateChapter.isPending;

  useEffect(() => {
    if (chapterToEdit) {
      setFormData({
        type: chapterToEdit.type ?? "CHAPTER",
        requirements: chapterToEdit.requirements,
        starterRepoUrl: chapterToEdit.starterRepoUrl,
        solutionUrl: chapterToEdit.solutionUrl,
        key: chapterToEdit.key || "",
        name: chapterToEdit.name || "",
        content: chapterToEdit.content || "",
        isOptional:
          chapterToEdit.isOptional ?? chapterToEdit.type === "MINI_PROJECT",
        isFreePreview: Boolean(chapterToEdit.isFreePreview),
        durationMinutes: chapterToEdit.durationMinutes ?? null,
        contentFormat: chapterToEdit.contentFormat ?? "MARKDOWN",
      });
    } else {
      setFormData(DEFAULT_CHAPTER_FORM);
    }
  }, [chapterToEdit, isOpen]);

  const handleSlugifyKey = () => {
    if (!formData.name) return;
    const generatedKey = formData.name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    setFormData((prev) => ({ ...prev, key: generatedKey }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      toast.error("Chapter title is required");
      return;
    }
    if (!formData.key.trim()) {
      toast.error("Chapter key is required");
      return;
    }
    if (!formData.content.trim()) {
      toast.error("Chapter content is required");
      return;
    }
    const { durationMinutes } = formData;
    if (
      project &&
      (!formData.requirements?.length ||
        formData.requirements.length > 20 ||
        formData.requirements.some((item) => !item.trim() || item.length > 200))
    ) {
      toast.error("Enter 1–20 requirements, up to 200 characters per line");
      return;
    }
    if (
      durationMinutes !== null &&
      durationMinutes !== undefined &&
      (!Number.isInteger(durationMinutes) || durationMinutes < 1)
    ) {
      toast.error("Duration must be a whole number of minutes (1 or more)");
      return;
    }

    try {
      const chapterIdentifier =
        chapterToEdit?._id || (chapterToEdit as any)?.id || chapterToEdit?.key;

      if (isEditing && chapterIdentifier) {
        await updateChapter.mutateAsync({
          courseId,
          chapterId: chapterIdentifier,
          data: formData,
        });
        toast.success("Chapter updated successfully");
      } else {
        await createChapter.mutateAsync({
          courseId,
          data: formData,
        });
        toast.success("Chapter added successfully");
      }
      onClose();
    } catch (error: any) {
      // The API refuses MDX that doesn't compile, with the line it failed on.
      const contentError = error.response?.data?.error;
      if (contentError?.message) setSaveError(contentError);
      toast.error(error.response?.data?.message || "Failed to save chapter");
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isEditing
              ? `Edit Chapter: ${chapterToEdit?.name}`
              : "Add New Chapter"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          <label className="flex gap-3 items-center">
            Step type
            <select
              className="rounded border p-2"
              value={formData.type ?? "CHAPTER"}
              onChange={(event) => {
                const mini = event.target.value === "MINI_PROJECT";
                setFormData((prev) => ({
                  ...prev,
                  type: mini ? "MINI_PROJECT" : "CHAPTER",
                  isOptional: mini,
                  requirements: undefined,
                  starterRepoUrl: undefined,
                  solutionUrl: undefined,
                }));
              }}
            >
              <option value="CHAPTER">Chapter</option>
              <option value="MINI_PROJECT">Mini Project</option>
            </select>
          </label>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="chapterName">Chapter Title *</Label>
              <Input
                id="chapterName"
                value={formData.name}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, name: e.target.value }))
                }
                placeholder="e.g. Prompt Engineering & Structured Outputs"
                required
              />
            </div>

            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <Label htmlFor="chapterKey">Chapter Key (kebab-case) *</Label>
                {!isEditing && (
                  <button
                    type="button"
                    onClick={handleSlugifyKey}
                    className="text-xs text-blue-600 hover:underline"
                  >
                    Generate from title
                  </button>
                )}
              </div>
              <Input
                id="chapterKey"
                value={formData.key}
                disabled={isEditing} // Key is immutable identity per Course contract
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    key: e.target.value.toLowerCase().replace(/\s+/g, "-"),
                  }))
                }
                placeholder="e.g. prompt-engineering-structured-outputs"
                required
              />
              {isEditing && (
                <p className="text-xs text-gray-500">
                  Chapter key is immutable to preserve student progress
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1 max-w-xs">
            <Label htmlFor="durationMinutes">Duration (minutes)</Label>
            <Input
              id="durationMinutes"
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={formData.durationMinutes ?? ""}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  durationMinutes:
                    e.target.value === "" ? null : Number(e.target.value),
                }))
              }
              placeholder="Optional, e.g. 15"
            />
          </div>

          <div className="flex items-center space-x-2 bg-gray-50 p-3 rounded-md">
            <Switch
              id="isOptional"
              checked={project ? !formData.isOptional : formData.isOptional}
              onCheckedChange={(checked) =>
                setFormData((prev) => ({
                  ...prev,
                  isOptional: project ? !checked : checked,
                }))
              }
            />
            <Label htmlFor="isOptional">
              {project
                ? "Required for certificate"
                : "Optional Chapter (does not block certificate completion)"}
            </Label>
          </div>

          <div className="flex items-center space-x-2 bg-gray-50 p-3 rounded-md">
            <Switch
              id="isFreePreview"
              checked={Boolean(formData.isFreePreview)}
              onCheckedChange={(checked) =>
                setFormData((prev) => ({ ...prev, isFreePreview: checked }))
              }
            />
            <Label htmlFor="isFreePreview">
              Free Preview (readable before buying a paid course
              {isEditing ? "" : "; a course's first chapter is one by default"})
            </Label>
          </div>

          {project && (
            <fieldset className="space-y-3">
              <label className="block">
                Requirements (one per line)
                <textarea
                  className="block w-full rounded border p-2"
                  rows={4}
                  required
                  value={formData.requirements?.join("\n") ?? ""}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      requirements: e.target.value.split("\n"),
                    })
                  }
                />
              </label>
              <Label htmlFor="starterRepo">Starter repo URL</Label>
              <Input
                id="starterRepo"
                type="url"
                placeholder="https://github.com/owner/starter"
                value={formData.starterRepoUrl ?? ""}
                onChange={(e) =>
                  setFormData({ ...formData, starterRepoUrl: e.target.value })
                }
              />
              <Label htmlFor="solution">Solution URL</Label>
              <Input
                id="solution"
                type="url"
                placeholder="https://…"
                value={formData.solutionUrl ?? ""}
                onChange={(e) =>
                  setFormData({ ...formData, solutionUrl: e.target.value })
                }
              />
              <h3 className="font-semibold">Project brief</h3>
            </fieldset>
          )}
          <StepContentEditor
            content={formData.content}
            format={formData.contentFormat ?? "MARKDOWN"}
            onContentChange={(content) => {
              setSaveError(null);
              setFormData((prev) => ({ ...prev, content }));
            }}
            onFormatChange={(contentFormat) => {
              setSaveError(null);
              setFormData((prev) => ({ ...prev, contentFormat }));
            }}
            saveError={saveError}
          />

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? "Saving..."
                : project
                  ? isEditing
                    ? "Update Mini Project"
                    : "Add Mini Project"
                  : isEditing
                    ? "Update Chapter"
                    : "Add Chapter"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
