import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import sharp from 'sharp';

const STORAGE_BUCKET = 'catalog-images';
const TARGET_WIDTH = 800;
const TARGET_HEIGHT = 1000;
const DEFAULT_CATEGORIES = [
  'Bags & Pouches',
  'Gifts & Plushies',
  'Home Decor',
  'Wearables',
];
const GEMINI_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '10mb',
    },
  },
};

function sanitizeBaseName(filename = 'photo') {
  const withoutExt = String(filename)
    .replace(/\.[^/.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return withoutExt || 'crochet-item';
}

function decodeDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string' || !dataUrl.trim()) {
    throw new Error('Missing image dataUrl');
  }
  const match = dataUrl.match(/^data:[^;]+;base64,(.+)$/s);
  const base64 = match ? match[1] : dataUrl;
  return Buffer.from(base64, 'base64');
}

async function processImageBuffer(inputBuffer) {
  return sharp(inputBuffer)
    .rotate()
    .resize(TARGET_WIDTH, TARGET_HEIGHT, {
      fit: 'cover',
      position: 'centre',
    })
    .flatten({ background: '#FAF0EB' })
    .toColorspace('srgb')
    .modulate({
      brightness: 1.05,
      saturation: 1.06,
    })
    .recomb([
      [1.03, 0, 0],
      [0, 1.01, 0],
      [0, 0, 0.96],
    ])
    .webp({ quality: 82 })
    .toBuffer();
}

function extractJsonObject(rawText) {
  if (!rawText) return null;
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned);
}

function sanitizeMetadata(raw, validCategories) {
  if (!raw || typeof raw !== 'object') return null;

  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  const description = typeof raw.description === 'string' ? raw.description.trim() : '';
  const leadTime =
    typeof raw.leadTime === 'string' && raw.leadTime.trim()
      ? raw.leadTime.trim()
      : '3–5 days';

  const category = validCategories.includes(raw.category)
    ? raw.category
    : validCategories[0];

  const colors = Array.isArray(raw.colors)
    ? raw.colors
        .filter(
          (c) =>
            c &&
            typeof c.name === 'string' &&
            c.name.trim() &&
            typeof c.hex === 'string' &&
            /^#[0-9A-Fa-f]{6}$/.test(c.hex.trim())
        )
        .map((c) => ({
          name: c.name.trim(),
          hex: c.hex.trim().toUpperCase(),
        }))
    : [];

  return {
    title,
    category,
    description,
    leadTime,
    colors,
  };
}

async function analyzeFirstImageWithGemini({
  webpBuffer,
  categories,
  existingColors,
  apiKey,
}) {
  const validCategories =
    Array.isArray(categories) && categories.length > 0
      ? categories.filter((c) => typeof c === 'string' && c.trim() && c !== 'All')
      : DEFAULT_CATEGORIES;

  const paletteReference =
    Array.isArray(existingColors) && existingColors.length > 0
      ? existingColors
          .filter((c) => c && typeof c.name === 'string' && typeof c.hex === 'string')
          .map((c) => `- ${c.name}: ${c.hex}`)
          .join('\n')
      : '(none provided)';

  const prompt = `You are a helpful assistant for a cozy handmade crochet shop called "Little Yarn Tales".
Carefully inspect this photo of a handmade crochet item and return ONLY a JSON object with this exact shape:
{
  "title": "clean, cute product title (3-5 words)",
  "category": "one of: ${validCategories.join(', ')}",
  "description": "warm, inviting 2-sentence boutique product description",
  "leadTime": "realistic handmade estimate such as '1–2 days', '2–3 days', '3–5 days', or '5–7 days'",
  "colors": [{ "name": "Color Name", "hex": "#RRGGBB" }]
}

Guidelines:
- Choose "category" strictly from this list: ${validCategories.map((c) => `"${c}"`).join(', ')}.
- Identify all prominent yarn colors visible on the crochet item (ignore the background wall/hand/props).
- Reuse matching color names and exact hex codes from this existing palette whenever applicable:
${paletteReference}
- If a yarn color is clearly not in the existing palette, create a clean, accurate name and #RRGGBB hex code.
- Return valid JSON only, with no markdown formatting or extra commentary.`;

  const response = await fetch(GEMINI_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: 'image/webp',
                data: webpBuffer.toString('base64'),
              },
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.4,
      },
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => '');
    throw new Error(
      `Gemini API returned ${response.status}: ${errorBody.slice(0, 300)}`
    );
  }

  const payload = await response.json();
  const textPart = payload?.candidates?.[0]?.content?.parts
    ?.map((p) => p.text)
    .filter(Boolean)
    .join('\n');

  const parsed = extractJsonObject(textPart);
  return sanitizeMetadata(parsed, validCategories);
}

function normalizeSupabaseUrl(rawUrl) {
  if (!rawUrl) return '';
  try {
    return new URL(String(rawUrl).trim()).origin;
  } catch {
    return String(rawUrl).trim();
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const supabaseUrl = normalizeSupabaseUrl(
    process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
  );
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!supabaseUrl || !serviceRoleKey) {
    return res.status(500).json({ error: 'Server Supabase configuration is missing' });
  }

  const authHeader = req.headers.authorization || req.headers.Authorization || '';
  const match = String(authHeader).match(/^Bearer\s+(.+)$/i);
  const token = match ? match[1].trim() : '';

  if (!token) {
    return res.status(401).json({ error: 'Missing Authorization Bearer token' });
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const { data: userData, error: authError } = await supabaseAdmin.auth.getUser(token);
  if (authError || !userData?.user) {
    return res.status(401).json({ error: 'Invalid or expired authorization token' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: 'Invalid JSON request body' });
    }
  }

  const {
    files,
    analyzeWithAI = false,
    existingColors = [],
    categories = DEFAULT_CATEGORIES,
  } = body || {};

  if (!Array.isArray(files) || files.length === 0) {
    return res.status(400).json({ error: 'Please provide at least one file in "files"' });
  }

  try {
    const uploadedUrls = [];
    let firstWebpBuffer = null;

    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      const inputBuffer = decodeDataUrl(file?.dataUrl);
      const webpBuffer = await processImageBuffer(inputBuffer);

      if (i === 0) {
        firstWebpBuffer = webpBuffer;
      }

      const uniqueId = crypto.randomBytes(4).toString('hex');
      const safeName = sanitizeBaseName(file?.filename);
      const storagePath = `${Date.now()}-${i + 1}-${uniqueId}-${safeName}.webp`;

      const { error: uploadError } = await supabaseAdmin.storage
        .from(STORAGE_BUCKET)
        .upload(storagePath, webpBuffer, {
          contentType: 'image/webp',
          upsert: false,
          cacheControl: '31536000',
        });

      if (uploadError) {
        throw new Error(`Storage upload failed for file ${i + 1}: ${uploadError.message}`);
      }

      const { data: publicUrlData } = supabaseAdmin.storage
        .from(STORAGE_BUCKET)
        .getPublicUrl(storagePath);

      uploadedUrls.push(publicUrlData.publicUrl);
    }

    let metadata = null;
    let aiWarning = null;

    if (analyzeWithAI && firstWebpBuffer) {
      const geminiApiKey = process.env.GEMINI_API_KEY;
      if (!geminiApiKey) {
        aiWarning = 'GEMINI_API_KEY is not configured on the server.';
      } else {
        try {
          metadata = await analyzeFirstImageWithGemini({
            webpBuffer: firstWebpBuffer,
            categories,
            existingColors,
            apiKey: geminiApiKey,
          });
        } catch (aiError) {
          console.error('Gemini auto-fill error:', aiError);
          aiWarning = aiError.message || 'AI analysis failed';
        }
      }
    }

    return res.status(200).json({
      images: uploadedUrls,
      metadata,
      ...(aiWarning ? { aiWarning } : {}),
    });
  } catch (err) {
    console.error('process-photo error:', err);
    return res.status(500).json({ error: err.message || 'Failed to process photo(s)' });
  }
}
