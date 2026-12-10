import { PortalScanPage } from "@/components/classifier/PortalScanPage";
import { getPublicClassifierConfig } from "@/lib/classifier/public-config";
import { getCurrentAccount } from "@/lib/supabase/account";

export default async function Page() {
  const account = await getCurrentAccount();
  const canReview = Boolean(
    account?.user && account.profile && !account.profile.suspended && !account.profile.is_admin &&
    account.profile.verification_status === "verified_doctor",
  );
  return <PortalScanPage classifierConfig={getPublicClassifierConfig()} canReview={canReview} />;
}
