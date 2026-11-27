import { useState } from "react";
import type { OpenDay, Photographer } from "../../../shared/photographer";
import { MonthCalendar } from "../../components/MonthCalendar";
import { Loading } from "../../components/ui";
import { formatDate, formatTime } from "../../format";
import { useApi } from "../../useApi";

type Props = {
  photographer: Photographer;
  length: number;
  /** The chosen start time (UTC ISO string). */
  selected: string | undefined;
  onSelect: (startsAt: string | undefined) => void;
};

/** Calendar of dates with open times, then the times for the chosen date. */
export function SlotPicker({ photographer, length, selected, onSelect }: Props) {
  const { data, error } = useApi<{ days: OpenDay[] }>(`/photographers/${photographer.id}/slots?length=${length}`);
  const [pickedDate, setPickedDate] = useState<string>();
  const [pickedMonth, setPickedMonth] = useState<string>();

  if (!data) return <Loading error={error} />;

  const firstDay = data.days[0];
  const lastDay = data.days.at(-1);
  if (!firstDay || !lastDay) return <p>No open times for this session length in the next 60 days.</p>;

  const monthOf = (date: string) => date.slice(0, 7);
  const month = pickedMonth ?? monthOf(firstDay.date);
  const day = data.days.find((d) => d.date === pickedDate);
  const openDates = new Set(data.days.map((d) => d.date));

  return (
    <div className="space-y-4">
      <MonthCalendar
        month={month}
        onMonthChange={setPickedMonth}
        minMonth={monthOf(firstDay.date)}
        maxMonth={monthOf(lastDay.date)}
        renderDay={(date, dayOfMonth) =>
          openDates.has(date) ? (
            <button
              type="button"
              aria-pressed={date === day?.date}
              aria-label={formatDate(date)}
              onClick={() => {
                setPickedDate(date);
                onSelect(undefined);
              }}
              className="w-full rounded-md bg-indigo-100 py-2 font-medium text-indigo-900 hover:bg-indigo-200 aria-pressed:bg-indigo-600 aria-pressed:text-white"
            >
              {dayOfMonth}
            </button>
          ) : (
            <span className="block py-2 text-slate-400">{dayOfMonth}</span>
          )
        }
      />

      {day ? (
        <div>
          <h3 className="mb-2 font-medium">{formatDate(day.date)}</h3>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {day.startTimes.map((startsAt) => (
              <button
                key={startsAt}
                type="button"
                aria-pressed={startsAt === selected}
                onClick={() => onSelect(startsAt)}
                className="rounded-md border border-slate-300 bg-white py-2 text-sm aria-pressed:border-indigo-600 aria-pressed:bg-indigo-600 aria-pressed:text-white"
              >
                {formatTime(startsAt, photographer.timezone)}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-sm text-slate-600">Choose a highlighted date.</p>
      )}
    </div>
  );
}
