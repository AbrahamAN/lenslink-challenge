/** Fills the stars proportionally, so an average of 4.5 never looks like a perfect score. */
export function Stars({ rating }: { rating: number }) {
  return (
    <span
      role="img"
      aria-label={`${Number(rating.toFixed(1))} out of 5 stars`}
      className="relative inline-block whitespace-nowrap text-slate-300"
    >
      ★★★★★
      <span className="absolute inset-y-0 left-0 overflow-hidden text-amber-500" style={{ width: `${rating * 20}%` }}>
        ★★★★★
      </span>
    </span>
  );
}
