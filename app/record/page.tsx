import { pageHeading } from "@/apiway-kit/design-system";
import { Recorder } from "@/components/recorder/Recorder";
import { Shell } from "@/components/Shell";

export default function RecordPage() {
  return (
    <Shell active="home" back={{ href: "/", label: "My recordings" }}>
      <h1 className={pageHeading}>New recording</h1>
      <Recorder />
    </Shell>
  );
}
