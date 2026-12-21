import z from "zod";
import { latitudeSchema, longitudeSchema } from "./common";

export const reverseGeocodeSchema = z.object({
  latitude: z.coerce.number().pipe(latitudeSchema),
  longitude: z.coerce.number().pipe(longitudeSchema),
});

export type ReverseGeocodeInput = z.infer<typeof reverseGeocodeSchema>;
