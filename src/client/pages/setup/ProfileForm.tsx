import { useState } from "react";
import { profileSchema, SESSION_LENGTHS, type Photographer } from "../../../shared/photographer";
import { api } from "../../api";
import { Button, ErrorMessage, Field, Select, SuccessMessage, TextArea } from "../../components/ui";
import { formatLength } from "../../format";
import { useZodForm } from "../../useZodForm";

const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

export function ProfileForm({ profile, onSaved }: { profile: Photographer | null; onSaved: () => void }) {
  const [saved, setSaved] = useState(false);
  const currentZone = profile?.timezone ?? browserZone;
  // The saved zone may be an alias the browser does not list.
  const zones = [...new Set([currentZone, ...Intl.supportedValuesOf("timeZone")])].sort();

  const form = useZodForm(
    profileSchema,
    async (input) => {
      setSaved(false);
      await api("/photographer/profile", { method: "PUT", body: input });
      setSaved(true);
      onSaved();
    },
    (data) => ({ ...Object.fromEntries(data), sessionLengths: data.getAll("sessionLengths") }),
  );
  const lengthError = form.errorFor("sessionLengths");

  return (
    <form onSubmit={form.onSubmit} noValidate className="space-y-4">
      <h2 className="text-xl font-semibold">Profile</h2>
      <ErrorMessage message={form.formError} />
      <TextArea label="Bio" name="bio" defaultValue={profile?.bio} error={form.errorFor("bio")} />
      <Field label="City" name="city" defaultValue={profile?.city} error={form.errorFor("city")} />
      <Field
        label="Hourly rate (USD)"
        name="hourlyRate"
        type="number"
        inputMode="decimal"
        step="0.01"
        defaultValue={profile ? profile.hourlyRateCents / 100 : ""}
        error={form.errorFor("hourlyRate")}
      />
      <Select label="Time zone" name="timezone" defaultValue={currentZone} error={form.errorFor("timezone")}>
        {zones.map((zone) => (
          <option key={zone}>{zone}</option>
        ))}
      </Select>
      <fieldset>
        <legend className="mb-1 text-sm font-medium">Session lengths offered</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {SESSION_LENGTHS.map((minutes) => (
            <label key={minutes} className="flex items-center gap-2 py-1">
              <input
                type="checkbox"
                name="sessionLengths"
                value={minutes}
                defaultChecked={profile?.sessionLengths.includes(minutes)}
              />
              {formatLength(minutes)}
            </label>
          ))}
        </div>
        {lengthError && <p className="mt-1 text-sm text-red-700">{lengthError}</p>}
      </fieldset>
      <SuccessMessage message={saved ? "Profile saved" : ""} />
      <Button type="submit" disabled={form.pending}>
        Save profile
      </Button>
    </form>
  );
}
