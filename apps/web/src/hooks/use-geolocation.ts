
import { useEffect, useState, useSyncExternalStore } from "react";

export function useGeolocation() {
  const [coords, setCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);

  const [error, setError] = useState<string | null>(null);

  // Read browser capability without synchronously updating state in an effect.
  // The server snapshot is false to keep SSR and hydration consistent.
  const isSupported = useSyncExternalStore(
    () => () => {},
    () =>
      typeof navigator !== "undefined" &&
      "geolocation" in navigator,
    () => false,
  );

  useEffect(() => {
    if (!isSupported) return;

    let active = true;

    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (!active) return;

        setCoords({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });

        setError(null);
      },
      () => {
        if (!active) return;

        setError(
          "Turn on location to see service requests near you",
        );
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000,
      },
    );

    return () => {
      active = false;
    };
  }, [isSupported]);

  return {
    coords,
    error: isSupported
      ? error
      : "Location isn't available in this browser",
  };
}
