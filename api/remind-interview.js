// Vercel Serverless Function: Pengingat jadwal interview H-1 via WhatsApp (Fonnte)
module.exports = async (req, res) => {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const token = process.env.FONNTE_TOKEN;
  const waTarget = process.env.WA_TARGET;

  if (!url || !key || !token || !waTarget) {
    return res.status(400).json({ error: 'Variabel SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, FONNTE_TOKEN, atau WA_TARGET belum lengkap.' });
  }

  try {
    const now = new Date();
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const query = `status=eq.Interview&interview_at=gte.${encodeURIComponent(now.toISOString())}&interview_at=lte.${encodeURIComponent(tomorrow.toISOString())}`;

    const dbRes = await fetch(`${url}/rest/v1/job_applications?${query}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` }
    });
    const rows = await dbRes.json();

    const sent = [];
    for (const job of rows) {
      const msg = [
        '*PENGINGAT INTERVIEW BESOK (LamarKu)*',
        '',
        `*Perusahaan:* ${job.company}`,
        `*Posisi:* ${job.role}`,
        `*Jadwal:* ${new Date(job.interview_at).toLocaleString('id-ID')}`,
        job.link ? `*Link/Lokasi:* ${job.link}` : null
      ].filter(Boolean).join('\n');

      await fetch('https://api.fonnte.com/send', {
        method: 'POST',
        headers: { Authorization: token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ target: waTarget, message: msg, countryCode: '62' })
      });
      sent.push(job.id);
    }

    return res.status(200).json({ ok: true, remindedCount: sent.length, sent });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
};
