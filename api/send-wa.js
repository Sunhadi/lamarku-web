// Vercel Serverless Function: Uji kirim pesan WhatsApp via Fonnte
module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Gunakan metode POST' });
  }

  try {
    const { target, message } = req.body || {};
    const waTarget = target || process.env.WA_TARGET;
    const token = process.env.FONNTE_TOKEN;

    if (!token || !waTarget) {
      return res.status(400).json({ error: 'FONNTE_TOKEN atau WA_TARGET belum diatur.' });
    }

    const response = await fetch('https://api.fonnte.com/send', {
      method: 'POST',
      headers: {
        Authorization: token,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        target: waTarget,
        message: message || 'Tes notifikasi dari LamarKu Vercel berhasil!',
        countryCode: '62'
      })
    });

    const data = await response.json();
    return res.status(200).json({ ok: true, data });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
};
