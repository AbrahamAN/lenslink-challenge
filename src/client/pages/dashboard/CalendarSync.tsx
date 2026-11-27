import { useState } from "react";
import { api } from "../../api";
import { Button, ErrorMessage } from "../../components/ui";

/** One-way sync: calendar apps read a secret feed address (ASSUMPTIONS C30). */
export function CalendarSync() {
  const [path, setPath] = useState<string>();
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const show = () =>
    api<{ path: string }>("/photographer/calendar", { method: "POST" })
      .then((data) => setPath(data.path))
      .catch((failure: Error) => setError(failure.message));

  const url = path && `${window.location.origin}${path}`;
  const link = "rounded-md border border-slate-300 px-3 py-1";

  return (
    <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-3 text-sm">
      <h2 className="text-base font-semibold">Sync with Google or Apple Calendar</h2>
      <ErrorMessage message={error} />
      {!url ? (
        <Button type="button" onClick={show}>
          Show my calendar link
        </Button>
      ) : (
        <>
          <p className="text-slate-600">Keep this address private: anyone who has it can read your bookings.</p>
          <input
            readOnly
            aria-label="Calendar feed address"
            value={url}
            onFocus={(e) => e.target.select()}
            className="w-full rounded-md border border-slate-300 px-2 py-1"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={link}
              onClick={() => navigator.clipboard.writeText(url).then(() => setCopied(true))}
            >
              {copied ? "Copied" : "Copy address"}
            </button>
            {/* webcal:// opens the subscribe dialog in Apple Calendar. */}
            <a className={link} href={url.replace(/^https?:/, "webcal:")}>
              Subscribe in Apple Calendar
            </a>
            <a className={link} href={path} download="lenslink.ics">
              Download .ics file
            </a>
          </div>
          <p className="text-slate-600">
            Google Calendar: choose Other calendars, then From URL, and paste the address. Google can only read a public
            address, so on a local install use Settings, then Import, with the downloaded file.
          </p>
        </>
      )}
    </section>
  );
}
