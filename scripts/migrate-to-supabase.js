import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const ENV_PATH = path.join(ROOT_DIR, '.env.local');
const APP_JSX_PATH = path.join(ROOT_DIR, 'src', 'App.jsx');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const STORAGE_BUCKET = 'catalog-images';

const MIME_BY_EXT = {
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
};

async function loadEnvLocal() {
  try {
    const raw = await fs.readFile(ENV_PATH, 'utf8');
    const env = {};
    for (const line of raw.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/);
      if (!match) continue;
      let val = match[2].trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      env[match[1]] = val;
    }
    return env;
  } catch (err) {
    if (err.code === 'ENOENT') {
      throw new Error('.env.local not found. Create it with VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.');
    }
    throw err;
  }
}

function normalizeSupabaseUrl(rawUrl) {
  if (!rawUrl) return '';
  try {
    return new URL(String(rawUrl).trim()).origin;
  } catch {
    return String(rawUrl).trim();
  }
}

function extractCatalogItems(appSource) {
  const marker = 'const CATALOG_ITEMS = [';
  const startIdx = appSource.indexOf(marker);
  if (startIdx === -1) {
    throw new Error('Could not find CATALOG_ITEMS in src/App.jsx');
  }

  const arrayStart = startIdx + marker.length - 1;
  let depth = 0;
  let inString = null;
  let escaped = false;
  let arrayEnd = -1;

  for (let i = arrayStart; i < appSource.length; i += 1) {
    const ch = appSource[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === inString) {
        inString = null;
      }
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      inString = ch;
    } else if (ch === '[') {
      depth += 1;
    } else if (ch === ']') {
      depth -= 1;
      if (depth === 0) {
        arrayEnd = i;
        break;
      }
    }
  }

  if (arrayEnd === -1) {
    throw new Error('Could not find closing bracket for CATALOG_ITEMS array');
  }

  const arrayLiteral = appSource.slice(arrayStart, arrayEnd + 1);
  return vm.runInNewContext(`(${arrayLiteral})`, Object.create(null));
}

function getItemImages(item) {
  if (Array.isArray(item?.images) && item.images.length > 0) {
    return item.images;
  }
  return item?.image ? [item.image] : [];
}

async function main() {
  const env = await loadEnvLocal();
  const rawUrl = env.VITE_SUPABASE_URL || env.SUPABASE_URL;
  const supabaseUrl = normalizeSupabaseUrl(rawUrl);
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      'Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local'
    );
  }

  if (rawUrl && new URL(rawUrl).pathname !== '/') {
    console.warn(
      `Note: VITE_SUPABASE_URL contains a path (${new URL(rawUrl).pathname}). Using origin ${supabaseUrl}. Consider setting VITE_SUPABASE_URL=${supabaseUrl} in .env.local and Vercel.`
    );
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const appSource = await fs.readFile(APP_JSX_PATH, 'utf8');
  const items = extractCatalogItems(appSource);
  console.log(`Found ${items.length} catalog item(s) in src/App.jsx`);

  const rows = [];

  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    const localImages = getItemImages(item);
    const uploadedUrls = [];

    for (const imgPath of localImages) {
      if (/^https?:\/\//i.test(imgPath)) {
        uploadedUrls.push(imgPath);
        continue;
      }

      const relPath = imgPath.replace(/^\/+/, '');
      const diskPath = path.join(PUBLIC_DIR, relPath);
      const storagePath = path.basename(relPath);
      const ext = path.extname(storagePath).toLowerCase();
      const contentType = MIME_BY_EXT[ext] || 'application/octet-stream';

      const fileBuffer = await fs.readFile(diskPath);
      const { error: uploadError } = await supabase.storage
        .from(STORAGE_BUCKET)
        .upload(storagePath, fileBuffer, {
          contentType,
          upsert: true,
          cacheControl: '31536000',
        });

      if (uploadError) {
        throw new Error(
          `Failed to upload ${relPath} for "${item.id}": ${uploadError.message}`
        );
      }

      const { data: publicUrlData } = supabase.storage
        .from(STORAGE_BUCKET)
        .getPublicUrl(storagePath);

      uploadedUrls.push(publicUrlData.publicUrl);
      console.log(`  Uploaded: ${relPath} -> ${STORAGE_BUCKET}/${storagePath}`);
    }

    rows.push({
      id: item.id,
      title: item.title,
      category: item.category,
      images: uploadedUrls,
      description: item.description,
      price: null,
      lead_time: item.leadTime || '3–5 days',
      colors: Array.isArray(item.colors) ? item.colors : [],
      customizable: item.customizable ?? true,
      featured: item.featured ?? false,
      is_visible: true,
      sort_order: index,
    });
  }

  const { data: upserted, error: upsertError } = await supabase
    .from('catalog_items')
    .upsert(rows, { onConflict: 'id' })
    .select('id');

  if (upsertError) {
    throw new Error(`Upsert into catalog_items failed: ${upsertError.message}`);
  }

  console.log(`\nMigration complete! Upserted ${upserted.length} item(s) into public.catalog_items.`);
}

main().catch((err) => {
  console.error(`Migration error: ${err.message}`);
  process.exit(1);
});
