function formatPhoneForDisplay(digits) {
  if (digits.length === 12 && digits.startsWith('91')) {
    return {
      phone: `+91 ${digits.slice(2, 7)} ${digits.slice(7, 12)}`,
      tel: `+${digits}`,
    };
  }

  if (digits.length === 10) {
    return {
      phone: `+91 ${digits.slice(0, 5)} ${digits.slice(5, 10)}`,
      tel: `+91${digits}`,
    };
  }

  return {
    phone: `+${digits}`,
    tel: `+${digits}`,
  };
}

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const requestedWith = String(req.headers['x-requested-with'] || '')
    .trim()
    .toLowerCase();
  if (requestedWith !== 'little-yarn-tales') {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const rawPhone = process.env.MOM_PHONE_NUMBER || '';
  const digits = String(rawPhone).replace(/\D/g, '');

  if (!digits) {
    return res.status(500).json({ error: 'MOM_PHONE_NUMBER is not configured on the server' });
  }

  const { phone, tel } = formatPhoneForDisplay(digits);
  return res.status(200).json({ phone, tel });
}
