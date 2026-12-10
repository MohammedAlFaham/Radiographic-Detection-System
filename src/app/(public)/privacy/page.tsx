import { projectConfig } from "@/config/project";

export default function PrivacyPage() {
  const apiMode = projectConfig.classifier.mode === "api";
  const apiUrlConfigured = Boolean(projectConfig.classifier.apiUrl.trim());
  return (
    <main className="mx-auto max-w-4xl px-5 py-16 sm:px-8">
      <h1 className="text-3xl font-semibold tracking-tight">Privacy Policy</h1>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">Editable project placeholder. Review and replace this text before collecting real user information.</p>
      <section className="mt-8 space-y-5 rounded-2xl border border-border bg-card p-6 leading-7">
        <h2 className="text-lg font-semibold">Account information</h2>
        <p>The platform stores your name, username, professional role, designation, hospital or clinic, city and state. Email address and phone number are held in a private account record; your email is shown to you in account settings, and your contact details are not public. Medical registration numbers are reserved for administrator verification and are not available through the authenticated user-facing API.</p>
        <h2 className="text-lg font-semibold">Profile photos</h2>
        <p>Profile photos are optional. Supported JPG, PNG and WebP uploads are limited to 2 MB, re-encoded to remove embedded metadata, and stored in a private avatar bucket. Do not upload patient images, X-rays or identity documents.</p>
        <h2 className="text-lg font-semibold">X-ray processing</h2>
        {apiMode ? (
          apiUrlConfigured ? (
            <p>When API mode is active and the model service is available, selecting Analyze sends the selected X-ray over HTTPS to the configured model server for in-memory prediction. The NeuroForge inference application does not save the image. The model host and its infrastructure may process connection metadata; review the host's terms, logs, region and retention settings before enabling this mode. If the service is unavailable, analysis is disabled and no X-ray is sent. Do not upload identifiable patient images.</p>
          ) : (
            <p>API mode is selected, but API_MODEL_URL is not configured. Analysis is unavailable and no X-ray is sent while the endpoint is missing. Configure and review the model host's privacy, logs, region and retention settings before enabling this mode. Do not upload identifiable patient images.</p>
          )
        ) : (
          <p>In Teachable Machine mode, the X-ray is analysed in your browser and is not uploaded to or stored by this website. The browser downloads the model files separately; the selected X-ray itself remains in the browser.</p>
        )}
        <h2 className="text-lg font-semibold">Discussions and reports</h2>
        <p>Discussion posts, comments, issue reports and doctor-confirmed scan review fields are stored to operate the platform. Do not include patient information. Scan review records do not include X-ray images or patient identity fields.</p>
        <h2 className="text-lg font-semibold">Owner action required</h2>
        <p>Replace this placeholder with final details about data-controller identity, legal basis, retention, hosting, processors, user rights, contact details and jurisdiction-specific obligations.</p>
      </section>
    </main>
  );
}
