import type { Photographer } from "../../shared/photographer";
import { Stars } from "./Stars";

export function Rating({ rating }: { rating: Photographer["rating"] }) {
  if (!rating) return <p className="text-sm text-slate-500">No reviews yet</p>;
  return (
    <p className="text-sm">
      <Stars rating={rating.average} /> {rating.average.toFixed(1)} ({rating.count} review
      {rating.count > 1 ? "s" : ""})
    </p>
  );
}
