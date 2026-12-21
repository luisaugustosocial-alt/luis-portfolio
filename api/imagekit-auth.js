import crypto from 'node:crypto';

// Gera a assinatura de upload do ImageKit somente para uma conta Firebase
// autenticada. A chave privada fica apenas nas variáveis da Vercel.
export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Método não permitido' });
  const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;
  const publicKey = process.env.IMAGEKIT_PUBLIC_KEY;
  const urlEndpoint = process.env.IMAGEKIT_URL_ENDPOINT;
  const firebaseApiKey = process.env.VITE_FIREBASE_API_KEY || process.env.FIREBASE_API_KEY;
  if (!privateKey || !publicKey) return res.status(503).json({ error: 'ImageKit não configurado' });
  if (!firebaseApiKey) return res.status(503).json({ error: 'Firebase não configurado' });

  const authorization = req.headers.authorization || '';
  const idToken = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!idToken) return res.status(401).json({ error: 'Autenticação necessária' });
  try {
    const verifyResponse = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken }) },
    );
    const verifyData = await verifyResponse.json().catch(() => null);
    if (!verifyResponse.ok || !verifyData?.users?.length) {
      return res.status(401).json({ error: 'Sessão inválida' });
    }
  } catch {
    return res.status(502).json({ error: 'Não foi possível validar a sessão' });
  }

  const token = crypto.randomBytes(24).toString('hex');
  const expire = Math.floor(Date.now() / 1000) + 60 * 5;
  const signature = crypto.createHmac('sha1', privateKey.trim()).update(token + expire).digest('hex');
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json({ token, expire, signature, publicKey, urlEndpoint: urlEndpoint || '' });
}
