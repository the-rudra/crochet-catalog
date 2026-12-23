export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const rawPhone = process.env.MOM_PHONE_NUMBER || '';
  const phone = String(rawPhone).replace(/\D/g, '');

  if (!phone) {
    return res.status(500).json({ error: 'MOM_PHONE_NUMBER is not configured on the server' });
  }

  const rawText = req.query?.text;
  const text = Array.isArray(rawText) ? String(rawText[0] || '') : String(rawText || '');
  const destination = `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;

  res.setHeader('Location', destination);
  return res.status(302).end();
}
