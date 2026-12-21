"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as chrono from "chrono-node";
import { CalendarDate } from "@internationalized/date";
import { CalendarIcon } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Popover, PopoverTrigger } from "@/components/ui/popover";
import { localDateTimeInput } from "@/lib/post-job";
import { cn } from "@/lib/utils";

const DEFAULT_HOUR = 18;

function fromValue(value: string) {
  if (!value) return undefined;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

function formatShort(date: Date) {
  return date.toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatLong(date: Date) {
  return date.toLocaleString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function toCalendarDate(date: Date) {
  return new CalendarDate(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

function toTimeValue(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function DeadlinePicker({
  value,
  onChange,
  min,
  invalid,
  labelledBy,
}: {
  /** "YYYY-MM-DDTHH:mm" in local time, same format as a datetime-local input */
  value: string;
  onChange: (value: string) => void;
  /** Earliest allowed value, same format as `value` */
  min: string;
  invalid?: boolean;
  labelledBy?: string;
}) {
  const minDate = useMemo(() => fromValue(min) ?? new Date(), [min]);
  const selected = useMemo(() => fromValue(value), [value]);

  const [text, setText] = useState(() => (selected ? formatShort(selected) : ""));
  const lastEmitted = useRef(value);

  // Keep the text in sync when the parent changes the value (e.g. form reset)
  useEffect(() => {
    if (value === lastEmitted.current) return;
    lastEmitted.current = value;
    const next = fromValue(value);
    setText(next ? formatShort(next) : "");
  }, [value]);

  const commit = (date: Date | undefined, syncText: boolean) => {
    const next = date ? localDateTimeInput(date) : "";
    lastEmitted.current = next;
    onChange(next);
    if (syncText) setText(date ? formatShort(date) : "");
  };

  const handleText = (input: string) => {
    setText(input);
    const parsed = input.trim()
      ? chrono.parseDate(input, new Date(), { forwardDate: true })
      : null;
    if (parsed) parsed.setSeconds(0, 0);
    commit(parsed ?? undefined, false);
  };

  const handleBlur = () => {
    if (selected) setText(formatShort(selected));
  };

  const handleDay = (day: CalendarDate | null) => {
    if (!day) return;
    const hours = selected ? selected.getHours() : DEFAULT_HOUR;
    const minutes = selected ? selected.getMinutes() : 0;
    let next = new Date(day.year, day.month - 1, day.day, hours, minutes);
    if (next < minDate) {
      // Today and the kept time already passed
      next = new Date(minDate);
      next.setSeconds(0, 0);
    }
    commit(next, true);
  };

  const handleTime = (time: string) => {
    if (!time) return;
    const [hours, minutes] = time.split(":").map(Number);
    const next = new Date(selected ?? minDate);
    next.setHours(hours, minutes, 0, 0);
    commit(next, true);
  };

  const typed = text.trim().length > 0;
  const unreadable = typed && !selected;
  const inPast = !!selected && selected < minDate;

  return (
    <div className="space-y-2">
      <InputGroup
        className={cn(
          "h-12 rounded-full pe-1.5",
          (invalid || unreadable || inPast) && "border-danger-strong",
        )}
      >
        <InputGroupInput
          aria-labelledby={labelledBy}
          aria-invalid={invalid || unreadable || inPast || undefined}
          value={text}
          placeholder="Try 'in 2 days' or 'tomorrow 6pm'"
          autoComplete="off"
          onChange={(event) => handleText(event.target.value)}
          onBlur={handleBlur}
          className="px-3"
        />
        <InputGroupAddon align="inline-end">
          <PopoverTrigger>
            <InputGroupButton
              variant="ghost"
              size="icon-sm"
              aria-label="Open calendar"
              className="rounded-full"
            >
              <CalendarIcon />
            </InputGroupButton>
            <Popover className="w-auto p-0" placement="bottom end" offset={8}>
              <Calendar
                value={selected ? toCalendarDate(selected) : null}
                onChange={handleDay}
                minValue={toCalendarDate(minDate)}
              />
              <div className="border-t border-border p-3">
                <label
                  htmlFor="post-job-deadline-time"
                  className="mb-1.5 block text-sm font-medium"
                >
                  Time
                </label>
                <Input
                  id="post-job-deadline-time"
                  type="time"
                  value={selected ? toTimeValue(selected) : ""}
                  onChange={(event) => handleTime(event.target.value)}
                  className="h-10 rounded-full px-4"
                />
              </div>
            </Popover>
          </PopoverTrigger>
        </InputGroupAddon>
      </InputGroup>

      <p
        aria-live="polite"
        className={cn(
          "px-1 text-sm",
          unreadable || inPast ? "text-danger-strong" : "text-muted-foreground",
        )}
      >
        {unreadable ? (
          "We couldn't read that. Try 'tomorrow at 6pm'."
        ) : inPast ? (
          "That time has passed. Pick a later one."
        ) : selected ? (
          <>
            Offers will close on{" "}
            <span className="font-semibold text-brand-ink">
              {formatLong(selected)}
            </span>
            .
          </>
        ) : (
          "Type it in your own words, or use the calendar."
        )}
      </p>
    </div>
  );
}