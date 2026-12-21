import type { ReverseGeocodeInput } from "validations";
import { cached, roundedCoordinate } from "./cache/cache.service";

type GoogleAddressComponent = {
  long_name: string;
  short_name: string;
  types: string[];
};

type GoogleGeocodingResult = {
  address_components: GoogleAddressComponent[];
  formatted_address: string;
  place_id: string;
  types: string[];
};

type GoogleGeocodingResponse = {
  results: GoogleGeocodingResult[];
  status: string;
  error_message?: string;
};

export type GeocodedAddress = {
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
  formattedAddress: string;
  placeId: string;
};

export class GeocodingError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly code: string,
  ) {
    super(message);
    this.name = "GeocodingError";
  }
}

function component(results: GoogleGeocodingResult[], ...types: string[]) {
  for (const result of results) {
    const match = result.address_components.find((item) =>
      types.some((type) => item.types.includes(type)),
    );
    if (match) return match.long_name;
  }
  return "";
}

export class GeocodingService {
  static async reverse({
    latitude,
    longitude,
  }: ReverseGeocodeInput): Promise<GeocodedAddress> {
    const key = `geo:${roundedCoordinate(latitude, 4)}:${roundedCoordinate(longitude, 4)}`;
    return cached(key, 86400, () => this.reverseUncached({ latitude, longitude }));
  }

  private static async reverseUncached({
    latitude,
    longitude,
  }: ReverseGeocodeInput): Promise<GeocodedAddress> {
    const apiKey = process.env.GOOGLE_GEOCODING_API_KEY?.trim();
    if (!apiKey) {
      throw new GeocodingError(
        "Google Geocoding is not configured",
        503,
        "GEOCODING_NOT_CONFIGURED",
      );
    }

    const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
    url.searchParams.set("latlng", `${latitude},${longitude}`);
    url.searchParams.set("key", apiKey);
    url.searchParams.set("language", "en");

    let response: Response;
    try {
      response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    } catch {
      throw new GeocodingError(
        "Google Geocoding could not be reached",
        502,
        "GEOCODING_UNAVAILABLE",
      );
    }
    if (!response.ok) {
      throw new GeocodingError(
        "Google Geocoding returned an unexpected response",
        502,
        "GEOCODING_UNAVAILABLE",
      );
    }

    const body = (await response.json()) as GoogleGeocodingResponse;
    if (body.status === "ZERO_RESULTS" || !body.results.length) {
      throw new GeocodingError(
        "No address was found for this location",
        404,
        "ADDRESS_NOT_FOUND",
      );
    }
    if (body.status !== "OK") {
      const quotaExceeded = body.status === "OVER_QUERY_LIMIT";
      throw new GeocodingError(
        quotaExceeded
          ? "Google Geocoding quota has been exceeded"
          : "Google Geocoding could not resolve this location",
        quotaExceeded ? 429 : 502,
        quotaExceeded ? "GEOCODING_QUOTA_EXCEEDED" : "GEOCODING_FAILED",
      );
    }

    const primary =
      body.results.find((result) =>
        result.types.some((type) =>
          ["street_address", "premise", "route"].includes(type),
        ),
      ) ?? body.results[0];
    if (!primary) {
      throw new GeocodingError(
        "No address was found for this location",
        404,
        "ADDRESS_NOT_FOUND",
      );
    }
    const primaryResults = [
      primary,
      ...body.results.filter((item) => item !== primary),
    ];
    const streetNumber = component(primaryResults, "street_number");
    const route = component(primaryResults, "route");
    const street =
      [streetNumber, route].filter(Boolean).join(" ") ||
      component(
        primaryResults,
        "premise",
        "neighborhood",
        "sublocality_level_1",
      ) ||
      primary.formatted_address.split(",")[0]?.trim() ||
      "";

    return {
      street,
      city: component(
        primaryResults,
        "locality",
        "postal_town",
        "administrative_area_level_2",
        "sublocality_level_1",
      ),
      state: component(primaryResults, "administrative_area_level_1"),
      zipCode: component(primaryResults, "postal_code"),
      country: component(primaryResults, "country"),
      formattedAddress: primary.formatted_address,
      placeId: primary.place_id,
    };
  }
}
