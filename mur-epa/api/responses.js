import { put, list } from '@vercel/blob';

export default async function handler(req, res) {
  try {
    // 1. Lire toutes les réponses (pour le Mur projeté Admin)
    if (req.method === 'GET') {
      const { blobs } = await list({ prefix: 'reponses/' });
      const items = await Promise.all(
        blobs.map(async (b) => {
          const r = await fetch(b.url);
          return r.json();
        })
      );
      items.sort((a, b) => b.createdAt - a.createdAt);
      return res.status(200).json({ items });
    }

    // 2. Enregistrer une nouvelle réponse (depuis un téléphone)
    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      const entry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        axe: String(body.axe || 'Général').slice(0, 80),
        text: String(body.text || '').trim().slice(0, 600),
        author: String(body.author || '').trim().slice(0, 60),
        likes: 0,
        createdAt: Date.now(),
      };

      if (!entry.text) {
        return res.status(400).json({ error: 'Texte manquant' });
      }

      await put(`reponses/${entry.id}.json`, JSON.stringify(entry), {
        access: 'public',
        contentType: 'application/json',
        addRandomSuffix: false,
      });

      return res.status(201).json({ ok: true, entry });
    }

    // 3. Incrémenter les votes (+1) sur une réponse
    if (req.method === 'PATCH') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      const id = String(body.id || '').replace(/[^a-zA-Z0-9_-]/g, '');
      if (!id) return res.status(400).json({ error: 'ID manquant' });

      const { blobs } = await list({ prefix: `reponses/${id}.json` });
      if (!blobs.length) return res.status(404).json({ error: 'Réponse introuvable' });

      const r = await fetch(blobs[0].url);
      const entry = await r.json();
      entry.likes = (entry.likes || 0) + 1;

      await put(`reponses/${id}.json`, JSON.stringify(entry), {
        access: 'public',
        contentType: 'application/json',
        addRandomSuffix: false,
        allowOverwrite: true,
      });

      return res.status(200).json({ ok: true, entry });
    }

    return res.status(405).json({ error: 'Méthode non autorisée' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
