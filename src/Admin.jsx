import { useEffect, useState } from 'react';
let auth, db, firebaseReady = false;
const fbReady = import('./firebase.js').then((m) => { auth = m.auth; db = m.db; firebaseReady = m.firebaseReady; });
import { DEFAULT_PROJECTS, T, APPS, ESTIMATE_SERVICES } from './i18n.js';

// Tradução automática a partir do português (endpoint gratuito, sem chave).
// Se falhar, devolve o texto em português e marca a falha.
async function translateText(text, target) {
  const clean = (text || '').trim();
  if (!clean) return { text: '', ok: true };
  try {
    const res = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=pt&tl=${target}&dt=t&q=${encodeURIComponent(clean)}`);
    const data = await res.json();
    const translated = Array.isArray(data?.[0]) ? data[0].map((seg) => seg?.[0] || '').join('') : '';
    if (!res.ok || !translated) throw new Error('tradução indisponível');
    return { text: translated, ok: true };
  } catch { return { text: clean, ok: false }; }
}

async function translateAll(ptText) {
  const out = { pt: ptText || '' };
  let allOk = true;
  for (const lang of ['en', 'es', 'fr']) {
    const r = await translateText(ptText, lang);
    out[lang] = r.text;
    if (!r.ok) allOk = false;
  }
  return { out, allOk };
}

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
  const [textsPt, setTextsPt] = useState(() => ({ ...T.pt }));
  const [appsText, setAppsText] = useState(APPS.join(', '));
  const [services, setServices] = useState(() => ESTIMATE_SERVICES.map((sv) => ({ id: sv.id, price: sv.price, name: sv.name.pt, description: sv.description.pt })));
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
      if (data.pt) setTextsPt((cur) => ({ ...cur, ...data.pt }));
      if (Array.isArray(data.apps) && data.apps.length) setAppsText(data.apps.join(', '));
      if (Array.isArray(data.services) && data.services.length) {
        setServices(data.services.map((sv) => ({ id: sv.id, price: sv.price, name: sv.name?.pt || '', description: sv.description?.pt || '' })));
      }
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
      setNotice('Traduzindo automaticamente pra inglês, espanhol e francês…');
      const [title, category, description] = await Promise.all([
        translateAll(form.title.pt), translateAll(form.category.pt), translateAll(form.description.pt),
      ]);
      const payload = { title: title.out, category: category.out, description: description.out, image: form.image, order: Number(form.order) || 99 };
      if (editingId) await updateDoc(doc(db, 'projects', editingId), payload);
      else await addDoc(collection(db, 'projects'), payload);
      setForm(emptyProject()); setEditingId(null);
      await load();
      setNotice(title.allOk && category.allOk && description.allOk
        ? 'Projeto salvo e traduzido automaticamente ✓'
        : 'Projeto salvo ✓, mas a tradução automática falhou em algum idioma — ficou em português lá. Salve de novo mais tarde pra retraduzir.');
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

  const TEXT_FIELDS = [
    ['heroRole', 'Capa — cargo'], ['heroSub', 'Capa — subtítulo'],
    ['aboutText', 'Sobre — texto'], ['educationSchool', 'Formação — instituição'], ['educationText', 'Formação — texto'],
    ['skill1Title', 'Habilidade 1 — título'], ['skill1Text', 'Habilidade 1 — texto'],
    ['skill2Title', 'Habilidade 2 — título'], ['skill2Text', 'Habilidade 2 — texto'],
    ['skill3Title', 'Habilidade 3 — título'], ['skill3Text', 'Habilidade 3 — texto'],
    ['exp1Title', 'Experiência 1 — título'], ['exp1Period', 'Experiência 1 — período'], ['exp1Text', 'Experiência 1 — texto'],
    ['exp2Title', 'Experiência 2 — título'], ['exp2Period', 'Experiência 2 — período'], ['exp2Text', 'Experiência 2 — texto'],
    ['estimateText', 'Estimativa — texto'], ['contactText', 'Contato — texto'], ['footer', 'Rodapé'],
    ['marqueeText', 'Faixa azul que passa — itens separados por vírgula'],
  ];

  const saveTexts = async (e) => {
    e.preventDefault(); setBusy(true); setError(''); setNotice('Traduzindo automaticamente pra inglês, espanhol e francês…');
    try {
      const { doc, setDoc } = await import('firebase/firestore');
      const byLang = { pt: {}, en: {}, es: {}, fr: {} };
      let allOk = true;
      for (const [key] of TEXT_FIELDS) {
        const value = (textsPt[key] || '').trim();
        if (!value || value === T.pt[key]) { for (const l of ['pt', 'en', 'es', 'fr']) byLang[l][key] = T[l][key]; continue; }
        const r = await translateAll(value);
        if (!r.allOk) allOk = false;
        for (const l of ['pt', 'en', 'es', 'fr']) byLang[l][key] = r.out[l];
      }
      const servicesOut = [];
      for (const sv of services) {
        const base = ESTIMATE_SERVICES.find((b) => b.id === sv.id);
        const name = sv.name.trim() && sv.name.trim() !== base?.name.pt ? await translateAll(sv.name.trim()) : null;
        const desc = sv.description.trim() && sv.description.trim() !== base?.description.pt ? await translateAll(sv.description.trim()) : null;
        if ((name && !name.allOk) || (desc && !desc.allOk)) allOk = false;
        servicesOut.push({
          id: sv.id, price: Number(sv.price) || 0,
          name: name ? name.out : (base?.name || { pt: sv.name, en: sv.name, es: sv.name, fr: sv.name }),
          description: desc ? desc.out : (base?.description || { pt: sv.description, en: sv.description, es: sv.description, fr: sv.description }),
        });
      }
      const apps = appsText.split(',').map((a) => a.trim()).filter(Boolean);
      await setDoc(doc(db, 'settings', 'texts'), { ...byLang, apps, services: servicesOut }, { merge: true });
      setNotice(allOk ? 'Textos e valores salvos e traduzidos automaticamente ✓' : 'Salvo ✓, mas a tradução automática falhou em algum trecho — ficou em português lá. Salve de novo mais tarde pra retraduzir.');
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
          <p className="admin-hint">Preencha só em português — o site traduz automaticamente pra inglês, espanhol e francês ao salvar.</p>
          <label>Título<input value={form.title.pt} onChange={(e) => setField('title', 'pt', e.target.value)} required /></label>
          <label>Categoria<input value={form.category.pt} onChange={(e) => setField('category', 'pt', e.target.value)} /></label>
          <label>Descrição<textarea value={form.description.pt} onChange={(e) => setField('description', 'pt', e.target.value)} rows={3} /></label>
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
        <h2>Textos do site</h2>
        <form onSubmit={saveTexts} className="admin-form">
          <p className="admin-hint">Edite cada área do site só em português — a tradução pra inglês, espanhol e francês é automática ao salvar.</p>
          {TEXT_FIELDS.map(([key, label]) => (
            <label key={key}>{label}
              <textarea value={textsPt[key] || ''} onChange={(e) => setTextsPt({ ...textsPt, [key]: e.target.value })} rows={key.endsWith('Text') || key === 'heroSub' ? 3 : 1} />
            </label>
          ))}
          <label>Apps que eu uso (separados por vírgula)
            <input value={appsText} onChange={(e) => setAppsText(e.target.value)} />
          </label>
          <h3>Estimativa — serviços e valores</h3>
          {services.map((sv, i) => (
            <fieldset key={sv.id}>
              <legend>{sv.name || sv.id}</legend>
              <label>Nome do serviço<input value={sv.name} onChange={(e) => setServices(services.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} /></label>
              <label>Descrição<input value={sv.description} onChange={(e) => setServices(services.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))} /></label>
              <label>Valor (R$)<input type="number" min="0" step="1" value={sv.price} onChange={(e) => setServices(services.map((x, j) => (j === i ? { ...x, price: e.target.value } : x)))} /></label>
            </fieldset>
          ))}
          <button className="btn" disabled={busy}>{busy ? 'Salvando e traduzindo…' : 'Salvar textos e valores'}</button>
        </form>
      </section>
    </div>
  );
}
