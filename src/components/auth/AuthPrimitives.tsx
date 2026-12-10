import type { ReactNode } from 'react';

export function AuthPanel({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-2xl items-center justify-center px-4 py-12 sm:px-6">
      <section className="w-full rounded-3xl border border-border bg-card p-6 shadow-soft sm:p-9">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Radiographic Detection System</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-foreground">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
        <div className="mt-7">{children}</div>
      </section>
    </main>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-foreground">{label}</span>
      {children}
      {hint ? <span className="block text-xs leading-5 text-muted-foreground">{hint}</span> : null}
    </label>
  );
}

export const inputClass = 'min-h-11 w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-ring/20';

export function FormMessage({ children, error = false }: { children: ReactNode; error?: boolean }) {
  if (!children) return null;
  return <p role="status" className={`rounded-xl border px-3.5 py-3 text-sm leading-6 ${error ? 'border-destructive/40 bg-destructive/10 text-destructive' : 'border-primary/30 bg-secondary text-secondary-foreground'}`}>{children}</p>;
}

export function SubmitButton({ children, pending }: { children: ReactNode; pending: boolean }) {
  return <button type="submit" disabled={pending} className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-soft transition-[transform,opacity,box-shadow] duration-200 hover:scale-[1.01] hover:shadow-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60">{pending ? 'Please wait…' : children}</button>;
}
