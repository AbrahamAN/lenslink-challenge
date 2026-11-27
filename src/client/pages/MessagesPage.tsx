import { DateTime } from "luxon";
import type { Message } from "../../shared/booking";
import { Loading } from "../components/ui";
import { useApi } from "../useApi";

/** The mock outbox: what would have been emailed or texted to this user. */
export function MessagesPage() {
  const { data, error } = useApi<{ messages: Message[] }>("/messages");
  if (!data) return <Loading error={error} />;

  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <h1 className="text-2xl font-semibold">Messages</h1>
      <p className="text-sm text-slate-600">
        Demo outbox. These emails and texts are shown here instead of being sent.
      </p>
      {data.messages.length === 0 && <p className="text-slate-500">No messages yet.</p>}
      <ul className="space-y-2">
        {data.messages.map((message) => (
          <li key={message.id} className="rounded-lg border border-slate-200 bg-white p-3 text-sm">
            <p className="text-xs text-slate-500">
              <span className="font-semibold uppercase">{message.channel}</span> to {message.recipient} ·{" "}
              {DateTime.fromISO(message.createdAt).setLocale("en-US").toLocaleString(DateTime.DATETIME_MED)}
            </p>
            <h2 className="font-medium">{message.subject}</h2>
            <p className="break-words whitespace-pre-line text-slate-700">{message.body}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
