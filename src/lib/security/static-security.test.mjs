import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
const root = process.cwd();
const read = (path) => readFileSync(join(root, path), 'utf8');

test('service-role secret exists only in a server-only module and is not carried in shared config', () => {
  const config = read('src/config/project.ts');
  const admin = read('src/lib/supabase/admin.ts');
  assert.doesNotMatch(config, /serviceRoleKey|SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(admin, /^import ['"]server-only['"]/);
  assert.match(admin, /SUPABASE_SERVICE_ROLE_KEY/);
  const components = join(root, 'src/components');
  const find = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? find(path) : entry.name.endsWith('.tsx') ? [path] : [];
  });
  for (const file of find(components)) {
    const text = readFileSync(file, 'utf8');
    assert.doesNotMatch(text, /SUPABASE_SERVICE_ROLE_KEY|createSupabaseAdminClient/, file);
  }
});

test('user-authored content is rendered as React text, without raw HTML injection', () => {
  const files = [
    'src/lib/knowledge/markdown.tsx',
    'src/components/discussions/DiscussionsClient.tsx',
    'src/components/reports/MyReportsClient.tsx',
    'src/components/admin/AdminModerationClient.tsx',
  ];
  for (const file of files) assert.doesNotMatch(read(file), /dangerouslySetInnerHTML/);
  assert.match(read('src/lib/knowledge/markdown.tsx'), /SafeMarkdown/);
});

test('avatar pipeline validates, decodes, crops and re-encodes on the server', () => {
  const source = read('src/app/actions/account.ts');
  assert.match(source, /import sharp from 'sharp'/);
  assert.match(source, /sharp\(input, \{ failOn: 'error' \}\)/);
  assert.match(source, /const squareSide = Math\.min\(metadata\.width, metadata\.height\)/);
  assert.match(source, /\.rotate\(\)/);
  assert.match(source, /\.resize\(squareSide, squareSide/);
  assert.match(source, /\.webp\(/);
  assert.match(read('supabase/migrations/008_secure_avatar_access.sql'), /drop policy if exists avatars_insert_own_folder/);
});

test('X-ray uploads stay local and require an owner-configured file-size limit', () => {
  const classifier = read('src/components/home/ModelClassifier.tsx');
  const validation = read('src/lib/classifier/image-validation.ts');
  const config = read('src/config/project.ts');
  assert.match(classifier, /hasSafeDecodedXrayDimensions/);
  assert.match(classifier, /classifier.fileLimitNotConfigured/);
  assert.match(validation, /Number.isSafeInteger\(width\)/);
  assert.match(config, /MAX_XRAY_IMAGE_MB/);
  assert.match(config, /: null/);
  assert.doesNotMatch(classifier, /DEFAULT_MAX_IMAGE_BYTES/);
  assert.doesNotMatch(classifier, /fetch\([^\n]*(?:image|file|upload)/i);
});

test('metrics RPC is security-definer, search-path hardened and checks admin or verified doctor', () => {
  const sql = read('supabase/migrations/004_metrics_and_audit_rpc.sql');
  assert.match(sql, /function public\.get_model_metrics\(from_date timestamptz\)[\s\S]*?security definer[\s\S]*?set search_path = ''/i);
  assert.match(sql, /if not app_private\.is_admin\(\) and not app_private\.is_verified_doctor\(\)/);
  assert.match(sql, /'Other \/ not supported'/);
});

test('rate limiting and database patient-data rejection remain migration-enforced', () => {
  const sql = read('supabase/migrations/003_triggers_rate_limits_notifications_audit.sql') + read('supabase/migrations/010_discussion_trending_and_privacy_hardening.sql');
  assert.match(sql, /if tg_table_name = 'posts'[\s\S]*?v_limit := 5/);
  assert.match(sql, /elsif tg_table_name = 'comments'[\s\S]*?v_limit := 20/);
  assert.match(sql, /elsif tg_table_name = 'error_reports'[\s\S]*?v_limit := 5/);
  assert.match(sql, /create trigger posts_reject_patient_data/);
  assert.match(sql, /create trigger error_reports_reject_patient_data/);
});

test('redirect and origin checks are strict and callback does not trust request Host', () => {
  const origin = read('src/lib/auth-api.ts');
  const callback = read('src/app/auth/callback/route.ts');
  assert.match(origin, /isSameOriginWrite/);
  assert.match(callback, /const siteUrl = getSiteUrl\(\)/);
  assert.doesNotMatch(callback, /new URL\([^\n]*request\.url/);
});

test('auth and account failures do not pass raw provider/database errors to the browser', () => {
  const files = [
    'src/app/api/auth/login/route.ts',
    'src/app/api/auth/register/route.ts',
    'src/app/api/auth/reset-password/route.ts',
    'src/app/actions/account.ts',
  ];
  for (const file of files) {
    const text = read(file);
    assert.doesNotMatch(text, /message:\s*error\.message/);
    assert.doesNotMatch(text, /jsonError\(error\.message/);
  }
});

test('final SQL hardening confirms admin email, active portal state and article PII trigger', () => {
  const sql = read('supabase/migrations/012_security_hardening.sql');
  assert.match(sql, /u\.email_confirmed_at is not null/);
  assert.match(sql, /p\.suspended is false/);
  assert.match(sql, /app_private\.is_active_portal_user\(\)/);
  assert.match(sql, /articles_reject_patient_data/);
});

test('report form starts empty and the classifier report link does not prefill AI output', () => {
  const form = read('src/components/reports/ReportForm.tsx');
  const page = read('src/app/(portal)/portal/report/page.tsx');
  const classifier = read('src/components/home/ModelClassifier.tsx');
  assert.match(form, /useState\(''\)/);
  assert.match(form, /value=\{predicted\}/);
  assert.doesNotMatch(page, /searchParams|predicted/);
  assert.doesNotMatch(classifier, /predicted=/);
});

test('portal author phone disclosure is gated by get_visible_phone and does not select private email or registration number', () => {
  const action = read('src/app/actions/profile-card.ts');
  assert.match(action, /rpc\('get_visible_phone'/);
  assert.doesNotMatch(action, /from\('profile_private'\)|registration_number|\.select\([^\n]*email/);
});

test('unread badge does not replace real counts with an unrequested numeric cap', () => {
  const bell = read('src/components/notifications/NotificationBell.tsx');
  assert.match(bell, /\{unreadCount\}/);
  assert.doesNotMatch(bell, /99\+/);
});

test('article reading time is explicit editor input, not a guessed application default', () => {
  const action = read('src/app/actions/admin.ts');
  const form = read('src/components/admin/AdminKnowledgeForm.tsx');
  const migration = read('supabase/migrations/013_editor_supplied_article_read_time.sql');
  assert.match(action, /readTimeMinutes/);
  assert.match(form, /Reading time/);
  assert.match(migration, /alter column read_time_minutes drop default/i);
  assert.doesNotMatch(action, /words\s*\/\s*200|Math\.ceil/);
});
