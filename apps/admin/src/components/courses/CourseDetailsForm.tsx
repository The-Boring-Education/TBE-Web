import { Plus } from "lucide-react";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";

import { useCreateCourse, useUpdateCourse } from "@/api/coursesApi";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { type Course, ROADMAP_OPTIONS, type RoadmapType } from "@/types";

import {
  type CourseFormErrors,
  type CourseFormState,
  courseToFormState,
  EMPTY_COURSE_FORM,
  isFormPaidCourse,
  toCoursePayload,
  validateCourseForm,
} from "./courseForm";

interface CourseDetailsFormProps {
  /** Missing when creating a new course. */
  course?: Course;
  onSaved?: (course: Course) => void;
}

const FieldError = ({ id, message }: { id: string; message?: string }) =>
  message ? (
    <p id={id} role="alert" className="text-xs text-red-600">
      {message}
    </p>
  ) : null;

export const CourseDetailsForm = ({
  course,
  onSaved,
}: CourseDetailsFormProps) => {
  const [form, setForm] = useState<CourseFormState>(() =>
    course ? courseToFormState(course) : EMPTY_COURSE_FORM,
  );
  const [errors, setErrors] = useState<CourseFormErrors>({});
  const [featureInput, setFeatureInput] = useState("");

  const createCourse = useCreateCourse();
  const updateCourse = useUpdateCourse();
  const isSaving = createCourse.isPending || updateCourse.isPending;
  const isPaid = isFormPaidCourse(form);

  const set = <K extends keyof CourseFormState>(
    key: K,
    value: CourseFormState[K],
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const handleSlugify = () => {
    if (!form.name) return;
    set(
      "slug",
      form.name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, ""),
    );
  };

  const handleAddFeature = () => {
    if (!featureInput.trim()) return;
    set("features", [...form.features, featureInput.trim()]);
    setFeatureInput("");
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const nextErrors = validateCourseForm(form);
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) {
      toast.error("Fix the highlighted fields");
      return;
    }

    const payload = toCoursePayload(form);
    try {
      const saved = course
        ? await updateCourse.mutateAsync({
            courseId: course._id,
            data: payload,
          })
        : await createCourse.mutateAsync({ ...payload, status: "DRAFT" });
      toast.success(course ? "Course updated" : "Course created as a draft");
      onSaved?.(saved);
    } catch (error: unknown) {
      const message = (error as { response?: { data?: { message?: string } } })
        ?.response?.data?.message;
      toast.error(message || "Failed to save course");
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="name">Course Name *</Label>
          <Input
            id="name"
            value={form.name}
            onChange={(e) => set("name", e.target.value)}
            placeholder="e.g. Full-stack AI Engineering"
            aria-invalid={Boolean(errors.name)}
            aria-describedby="name-error"
          />
          <FieldError id="name-error" message={errors.name} />
        </div>

        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <Label htmlFor="slug">Slug (kebab-case) *</Label>
            <button
              type="button"
              onClick={handleSlugify}
              className="text-xs text-blue-600 hover:underline"
            >
              Generate from name
            </button>
          </div>
          <Input
            id="slug"
            value={form.slug}
            onChange={(e) =>
              set("slug", e.target.value.toLowerCase().replace(/\s+/g, "-"))
            }
            placeholder="e.g. full-stack-ai-engineering"
            aria-invalid={Boolean(errors.slug)}
            aria-describedby="slug-error"
          />
          <FieldError id="slug-error" message={errors.slug} />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          value={form.description}
          onChange={(e) => set("description", e.target.value)}
          placeholder="What learners will build and learn..."
          rows={3}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="meta">SEO Meta Description</Label>
          <Input
            id="meta"
            value={form.meta}
            onChange={(e) => set("meta", e.target.value)}
            placeholder="Brief meta tag for social shares & search engines"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="coverImageURL">Cover Image URL *</Label>
          <Input
            id="coverImageURL"
            value={form.coverImageURL}
            onChange={(e) => set("coverImageURL", e.target.value)}
            placeholder="https://ik.imagekit.io/..."
            aria-invalid={Boolean(errors.coverImageURL)}
            aria-describedby="coverImageURL-error"
          />
          <FieldError id="coverImageURL-error" message={errors.coverImageURL} />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="space-y-2">
          <Label htmlFor="roadmap">Roadmap *</Label>
          <Select
            value={form.roadmap}
            onValueChange={(val: RoadmapType) => set("roadmap", val)}
          >
            <SelectTrigger id="roadmap">
              <SelectValue placeholder="Select roadmap" />
            </SelectTrigger>
            <SelectContent>
              {ROADMAP_OPTIONS.map((rm) => (
                <SelectItem key={rm} value={rm}>
                  {rm}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="difficulty">Difficulty *</Label>
          <Select
            value={form.difficultyLevel}
            onValueChange={(val: CourseFormState["difficultyLevel"]) =>
              set("difficultyLevel", val)
            }
          >
            <SelectTrigger id="difficulty">
              <SelectValue placeholder="Select difficulty" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Beginner">Beginner</SelectItem>
              <SelectItem value="Intermediate">Intermediate</SelectItem>
              <SelectItem value="Advanced">Advanced</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="liveOn">Live On Date</Label>
          <Input
            id="liveOn"
            type="date"
            value={form.liveOn}
            onChange={(e) => set("liveOn", e.target.value)}
          />
        </div>
      </div>

      <fieldset className="space-y-3 rounded-md bg-gray-50 p-4">
        <legend className="sr-only">Price</legend>
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-900">Price</h3>
          <Badge
            variant={isPaid ? "default" : "secondary"}
            data-testid="course-price-badge"
          >
            {isPaid ? "Paid Course" : "Free Course"}
          </Badge>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1">
            <Label htmlFor="price">Price (₹, whole rupees)</Label>
            <Input
              id="price"
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              value={form.price}
              onChange={(e) => set("price", e.target.value)}
              placeholder="0"
              aria-invalid={Boolean(errors.price)}
              aria-describedby="price-help price-error"
            />
            <p id="price-help" className="text-xs text-gray-500">
              Leave empty or 0 for a Free Course.
            </p>
            <FieldError id="price-error" message={errors.price} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="compareAtPrice">Crossed-out price (₹)</Label>
            <Input
              id="compareAtPrice"
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              value={form.compareAtPrice}
              onChange={(e) => set("compareAtPrice", e.target.value)}
              placeholder="Optional, e.g. 999"
              aria-invalid={Boolean(errors.compareAtPrice)}
              aria-describedby="compareAtPrice-help compareAtPrice-error"
            />
            <p id="compareAtPrice-help" className="text-xs text-gray-500">
              Shown struck through next to the price. Must be at least the
              price.
            </p>
            <FieldError
              id="compareAtPrice-error"
              message={errors.compareAtPrice}
            />
          </div>
        </div>
      </fieldset>

      <div className="space-y-3">
        <Label htmlFor="feature-input">Course Features / Highlights</Label>
        <div className="flex gap-2">
          <Input
            id="feature-input"
            value={featureInput}
            onChange={(e) => setFeatureInput(e.target.value)}
            placeholder="e.g. Production RAG Pipelines with Hybrid Search"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddFeature();
              }
            }}
          />
          <Button type="button" onClick={handleAddFeature} variant="secondary">
            <Plus className="w-4 h-4 mr-1" /> Add
          </Button>
        </div>
        {form.features.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {form.features.map((feature, index) => (
              <Badge
                key={`${feature}-${index}`}
                variant="outline"
                className="flex items-center gap-1.5 py-1 px-2.5 bg-white"
              >
                <span>{feature}</span>
                <button
                  type="button"
                  aria-label={`Remove ${feature}`}
                  onClick={() =>
                    set(
                      "features",
                      form.features.filter((_, i) => i !== index),
                    )
                  }
                  className="text-gray-400 hover:text-red-500"
                >
                  ×
                </button>
              </Badge>
            ))}
          </div>
        )}
      </div>

      <div className="flex justify-end">
        <Button type="submit" disabled={isSaving}>
          {isSaving ? "Saving..." : course ? "Save changes" : "Create course"}
        </Button>
      </div>
    </form>
  );
};
