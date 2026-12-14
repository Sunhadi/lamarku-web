// Vercel Serverless Function: Cek Gmail -> AI Gemini Parser -> Notif WA (Fonnte) -> Sync Supabase
async function getGmailAccessToken() {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.GMAIL_CLIENT_ID || '',
      client_secret: process.env.GMAIL_CLIENT_SECRET || '',
      refresh_token: process.env.GMAIL_REFRESH_TOKEN || '',
      grant_type: 'refresh_token'
    })
  });
  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error('Gagal mendapatkan Gmail access token: ' + JSON.stringify(data));
  }
  return data.access_token;
}

async function parseEmailWithGemini(from, subject, snippet) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const prompt = `Analisis email berikut apakah merupakan panggilan kerja, psikotes, interview, atau offering kerja. Balas HANYA JSON valid tanpa markdown:
{"isJobCall": boolean, "company": string, "role": string, "status": "Screening"|"Interview"|"Offering", "interviewAt": string|null, "summary": string}

From: ${from}
Subject: ${subject}
Snippet: ${snippet}`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json' }
      })
    }
  );
  if (!res.ok) return null;
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  try { return JSON.parse(text); } catch { return null; }
}

async function sendWhatsAppFonnte(target, message) {
  const token = process.env.FONNTE_TOKEN;
  if (!token) throw new Error('FONNTE_TOKEN belum diatur.');
  const res = await fetch('https://api.fonnte.com/send', {
    method: 'POST',
    headers: { Authorization: token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ target, message, countryCode: '62' })
  });
  return res.json();
}

async function supabaseInsert(table, row) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  const res = await fetch(`${url}/rest/v1/${table}`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates'
    },
    body: JSON.stringify(row)
  });
  return res.ok;
}

module.exports = async (req, res) => {
  if (process.env.CRON_SECRET) {
    const auth = req.headers.authorization || '';
    const querySecret = req.query && req.query.secret;
    if (auth !== `Bearer ${process.env.CRON_SECRET}` && querySecret !== process.env.CRON_SECRET) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
  }

  try {
    const waTarget = process.env.WA_TARGET;
    if (!waTarget) return res.status(400).json({ error: 'WA_TARGET belum diatur.' });

    const keywords = (process.env.EMAIL_KEYWORDS || 'interview,undangan,psikotes,panggilan kerja,offering')
      .split(',').map(k => k.trim().toLowerCase()).filter(Boolean);

    const accessToken = await getGmailAccessToken();
    const listRes = await fetch(
      'https://gmail.googleapis.com/gmail/v1/users/me/messages?q=' + encodeURIComponent('is:unread newer_than:1d') + '&maxResults=15',
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    const listData = await listRes.json();
    const messages = listData.messages || [];
    const notified = [];

    for (const msg of messages) {
      const detailRes = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      const detail = await detailRes.json();
      const headers = detail?.payload?.headers || [];
      const from = (headers.find(h => h.name === 'From') || {}).value || 'Pengirim Tidak Diketahui';
      const subject = (headers.find(h => h.name === 'Subject') || {}).value || '(Tanpa Subjek)';
      const snippet = detail.snippet || '';

      const haystack = `${from} ${subject} ${snippet}`.toLowerCase();
      const matched = keywords.filter(k => haystack.includes(k));
      const ai = await parseEmailWithGemini(from, subject, snippet);

      if ((ai && ai.isJobCall) || matched.length > 0) {
        const waText = ai ? [
          '*PANGGILAN KERJA BARU (LamarKu AI)*',
          '',
          `*Perusahaan:* ${ai.company || from}`,
          `*Posisi:* ${ai.role || '-'}`,
          `*Tahap:* ${ai.status || 'Interview'}`,
          ai.interviewAt ? `*Jadwal:* ${ai.interviewAt}` : null,
          `*Ringkasan:* ${ai.summary || snippet.slice(0, 160)}`
        ].filter(Boolean).join('\n') : [
          '*PANGGILAN KERJA BARU (LamarKu)*',
          '',
          `*Dari:* ${from}`,
          `*Subjek:* ${subject}`,
          `*Ringkasan:* ${snippet.slice(0, 180)}...`
        ].join('\n');

        const waResult = await sendWhatsAppFonnte(waTarget, waText);

        await supabaseInsert('wa_notifications', {
          id: `wa_${msg.id}`,
          sender: from,
          subject,
          ai_summary: ai ? ai.summary : snippet.slice(0, 180),
          matched_keywords: matched.join(', ') || 'AI Gemini',
          wa_target: waTarget,
          status: 'Terkirim'
        });

        if (ai && ai.company) {
          await supabaseInsert('job_applications', {
            id: `email_${msg.id}`,
            company: ai.company,
            role: ai.role || 'Posisi dari Email',
            applied_date: new Date().toISOString().slice(0, 10),
            interview_at: ai.interviewAt || null,
            status: ai.status || 'Interview',
            source: 'Gmail Auto-Sync',
            notes: ai.summary || subject
          });
        }

        await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}/modify`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ removeLabelIds: ['UNREAD'] })
        });

        notified.push({ id: msg.id, subject, ai, waResult });
      }
    }

    return res.status(200).json({ ok: true, checked: messages.length, notifiedCount: notified.length, notified });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
};
