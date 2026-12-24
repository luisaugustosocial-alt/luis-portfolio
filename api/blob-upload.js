import { handleUpload } from '@vercel/blob/client';

// Upload de vídeos grandes direto do navegador pro Vercel Blob
// (o ImageKit limita arquivo a 100 MB). Só o admin pode gerar token:
// valida o ID token Firebase e o role == 'admin' no Firestore.
async function assertAdmin(idToken) {
  const firebaseApiKey = process.env.VITE_FIREBASE_API_KEY || process.env.FIREBASE_API_KEY;
  const projectId = process.env.VITE_FIREBASE_PROJECT_ID || 'luis-portfolio-fcfe2';
  if (!firebaseApiKey || !idToken) throw new Error('Autenticação necessária');
  const verifyResponse = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken }) },
  );
  const verifyData = await verifyResponse.json().catch(() => null);
  const user = verifyResponse.ok ? verifyData?.users?.[0] : null;
  if (!user?.localId || user.disabled) throw new Error('Sessão inválida');
  const docRes = await fetch(
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/users/${encodeURIComponent(user.localId)}`,
    { headers: { Authorization: `Bearer ${idToken}` } },
  );
  const doc = await docRes.json().catch(() => null);
  if (!docRes.ok || doc?.fields?.role?.stringValue !== 'admin') throw new Error('Acesso negado');
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido' });
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const jsonResponse = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        await assertAdmin(clientPayload);
        return {
          allowedContentTypes: ['video/mp4', 'video/webm', 'video/quicktime'],
          maximumSizeInBytes: 400 * 1024 * 1024,
          addRandomSuffix: true,
        };
      },
      onUploadCompleted: async () => {},
    });
    return res.status(200).json(jsonResponse);
  } catch (err) {
    console.error('blob-upload:', err?.message);
    return res.status(400).json({ error: err?.message || 'Upload recusado' });
  }
}
