import z from "zod";

export const contractServiceRequestIdSchema = z.object({
  serviceRequestId: z.string().uuid("Invalid service request ID"),
});
