"use client";

import PageHeader, { Skeleton } from "../../components/PageHeader";
import SegmentedControl from "../../components/SegmentedControl";
import Link from "next/link";
import DetailedDashboard from "./DetailedDashboard";
import { useProfile } from "../../context/useProfile";
import { SUPPORTED_PLATFORMS } from "../../config/platforms";

function DetailedData() {
  const { ready, activePlatform: preferred, handles, setActivePlatform } = useProfile();
  const connected = SUPPORTED_PLATFORMS.filter(({ id }) => handles[id]);
  const activePlatform = handles[preferred] ? preferred : (connected[0]?.id ?? preferred);
  const platform = SUPPORTED_PLATFORMS.find(({ id }) => id === activePlatform);
  const handle = handles[activePlatform];

  return (
    <>
      <PageHeader title="Platform details" subtitle="Review ratings, submissions and solved problems by profile.">
        {connected.length > 0 && (
          <SegmentedControl label="Platform" value={activePlatform}
            options={connected.map(({ id, label }) => ({ value: id, label }))} onChange={setActivePlatform} />
        )}
      </PageHeader>

      {!ready ? (
        <Skeleton label="Loading saved profiles" />
      ) : handle ? (
        <DetailedDashboard
          key={`${activePlatform}:${handle}`}
          handle={handle}
          platform={activePlatform}
          title={platform?.label ?? activePlatform}
        />
      ) : (
        <div className="status-panel">
          <Link className="text-link" href="/#profiles">Add a profile</Link> to view its stats and activity.
        </div>
      )}
    </>
  );
}

export default DetailedData;
