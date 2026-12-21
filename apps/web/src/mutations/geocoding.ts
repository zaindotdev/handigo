import { api } from "@/lib/api";
import { authHeaders, unwrap, type MutationResult } from "./helper";

export type GeocodedAddress = {
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
  formattedAddress: string;
  placeId: string;
};

export function reverseGeocodeAddress(
  latitude: number,
  longitude: number,
): Promise<MutationResult<GeocodedAddress>> {
  return unwrap(
    api.get("/geocoding/reverse", {
      headers: authHeaders(),
      params: { latitude, longitude },
    }),
  );
}
