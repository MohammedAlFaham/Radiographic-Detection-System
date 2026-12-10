import { HomePage } from "@/components/home/HomePage";
import { projectConfig } from "@/config/project";
import { getPublicClassifierConfig } from "@/lib/classifier/public-config";
import { getCurrentAccount } from "@/lib/supabase/account";

export default async function Page() {
  const account = await getCurrentAccount();
  const classifierConfig = getPublicClassifierConfig();
  const isAuthenticated = Boolean(account?.user && account.profile && !account.profile.suspended);
  const isVerifiedDoctor = Boolean(
    isAuthenticated && account?.profile && !account.profile.is_admin &&
    account.profile.verification_status === "verified_doctor",
  );

  return (
    <HomePage
      demoVideoUrl={projectConfig.demoVideoUrl}
      modelMode={projectConfig.classifier.mode}
      classifierConfig={classifierConfig}
      isAuthenticated={isAuthenticated}
      isVerifiedDoctor={isVerifiedDoctor}
    />
  );
}
