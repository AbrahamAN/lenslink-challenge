import type { Availability, Photographer } from "../../../shared/photographer";
import { Loading } from "../../components/ui";
import { useApi } from "../../useApi";
import { AvailabilityForm } from "./AvailabilityForm";
import { ProfileForm } from "./ProfileForm";

export function SetupPage() {
  const { data, error, reload } = useApi<{ profile: Photographer | null; availability: Availability }>(
    "/photographer",
  );
  if (!data) return <Loading error={error} />;

  return (
    <div className="mx-auto max-w-lg space-y-10">
      <ProfileForm profile={data.profile} onSaved={reload} />
      {data.profile ? (
        <AvailabilityForm availability={data.availability} />
      ) : (
        <p className="text-slate-600">Save your profile to set your availability and appear to clients.</p>
      )}
    </div>
  );
}
