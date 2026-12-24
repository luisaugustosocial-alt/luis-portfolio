import { useEffect, useState } from 'react';
let auth, db, firebaseReady = false;
const fbReady = import('./firebase.js').then((m) => { auth = m.auth; db = m.db; firebaseReady = m.firebaseReady; });
import { DEFAULT_PROJECTS, T, APPS, ESTIMATE_SERVICES, COMBOS } from './i18n.js';
import App, { writeContentCache } from './App.jsx';
import { legalTextFields, legalDefaultsByLang } from './Legal.jsx';
const LEGAL_DEFAULTS = legalDefaultsByLang();
const DEFAULT_TEXTS = Object.fromEntries(['pt','en','es','fr','zh','sw'].map((l) => [l, { ...T[l], ...LEGAL_DEFAULTS[l] }]));
import Cropper from './Cropper.jsx';

// Tradução automática a partir do português (endpoint gratuito, sem chave).
// Se falhar, devolve o texto em português e marca a falha.
async function translateText(text, target) {
  const clean = (text || '').trim();
  if (!clean) return { text: '', ok: true };
  try {
    const tl = target === 'zh' ? 'zh-CN' : target;
    const res = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=pt&tl=${tl}&dt=t&q=${encodeURIComponent(clean)}`);
    const data = await res.json();
    const translated = Array.isArray(data?.[0]) ? data[0].map((seg) => seg?.[0] || '').join('') : '';
    if (!res.ok || !translated) throw new Error('tradução indisponível');
    return { text: translated, ok: true };
  } catch { return { text: clean, ok: false }; }
}

async function translateAll(ptText) {
  const out = { pt: ptText || '' };
  let allOk = true;
  for (const lang of ['en', 'es', 'fr', 'zh', 'sw']) {
    const r = await translateText(ptText, lang);
    out[lang] = r.text;
    if (!r.ok) allOk = false;
  }
  return { out, allOk };
}

const emptyProject = () => ({
  title: { pt: '', en: '', es: '', fr: '', zh: '', sw: '' },
  category: { pt: '', en: '', es: '', fr: '', zh: '', sw: '' },
  description: { pt: '', en: '', es: '', fr: '', zh: '', sw: '' },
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
  const [textsPt, setTextsPt] = useState(() => ({ ...DEFAULT_TEXTS.pt }));
  const [appsText, setAppsText] = useState(APPS.join(', '));
  const [services, setServices] = useState(() => ESTIMATE_SERVICES.map((sv) => ({ id: sv.id, price: sv.price, name: sv.name.pt, description: sv.description.pt })));
  const [combos, setCombos] = useState(() => COMBOS.map((cb) => ({ id: cb.id, price: cb.price, featured: !!cb.featured, name: cb.name.pt, items: [...cb.items.pt] })));
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [view, setView] = useState('visual'); // 'visual' (editor clicando no site) | 'classic'
  const [projectModal, setProjectModal] = useState(false);
  const [projectFeeds, setProjectFeeds] = useState({}); // feed de cada projeto: {idDoProjeto: [{id, image, caption:{pt,...}}]}
  const [projectStories, setProjectStories] = useState({});
  const [testimonials, setTestimonials] = useState([]);
  const [comments, setComments] = useState([]);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [textsModalOpen, setTextsModalOpen] = useState(false);
  const [feedModalId, setFeedModalId] = useState(null);
  const [heroImages, setHeroImages] = useState(['', '', '']); // URLs das 3 fotos do hero ('' = foto padrão)
  const [skills, setSkills] = useState(() => [1, 2, 3].map((n) => ({ id: `skill${n}`, title: T.pt[`skill${n}Title`], text: T.pt[`skill${n}Text`] })));
  const [experiences, setExperiences] = useState(() => [1, 2].map((n) => ({ id: `exp${n}`, title: T.pt[`exp${n}Title`], period: T.pt[`exp${n}Period`], text: T.pt[`exp${n}Text`] })));
  const [siteImages, setSiteImages] = useState({ about: '', education: '' }); // fotos Sobre/Formação ('' = padrão)
  const [heroModal, setHeroModal] = useState(null); // índice 0-2 da foto sendo trocada
  const [heroUrl, setHeroUrl] = useState('');
  const [dirtyProjects, setDirtyProjects] = useState(() => new Set());
  const [dirty, setDirty] = useState(false);
  const [crop, setCrop] = useState(null); // {file, aspect, title, onDone} cortador de foto
  const [uploading, setUploading] = useState(false); // enviando imagem pro ImageKit
  const [uploadPct, setUploadPct] = useState(null); // % do upload de vídeo
  const [roleState, setRoleState] = useState('checking'); // checking | admin | denied | error
  const [cooldown, setCooldown] = useState(0); // segundos restantes após falhas de login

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
    const loadedProjects = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    setProjects(loadedProjects);
    writeContentCache({ projects: loadedProjects });
    const s = await getDoc(doc(db, 'settings', 'texts'));
    if (s.exists()) {
      const data = s.data();
      writeContentCache({ texts: data });
      if (data.pt) setTextsPt((cur) => ({ ...cur, ...data.pt }));
      if (Array.isArray(data.heroImages)) setHeroImages([0, 1, 2].map((i) => (typeof data.heroImages[i] === 'string' ? data.heroImages[i] : '')));
      if (Array.isArray(data.skills) && data.skills.length) setSkills(data.skills.map((x) => ({ id: x.id, title: x.title?.pt || '', text: x.text?.pt || '' })));
      else if (data.pt) setSkills([1, 2, 3].map((n) => ({ id: `skill${n}`, title: data.pt[`skill${n}Title`] || T.pt[`skill${n}Title`], text: data.pt[`skill${n}Text`] || T.pt[`skill${n}Text`] })));
      if (Array.isArray(data.experiences) && data.experiences.length) setExperiences(data.experiences.map((x) => ({ id: x.id, title: x.title?.pt || '', period: x.period?.pt || '', text: x.text?.pt || '' })));
      else if (data.pt) setExperiences([1, 2].map((n) => ({ id: `exp${n}`, title: data.pt[`exp${n}Title`] || T.pt[`exp${n}Title`], period: data.pt[`exp${n}Period`] || T.pt[`exp${n}Period`], text: data.pt[`exp${n}Text`] || T.pt[`exp${n}Text`] })));
      if (data.siteImages) setSiteImages({ about: data.siteImages.about || '', education: data.siteImages.education || '' });
      if (Array.isArray(data.apps) && data.apps.length) setAppsText(data.apps.join(', '));
      if (data.projectFeeds && typeof data.projectFeeds === 'object') setProjectFeeds(data.projectFeeds);
      if (data.projectStories && typeof data.projectStories === 'object') setProjectStories(data.projectStories);
      if (Array.isArray(data.testimonials)) setTestimonials(data.testimonials.map((x) => ({ id: x.id, name: x.name?.pt || '', role: x.role?.pt || '', text: x.text?.pt || '' })));
      try {
        const { collection, getDocs } = await import('firebase/firestore');
        const cs = await getDocs(collection(db, 'comments'));
        const list = cs.docs.map((d) => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        setComments(list.slice(0, 300));
      } catch { /* comentários ainda sem regras publicadas */ }
      if (Array.isArray(data.services) && data.services.length) {
        setServices(data.services.map((sv) => ({ id: sv.id, price: sv.price, name: sv.name?.pt || '', description: sv.description?.pt || '' })));
      }
      if (Array.isArray(data.combos) && data.combos.length) {
        setCombos(data.combos.map((cb) => ({ id: cb.id, price: cb.price, featured: !!cb.featured, name: cb.name?.pt || '', items: Array.isArray(cb.items?.pt) ? [...cb.items.pt] : [] })));
      }
    }
  };

  useEffect(() => {
    if (!user) { setRoleState('checking'); return; }
    let alive = true;
    (async () => {
      try {
        const { doc, getDoc } = await import('firebase/firestore');
        const snap = await getDoc(doc(db, 'users', user.uid));
        if (!alive) return;
        if (snap.exists() && snap.data()?.role === 'admin') {
          setRoleState('admin');
          load().catch((e) => { console.error(e); setError('Não consegui carregar os dados. Recarrega a página e tenta de novo.'); });
        } else setRoleState('denied');
      } catch (e) { console.error(e); if (alive) setRoleState('error'); }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const login = async (e) => {
    e.preventDefault();
    if (cooldown > 0) return;
    setError(''); setBusy(true);
    try {
      const { signInWithEmailAndPassword } = await import('firebase/auth');
      await signInWithEmailAndPassword(auth, email.trim().slice(0, 254), password.slice(0, 256));
      sessionStorage.removeItem('luis-portfolio-login-fails');
    } catch {
      // Erro genérico de propósito: não diz se o e-mail existe.
      const fails = Number(sessionStorage.getItem('luis-portfolio-login-fails') || 0) + 1;
      sessionStorage.setItem('luis-portfolio-login-fails', String(fails));
      const wait = fails >= 8 ? 300 : fails >= 6 ? 120 : fails >= 5 ? 60 : fails >= 4 ? 30 : fails >= 3 ? 15 : 0;
      if (wait) setCooldown(wait);
      setError(wait
        ? `E-mail ou senha inválidos. Espera ${wait} segundos e tenta de novo.`
        : 'E-mail ou senha inválidos. Confira e tente de novo.');
    }
    setBusy(false);
  };

  const logout = async () => {
    const { signOut } = await import('firebase/auth');
    await signOut(auth);
  };

  const uploadImage = async (file, onDone) => {
    if (!file || !user) return null;
    const okTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];
    if (!okTypes.includes(file.type) || file.size > 10 * 1024 * 1024) {
      setError('Essa imagem não serve: usa JPG, PNG, WebP, GIF ou AVIF de até 10 MB.');
      return null;
    }
    setBusy(true); setUploading(true); setError('');
    setNotice('Enviando a imagem… espera um pouquinho.');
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
      if (!up.ok || !data.url) throw new Error('Upload falhou.');
      if (onDone) onDone(data.url); else setForm((f) => ({ ...f, image: data.url }));
      setNotice('Imagem enviada e aplicada ✓ Confira na prévia e salve para publicar.');
      setBusy(false); setUploading(false);
      return data.url;
    } catch (err) { console.error(err); setNotice(''); setError('A imagem não subiu. Tenta de novo.'); }
    setBusy(false); setUploading(false);
    return null;
  };

  const uploadVideo = async (file, onDone) => {
    if (!file || !user) return null;
    const okTypes = ['video/mp4', 'video/webm', 'video/quicktime'];
    const okExt = /\.(mp4|webm|mov)$/i.test(file.name || '');
    if ((!okTypes.includes(file.type) && !okExt) || file.size > 400 * 1024 * 1024) {
      setError('Esse vídeo não serve: usa MP4, WebM ou MOV de até 400 MB.');
      return null;
    }
    setBusy(true); setUploading(true); setUploadPct(0); setError('');
    setNotice('Enviando o vídeo… espera um pouquinho.');
    try {
      const token = await user.getIdToken();
      let videoUrl = '';
      if (file.size <= 95 * 1024 * 1024) {
        // ImageKit (rápido, até 100 MB) com progresso real via XHR
        const authRes = await fetch('/api/imagekit-auth', { headers: { Authorization: `Bearer ${token}` } });
        if (!authRes.ok) throw new Error('Não foi possível autorizar o upload.');
        const { signature, expire, token: ikToken, publicKey } = await authRes.json();
        const body = new FormData();
        body.append('file', file); body.append('fileName', file.name);
        body.append('publicKey', publicKey); body.append('signature', signature);
        body.append('expire', String(expire)); body.append('token', ikToken);
        body.append('folder', '/luis-portfolio'); body.append('useUniqueFileName', 'true');
        videoUrl = await new Promise((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open('POST', 'https://upload.imagekit.io/api/v1/files/upload');
          xhr.upload.onprogress = (e) => { if (e.lengthComputable) setUploadPct(Math.round((e.loaded / e.total) * 100)); };
          xhr.onload = () => {
            let data = {}; try { data = JSON.parse(xhr.responseText); } catch {}
            if (xhr.status >= 200 && xhr.status < 300 && data.url) resolve(data.url);
            else reject(new Error(data.message || `Upload recusado (${xhr.status})`));
          };
          xhr.onerror = () => reject(new Error('Falha de conexão no upload'));
          xhr.send(body);
        });
      } else {
        const { upload } = await import('@vercel/blob/client');
        const blob = await upload(`videos/${file.name}`, file, {
          access: 'public',
          handleUploadUrl: '/api/blob-upload',
          clientPayload: token,
          multipart: true,
          onUploadProgress: ({ percentage }) => setUploadPct(Math.round(percentage)),
        });
        videoUrl = blob.url;
      }
      if (onDone) onDone(videoUrl);
      setNotice('Vídeo enviado e aplicado ✓ Confira na prévia e salve para publicar.');
      setBusy(false); setUploading(false); setUploadPct(null);
      return videoUrl;
    } catch (err) { setUploadPct(null); setNotice(''); setError(`O vídeo não subiu: ${err?.message || 'erro desconhecido'}. Tenta de novo ou cole a URL do vídeo.`); }
    setBusy(false); setUploading(false);
    return null;
  };

  // Abre o cortador na proporção do lugar da foto; só sobe depois de confirmar.
  const startCrop = (file, aspect, title, onDone, outputSize) => {
    if (!file) return;
    setCrop({ file, aspect, title, onDone, outputSize });
  };
  const cropper = crop && (
    <Cropper file={crop.file} aspect={crop.aspect} title={crop.title} outputSize={crop.outputSize}
      onCancel={() => setCrop(null)}
      onConfirm={(cropped) => { const done = crop.onDone; setCrop(null); done(cropped); }} />
  );
  const uploadToast = uploading && (
    <div className="upload-toast" role="status">
      {uploadPct === null ? 'Enviando a imagem…' : `Enviando o vídeo… ${uploadPct}%`}
      {uploadPct !== null && (
        <span style={{ display: 'block', height: 8, borderRadius: 999, background: '#ffffff44', marginTop: 8, overflow: 'hidden' }}>
          <span style={{ display: 'block', height: '100%', width: `${uploadPct}%`, background: '#fff', borderRadius: 999, transition: 'width .3s' }} />
        </span>
      )}
    </div>
  );

  const saveProject = async (e) => {
    e.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      const { collection, addDoc, doc, updateDoc } = await import('firebase/firestore');
      setNotice('Traduzindo automaticamente pra inglês, espanhol, francês, mandarim e suaíli…');
      const [title, category, description] = await Promise.all([
        translateAll(form.title.pt), translateAll(form.category.pt), translateAll(form.description.pt),
      ]);
      const payload = { title: title.out, category: category.out, description: description.out, image: form.image, order: Number(form.order) || 99 };
      if (editingId) await updateDoc(doc(db, 'projects', editingId), payload);
      else await addDoc(collection(db, 'projects'), payload);
      setForm(emptyProject()); setEditingId(null); setProjectModal(false);
      await load();
      setNotice(title.allOk && category.allOk && description.allOk
        ? 'Projeto salvo e traduzido automaticamente ✓'
        : 'Projeto salvo ✓, mas a tradução automática falhou em algum idioma — ficou em português lá. Salve de novo mais tarde pra retraduzir.');
    } catch (err) { console.error(err); setError('Não salvou. Confere a internet e tenta de novo.'); }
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
    } catch (err) { console.error(err); setError('Não consegui importar. Tenta de novo.'); }
    setBusy(false);
  };

  const TEXT_FIELDS = [
    ['navProjects', 'Menu — projetos'], ['navAbout', 'Menu — sobre'], ['navSkills', 'Menu — habilidades'],
    ['navExperience', 'Menu — experiência'], ['navContact', 'Menu — contato'],
    ['heroKicker', 'Capa — nome pequeno'], ['heroTitle', 'Capa — título linha 1'], ['heroTitle2', 'Capa — título linha 2'],
    ['heroRole', 'Capa — cargo'], ['heroSub', 'Capa — subtítulo'],
    ['heroCta', 'Capa — botão 1'], ['heroCta2', 'Capa — botão 2'],
    ['projectsSub', 'Projetos — chapéu'], ['projectsTitle', 'Projetos — título'],
    ['aboutTitle', 'Sobre — título'], ['educationTitle', 'Formação — título'],
    ['skillsTitle', 'Habilidades — título'], ['appsTitle', 'Apps — título'],
    ['experienceTitle', 'Experiência — título'],
    ['combosSub', 'Combos — chapéu'], ['combosTitle', 'Combos — título'],
    ['estimateSub', 'Estimativa — chapéu'], ['estimateTitle', 'Estimativa — título'],
    ['contactTitle', 'Contato — título'], ['contactWhats', 'Contato — botão WhatsApp'],
    ['aboutText', 'Sobre — texto'], ['educationSchool', 'Formação — instituição'], ['educationText', 'Formação — texto'],
    ['skill1Title', 'Habilidade 1 — título'], ['skill1Text', 'Habilidade 1 — texto'],
    ['skill2Title', 'Habilidade 2 — título'], ['skill2Text', 'Habilidade 2 — texto'],
    ['skill3Title', 'Habilidade 3 — título'], ['skill3Text', 'Habilidade 3 — texto'],
    ['exp1Title', 'Experiência 1 — título'], ['exp1Period', 'Experiência 1 — período'], ['exp1Text', 'Experiência 1 — texto'],
    ['exp2Title', 'Experiência 2 — título'], ['exp2Period', 'Experiência 2 — período'], ['exp2Text', 'Experiência 2 — texto'],
    ['combosText', 'Combos — texto'], ['combosHint', 'Combos — dica de arrastar'],
    ['combosPerMonth', 'Combos — "/mês"'], ['combosCta', 'Combos — botão do card'],
    ['estimateText', 'Estimativa — texto'], ['contactText', 'Contato — texto'], ['footer', 'Rodapé'],
    ['marqueeText', 'Faixa azul que passa — itens separados por vírgula'],
    ['sealYear', 'Capa — selo do ano (vazio = ano atual automático)'],
    ['brandTop', 'Topo — nome linha 1'], ['brandBottom', 'Topo — nome linha 2'],
    ['cornerLeft1', 'Capa canto esquerdo — linha 1'], ['cornerLeft2', 'Capa canto esquerdo — linha 2'],
    ['cornerRight1', 'Capa canto direito — linha 1'], ['cornerRight2', 'Capa canto direito — linha 2'],
    ['heroPhone', 'Capa/contato — telefone WhatsApp'], ['heroHandle', 'Capa — @ do Instagram'],
    ['projectLabel', 'Projetos — legenda da foto (ex.: Projeto 01)'],
    ['aboutPhotoCaption', 'Sobre — legenda da foto'], ['educationPhotoCaption', 'Formação — legenda da foto'],
    ['contactInsta', 'Contato — botão Instagram (@)'], ['contactLine', 'Contato — linha telefone/@'],
    ['footerBrand', 'Rodapé — nome'], ['footerRights', 'Rodapé — direitos reservados (ano automático)'], ['privacyLabel', 'Rodapé — link Privacidade'], ['termsLabel', 'Rodapé — link Termos'],
    ['estimateName', 'Estimativa — campo nome'], ['estimatePhone', 'Estimativa — campo WhatsApp'],
    ['estimateNotes', 'Estimativa — campo observações'], ['estimateTotal', 'Estimativa — total'],
    ['estimateSend', 'Estimativa — botão enviar'], ['estimateFrom', 'Estimativa — "a partir de"'],
    ['estimateConvert', 'Estimativa — botão Converter'], ['estimateConvertTitle', 'Converter — título'],
    ['estimateSearchCurrency', 'Converter — buscar moeda'], ['estimateNoCurrency', 'Converter — nenhuma moeda'],
    ['estimatePhonePlaceholder', 'Estimativa — exemplo de telefone'], ['estimateError', 'Estimativa — mensagem de erro'],
    ['estimateValueLabel', 'Estimativa — rótulo do valor (editor)'],
    ['feedView', 'Feed do projeto — botão ver feed'], ['feedBack', 'Feed do projeto — voltar pro site'],
    ['feedShare', 'Feed do projeto — compartilhar'], ['feedCopied', 'Feed do projeto — link copiado'],
    ['feedLike', 'Feed do projeto — curtir'], ['feedHint', 'Projetos — letrinha clique para ver o feed'],
    ['feedEmpty', 'Feed do projeto — vazio'],
    ['feedTab', 'Feed — aba Feed'], ['videosTab', 'Feed — aba Vídeos'], ['storiesLabel', 'Feed — stories'],
    ['commentsLabel', 'Comentários — título'], ['commentName', 'Comentários — campo nome'],
    ['commentWork', 'Comentários — campo local de trabalho'], ['commentPlaceholder', 'Comentários — campo comentário'],
    ['commentSend', 'Comentários — botão'], ['commentEmpty', 'Comentários — vazio'],
    ['commentThanks', 'Comentários — publicado'], ['commentError', 'Comentários — erro'], ['commentWait', 'Comentários — esperar'],
    ['testimonialsSub', 'Depoimentos — chapéu'], ['testimonialsTitle', 'Depoimentos — título'],
    ['notFoundTitle', '404 — título'], ['notFoundText', '404 — texto'], ['notFoundBack', '404 — botão'],
    ['siteTitle', 'Aba do navegador / compartilhamento — título'], ['siteDescription', 'Compartilhamento — descrição'],
    ['languageLabel', 'Botão de idioma — rótulo'], ['themeToLight', 'Botão de tema — ativar modo claro'], ['themeToDark', 'Botão de tema — ativar modo escuro'],
    ['projectSearchPlaceholder', 'Projetos — texto da busca'], ['projectSearchLabel', 'Projetos — rótulo da busca'],
    ['projectsHint', 'Projetos — arraste para o lado'], ['projectPrev', 'Projetos — seta anterior'], ['projectNext', 'Projetos — seta próximo'],
    ['projectsNoResults', 'Projetos — busca sem resultado'],
    ['aboutPhotoAlt', 'Sobre — descrição da foto (acessibilidade)'], ['educationPhotoAlt', 'Formação — descrição da foto (acessibilidade)'],
    ['combosPrev', 'Combos — seta anterior'], ['combosNext', 'Combos — seta próximo'], ['combosGoTo', 'Combos — ir para o combo'],
    ['estimateNamePlaceholder', 'Estimativa — exemplo no campo nome'], ['estimateNotesPlaceholder', 'Estimativa — exemplo no campo observações'],
    ['feedForYou', 'Feed — título For You'], ['feedTabsLabel', 'Feed — rótulo das abas'],
    ['storyPrev', 'Stories — anterior'], ['storyNext', 'Stories — próximo'], ['closeLabel', 'Botões de fechar — rótulo'],
    ['videoPlay', 'Vídeo — reproduzir'], ['videoPause', 'Vídeo — pausar'], ['videoMute', 'Vídeo — silenciar'], ['videoUnmute', 'Vídeo — ativar som'],
    ['videoFullscreen', 'Vídeo — tela cheia'], ['videoCloseFullscreen', 'Vídeo — fechar tela cheia'], ['videoTime', 'Vídeo — tempo'],
    ['waGreeting', 'Mensagem WhatsApp estimativa — saudação ({name})'], ['waIntro', 'Mensagem WhatsApp estimativa — introdução'],
    ['waNotes', 'Mensagem WhatsApp estimativa — observações'], ['waPhone', 'Mensagem WhatsApp estimativa — meu WhatsApp'],
    ['combosWa', 'Mensagem WhatsApp combo ({name} e {price})'],
    ...legalTextFields(),
  ];

  const saveTexts = async (e) => {
    if (e) e.preventDefault(); setBusy(true); setError(''); setNotice('Traduzindo automaticamente pra inglês, espanhol, francês, mandarim e suaíli…');
    try {
      const { doc, setDoc } = await import('firebase/firestore');
      const byLang = { pt: {}, en: {}, es: {}, fr: {}, zh: {}, sw: {} };
      let allOk = true;
      for (const [key] of TEXT_FIELDS) {
        const value = (textsPt[key] || '').trim();
        if (!value || value === DEFAULT_TEXTS.pt[key]) { for (const l of ['pt', 'en', 'es', 'fr', 'zh', 'sw']) byLang[l][key] = DEFAULT_TEXTS[l][key] ?? value; continue; }
        const r = await translateAll(value);
        if (!r.allOk) allOk = false;
        for (const l of ['pt', 'en', 'es', 'fr', 'zh', 'sw']) byLang[l][key] = r.out[l];
      }
      const servicesOut = [];
      for (const sv of services) {
        const base = ESTIMATE_SERVICES.find((b) => b.id === sv.id);
        const name = sv.name.trim() && sv.name.trim() !== base?.name.pt ? await translateAll(sv.name.trim()) : null;
        const desc = sv.description.trim() && sv.description.trim() !== base?.description.pt ? await translateAll(sv.description.trim()) : null;
        if ((name && !name.allOk) || (desc && !desc.allOk)) allOk = false;
        servicesOut.push({
          id: sv.id, price: Number(sv.price) || 0,
          name: name ? name.out : (base?.name || { pt: sv.name, en: sv.name, es: sv.name, fr: sv.name, zh: sv.name, sw: sv.name }),
          description: desc ? desc.out : (base?.description || { pt: sv.description, en: sv.description, es: sv.description, fr: sv.description, zh: sv.description, sw: sv.description }),
        });
      }
      const combosOut = [];
      for (const cb of combos) {
        const base = COMBOS.find((b) => b.id === cb.id);
        const cleanItems = cb.items.map((x) => x.trim()).filter(Boolean);
        const name = cb.name.trim() && cb.name.trim() !== base?.name.pt ? await translateAll(cb.name.trim()) : null;
        let items = base?.items;
        if (!base || JSON.stringify(cleanItems) !== JSON.stringify(base.items.pt)) {
          items = { pt: cleanItems };
          for (const l of ['en', 'es', 'fr', 'zh', 'sw']) items[l] = [];
          for (const item of cleanItems) {
            const r = await translateAll(item);
            if (!r.allOk) allOk = false;
            for (const l of ['en', 'es', 'fr', 'zh', 'sw']) items[l].push(r.out[l]);
          }
        }
        if (name && !name.allOk) allOk = false;
        combosOut.push({
          id: cb.id, price: Number(cb.price) || 0, featured: !!cb.featured,
          name: name ? name.out : (base?.name || { pt: cb.name, en: cb.name, es: cb.name, fr: cb.name, zh: cb.name, sw: cb.name }),
          items,
        });
      }
      const trField = async (value, defPt, defAll) => {
        const v = (value || '').trim();
        if (!v) return defAll || { pt: '', en: '', es: '', fr: '', zh: '', sw: '' };
        if (defAll && v === defPt) return defAll;
        const r = await translateAll(v); if (!r.allOk) allOk = false; return r.out;
      };
      const defSkill = (id, field) => { const n = id.replace('skill', ''); return ['1','2','3'].includes(n) ? { pt: T.pt[`skill${n}${field === 'title' ? 'Title' : 'Text'}`], all: Object.fromEntries(['pt','en','es','fr','zh','sw'].map((l) => [l, T[l][`skill${n}${field === 'title' ? 'Title' : 'Text'}`]])) } : {}; };
      const skillsOut = [];
      for (const sk of skills) {
        const dt = defSkill(sk.id, 'title'); const dx = defSkill(sk.id, 'text');
        skillsOut.push({ id: sk.id, title: await trField(sk.title, dt.pt, dt.all), text: await trField(sk.text, dx.pt, dx.all) });
      }
      const defExp = (id, field) => { const n = id.replace('exp', ''); const suf = field === 'title' ? 'Title' : field === 'period' ? 'Period' : 'Text'; return ['1','2'].includes(n) ? { pt: T.pt[`exp${n}${suf}`], all: Object.fromEntries(['pt','en','es','fr','zh','sw'].map((l) => [l, T[l][`exp${n}${suf}`]])) } : {}; };
      const expsOut = [];
      for (const ex of experiences) {
        const dt = defExp(ex.id, 'title'); const dp = defExp(ex.id, 'period'); const dx = defExp(ex.id, 'text');
        expsOut.push({ id: ex.id, title: await trField(ex.title, dt.pt, dt.all), period: await trField(ex.period, dp.pt, dp.all), text: await trField(ex.text, dx.pt, dx.all) });
      }
      // Feed de cada projeto: legenda em PT traduzida automaticamente;
      // legenda que não mudou reaproveita a tradução já salva.
      const projectFeedsOut = {};
      for (const [pid, posts] of Object.entries(projectFeeds || {})) {
        const clean = (Array.isArray(posts) ? posts : []).filter((post) => post && (post.image || post.video || post.media));
        if (!clean.length) continue;
        projectFeedsOut[pid] = [];
        for (const post of clean.slice(0, 60)) {
          const pt = (post.caption?.pt || '').trim().slice(0, 1000);
          let caption;
          if (!pt) caption = { pt: '', en: '', es: '', fr: '', zh: '', sw: '' };
          else if (post.caption?.en) caption = { ...post.caption, pt };
          else { const r = await translateAll(pt); if (!r.allOk) allOk = false; caption = r.out; }
          const media = String(post.video || post.media || post.image).slice(0, 2048);
          const type = post.type === 'video' || post.video || /\.(mp4|webm|mov)(\?|#|$)/i.test(media) ? 'video' : 'image';
          projectFeedsOut[pid].push({ id: String(post.id || `post-${Date.now()}`), type, image: type === 'image' ? media : String(post.image || '').slice(0, 2048), video: type === 'video' ? media : '', caption });
        }
      }
      const projectStoriesOut = {};
      for (const [pid, stories] of Object.entries(projectStories || {})) {
        const clean = (Array.isArray(stories) ? stories : []).filter((st) => st && (st.image || st.video || st.media));
        if (!clean.length) continue;
        projectStoriesOut[pid] = [];
        for (const st of clean.slice(0, 30)) {
          const pt = (st.caption?.pt || '').trim().slice(0, 500);
          let caption;
          if (!pt) caption = { pt: '', en: '', es: '', fr: '', zh: '', sw: '' };
          else if (st.caption?.en) caption = { ...st.caption, pt };
          else { const r = await translateAll(pt); if (!r.allOk) allOk = false; caption = r.out; }
          const media = String(st.video || st.media || st.image).slice(0, 2048);
          const type = st.type === 'video' || st.video || /\.(mp4|webm|mov)(\?|#|$)/i.test(media) ? 'video' : 'image';
          projectStoriesOut[pid].push({ id: String(st.id || `story-${Date.now()}`), type, image: type === 'image' ? media : '', video: type === 'video' ? media : '', caption });
        }
      }
      const testimonialsOut = [];
      for (const tm of testimonials) {
        if (!tm.text?.trim() && !tm.name?.trim()) continue;
        testimonialsOut.push({
          id: tm.id,
          name: await trField(tm.name, '', null),
          role: await trField(tm.role, '', null),
          text: await trField(tm.text, '', null),
        });
      }
      const apps = appsText.split(',').map((a) => a.trim()).filter(Boolean);
      const savedTexts = { ...byLang, apps, services: servicesOut, combos: combosOut, heroImages, siteImages, skills: skillsOut, experiences: expsOut, projectFeeds: projectFeedsOut, projectStories: projectStoriesOut, testimonials: testimonialsOut };
      await setDoc(doc(db, 'settings', 'texts'), savedTexts, { merge: true });
      writeContentCache({ texts: savedTexts });
      setDirty(false);
      setNotice(allOk ? 'Textos e valores salvos e traduzidos automaticamente ✓' : 'Salvo ✓, mas a tradução automática falhou em algum trecho — ficou em português lá. Salve de novo mais tarde pra retraduzir.');
    } catch (err) { console.error(err); setError('Não salvou. Confere a internet e tenta de novo.'); }
    setBusy(false);
  };

  // ---- editor visual: handlers passados pro site ----
  const setField = (group, lang, value) =>
    setForm((f) => ({ ...f, [group]: { ...f[group], [lang]: value } }));
  const markDirty = () => setDirty(true);
  const editorHandlers = {
    textsPt,
    projects,
    apps: appsText.split(',').map((a) => a.trim()).filter(Boolean),
    services,
    onText: (key, value) => { setTextsPt((cur) => ({ ...cur, [key]: value })); markDirty(); },
    onMarqueeItem: (i, value) => {
      const items = (textsPt.marqueeText || T.pt.marqueeText).split(',').map((m) => m.trim()).filter(Boolean);
      if (value) items[i] = value; else items.splice(i, 1);
      setTextsPt((cur) => ({ ...cur, marqueeText: items.join(', ') })); markDirty();
    },
    onAddMarqueeItem: () => {
      const items = (textsPt.marqueeText || T.pt.marqueeText).split(',').map((m) => m.trim()).filter(Boolean);
      items.push('NOVO ITEM');
      setTextsPt((cur) => ({ ...cur, marqueeText: items.join(', ') })); markDirty();
      setNotice('Item adicionado à faixa azul — clique nele pra escrever o texto e depois salve.');
    },
    onApp: (i, value) => {
      const list = appsText.split(',').map((a) => a.trim()).filter(Boolean);
      if (value) list[i] = value; else list.splice(i, 1);
      setAppsText(list.join(', ')); markDirty();
    },
    onAddApp: () => { setAppsText((cur) => (cur.trim() ? `${cur.trim()}, Novo app` : 'Novo app')); markDirty(); },
    onServiceField: (id, field, value) => {
      setServices((cur) => cur.map((sv) => (sv.id === id ? { ...sv, [field]: value } : sv))); markDirty();
    },
    onAddService: () => {
      setServices((cur) => [...cur, { id: `servico-${Date.now()}`, price: 0, name: 'Novo serviço', description: 'Descreva o serviço aqui.' }]);
      markDirty(); setNotice('Serviço adicionado — clique no nome, na descrição e no valor pra editar, depois salve.');
    },
    onDeleteService: (sv) => {
      if (!window.confirm(`Excluir o serviço "${sv.name}" da estimativa?`)) return;
      setServices((cur) => cur.filter((x) => x.id !== sv.id)); markDirty();
    },
    combos,
    onComboField: (id, field, value) => {
      setCombos((cur) => cur.map((cb) => (cb.id === id ? { ...cb, [field]: value } : cb))); markDirty();
    },
    onComboItem: (id, index, value) => {
      setCombos((cur) => cur.map((cb) => {
        if (cb.id !== id) return cb;
        const items = [...cb.items];
        if (value) items[index] = value; else items.splice(index, 1);
        return { ...cb, items };
      })); markDirty();
    },
    onAddComboItem: (id) => {
      setCombos((cur) => cur.map((cb) => (cb.id === id ? { ...cb, items: [...cb.items, 'Novo item'] } : cb)));
      markDirty(); setNotice('Item adicionado ao combo — clique nele pra escrever e depois salve.');
    },
    onAddCombo: () => {
      setCombos((cur) => [...cur, { id: `combo-${Date.now()}`, price: 0, featured: false, name: 'Novo combo', items: ['Novo item'] }]);
      markDirty(); setNotice('Combo adicionado — clique no nome, nos itens e no valor pra editar, depois salve.');
    },
    onDeleteCombo: (cb) => {
      if (!window.confirm(`Excluir o combo "${cb.name}"?`)) return;
      setCombos((cur) => cur.filter((x) => x.id !== cb.id)); markDirty();
    },
    onProjectField: (id, field, value) => {
      setProjects((cur) => cur.map((pr) => (pr.id === id ? { ...pr, [field]: { ...pr[field], pt: value } } : pr)));
      setDirtyProjects((cur) => new Set(cur).add(id)); markDirty();
    },
    onProjectImage: (pr, file) => startCrop(file, 4 / 3.1, 'foto do projeto', async (cropped) => {
      const url = await uploadImage(cropped, () => {});
      if (!url) return;
      setProjects((cur) => cur.map((x) => (x.id === pr.id ? { ...x, image: url } : x)));
      setDirtyProjects((cur) => new Set(cur).add(pr.id)); markDirty();
    }),
    heroImages,
    siteImages,
    skills,
    experiences,
    onSkillsOrder: (ids) => { setSkills((cur) => ids.map((id) => cur.find((x) => x.id === id)).filter(Boolean)); markDirty(); },
    onSkillField: (id, field, value) => { setSkills((cur) => cur.map((x) => (x.id === id ? { ...x, [field]: value } : x))); markDirty(); },
    onAddSkill: () => { setSkills((cur) => [...cur, { id: `skill-${Date.now()}`, title: 'Nova habilidade', text: 'Descreva a habilidade aqui.' }]); markDirty(); },
    onDeleteSkill: (sk) => { if (window.confirm(`Excluir a caixinha "${sk.title}"?`)) { setSkills((cur) => cur.filter((x) => x.id !== sk.id)); markDirty(); } },
    onExpField: (id, field, value) => { setExperiences((cur) => cur.map((x) => (x.id === id ? { ...x, [field]: value } : x))); markDirty(); },
    onAddExp: () => { setExperiences((cur) => [...cur, { id: `exp-${Date.now()}`, title: 'Nova experiência', period: 'ano', text: 'Descreva a experiência aqui.' }]); markDirty(); setNotice('Experiência adicionada — clique nos textos para editar e depois salve.'); },
    onDeleteExp: (ex) => { if (window.confirm(`Excluir a experiência "${ex.title}"?`)) { setExperiences((cur) => cur.filter((x) => x.id !== ex.id)); markDirty(); } },
    onSiteImageEdit: (k) => { setHeroUrl(siteImages[k] || ''); setHeroModal(k); },
    onHeroImageEdit: (i) => { setHeroUrl(heroImages[i] || ''); setHeroModal(i); },
    onNewProject: () => {
      setForm({ ...emptyProject(), order: projects.length + 1 }); setEditingId(null); setProjectModal(true);
    },
    onEditProject: (pr) => { setForm({ ...emptyProject(), ...pr }); setEditingId(pr.id); setProjectModal(true); },
    onDeleteProject: removeProject,
    onEditFeed: (pr) => setFeedModalId(pr.id),
    testimonials,
    onTestimonialField: (id, field, value) => { setTestimonials((cur) => cur.map((x) => (x.id === id ? { ...x, [field]: value } : x))); markDirty(); },
    onAddTestimonial: () => { setTestimonials((cur) => [...cur, { id: `depoimento-${Date.now()}`, name: 'Nome do cliente', role: 'Cargo / empresa', text: 'Escreva o depoimento aqui.' }]); markDirty(); },
    onDeleteTestimonial: (tm) => { if (window.confirm('Excluir este depoimento?')) { setTestimonials((cur) => cur.filter((x) => x.id !== tm.id)); markDirty(); } },
    onSeedDefaults: seedDefaults,
  };

  const saveAll = async () => {
    setBusy(true); setError('');
    try {
      if (dirtyProjects.size) {
        const { doc, updateDoc } = await import('firebase/firestore');
        setNotice('Traduzindo e salvando os projetos editados…');
        for (const id of dirtyProjects) {
          const pr = projects.find((x) => x.id === id);
          if (!pr) continue;
          const [title, category, description] = await Promise.all([
            translateAll(pr.title?.pt || ''), translateAll(pr.category?.pt || ''), translateAll(pr.description?.pt || ''),
          ]);
          await updateDoc(doc(db, 'projects', id), {
            title: title.out, category: category.out, description: description.out,
            image: pr.image || '', order: Number(pr.order) || 99,
          });
        }
        setDirtyProjects(new Set());
        writeContentCache({ projects });
      }
      await saveTexts();
      setNotice('Tudo salvo e traduzido automaticamente ✓ Já está no site.');
    } catch (err) { console.error(err); setError('Não salvou. Confere a internet e tenta de novo.'); }
    setBusy(false);
  };

  const projectForm = (
    <form onSubmit={saveProject} className="admin-form">
      <p className="admin-hint">Preencha só em português — o site traduz automaticamente pra inglês, espanhol, francês, mandarim e suaíli ao salvar. Ao salvar, o projeto aparece direto no site.</p>
      <label>Título<input value={form.title.pt} maxLength={120} onChange={(e) => setField('title', 'pt', e.target.value)} required /></label>
      <label>Categoria<input value={form.category.pt} maxLength={80} onChange={(e) => setField('category', 'pt', e.target.value)} /></label>
      <label>Descrição<textarea value={form.description.pt} maxLength={1000} onChange={(e) => setField('description', 'pt', e.target.value)} rows={3} /></label>
      <label>Ordem<input type="number" min="0" max="10000" value={form.order} onChange={(e) => setForm({ ...form, order: e.target.value })} /></label>
      <label>Imagem (upload pro ImageKit)
        <span className="file-picker">
          <span>{form.image ? 'Trocar imagem' : 'Escolher imagem'}</span>
          <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" onChange={(e) => { startCrop(e.target.files[0], 4 / 3.1, 'foto do projeto', (f) => uploadImage(f)); e.target.value = ''; }} />
        </span>
      </label>
      {uploading && <p className="admin-hint">Enviando a imagem… espera ela aparecer aqui antes de salvar.</p>}
      {form.image && <img className="admin-preview" src={form.image} alt="Prévia" />}
      <label>Ou URL da imagem<input type="url" maxLength={2048} value={form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} placeholder="https://…" /></label>
      <div className="admin-actions">
        <button className="btn" disabled={busy}>{uploading ? 'Enviando imagem…' : busy ? 'Salvando…' : 'Salvar projeto'}</button>
        <button type="button" className="btn ghost" onClick={() => { setProjectModal(false); setForm(emptyProject()); setEditingId(null); }}>Cancelar</button>
      </div>
    </form>
  );

  const textsModal = textsModalOpen && (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Todos os textos do site"
      onClick={(e) => { if (e.target === e.currentTarget) setTextsModalOpen(false); }}>
      <div className="modal-card feed-edit-card all-texts-card">
        <div className="modal-head">
          <h2>Todos os textos</h2>
          <button type="button" className="modal-close" aria-label="Fechar" onClick={() => setTextsModalOpen(false)}>×</button>
        </div>
        <p className="admin-hint">Todos os textos do site — home, busca de projetos, combos, estimativa, feed For You, stories, comentários, depoimentos, 404, rodapé, privacidade e termos. Edite só em português: ao salvar, traduz automaticamente pra inglês, espanhol, francês, mandarim e suaíli.</p>
        <div className="admin-form">
          {TEXT_FIELDS.map(([key, label]) => (
            <label key={key}>{label}
              <textarea value={textsPt[key] || ''} maxLength={4000}
                rows={(textsPt[key] || '').length > 140 ? 4 : 1}
                onChange={(e) => { setTextsPt((cur) => ({ ...cur, [key]: e.target.value })); markDirty(); }} />
            </label>
          ))}
          <div className="admin-actions">
            <button type="button" className="btn" onClick={() => { setTextsModalOpen(false); saveAll(); }} disabled={busy}>
              {busy ? 'Salvando e traduzindo…' : 'Salvar e traduzir tudo'}
            </button>
            <button type="button" className="btn ghost" onClick={() => setTextsModalOpen(false)}>Fechar</button>
          </div>
        </div>
      </div>
    </div>
  );
  const feedProject = feedModalId ? projects.find((pr) => pr.id === feedModalId) : null;
  const feedPostsEdit = feedModalId && Array.isArray(projectFeeds[feedModalId]) ? projectFeeds[feedModalId] : [];
  const setFeedPosts = (posts) => { const pid = feedModalId; setProjectFeeds((cur) => ({ ...cur, [pid]: typeof posts === 'function' ? posts(Array.isArray(cur[pid]) ? cur[pid] : []) : posts })); markDirty(); };
  const feedStoriesEdit = feedModalId && Array.isArray(projectStories[feedModalId]) ? projectStories[feedModalId] : [];
  const setFeedStories = (stories) => { const pid = feedModalId; setProjectStories((cur) => ({ ...cur, [pid]: typeof stories === 'function' ? stories(Array.isArray(cur[pid]) ? cur[pid] : []) : stories })); markDirty(); };
  const deleteComment = async (c) => {
    if (!window.confirm(`Excluir o comentário de "${c.name}"?`)) return;
    try {
      const { doc, deleteDoc } = await import('firebase/firestore');
      await deleteDoc(doc(db, 'comments', c.id));
      setComments((cur) => cur.filter((x) => x.id !== c.id));
      setNotice('Comentário excluído ✓');
    } catch { setError('Não consegui excluir o comentário.'); }
  };
  const commentsModal = commentsOpen && (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Moderar comentários"
      onClick={(e) => { if (e.target === e.currentTarget) setCommentsOpen(false); }}>
      <div className="modal-card feed-edit-card">
        <div className="modal-head">
          <h2>Comentários ({comments.length})</h2>
          <button type="button" className="modal-close" aria-label="Fechar" onClick={() => setCommentsOpen(false)}>×</button>
        </div>
        <p className="admin-hint">Comentários publicados nos feeds dos projetos. Exclua os que não quiser no site.</p>
        {comments.length === 0 && <p className="admin-hint">Nenhum comentário ainda.</p>}
        <ul className="admin-list comments-admin-list">
          {comments.map((c) => (
            <li key={c.id}>
              <span><b>{c.name}</b>{c.workplace ? <small>{c.workplace}</small> : null}<small>{c.comment}</small></span>
              <button type="button" onClick={() => deleteComment(c)}>Excluir</button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
  const feedModal = feedProject && (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Editar feed do projeto"
      onClick={(e) => { if (e.target === e.currentTarget) setFeedModalId(null); }}>
      <div className="modal-card feed-edit-card">
        <div className="modal-head">
          <h2>Feed — {feedProject.title?.pt || 'projeto'}</h2>
          <button type="button" className="modal-close" aria-label="Fechar" onClick={() => setFeedModalId(null)}>×</button>
        </div>
        <p className="admin-hint">Adicione fotos ou vídeos e legendas do feed deste projeto, no formato 1080×1350. A aba Vídeos mostra só as publicações de vídeo. Escreva a legenda só em português — a tradução é automática ao salvar. Depois de mexer aqui, toque em salvar para publicar.</p>
        <h3>Stories do projeto</h3>
        <p className="admin-hint">Stories aparecem nas bolinhas no topo do feed. Se não adicionar nenhum, o site usa as publicações do feed como stories.</p>
        {feedStoriesEdit.map((story, i) => (
          <fieldset key={story.id} className="feed-edit-post">
            <legend>Story {i + 1}</legend>
            {(story.video || story.type === 'video')
              ? <video className="admin-preview feed-edit-preview" src={story.video || story.media} controls playsInline preload="metadata" />
              : story.image ? <img className="admin-preview feed-edit-preview story-edit-preview" src={story.image} alt="Prévia do story" /> : null}
            <label>Tipo
              <select value={story.type || (story.video ? 'video' : 'image')}
                onChange={(e) => setFeedStories(feedStoriesEdit.map((x) => (x.id === story.id ? { ...x, type: e.target.value } : x)))}>
                <option value="image">Foto</option><option value="video">Vídeo</option>
              </select>
            </label>
            <label>{(story.type === 'video' || story.video) ? 'Vídeo do story (MP4/WebM/MOV até 400 MB)' : 'Foto do story (9:16)'}
              <span className="file-picker">
                <span>{(story.image || story.video) ? 'Trocar arquivo' : 'Escolher arquivo'}</span>
                <input type="file" accept={(story.type === 'video' || story.video) ? 'video/mp4,video/webm,video/quicktime' : 'image/jpeg,image/png,image/webp,image/gif,image/avif'} onChange={(e) => {
                  const file = e.target.files[0]; e.target.value = '';
                  if (story.type === 'video' || story.video) {
                    uploadVideo(file, (url) => setFeedStories((cur) => cur.map((x) => (x.id === story.id ? { ...x, type: 'video', video: url, image: '' } : x))));
                  } else {
                    startCrop(file, 9 / 16, 'foto do story (9:16)', async (cropped) => {
                      const url = await uploadImage(cropped, () => {});
                      if (url) setFeedStories((cur) => cur.map((x) => (x.id === story.id ? { ...x, type: 'image', image: url, video: '' } : x)));
                    }, { w: 1080, h: 1920 });
                  }
                }} />
              </span>
            </label>
            <label>Ou URL
              <input type="url" maxLength={2048} value={story.video || story.image || ''} placeholder="https://…"
                onChange={(e) => setFeedStories(feedStoriesEdit.map((x) => (x.id === story.id
                  ? ((x.type === 'video' || x.video) ? { ...x, type: 'video', video: e.target.value } : { ...x, type: 'image', image: e.target.value })
                  : x)))} />
            </label>
            <label>Legenda do story
              <textarea rows={2} maxLength={500} value={story.caption?.pt || ''}
                onChange={(e) => setFeedStories(feedStoriesEdit.map((x) => (x.id === story.id ? { ...x, caption: { pt: e.target.value } } : x)))} />
            </label>
            <div className="admin-actions">
              <button type="button" className="editor-tool-btn danger"
                onClick={() => { if (window.confirm('Excluir este story?')) setFeedStories(feedStoriesEdit.filter((x) => x.id !== story.id)); }}>Excluir story</button>
            </div>
          </fieldset>
        ))}
        <div className="admin-actions">
          <button type="button" className="btn ghost" onClick={() => setFeedStories([...feedStoriesEdit, { id: `story-${Date.now()}`, type: 'image', image: '', video: '', caption: { pt: '' } }])}>+ Adicionar story</button>
        </div>
        <h3>Publicações do feed</h3>
        {feedPostsEdit.length === 0 && <p className="admin-hint">Nenhuma publicação ainda — no site, o feed mostra a foto de capa do projeto até você adicionar a primeira.</p>}
        {feedPostsEdit.map((post, i) => (
          <fieldset key={post.id} className="feed-edit-post">
            <legend>Publicação {i + 1}</legend>
            {(post.video || post.type === 'video')
              ? <video className="admin-preview feed-edit-preview" src={post.video || post.media} controls playsInline preload="metadata" />
              : post.image ? <img className="admin-preview feed-edit-preview" src={post.image} alt="Prévia da publicação" /> : null}
            <label>Tipo da publicação
              <select value={post.type || (post.video ? 'video' : 'image')}
                onChange={(e) => setFeedPosts(feedPostsEdit.map((x) => (x.id === post.id ? { ...x, type: e.target.value } : x)))}>
                <option value="image">Foto</option><option value="video">Vídeo</option>
              </select>
            </label>
            <label>{(post.type === 'video' || post.video) ? 'Vídeo da publicação (MP4/WebM/MOV até 400 MB)' : 'Foto da publicação (1080×1350)'}
              <span className="file-picker">
                <span>{(post.image || post.video) ? 'Trocar arquivo' : 'Escolher arquivo'}</span>
                <input type="file" accept={(post.type === 'video' || post.video) ? 'video/mp4,video/webm,video/quicktime' : 'image/jpeg,image/png,image/webp,image/gif,image/avif'} onChange={(e) => {
                  const file = e.target.files[0]; e.target.value = '';
                  if (post.type === 'video' || post.video) {
                    uploadVideo(file, (url) => setFeedPosts((cur) => cur.map((x) => (x.id === post.id ? { ...x, type: 'video', video: url } : x))));
                  } else {
                    startCrop(file, 1080 / 1350, 'foto do feed (1080×1350)', async (cropped) => {
                      const url = await uploadImage(cropped, () => {});
                      if (url) setFeedPosts((cur) => cur.map((x) => (x.id === post.id ? { ...x, type: 'image', image: url, video: '' } : x)));
                    }, { w: 1080, h: 1350 });
                  }
                }} />
              </span>
            </label>
            <label>Ou URL {(post.type === 'video' || post.video) ? 'do vídeo' : 'da imagem'}
              <input type="url" maxLength={2048} value={post.video || post.image || ''} placeholder="https://…"
                onChange={(e) => setFeedPosts(feedPostsEdit.map((x) => (x.id === post.id
                  ? ((x.type === 'video' || x.video) ? { ...x, type: 'video', video: e.target.value } : { ...x, type: 'image', image: e.target.value })
                  : x)))} />
            </label>
            <label>Legenda
              <textarea rows={3} maxLength={1000} value={post.caption?.pt || ''} placeholder="Escreva a legenda da publicação…"
                onChange={(e) => setFeedPosts(feedPostsEdit.map((x) => (x.id === post.id ? { ...x, caption: { pt: e.target.value } } : x)))} />
            </label>
            <div className="admin-actions">
              <button type="button" className="editor-tool-btn" disabled={i === 0}
                onClick={() => { const next = [...feedPostsEdit]; [next[i - 1], next[i]] = [next[i], next[i - 1]]; setFeedPosts(next); }}>↑ Subir</button>
              <button type="button" className="editor-tool-btn" disabled={i === feedPostsEdit.length - 1}
                onClick={() => { const next = [...feedPostsEdit]; [next[i + 1], next[i]] = [next[i], next[i + 1]]; setFeedPosts(next); }}>↓ Descer</button>
              <button type="button" className="editor-tool-btn danger"
                onClick={() => { if (window.confirm('Excluir esta publicação do feed?')) setFeedPosts(feedPostsEdit.filter((x) => x.id !== post.id)); }}>Excluir publicação</button>
            </div>
          </fieldset>
        ))}
        <div className="admin-actions">
          <button type="button" className="btn" onClick={() => setFeedPosts([...feedPostsEdit, { id: `post-${Date.now()}`, type: 'image', image: '', video: '', caption: { pt: '' } }])}>
            + Adicionar publicação
          </button>
          <button type="button" className="btn ghost" onClick={() => { setFeedModalId(null); setNotice('Feed mexido na prévia ✓ Toque em salvar para publicar no site.'); }}>Pronto</button>
        </div>
      </div>
    </div>
  );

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
          <label>E-mail<input type="email" value={email} maxLength={254} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" /></label>
          <label>Senha
            <span className="password-field">
              <input type={showPassword ? 'text' : 'password'} value={password} maxLength={256} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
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
          <button className="btn" disabled={busy || cooldown > 0}>{busy ? 'Entrando…' : cooldown > 0 ? `Espera ${cooldown}s…` : 'Entrar'}</button>
        </form>
        <a href="/">← Voltar pro portfólio</a>
      </div>
    );
  }

  if (roleState !== 'admin') {
    return (
      <div className="admin-page">
        <h1>Área administrativa</h1>
        {roleState === 'checking' && <p>Conferindo seu acesso…</p>}
        {roleState === 'denied' && <p>Esta conta não tem acesso de administrador a este site.</p>}
        {roleState === 'error' && <p>Não consegui conferir seu acesso agora. Recarrega a página e tenta de novo.</p>}
        <div className="admin-actions">
          {roleState === 'error' && <button type="button" className="btn" onClick={() => window.location.reload()}>Tentar de novo</button>}
          <button type="button" className="btn ghost" onClick={logout}>Sair</button>
        </div>
        <a href="/">← Voltar pro portfólio</a>
      </div>
    );
  }

  if (view === 'visual') {
    return (
      <div className="editor-shell">
        <div className="editor-toolbar">
          <b>✏️ Editor visual</b>
          <span className="editor-toolbar-hint">Clique em qualquer texto do site para editar</span>
          <button type="button" className="btn editor-save" onClick={saveAll} disabled={busy}>
            {busy ? 'Salvando e traduzindo…' : dirty ? 'Salvar alterações ●' : 'Salvar alterações'}
          </button>
          <button type="button" className="editor-tool-btn" onClick={editorHandlers.onNewProject}>+ Novo projeto</button>
          <button type="button" className="editor-tool-btn" onClick={() => setTextsModalOpen(true)}>Todos os textos</button>
          <button type="button" className="editor-tool-btn" onClick={() => setCommentsOpen(true)}>Comentários ({comments.length})</button>
          <button type="button" className="editor-tool-btn" onClick={() => setView('classic')}>Admin clássico</button>
          <a className="editor-tool-btn" href="/">Ver site</a>
          <button type="button" className="editor-tool-btn" onClick={logout}>Sair</button>
        </div>
        {(notice || error) && (
          <div className="editor-toast-wrap">
            {notice && <p className="admin-ok">{notice}</p>}
            {error && <p className="admin-error">{error}</p>}
          </div>
        )}
        <App editor={editorHandlers} />
        {textsModal}
        {feedModal}
        {commentsModal}
        {cropper}
        {uploadToast}
        {heroModal !== null && (
          <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Trocar foto"
            onClick={(e) => { if (e.target === e.currentTarget) setHeroModal(null); }}>
            <div className="modal-card">
              <div className="modal-head">
                <h2>{typeof heroModal === 'string' ? (heroModal === 'about' ? 'Foto da seção Sobre' : 'Foto da seção Formação') : `Foto ${heroModal + 1} da capa`}</h2>
                <button type="button" className="modal-close" aria-label="Fechar" onClick={() => setHeroModal(null)}>×</button>
              </div>
              <form className="admin-form" onSubmit={(e) => {
                e.preventDefault();
                if (typeof heroModal === 'string') setSiteImages((cur) => ({ ...cur, [heroModal]: heroUrl.trim() }));
                else setHeroImages((cur) => cur.map((u, j) => (j === heroModal ? heroUrl.trim() : u)));
                markDirty(); setHeroModal(null);
                setNotice('Foto trocada na prévia ✓ Toque em "Salvar alterações" para publicar no site.');
              }}>
                <p className="admin-hint">Envie uma foto nova (upload pro ImageKit) ou cole a URL de uma imagem. Deixe vazio para voltar à foto padrão.</p>
                <label>Enviar foto nova
                  <span className="file-picker">
                    <span>{heroUrl ? 'Trocar imagem' : 'Escolher imagem'}</span>
                    <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" onChange={(e) => {
                      const target = heroModal;
                      startCrop(e.target.files[0], 4 / 4.4, 'foto da polaroid', (f) => uploadImage(f, (url) => {
                        // Aplica na hora no lugar certo (antes a foto caía num campo
                        // escondido do pop-up e não aparecia em lugar nenhum).
                        if (typeof target === 'string') setSiteImages((cur) => ({ ...cur, [target]: url }));
                        else setHeroImages((cur) => cur.map((u, j) => (j === target ? url : u)));
                        setHeroUrl(url); markDirty(); setHeroModal(null);
                        setNotice('Foto aplicada ✓ Já aparece no site aqui no editor — toque em "Salvar alterações" para publicar.');
                      }));
                      e.target.value = '';
                    }} />
                  </span>
                </label>
                {uploading && <p className="admin-hint">Enviando a imagem…</p>}
                {heroUrl && <img className="admin-preview" src={heroUrl} alt="Prévia da nova foto" />}
                <label>Ou URL da imagem<input type="url" maxLength={2048} value={heroUrl} onChange={(e) => setHeroUrl(e.target.value)} placeholder="https://…" /></label>
                <div className="admin-actions">
                  <button className="btn" disabled={busy}>{uploading ? 'Enviando imagem…' : 'Usar esta foto'}</button>
                  <button type="button" className="btn ghost" onClick={() => setHeroModal(null)}>Cancelar</button>
                </div>
              </form>
            </div>
          </div>
        )}
        {projectModal && (
          <div className="modal-overlay" role="dialog" aria-modal="true" aria-label={editingId ? 'Editar projeto' : 'Novo projeto'}
            onClick={(e) => { if (e.target === e.currentTarget) setProjectModal(false); }}>
            <div className="modal-card">
              <div className="modal-head">
                <h2>{editingId ? 'Editar projeto' : 'Novo projeto'}</h2>
                <button type="button" className="modal-close" aria-label="Fechar" onClick={() => setProjectModal(false)}>×</button>
              </div>
              {projectForm}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="admin-page wide">
      <header className="admin-head">
        <h1>Admin do portfólio</h1>
        <span>{user.email}</span>
        <button type="button" className="btn" onClick={() => setView('visual')}>✏️ Editor visual</button>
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
              <button type="button" onClick={() => setFeedModalId(p.id)}>Editar feed</button>
              <button type="button" onClick={() => removeProject(p)}>Excluir</button>
            </li>
          ))}
        </ul>
      </section>

      <section className="admin-box">
        <h2>{editingId ? 'Editar projeto' : 'Novo projeto'}</h2>
        {projectForm}
      </section>

      <section className="admin-box">
        <h2>Depoimentos e comentários</h2>
        <div className="admin-form">
          <h3>Depoimentos de clientes</h3>
          {testimonials.map((tm, i) => (
            <fieldset key={tm.id}>
              <legend>{tm.name || `Depoimento ${i + 1}`}</legend>
              <label>Nome<input value={tm.name} maxLength={80} onChange={(e) => { setTestimonials(testimonials.map((x, j) => (j === i ? { ...x, name: e.target.value } : x))); markDirty(); }} /></label>
              <label>Cargo / empresa<input value={tm.role} maxLength={120} onChange={(e) => { setTestimonials(testimonials.map((x, j) => (j === i ? { ...x, role: e.target.value } : x))); markDirty(); }} /></label>
              <label>Depoimento<textarea value={tm.text} maxLength={1000} rows={3} onChange={(e) => { setTestimonials(testimonials.map((x, j) => (j === i ? { ...x, text: e.target.value } : x))); markDirty(); }} /></label>
              <button type="button" className="edit-remove-card" onClick={() => { if (window.confirm('Excluir este depoimento?')) { setTestimonials(testimonials.filter((x) => x.id !== tm.id)); markDirty(); } }}>Excluir depoimento</button>
            </fieldset>
          ))}
          <div className="admin-actions">
            <button type="button" className="btn ghost" onClick={() => { setTestimonials([...testimonials, { id: `depoimento-${Date.now()}`, name: '', role: '', text: '' }]); markDirty(); }}>+ Adicionar depoimento</button>
            <button type="button" className="btn ghost" onClick={() => setCommentsOpen(true)}>Moderar comentários ({comments.length})</button>
          </div>
          <p className="admin-hint">Depois de mexer nos depoimentos, salve em "Salvar textos e valores" abaixo.</p>
        </div>
      </section>

      <section className="admin-box">
        <h2>Textos do site</h2>
        <form onSubmit={saveTexts} className="admin-form">
          <p className="admin-hint">Edite cada área do site só em português — a tradução pra inglês, espanhol, francês, mandarim e suaíli é automática ao salvar.</p>
          {TEXT_FIELDS.map(([key, label]) => (
            <label key={key}>{label}
              <textarea value={textsPt[key] || ''} maxLength={4000} onChange={(e) => { setTextsPt({ ...textsPt, [key]: e.target.value }); markDirty(); }} rows={(textsPt[key] || '').length > 140 ? 4 : 1} />
            </label>
          ))}
          <h3>Fotos das seções — URL, vazio = foto padrão</h3>
          <label>Foto da seção Sobre — URL
            <input value={siteImages.about} onChange={(e) => setSiteImages({ ...siteImages, about: e.target.value })} maxLength={2048} placeholder="https://… (ou troque no editor visual com 2 cliques na foto)" />
          </label>
          <label>Foto da seção Formação — URL
            <input value={siteImages.education} onChange={(e) => setSiteImages({ ...siteImages, education: e.target.value })} maxLength={2048} placeholder="https://… (ou troque no editor visual com 2 cliques na foto)" />
          </label>
          <h3>Fotos da capa (hero) — URL, vazio = foto padrão</h3>
          {[0, 1, 2].map((i) => (
            <label key={i}>Foto {i + 1} da capa — URL
              <input value={heroImages[i]} onChange={(e) => setHeroImages(heroImages.map((u, j) => (j === i ? e.target.value : u)))} maxLength={2048} placeholder="https://… (ou troque no editor visual com 2 cliques na foto)" />
            </label>
          ))}
          <label>Apps que eu uso (separados por vírgula)
            <input value={appsText} maxLength={500} onChange={(e) => setAppsText(e.target.value)} />
          </label>
          <h3>Estimativa — serviços e valores</h3>
          {services.map((sv, i) => (
            <fieldset key={sv.id}>
              <legend>{sv.name || sv.id}</legend>
              <label>Nome do serviço<input value={sv.name} maxLength={120} onChange={(e) => setServices(services.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} /></label>
              <label>Descrição<input value={sv.description} maxLength={500} onChange={(e) => setServices(services.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))} /></label>
              <label>Valor (R$)<input type="number" min="0" max="1000000" step="1" value={sv.price} onChange={(e) => setServices(services.map((x, j) => (j === i ? { ...x, price: e.target.value } : x)))} /></label>
            </fieldset>
          ))}
          <h3>Combos de social media — nomes, itens e valores</h3>
          {combos.map((cb, i) => (
            <fieldset key={cb.id}>
              <legend>{cb.name || cb.id}</legend>
              <label>Nome do combo<input value={cb.name} maxLength={120} onChange={(e) => setCombos(combos.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} /></label>
              <label>Itens (um por linha)<textarea value={cb.items.join('\n')} maxLength={1000} rows={4} onChange={(e) => setCombos(combos.map((x, j) => (j === i ? { ...x, items: e.target.value.split('\n') } : x)))} /></label>
              <label>Valor mensal (R$)<input type="number" min="0" max="1000000" step="1" value={cb.price} onChange={(e) => setCombos(combos.map((x, j) => (j === i ? { ...x, price: e.target.value } : x)))} /></label>
            </fieldset>
          ))}
          <button className="btn" disabled={busy}>{busy ? 'Salvando e traduzindo…' : 'Salvar textos e valores'}</button>
        </form>
      </section>
      {textsModal}
      {feedModal}
      {commentsModal}
      {cropper}
      {uploadToast}
    </div>
  );
}
