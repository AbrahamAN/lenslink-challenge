import { useState } from "react";
import { Link, useParams } from "react-router";
import type { Photographer } from "../../../shared/photographer";
import { Rating } from "../../components/Rating";
import { Loading, Select } from "../../components/ui";
import { formatLength, formatMoney } from "../../format";
import { useApi } from "../../useApi";
import { BookingForm } from "./BookingForm";
import { Reviews } from "./Reviews";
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
  /** Increases to reload the open times after a booking conflict. */
  const [slotsVersion, setSlotsVersion] = useState(0);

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
        <Rating rating={photographer.rating} />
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
        key={`${length}-${slotsVersion}`}
        photographer={photographer}
        length={length}
        selected={startsAt}
        onSelect={setStartsAt}
      />
      <BookingForm
        photographer={photographer}
        length={length}
        startsAt={startsAt}
        onConflict={() => {
          setStartsAt(undefined);
          setSlotsVersion((version) => version + 1);
        }}
      />
      <Reviews photographerId={photographer.id} />
    </div>
  );
}
