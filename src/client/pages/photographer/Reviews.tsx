import type { PublicReview } from "../../../shared/review";
import { Stars } from "../../components/Stars";
import { Loading } from "../../components/ui";
import { useApi } from "../../useApi";

export function Reviews({ photographerId }: { photographerId: number }) {
  const { data, error } = useApi<{ reviews: PublicReview[] }>(`/photographers/${photographerId}/reviews`);
  if (!data) return <Loading error={error} />;
  if (data.reviews.length === 0) return null;

  return (
    <section className="space-y-2 border-t border-slate-200 pt-4">
      <h2 className="text-xl font-semibold">Reviews</h2>
      <ul className="space-y-2">
        {data.reviews.map((review) => (
          <li key={review.createdAt + review.reviewerName} className="rounded-lg border border-slate-200 bg-white p-3 text-sm">
            <Stars rating={review.rating} /> <span className="font-medium">{review.reviewerName}</span>
            <p className="break-words">{review.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
