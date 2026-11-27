import { DateTime } from "luxon";
import type { ReactNode } from "react";

type Props = {
  /** YYYY-MM */
  month: string;
  onMonthChange: (month: string) => void;
  minMonth?: string;
  maxMonth?: string;
  renderDay: (date: string, dayOfMonth: number) => ReactNode;
};

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** A plain month grid. Callers decide what each day looks like. */
export function MonthCalendar({ month, onMonthChange, minMonth, maxMonth, renderDay }: Props) {
  // UTC because this is calendar arithmetic only: no instants are involved.
  const first = DateTime.fromFormat(month, "yyyy-MM", { zone: "utc" }).setLocale("en-US");
  const shift = (months: number) => onMonthChange(first.plus({ months }).toFormat("yyyy-MM"));
  const arrow = "rounded-md border border-slate-300 bg-white px-3 py-1 disabled:opacity-40";

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <button type="button" className={arrow} onClick={() => shift(-1)} disabled={!!minMonth && month <= minMonth}>
          <span aria-hidden>‹</span>
          <span className="sr-only">Previous month</span>
        </button>
        <h3 className="font-medium">{first.toFormat("LLLL yyyy")}</h3>
        <button type="button" className={arrow} onClick={() => shift(1)} disabled={!!maxMonth && month >= maxMonth}>
          <span aria-hidden>›</span>
          <span className="sr-only">Next month</span>
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-sm">
        {WEEKDAYS.map((day) => (
          <div key={day} className="text-xs text-slate-500">
            {day}
          </div>
        ))}
        {Array.from({ length: first.weekday - 1 }, (_, i) => (
          <div key={`blank-${i}`} />
        ))}
        {Array.from({ length: first.daysInMonth ?? 0 }, (_, i) => {
          const date = first.plus({ days: i }).toFormat("yyyy-MM-dd");
          return <div key={date}>{renderDay(date, i + 1)}</div>;
        })}
      </div>
    </div>
  );
}
