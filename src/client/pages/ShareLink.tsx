import { useState } from "react";
import { Link } from "react-router";

export function ShareLink({ token }: { token: string }) {
  const [copied, setCopied] = useState(false);
  const path = `/booking/${token}`;
  const url = `${window.location.origin}${path}`;

  const copy = () =>
    navigator.clipboard
      .writeText(url)
      .then(() => setCopied(true))
      // Without clipboard access the link is still visible to copy by hand.
      .catch(() => setCopied(false));

  return (
    <section className="space-y-1 rounded-lg border border-slate-200 bg-white p-3 text-sm">
      <h2 className="font-medium">Share this booking</h2>
      <p className="text-slate-600">Anyone with this link can see the date, address, names and a masked phone.</p>
      <Link to={path} className="block break-all text-indigo-700 underline">
        {url}
      </Link>
      <button type="button" onClick={copy} className="rounded-md border border-slate-300 px-3 py-1">
        {copied ? "Copied" : "Copy link"}
      </button>
    </section>
  );
}
