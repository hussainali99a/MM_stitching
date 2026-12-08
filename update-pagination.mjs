import fs from 'node:fs';

const file = 'src/services/businessData.ts';
const original = fs.readFileSync(file, 'utf8');
let source = original;

const helper = `
const DATABASE_PAGE_SIZE = 100

async function fetchAllRows<T>(
  query: (from: number, to: number) => PromiseLike<{
    data: T[] | null
    error: { message: string; code?: string; hint?: string } | null
  }>,
): Promise<{ data: T[]; error: null }> {
  const rows: T[] = []
  let offset = 0

  while (true) {
    const result = await query(
      offset,
      offset + DATABASE_PAGE_SIZE - 1,
    )

    throwOnError(result.error)

    const page = result.data ?? []
    if (page.length === 0) break

    rows.push(...page)
    offset += page.length
  }

  return { data: rows, error: null }
}

`;

if (source.includes('async function fetchAllRows')) {
  throw new Error('Pagination already exists. No changes made.');
}

const marker = 'export async function loadBusinessData(';

if (!source.includes(marker)) {
  throw new Error('Expected function not found.');
}

source = source.replace(marker, helper + marker);

const tables = [
  'customers',
  'bookings',
  'booking_items',
  'booking_measurement_snapshots',
  'garment_customizations',
  'invoices',
  'payments',
  'measurement_versions',
  'measurement_profiles',
  'measurement_values',
];

for (const table of tables) {
  const pattern = new RegExp(
    "supabase\\.from\\('" + table +
    "'\\)[\\s\\S]*?(?=,\\r?\\n\\s*supabase\\.from)"
  );

  const match = source.match(pattern);

  if (!match) {
    throw new Error('Query not found: ' + table);
  }

  const replacement =
    'fetchAllRows((from, to) => ' +
    match[0].trimEnd() +
    "\n      .order('id', { ascending: true })" +
    '\n      .range(from, to))';

  source = source.replace(match[0], replacement);
}

const backup = file + '.pagination.bak';

if (fs.existsSync(backup)) {
  throw new Error('Backup already exists. No changes made.');
}

fs.copyFileSync(file, backup);
fs.writeFileSync(file, source);

console.log('Pagination implemented for all 10 business tables.');
console.log('Backup created: ' + backup);
