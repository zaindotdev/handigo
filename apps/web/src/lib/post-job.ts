import { createServiceRequestSchema } from "validations";
import type { MutationErrors } from "./api-errors";

export const JOB_STEPS = [
  "Service",
  "Details",
  "Location",
  "Budget & timing",
  "Review",
];
export const EMPTY_JOB_FORM = {
  title: "",
  description: "",
  serviceCategoryId: "",
  budget: "",
  urgencyLevel: "MEDIUM" as "LOW" | "MEDIUM" | "HIGH",
  bidDeadline: "",
};
export type JobForm = typeof EMPTY_JOB_FORM;
export type JobCoordinates = { lat: number; lng: number };
export type JobIssue = { step: number; field: string; message: string };

const FIELD_STEPS: Record<string, number> = {
  serviceCategoryId: 0,
  urgencyLevel: 0,
  title: 1,
  description: 1,
  jobLocation: 2,
  budget: 3,
  bidDeadline: 3,
};
const STEP_SCHEMAS = [
  createServiceRequestSchema.pick({
    serviceCategoryId: true,
    urgencyLevel: true,
  }),
  createServiceRequestSchema.pick({ title: true, description: true }),
  createServiceRequestSchema.pick({ jobLocation: true }),
  createServiceRequestSchema.pick({ budget: true, bidDeadline: true }),
];

export function jobIssueFromErrors(
  errors: MutationErrors,
  fallbackStep = 4,
): JobIssue {
  for (const [field, messages] of Object.entries(errors)) {
    if (messages?.length)
      return {
        step: FIELD_STEPS[field] ?? fallbackStep,
        field,
        message: messages[0]!,
      };
  }
  return {
    step: fallbackStep,
    field: "form",
    message: "Couldn't post your job. Please try again.",
  };
}

function jobInput(form: JobForm, coords: JobCoordinates | null) {
  return {
    ...form,
    budget: Number(form.budget),
    jobLocation: coords
      ? { latitude: coords.lat, longitude: coords.lng }
      : undefined,
  };
}

export function validateJobStep(
  form: JobForm,
  coords: JobCoordinates | null,
  step: number,
): JobIssue | null {
  if (step === 0 && !form.serviceCategoryId)
    return {
      step,
      field: "serviceCategoryId",
      message: "Choose a service category to continue.",
    };
  if (step === 2 && !coords)
    return {
      step,
      field: "jobLocation",
      message:
        "Allow location access, then try again to find professionals near you.",
    };
  if (step === 3 && !form.budget.trim())
    return {
      step,
      field: "budget",
      message: "Enter a budget greater than zero.",
    };
  if (
    step === 3 &&
    (!form.bidDeadline ||
      !Number.isFinite(new Date(form.bidDeadline).getTime()))
  ) {
    return {
      step,
      field: "bidDeadline",
      message: "Choose a valid offer deadline in the future.",
    };
  }
  const schema = STEP_SCHEMAS[step];
  if (!schema) return null;
  const result = schema.safeParse(jobInput(form, coords));
  return result.success
    ? null
    : jobIssueFromErrors(result.error.flatten().fieldErrors, step);
}

export function prepareJobRequest(
  form: JobForm,
  coords: JobCoordinates | null,
) {
  for (let step = 0; step < 4; step++) {
    const issue = validateJobStep(form, coords, step);
    if (issue) return { success: false as const, issue };
  }
  // Recheck the deadline at submission, including time spent on the review step.
  const result = createServiceRequestSchema.safeParse(jobInput(form, coords));
  if (!result.success)
    return {
      success: false as const,
      issue: jobIssueFromErrors(result.error.flatten().fieldErrors),
    };
  return {
    success: true as const,
    data: {
      ...result.data,
      bidDeadline: result.data.bidDeadline.toISOString(),
    },
  };
}

export function localDateTimeInput(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function formatJobDeadline(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Choose a deadline";
  return date.toLocaleString("en-PK", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
}
