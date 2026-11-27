import { Link } from "react-router";
import type { Photographer } from "../../shared/photographer";
import { Rating } from "../components/Rating";
import { Loading } from "../components/ui";
import { formatMoney } from "../format";
import { useApi } from "../useApi";

export function PhotographersPage() {
  const { data, error } = useApi<{ photographers: Photographer[] }>("/photographers");
  if (!data) return <Loading error={error} />;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Photographers</h1>
      {data.photographers.length === 0 && <p>No photographers yet.</p>}
      <ul className="grid gap-3 sm:grid-cols-2">
        {data.photographers.map((p) => (
          <li key={p.id}>
            <Link
              to={`/photographers/${p.id}`}
              className="block h-full rounded-lg border border-slate-200 bg-white p-4 hover:border-indigo-400"
            >
              <h2 className="font-semibold">{p.name}</h2>
              <p className="text-sm text-slate-600">
                {p.city} · {formatMoney(p.hourlyRateCents)}/hour
              </p>
              <Rating rating={p.rating} />
              <p className="mt-2 text-sm">{p.bio}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
