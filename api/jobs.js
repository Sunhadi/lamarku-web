// Vercel Serverless Function: CRUD Lamaran Kerja ke Supabase
module.exports = async (req, res) => {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    return res.status(400).json({ error: 'SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY belum diatur.' });
  }

  const headers = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    Prefer: 'return=representation'
  };

  try {
    if (req.method === 'GET') {
      const r = await fetch(`${url}/rest/v1/job_applications?order=created_at.desc`, { headers });
      return res.status(r.status).json(await r.json());
    }
    if (req.method === 'POST') {
      const r = await fetch(`${url}/rest/v1/job_applications`, {
        method: 'POST',
        headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=representation' },
        body: JSON.stringify(req.body)
      });
      return res.status(r.status).json(await r.json());
    }
    if (req.method === 'DELETE') {
      const id = req.query && req.query.id;
      const r = await fetch(`${url}/rest/v1/job_applications?id=eq.${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers
      });
      return res.status(r.status).json({ ok: r.ok });
    }
    return res.status(405).json({ error: 'Method tidak didukung' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};
