import crypto from 'node:crypto';

// Gera a assinatura de upload do ImageKit SOMENTE para o admin do site:
// exige um ID token Firebase válido E role == 'admin' no documento
// users/{uid} do Firestore (a mesma regra que protege as escritas).
// Conta logada comum (ex.: cadastro público) recebe 403.
// A chave privada fica apenas nas variáveis da Vercel.

// Rate limit simples por usuário/IP (por instância serverless; é uma
// barreira extra, não a defesa principal — essa é a checagem de admin).
const hits = new Map();
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 30;
function rateLimited(key) {
  const now = Date.now();
  const list = (hits.get(key) || []).filter((t) => now - t < WINDOW_MS);
  list.push(now);
  hits.set(key, list);
  if (hits.size > 500) hits.clear();
  return list.length > MAX_PER_WINDOW;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (req.method !== 'GET') return res.status(405).json({ error: 'Método não permitido' });
  const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;
  const publicKey = process.env.IMAGEKIT_PUBLIC_KEY;
  const urlEndpoint = process.env.IMAGEKIT_URL_ENDPOINT;
  const firebaseApiKey = process.env.VITE_FIREBASE_API_KEY || process.env.FIREBASE_API_KEY;
  const projectId = process.env.VITE_FIREBASE_PROJECT_ID || 'luis-portfolio-fcfe2';
  if (!privateKey || !publicKey || !firebaseApiKey) {
    console.error('imagekit-auth: variáveis de ambiente faltando');
    return res.status(503).json({ error: 'Serviço indisponível' });
  }

  const authorization = req.headers.authorization || '';
  const idToken = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!idToken || idToken.length > 4096) return res.status(401).json({ error: 'Autenticação necessária' });

  let uid = '';
  try {
    const verifyResponse = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken }) },
    );
    const verifyData = await verifyResponse.json().catch(() => null);
    const user = verifyResponse.ok ? verifyData?.users?.[0] : null;
    if (!user?.localId || user.disabled) {
      return res.status(401).json({ error: 'Sessão inválida' });
    }
    uid = user.localId;
  } catch (err) {
    console.error('imagekit-auth: falha ao validar sessão', err?.message);
    return res.status(502).json({ error: 'Não foi possível validar a sessão' });
  }

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  if (rateLimited(`${uid}:${ip}`)) {
    return res.status(429).json({ error: 'Muitas tentativas. Espera um minuto e tenta de novo.' });
  }

  // Confere o papel no Firestore usando o próprio token do usuário:
  // as regras só deixam cada um ler o próprio documento em users/.
  try {
    const docRes = await fetch(
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/users/${encodeURIComponent(uid)}`,
      { headers: { Authorization: `Bearer ${idToken}` } },
    );
    const doc = await docRes.json().catch(() => null);
    const role = doc?.fields?.role?.stringValue;
    if (!docRes.ok || role !== 'admin') {
      console.error('imagekit-auth: upload negado, usuário sem role admin');
      return res.status(403).json({ error: 'Acesso negado' });
    }
  } catch (err) {
    console.error('imagekit-auth: falha ao conferir papel', err?.message);
    return res.status(502).json({ error: 'Não foi possível validar a sessão' });
  }

  const token = crypto.randomBytes(24).toString('hex');
  const expire = Math.floor(Date.now() / 1000) + 60 * 55;
  const signature = crypto.createHmac('sha1', privateKey.trim()).update(token + expire).digest('hex');
  return res.status(200).json({ token, expire, signature, publicKey, urlEndpoint: urlEndpoint || '' });
}
