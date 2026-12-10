export default function TermsPage() {
  return (
    <main className="mx-auto max-w-4xl px-5 py-16 sm:px-8">
      <h1 className="text-3xl font-semibold tracking-tight">Terms of Service</h1>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">Editable project placeholder. The project owner must review and replace this text before public launch.</p>
      <section className="mt-8 space-y-5 rounded-2xl border border-border bg-card p-6 leading-7">
        <h2 className="text-lg font-semibold">Purpose and limitations</h2>
        <p>This platform provides an AI-assisted chest X-ray screening aid for educational and professional collaboration. It does not provide a final diagnosis, replace clinical judgement, or replace examination by a qualified healthcare professional.</p>
        <h2 className="text-lg font-semibold">Professional use</h2>
        <p>Users must provide accurate professional account details, keep their account secure and share anonymised experiences only. Do not submit patient names, photos, phone numbers, hospital record numbers or other identifying information.</p>
        <h2 className="text-lg font-semibold">Responsible use</h2>
        <p>Model confidence is not model accuracy. All results require appropriate clinical review. The model may misclassify cases and may not support conditions outside its trained classes.</p>
        <h2 className="text-lg font-semibold">Owner action required</h2>
        <p>Replace this placeholder with reviewed terms, including contact information, acceptable-use rules, moderation procedures, account deletion details and any applicable legal requirements.</p>
      </section>
    </main>
  );
}
