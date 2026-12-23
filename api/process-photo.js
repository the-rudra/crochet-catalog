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
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent';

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

function unwrapMetadataCandidate(parsed) {
  if (!parsed) return null;
  if (Array.isArray(parsed)) {
    const first = parsed.find((entry) => entry && typeof entry === 'object');
    return unwrapMetadataCandidate(first || null);
  }
  if (typeof parsed !== 'object') return null;

  const hasCoreFields =
    typeof parsed.title === 'string' ||
    typeof parsed.description === 'string' ||
    typeof parsed.category === 'string' ||
    typeof parsed.leadTime === 'string' ||
    typeof parsed.lead_time === 'string' ||
    Array.isArray(parsed.colors);

  if (hasCoreFields) return parsed;

  for (const key of ['metadata', 'item', 'product', 'data', 'result', 'response']) {
    const nested = parsed[key];
    if (nested && typeof nested === 'object') {
      const unwrapped = unwrapMetadataCandidate(nested);
      if (unwrapped) return unwrapped;
    }
  }
  return parsed;
}

function extractJsonObject(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) return null;

  const trimmed = rawText.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const withoutFences = fencedMatch
    ? fencedMatch[1].trim()
    : trimmed
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

  try {
    return unwrapMetadataCandidate(JSON.parse(withoutFences));
  } catch {
    const firstBrace = withoutFences.indexOf('{');
    const lastBrace = withoutFences.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return unwrapMetadataCandidate(
        JSON.parse(withoutFences.slice(firstBrace, lastBrace + 1))
      );
    }
    const firstBracket = withoutFences.indexOf('[');
    const lastBracket = withoutFences.lastIndexOf(']');
    if (firstBracket !== -1 && lastBracket > firstBracket) {
      return unwrapMetadataCandidate(
        JSON.parse(withoutFences.slice(firstBracket, lastBracket + 1))
      );
    }
    throw new Error('Gemini response did not contain valid JSON');
  }
}

function sanitizeMetadata(raw, validCategories) {
  if (!raw || typeof raw !== 'object') return null;

  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  const description = typeof raw.description === 'string' ? raw.description.trim() : '';
  const rawLeadTime =
    typeof raw.leadTime === 'string' && raw.leadTime.trim()
      ? raw.leadTime.trim()
      : typeof raw.lead_time === 'string' && raw.lead_time.trim()
        ? raw.lead_time.trim()
        : '';
  const leadTime = rawLeadTime || '3–5 days';

  const rawCategory = typeof raw.category === 'string' ? raw.category.trim() : '';
  const matchedCategory = validCategories.find(
    (c) => c.toLowerCase() === rawCategory.toLowerCase()
  );
  const category = matchedCategory || validCategories[0];

  const colors = Array.isArray(raw.colors)
    ? raw.colors
        .map((c) => {
          if (!c || typeof c.name !== 'string' || typeof c.hex !== 'string') return null;
          const name = c.name.trim();
          const rawHex = c.hex.trim().replace(/^#/, '');
          if (!name || !/^[0-9A-Fa-f]{6}$/.test(rawHex)) return null;
          return {
            name,
            hex: `#${rawHex.toUpperCase()}`,
          };
        })
        .filter(Boolean)
    : [];

  if (!title && !description && colors.length === 0) {
    return null;
  }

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
      ? categories.filter(
          (c) => typeof c === 'string' && c.trim() && c !== 'All' && c !== 'Featured'
        )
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

  const base64String = webpBuffer.toString('base64');

  const response = await fetch(GEMINI_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: prompt },
            {
              inline_data: {
                mime_type: 'image/webp',
                data: base64String,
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
    console.error('Gemini API error response:', response.status, errorBody);
    let parsedMessage = '';
    try {
      const errJson = JSON.parse(errorBody);
      parsedMessage = errJson?.error?.message || '';
    } catch {
      parsedMessage = '';
    }
    const shortError = (parsedMessage || errorBody || response.statusText || 'Request failed')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 200);
    throw new Error(`Gemini API returned ${response.status}: ${shortError}`);
  }

  const payload = await response.json();
  const candidate = payload?.candidates?.[0];
  const textPart = candidate?.content?.parts
    ?.filter((p) => !p?.thought && typeof p?.text === 'string')
    .map((p) => p.text)
    .join('\n')
    .trim();

  if (!textPart) {
    console.error('Gemini API returned empty content:', JSON.stringify(payload));
    const reason =
      payload?.promptFeedback?.blockReason || candidate?.finishReason || 'Empty response';
    throw new Error(`Gemini returned no text (${reason})`);
  }

  let parsed;
  try {
    parsed = extractJsonObject(textPart);
  } catch (parseErr) {
    console.error('Gemini JSON parse error:', parseErr, 'Raw response text:', textPart);
    throw new Error(`Could not parse Gemini JSON response: ${parseErr.message}`);
  }

  const metadata = sanitizeMetadata(parsed, validCategories);
  if (!metadata) {
    console.error('Gemini returned unexpected metadata shape:', textPart);
    throw new Error('Gemini returned unexpected metadata format');
  }

  return metadata;
}

async function loadExistingImageBuffer({ imageUrl, supabaseUrl, supabaseAdmin }) {
  let parsedUrl;
  try {
    parsedUrl = new URL(String(imageUrl).trim());
  } catch {
    throw new Error('Invalid imageUrl');
  }

  if (parsedUrl.origin !== supabaseUrl) {
    throw new Error('imageUrl must belong to the configured Supabase storage origin');
  }

  const publicPrefix = `/storage/v1/object/public/${STORAGE_BUCKET}/`;
  if (!parsedUrl.pathname.startsWith(publicPrefix)) {
    throw new Error(`imageUrl must point to the ${STORAGE_BUCKET} bucket`);
  }

  const storagePath = decodeURIComponent(parsedUrl.pathname.slice(publicPrefix.length));
  const { data: blob, error } = await supabaseAdmin.storage
    .from(STORAGE_BUCKET)
    .download(storagePath);

  if (error || !blob) {
    throw new Error(`Could not download existing image: ${error?.message || 'Not found'}`);
  }

  const buffer = Buffer.from(await blob.arrayBuffer());
  const isWebp =
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP';

  return isWebp ? buffer : sharp(buffer).rotate().webp({ quality: 82 }).toBuffer();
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
    imageUrl = '',
    analyzeWithAI = false,
    existingColors = [],
    categories = DEFAULT_CATEGORIES,
  } = body || {};

  const hasFiles = Array.isArray(files) && files.length > 0;
  const hasImageUrl = typeof imageUrl === 'string' && imageUrl.trim().length > 0;

  if (!hasFiles && !hasImageUrl) {
    return res
      .status(400)
      .json({ error: 'Please provide at least one file in "files" or an "imageUrl"' });
  }

  try {
    const uploadedUrls = [];
    let firstWebpBuffer = null;

    if (hasFiles) {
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
    } else if (hasImageUrl) {
      firstWebpBuffer = await loadExistingImageBuffer({
        imageUrl: imageUrl.trim(),
        supabaseUrl,
        supabaseAdmin,
      });
      uploadedUrls.push(imageUrl.trim());
    }

    let metadata = null;
    let aiError = null;

    if (analyzeWithAI && firstWebpBuffer) {
      const geminiApiKey = process.env.GEMINI_API_KEY?.trim();
      if (!geminiApiKey) {
        aiError = 'GEMINI_API_KEY is not configured on the server';
        console.error('Gemini auto-fill error:', aiError);
      } else {
        try {
          metadata = await analyzeFirstImageWithGemini({
            webpBuffer: firstWebpBuffer,
            categories,
            existingColors,
            apiKey: geminiApiKey,
          });
        } catch (err) {
          console.error('Gemini auto-fill error:', err);
          aiError = (err?.message || 'AI analysis failed')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 220);
        }
      }
    }

    return res.status(200).json({
      images: uploadedUrls,
      metadata,
      ...(aiError ? { aiError } : {}),
    });
  } catch (err) {
    console.error('process-photo error:', err);
    return res.status(500).json({ error: err.message || 'Failed to process photo(s)' });
  }
}
