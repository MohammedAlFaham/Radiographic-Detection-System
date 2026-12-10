'use client';

import type { ReactNode } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

type Item = { type: string; count: number };
type Month = { month: string; count: number };

function ChartCard({ title, children, empty }: { title: string; children: ReactNode; empty: boolean }) {
  return <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
    <h2 className="text-base font-semibold">{title}</h2>
    {empty ? <p className="mt-5 text-sm text-muted-foreground">No data yet</p> : <div className="mt-4 h-64">{children}</div>}
  </section>;
}

export function AdminOverviewCharts({ reports, discussions }: { reports: Item[]; discussions: Month[] }) {
  return <div className="grid gap-4 xl:grid-cols-2">
    <ChartCard title="Reports by type" empty={!reports.length}>
      <ResponsiveContainer width="100%" height="100%"><BarChart data={reports} margin={{ top: 8, right: 12, left: 0, bottom: 36 }}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" /><XAxis dataKey="type" angle={-25} textAnchor="end" interval={0} height={60} tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} /><YAxis allowDecimals={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} /><Tooltip contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12, color: 'var(--foreground)' }} /><Bar dataKey="count" name="Reports" fill="var(--chart-1)" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer>
    </ChartCard>
    <ChartCard title="Discussions per month" empty={!discussions.length}>
      <ResponsiveContainer width="100%" height="100%"><BarChart data={discussions} margin={{ top: 8, right: 12, left: 0, bottom: 12 }}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" /><XAxis dataKey="month" tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} /><YAxis allowDecimals={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} /><Tooltip contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12, color: 'var(--foreground)' }} /><Bar dataKey="count" name="Discussions" fill="var(--chart-2)" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer>
    </ChartCard>
  </div>;
}
