import { useState, type FormEvent } from "react";
import { availabilitySchema, type Availability } from "../../../shared/photographer";
import { api } from "../../api";
import { Button, ErrorMessage, Field, SuccessMessage } from "../../components/ui";
import { formatDate } from "../../format";

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

type Day = { weekday: number; works: boolean; start: string; end: string };

const pad = (n: number) => String(n).padStart(2, "0");
const toClock = (minute: number) => `${pad(Math.floor(minute / 60) % 24)}:${pad(minute % 60)}`;
const toMinute = (clock: string) => {
  const [hours, minutes] = clock.split(":").map(Number);
  return (hours ?? 0) * 60 + (minutes ?? 0);
};

export function AvailabilityForm({ availability }: { availability: Availability }) {
  const [days, setDays] = useState<Day[]>(() =>
    WEEKDAYS.map((_, i) => {
      const window = availability.windows.find((w) => w.weekday === i + 1);
      return {
        weekday: i + 1,
        works: !!window,
        start: toClock(window?.startMinute ?? 9 * 60),
        end: toClock(window?.endMinute ?? 17 * 60),
      };
    }),
  );
  const [blocked, setBlocked] = useState(availability.blockedDates);
  const [newDate, setNewDate] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  const updateDay = (weekday: number, change: Partial<Day>) => {
    setSaved(false);
    setDays((current) => current.map((d) => (d.weekday === weekday ? { ...d, ...change } : d)));
  };

  const changeBlocked = (dates: string[]) => {
    setSaved(false);
    setBlocked(dates);
  };

  const addDate = () => {
    if (newDate && !blocked.includes(newDate)) changeBlocked([...blocked, newDate].sort());
    setNewDate("");
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    const parsed = availabilitySchema.safeParse({
      windows: days
        .filter((d) => d.works)
        // An end time of 00:00 means midnight at the end of the day.
        .map((d) => ({ weekday: d.weekday, startMinute: toMinute(d.start), endMinute: toMinute(d.end) || 24 * 60 })),
      blockedDates: blocked,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your availability");
      return;
    }
    setPending(true);
    try {
      await api("/photographer/availability", { method: "PUT", body: parsed.data });
      setSaved(true);
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setPending(false);
    }
  };

  const time = "rounded-md border border-slate-300 bg-white px-2 py-1";

  return (
    <form onSubmit={save} noValidate className="space-y-4">
      <h2 className="text-xl font-semibold">Weekly hours</h2>
      <p className="text-sm text-slate-600">
        Times are in your profile's time zone. Changes do not cancel existing bookings.
      </p>
      <ul className="space-y-2">
        {days.map((day, i) => (
          <li key={day.weekday} className="flex flex-wrap items-center gap-2">
            <label className="flex w-32 items-center gap-2">
              <input
                type="checkbox"
                checked={day.works}
                onChange={(e) => updateDay(day.weekday, { works: e.target.checked })}
              />
              {WEEKDAYS[i]}
            </label>
            {day.works ? (
              <span className="flex items-center gap-2">
                <input
                  type="time"
                  aria-label={`${WEEKDAYS[i]} start`}
                  className={time}
                  value={day.start}
                  onChange={(e) => updateDay(day.weekday, { start: e.target.value })}
                />
                to
                <input
                  type="time"
                  aria-label={`${WEEKDAYS[i]} end`}
                  className={time}
                  value={day.end}
                  onChange={(e) => updateDay(day.weekday, { end: e.target.value })}
                />
              </span>
            ) : (
              <span className="text-sm text-slate-500">Not working</span>
            )}
          </li>
        ))}
      </ul>

      <h2 className="text-xl font-semibold">Blocked dates</h2>
      <div className="flex items-end gap-2">
        <Field label="Date" type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} />
        <Button type="button" onClick={addDate} disabled={!newDate}>
          Block date
        </Button>
      </div>
      {blocked.length === 0 && <p className="text-sm text-slate-500">No blocked dates.</p>}
      <ul className="space-y-1">
        {blocked.map((date) => (
          <li key={date} className="flex items-center gap-3 text-sm">
            <span>
              {formatDate(date)}, {date.slice(0, 4)}
            </span>
            <button
              type="button"
              className="text-indigo-700 underline"
              onClick={() => changeBlocked(blocked.filter((d) => d !== date))}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>

      <ErrorMessage message={error} />
      <SuccessMessage message={saved ? "Availability saved" : ""} />
      <Button type="submit" disabled={pending}>
        Save availability
      </Button>
    </form>
  );
}
