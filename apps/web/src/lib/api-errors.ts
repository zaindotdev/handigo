export type MutationErrors = Record<string, string[] | undefined>;

/** Keep field errors from the API's Zod validation response. */
export function apiErrors(body: unknown): MutationErrors {
  if (!body || typeof body !== "object")
    return { form: ["Something went wrong. Please try again."] };
  const response = body as {
    errors?: { fieldErrors?: MutationErrors; formErrors?: string[] };
    error?: { message?: string };
    message?: string;
  };
  const fields = Object.fromEntries(
    Object.entries(response.errors?.fieldErrors ?? {}).filter(
      ([, messages]) =>
        Array.isArray(messages) &&
        messages.length &&
        messages.every((message) => typeof message === "string"),
    ),
  );
  const formErrors =
    response.errors?.formErrors?.filter(
      (message) => typeof message === "string",
    ) ?? [];
  if (Object.keys(fields).length || formErrors.length) {
    return { ...fields, ...(formErrors.length ? { form: formErrors } : {}) };
  }
  return {
    form: [
      response.error?.message ??
        response.message ??
        "Something went wrong. Please try again.",
    ],
  };
}
