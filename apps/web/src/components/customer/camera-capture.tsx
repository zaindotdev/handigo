"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import { Camera, CameraOff, ImagePlus, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

const MAX_PHOTOS = 5;

type Panel = "ask" | "live" | "blocked" | "unavailable" | null;

async function queryCameraPermission(): Promise<PermissionState | "unknown"> {
  try {
    const status = await navigator.permissions.query({
      name: "camera" as PermissionName,
    });
    return status.state;
  } catch {
    // Safari and some browsers do not support the "camera" permission name
    return "unknown";
  }
}

export function CameraCapture({
  files,
  onChange,
  disabled,
}: {
  files: File[];
  onChange: (files: File[]) => void;
  disabled?: boolean;
}) {
  const [panel, setPanel] = useState<Panel>(null);
  const [ready, setReady] = useState(false);
  const [note, setNote] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const pickerRef = useRef<HTMLInputElement>(null);

  const previews = useMemo(
    () => files.map((f) => URL.createObjectURL(f)),
    [files],
  );
  useEffect(
    () => () => previews.forEach((url) => URL.revokeObjectURL(url)),
    [previews],
  );

  useEffect(() => {
    const list = listRef.current;
    if (!list || files.length === 0) return;
    list.scrollTo({ left: list.scrollWidth, behavior: "smooth" });
  }, [files.length]);

  // Start the stream only while the live panel is showing.
  // getUserMedia triggers the browser's own permission prompt.
  useEffect(() => {
    if (panel !== "live") return;
    let cancelled = false;

    const start = async () => {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setNote("Camera needs a secure https connection.");
        setPanel("unavailable");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setReady(true);
      } catch (err) {
        if (cancelled) return;
        const name = err instanceof DOMException ? err.name : "";
        if (name === "NotAllowedError" || name === "SecurityError") {
          setPanel("blocked");
        } else {
          setNote(
            name === "NotFoundError"
              ? "No camera found on this device."
              : "The camera is busy or unavailable.",
          );
          setPanel("unavailable");
        }
      }
    };

    void start();
    return () => {
      cancelled = true;
      setReady(false);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [panel]);

  // While blocked, resume automatically if the user allows it in browser settings.
  useEffect(() => {
    if (panel !== "blocked" || !navigator.permissions?.query) return;
    let cancelled = false;
    let status: PermissionStatus | undefined;
    const onStateChange = () => {
      if (status?.state === "granted") setPanel("live");
    };

    navigator.permissions
      .query({ name: "camera" as PermissionName })
      .then((s) => {
        if (cancelled) return;
        status = s;
        s.addEventListener("change", onStateChange);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      status?.removeEventListener("change", onStateChange);
    };
  }, [panel]);

  const openCamera = async () => {
    const state = await queryCameraPermission();
    if (state === "granted") setPanel("live");
    else if (state === "denied") setPanel("blocked");
    else setPanel("ask");
  };

  const capture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d")?.drawImage(video, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const next = [
          ...files,
          new File([blob], `job-${Date.now()}.jpg`, { type: "image/jpeg" }),
        ];
        onChange(next);
        if (next.length >= MAX_PHOTOS) setPanel(null);
      },
      "image/jpeg",
      0.85,
    );
  };

  const onPick = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (picked.length === 0) return;
    if (files.length + picked.length > MAX_PHOTOS) {
      toast.info(`You can add up to ${MAX_PHOTOS} photos.`);
    }
    onChange([...files, ...picked].slice(0, MAX_PHOTOS));
    setPanel(null);
  };

  const ghostPill =
    "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-white/20 px-5 text-sm font-semibold text-white/85 transition-colors hover:border-brand-lime hover:text-brand-lime focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white";

  return (
    <div className="space-y-3">
      <input
        ref={pickerRef}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        tabIndex={-1}
        onChange={onPick}
      />

      <AnimatePresence initial={false}>
        {panel && (
          <motion.div
            key="panel"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            {panel === "live" ? (
              <div className="relative aspect-4/3 overflow-hidden rounded-3xl bg-brand-ink">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="size-full object-cover"
                />
                {!ready && (
                  <p className="absolute inset-0 flex items-center justify-center text-sm text-white/70">
                    Starting camera…
                  </p>
                )}
                <button
                  type="button"
                  aria-label="Close camera"
                  onClick={() => setPanel(null)}
                  className="absolute inset-e-3 top-3 flex size-10 cursor-pointer items-center justify-center rounded-full bg-black/50 text-white backdrop-blur transition-colors hover:bg-black/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <X className="size-5" aria-hidden />
                </button>
                <span className="absolute inset-s-3 top-3 rounded-full bg-black/50 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur">
                  {files.length}/{MAX_PHOTOS}
                </span>
                <motion.button
                  type="button"
                  aria-label="Take photo"
                  onClick={capture}
                  disabled={!ready}
                  whileTap={{ scale: 0.9 }}
                  className="absolute inset-x-0 bottom-4 mx-auto flex size-16 cursor-pointer items-center justify-center rounded-full border-4 border-white disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                >
                  <span className="size-11 rounded-full bg-brand-lime" />
                </motion.button>
              </div>
            ) : (
              <div
                role={panel === "ask" ? "group" : "alert"}
                aria-label="Camera access"
                className="rounded-3xl bg-brand-ink p-6 text-white"
              >
                <span className="flex size-12 items-center justify-center rounded-full bg-brand-lime text-brand-ink">
                  {panel === "ask" ? (
                    <Camera className="size-6" aria-hidden />
                  ) : (
                    <CameraOff className="size-6" aria-hidden />
                  )}
                </span>

                <h3 className="mt-4 font-display text-2xl font-extrabold tracking-[-.03em]">
                  {panel === "ask" && "Allow camera access"}
                  {panel === "blocked" && "Camera is blocked"}
                  {panel === "unavailable" && "Camera unavailable"}
                </h3>
                <p className="mt-1 max-w-sm text-sm leading-6 text-white/70">
                  {panel === "ask" &&
                    "We only use it to take photos of the job."}
                  {panel === "blocked" &&
                    "Tap the lock icon in the address bar and set Camera to Allow."}
                  {panel === "unavailable" && note}
                </p>

                <div className="mt-5 flex flex-wrap gap-2">
                  {panel === "ask" && (
                    <Button
                      variant="on-dark"
                      onPress={() => setPanel("live")}
                    >
                      Allow camera
                    </Button>
                  )}
                  {panel === "blocked" && (
                    <Button
                      variant="on-dark"
                      onPress={() => setPanel("live")}
                    >
                      Try again
                    </Button>
                  )}
                  <button
                    type="button"
                    onClick={() => pickerRef.current?.click()}
                    className={ghostPill}
                  >
                    <ImagePlus className="size-4" aria-hidden />
                    Choose from gallery
                  </button>
                  <button
                    type="button"
                    onClick={() => setPanel(null)}
                    className={ghostPill}
                  >
                    Not now
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <ul
        ref={listRef}
        className="-mx-1 flex snap-x snap-proximity gap-3 overflow-x-auto overscroll-x-contain px-1 pb-2 scrollbar-none [&::-webkit-scrollbar]:hidden"
      >
        {previews.map((src, index) => (
          <motion.li
            key={src}
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="relative size-32 shrink-0 snap-start overflow-hidden rounded-2xl"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={`Job photo ${index + 1}`}
              className="size-full object-cover"
            />
            <button
              type="button"
              aria-label={`Remove photo ${index + 1}`}
              disabled={disabled}
              onClick={() => onChange(files.filter((_, i) => i !== index))}
              className="absolute inset-e-1.5 top-1.5 flex size-8 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <X className="size-4" aria-hidden />
            </button>
          </motion.li>
        ))}

        {files.length < MAX_PHOTOS && !panel && (
          <li className="shrink-0 snap-start">
            <motion.button
              type="button"
              disabled={disabled}
              onClick={() => void openCamera()}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.96 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="group relative flex size-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-primary/40 bg-primary/5 text-primary transition-colors hover:border-primary hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="relative flex size-12 items-center justify-center rounded-full bg-brand-lime text-brand-ink shadow-sm transition-transform duration-300 group-hover:scale-105">
                <Camera className="size-5" aria-hidden />
                <span className="absolute -bottom-0.5 -inset-e-0.5 flex size-5 items-center justify-center rounded-full bg-brand-ink text-white ring-2 ring-brand-paper">
                  <Plus className="size-3" strokeWidth={3} aria-hidden />
                </span>
              </span>
              <span className="flex flex-col items-center leading-tight">
                <span className="text-sm font-semibold text-brand-ink">
                  {files.length === 0 ? "Add photo" : "Add more"}
                </span>
                <span className="mt-0.5 text-xs font-medium text-muted-foreground">
                  {files.length}/{MAX_PHOTOS}
                </span>
              </span>
            </motion.button>
          </li>
        )}
      </ul>
    </div>
  );
}