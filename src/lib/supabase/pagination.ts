import 'server-only';

/** Supabase Data API requests are paginated; this helper reads until the last page. */
const DATABASE_PAGE_SIZE = 500;

type PageResponse<T> = {
  data: T[] | null;
  error: { message: string } | null;
};

export async function fetchAllSupabasePages<T>(
  loadPage: (from: number, to: number) => PromiseLike<PageResponse<T>>,
): Promise<{ data: T[]; error: { message: string } | null }> {
  const rows: T[] = [];
  for (let from = 0; ; from += DATABASE_PAGE_SIZE) {
    const { data, error } = await loadPage(from, from + DATABASE_PAGE_SIZE - 1);
    if (error) return { data: [], error };
    const page = data ?? [];
    rows.push(...page);
    if (page.length < DATABASE_PAGE_SIZE) break;
  }
  return { data: rows, error: null };
}

export function chunkValues<T>(values: readonly T[], size: number): T[][] {
  if (!Number.isSafeInteger(size) || size < 1) throw new RangeError('Chunk size must be a positive integer.');
  const chunks: T[][] = [];
  for (let index = 0; index < values.length; index += size) {
    chunks.push(values.slice(index, index + size));
  }
  return chunks;
}
