import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const actionFile = readFileSync(join(root, 'src/app/actions/admin.ts'), 'utf8');
const layoutFile = readFileSync(join(root, 'src/app/(admin)/admin/layout.tsx'), 'utf8');
const apiRoot = readFileSync(join(root, 'src/app/api/admin/route.ts'), 'utf8');
const apiCatchAll = readFileSync(join(root, 'src/app/api/admin/[...path]/route.ts'), 'utf8');
const exportRoute = readFileSync(join(root, 'src/app/api/admin/exports/[dataset]/route.ts'), 'utf8');
const userDirectoryMigration = readFileSync(join(root, 'supabase/migrations/011_admin_user_directory.sql'), 'utf8');

function exportedActionBlocks(source) {
  const matches = [...source.matchAll(/^export async function ([A-Za-z0-9_]+)\(/gm)];
  return matches.map((match, index) => {
    const start = match.index;
    const end = matches[index + 1]?.index ?? source.length;
    return { name: match[1], body: source.slice(start, end) };
  });
}

test('every admin server action independently calls requireAdminAccount', () => {
  const blocks = exportedActionBlocks(actionFile);
  assert.ok(blocks.length >= 7, 'expected all admin server actions to be present');
  for (const block of blocks) {
    assert.match(block.body, /await requireAdminAccount\(\)/, `${block.name} is missing its server-side admin guard`);
  }
});

test('all /admin pages inherit a server-side admin guard from the route-group layout', () => {
  assert.match(layoutFile, /await requireAdminAccount\(\)/);
  assert.match(layoutFile, /Access denied/);
  const pages = [
    'src/app/(admin)/admin/page.tsx',
    'src/app/(admin)/admin/reports/page.tsx',
    'src/app/(admin)/admin/moderation/page.tsx',
    'src/app/(admin)/admin/users/page.tsx',
    'src/app/(admin)/admin/performance/page.tsx',
    'src/app/(admin)/admin/blind-spots/page.tsx',
    'src/app/(admin)/admin/knowledge/page.tsx',
    'src/app/(admin)/admin/knowledge/new/page.tsx',
    'src/app/(admin)/admin/knowledge/[id]/page.tsx',
    'src/app/(admin)/admin/audit/page.tsx',
  ];
  for (const page of pages) assert.ok(readFileSync(join(root, page), 'utf8').length > 0, `${page} is missing`);
});

test('admin root API, catch-all and CSV exports each check the server-side admin role', () => {
  assert.match(apiRoot, /await requireAdminAccount\(\)/);
  assert.match(apiRoot, /Access denied/);
  assert.match(apiCatchAll, /await requireAdminAccount\(\)/);
  assert.match(apiCatchAll, /Access denied/);
  assert.match(exportRoute, /await requireAdminAccount\(\)/);
  assert.match(exportRoute, /fetchAllPages/);
});

test('private user directory returns sensitive fields only after an active-admin check', () => {
  assert.match(userDirectoryMigration, /security definer/i);
  assert.match(userDirectoryMigration, /if not app_private\.is_admin\(\)/);
  assert.match(userDirectoryMigration, /registration_number/);
  assert.match(userDirectoryMigration, /revoke all on function public\.admin_list_users[\s\S]*?from public, anon/i);
});

test('service-role client is not imported into admin client components', () => {
  const componentsRoot = join(root, 'src/components/admin');
  const files = readdirSync(componentsRoot).filter((name) => name.endsWith('.tsx'));
  for (const name of files) {
    const source = readFileSync(join(componentsRoot, name), 'utf8');
    assert.doesNotMatch(source, /createSupabaseAdminClient|SUPABASE_SERVICE_ROLE_KEY/, `${name} references a server secret`);
  }
});
