import { useEffect, useState } from 'react';
let auth, db, firebaseReady = false;
const fbReady = import('./firebase.js').then((m) => { auth = m.auth; db = m.db; firebaseReady = m.firebaseReady; });
import { DEFAULT_PROJECTS, LANGS } from './i18n.js';

const emptyProject = () => ({
  title: { pt: '', en: '', es: '', fr: '' },
  category: { pt: '', en: '', es: '', fr: '' },
  description: { pt: '', en: '', es: '', fr: '' },
  image: '', order: 99,
});

export default function Admin() {
  const [user, setUser] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [projects, setProjects] = useState([]);
  const [form, setForm] = useState(emptyProject());
  const [editingId, setEditingId] = useState(null);
  const [heroSub, setHeroSub] = useState({ pt: '', en: '', es: '', fr: '' });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const [, force] = useState(0);
  useEffect(() => {
    let unsub;
    fbReady.then(async () => {
      force(1);
      if (!firebaseReady) return;
      const { onAuthStateChanged } = await import('firebase/auth');
      unsub = onAuthStateChanged(auth, setUser);
    });
    return () => unsub && unsub();
  }, []);

  const load = async () => {
    const { collection, getDocs, doc, getDoc, query, orderBy } = await import('firebase/firestore');
    const snap = await getDocs(query(collection(db, 'projects'), orderBy('order')));
    setProjects(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    const s = await getDoc(doc(db, 'settings', 'texts'));
    if (s.exists()) {
      const data = s.data();
      setHeroSub({ pt: data.pt?.heroSub || '', en: data.en?.heroSub || '', es: data.es?.heroSub || '', fr: data.fr?.heroSub || '' });
    }
  };

  useEffect(() => { if (user) load().catch((e) => setError(e.message)); }, [user]);

  const login = async (e) => {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      const { signInWithEmailAndPassword } = await import('firebase/auth');
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch { setError('E-mail ou senha inválidos. Confira e tente de novo.'); }
    setBusy(false);
  };

  const logout = async () => {
    const { signOut } = await import('firebase/auth');
    await signOut(auth);
  };

  const uploadImage = async (file) => {
    if (!file || !user) return;
    setBusy(true); setError('');
    try {
      const token = await user.getIdToken();
      const authRes = await fetch('/api/imagekit-auth', { headers: { Authorization: `Bearer ${token}` } });
      if (!authRes.ok) throw new Error('Não foi possível autorizar o upload (ImageKit).');
      const { signature, expire, token: ikToken, publicKey } = await authRes.json();
      const body = new FormData();
      body.append('file', file);
      body.append('fileName', file.name);
      body.append('publicKey', publicKey);
      body.append('signature', signature);
      body.append('expire', String(expire));
      body.append('token', ikToken);
      body.append('folder', '/luis-portfolio');
      const up = await fetch('https://upload.imagekit.io/api/v1/files/upload', { method: 'POST', body });
      const data = await up.json();
      if (!up.ok || !data.url) throw new Error(data.message || 'Upload falhou.');
      setForm((f) => ({ ...f, image: data.url }));
      setNotice('Imagem enviada pro ImageKit ✓');
    } catch (err) { setError(err.message); }
    setBusy(false);
  };

  const saveProject = async (e) => {
    e.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      const { collection, addDoc, doc, updateDoc } = await import('firebase/firestore');
      const payload = { ...form, order: Number(form.order) || 99 };
      if (editingId) await updateDoc(doc(db, 'projects', editingId), payload);
      else await addDoc(collection(db, 'projects'), payload);
      setForm(emptyProject()); setEditingId(null);
      await load();
      setNotice('Projeto salvo ✓');
    } catch (err) { setError(`Não salvou: ${err.message}`); }
    setBusy(false);
  };

  const removeProject = async (p) => {
    if (!window.confirm(`Excluir o projeto "${p.title?.pt || p.id}"?`)) return;
    const { doc, deleteDoc } = await import('firebase/firestore');
    await deleteDoc(doc(db, 'projects', p.id));
    await load();
  };

  const seedDefaults = async () => {
    setBusy(true);
    try {
      const { collection, addDoc } = await import('firebase/firestore');
      for (const p of DEFAULT_PROJECTS) {
        const { id, ...rest } = p;
        await addDoc(collection(db, 'projects'), rest);
      }
      await load();
      setNotice('Projetos padrão importados pro banco ✓');
    } catch (err) { setError(err.message); }
    setBusy(false);
  };

  const saveTexts = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const { doc, setDoc } = await import('firebase/firestore');
      await setDoc(doc(db, 'settings', 'texts'), {
        pt: { heroSub: heroSub.pt }, en: { heroSub: heroSub.en },
        es: { heroSub: heroSub.es }, fr: { heroSub: heroSub.fr },
      }, { merge: true });
      setNotice('Textos salvos ✓');
    } catch (err) { setError(err.message); }
    setBusy(false);
  };

  if (!firebaseReady) {
    return (
      <div className="admin-page">
        <h1>Área administrativa</h1>
        <p>O Firebase ainda não foi configurado neste site. Preencha as variáveis
          <code> VITE_FIREBASE_* </code> na Vercel (veja o README do projeto) e faça um novo deploy.
          O site público já funciona com o conteúdo padrão.</p>
        <a href="/">← Voltar pro portfólio</a>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="admin-page">
        <h1>Área administrativa</h1>
        <p>Entre com a conta cadastrada no Firebase.</p>
        <form onSubmit={login} className="admin-form">
          <label>E-mail<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" /></label>
          <label>Senha
            <span className="password-field">
              <input type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
              <button type="button" className="eye-btn" onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'} aria-pressed={showPassword}>
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                  <circle cx="12" cy="12" r="3" />
                  {!showPassword && <line x1="3" y1="3" x2="21" y2="21" />}
                </svg>
              </button>
            </span>
          </label>
          {error && <p className="admin-error">{error}</p>}
          <button className="btn" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
        </form>
        <a href="/">← Voltar pro portfólio</a>
      </div>
    );
  }

  const setField = (group, lang, value) =>
    setForm((f) => ({ ...f, [group]: { ...f[group], [lang]: value } }));

  return (
    <div className="admin-page wide">
      <header className="admin-head">
        <h1>Admin do portfólio</h1>
        <span>{user.email}</span>
        <button type="button" className="btn ghost" onClick={logout}>Sair</button>
        <a href="/">Ver site</a>
      </header>
      {notice && <p className="admin-ok">{notice}</p>}
      {error && <p className="admin-error">{error}</p>}

      <section className="admin-box">
        <h2>Projetos ({projects.length})</h2>
        {projects.length === 0 && (
          <p>Nenhum projeto no banco ainda — o site está mostrando os 4 padrão.
            <button type="button" className="btn" onClick={seedDefaults} disabled={busy}>Importar os 4 projetos padrão</button></p>
        )}
        <ul className="admin-list">
          {projects.map((p) => (
            <li key={p.id}>
              {p.image && <img src={p.image} alt="" />}
              <span><b>{p.title?.pt || '(sem título)'}</b><small>{p.category?.pt} · ordem {p.order}</small></span>
              <button type="button" onClick={() => { setForm({ ...emptyProject(), ...p }); setEditingId(p.id); window.scrollTo(0, document.body.scrollHeight); }}>Editar</button>
              <button type="button" onClick={() => removeProject(p)}>Excluir</button>
            </li>
          ))}
        </ul>
      </section>

      <section className="admin-box">
        <h2>{editingId ? 'Editar projeto' : 'Novo projeto'}</h2>
        <form onSubmit={saveProject} className="admin-form">
          {LANGS.map((l) => (
            <fieldset key={l.code}>
              <legend>{l.name}</legend>
              <label>Título<input value={form.title[l.code]} onChange={(e) => setField('title', l.code, e.target.value)} required={l.code === 'pt'} /></label>
              <label>Categoria<input value={form.category[l.code]} onChange={(e) => setField('category', l.code, e.target.value)} /></label>
              <label>Descrição<textarea value={form.description[l.code]} onChange={(e) => setField('description', l.code, e.target.value)} rows={3} /></label>
            </fieldset>
          ))}
          <label>Ordem<input type="number" value={form.order} onChange={(e) => setForm({ ...form, order: e.target.value })} /></label>
          <label>Imagem (upload pro ImageKit)
            <span className="file-picker">
              <span>{form.image ? 'Trocar imagem' : 'Escolher imagem'}</span>
              <input type="file" accept="image/*" onChange={(e) => uploadImage(e.target.files[0])} />
            </span>
          </label>
          {form.image && <img className="admin-preview" src={form.image} alt="Prévia" />}
          <label>Ou URL da imagem<input value={form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} /></label>
          <div className="admin-actions">
            <button className="btn" disabled={busy}>{busy ? 'Salvando…' : 'Salvar projeto'}</button>
            {editingId && <button type="button" className="btn ghost" onClick={() => { setForm(emptyProject()); setEditingId(null); }}>Cancelar edição</button>}
          </div>
        </form>
      </section>

      <section className="admin-box">
        <h2>Texto principal (subtítulo da capa)</h2>
        <form onSubmit={saveTexts} className="admin-form">
          {LANGS.map((l) => (
            <label key={l.code}>{l.name}
              <textarea value={heroSub[l.code]} onChange={(e) => setHeroSub({ ...heroSub, [l.code]: e.target.value })} rows={2} />
            </label>
          ))}
          <button className="btn" disabled={busy}>Salvar textos</button>
        </form>
      </section>
    </div>
  );
}
