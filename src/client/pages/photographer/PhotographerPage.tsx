import { useState } from "react";
import { Link, useParams } from "react-router";
import type { Photographer } from "../../../shared/photographer";
import { Loading, Select } from "../../components/ui";
import { formatLength, formatMoney, formatTime } from "../../format";
import { useApi } from "../../useApi";
import { SlotPicker } from "./SlotPicker";

export function PhotographerPage() {
  const { id = "" } = useParams();
  const { data, error } = useApi<{ photographer: Photographer }>(`/photographers/${encodeURIComponent(id)}`);
  if (!data) return <Loading error={error} />;
  // The key resets the selection when moving between photographers.
  return <Profile key={data.photographer.id} photographer={data.photographer} />;
}

function Profile({ photographer }: { photographer: Photographer }) {
  const [length, setLength] = useState(photographer.sessionLengths[0] ?? 60);
  const [startsAt, setStartsAt] = useState<string>();

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <Link to="/" className="text-sm text-indigo-700 underline">
        All photographers
      </Link>
      <div>
        <h1 className="text-2xl font-semibold">{photographer.name}</h1>
        <p className="text-slate-600">
          {photographer.city} · {formatMoney(photographer.hourlyRateCents)}/hour
        </p>
        <p className="mt-2">{photographer.bio}</p>
      </div>
      <Select
        label="Session length"
        value={length}
        onChange={(e) => {
          setLength(Number(e.target.value));
          setStartsAt(undefined);
        }}
      >
        {photographer.sessionLengths.map((minutes) => (
          <option key={minutes} value={minutes}>
            {formatLength(minutes)}
          </option>
        ))}
      </Select>
      <p className="text-sm text-slate-600">Times are shown in the photographer's time zone ({photographer.timezone}).</p>
      <SlotPicker
        key={length}
        photographer={photographer}
        length={length}
        selected={startsAt}
        onSelect={setStartsAt}
      />
      {startsAt && (
        <p className="rounded-md bg-slate-100 p-3 text-sm">
          Selected {formatTime(startsAt, photographer.timezone)}. The booking form is coming next.
        </p>
      )}
    </div>
  );
}
