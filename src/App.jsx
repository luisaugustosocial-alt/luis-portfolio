import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { LANGS, T, DEFAULT_PROJECTS, APPS, ESTIMATE_SERVICES, COMBOS } from './i18n.js';
import { IMG_UFOB, IMG_MESA, IMG_PROJETO_ENSAIO } from './images.js';

function useReveal(deps = []) {
  useEffect(() => {
    const els = [...document.querySelectorAll('.reveal:not(.in)')];
    if (!els.length || !('IntersectionObserver' in window)) return;
    document.documentElement.classList.add('reveal-armed');
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }),
      { threshold: 0, rootMargin: '0px 0px -4% 0px' },
    );
    els.forEach((el) => io.observe(el));
    // Segurança: nada fica invisível — desarma o efeito depois de 2,5s.
    const safety = setTimeout(() => document.documentElement.classList.remove('reveal-armed'), 2500);
    return () => { io.disconnect(); clearTimeout(safety); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

// Título display com leve rotação/escala por letra, como no Canva.
// As letras são agrupadas por PALAVRA (.word com nowrap): a linha só pode
// quebrar entre palavras, nunca no meio de uma palavra.
export function Chunky({ text, className = '' }) {
  let i = 0;
  return (
    <span className={`chunky ${className}`} aria-label={text}>
      {text.split(' ').map((word, w) => (
        <span key={w} aria-hidden="true">
          {w > 0 ? ' ' : ''}
          <span className="word">
            {word.split('').map((ch) => {
              const n = i++;
              return (
                <span key={n} style={{ transform: `rotate(${((n * 37) % 7) - 3}deg) translateY(${((n * 13) % 5) - 2}px) scale(${1 + (((n * 29) % 5) - 2) * 0.03})` }}>
                  {ch}
                </span>
              );
            })}
          </span>
        </span>
      ))}
    </span>
  );
}

// Cotação diária (BRL → todas as moedas) de API pública sem chave, com
// cache no navegador por dia. Cadeia de fallback: open.er-api.com →
// api.frankfurter.dev → última cotação em cache (qualquer dia) → última
// cotação conhecida embutida (moedas mais comuns), pra conversão não
// sumir da tela. (Domínios no connect-src do CSP em vercel.json.)
// A moeda NÃO é fixa por idioma (espanhol ≠ só euro, inglês ≠ só dólar):
// quem visita escolhe a moeda no botão "Converter" da estimativa.
const FX_LAST_KNOWN = { // 21/12/2026
  USD: 0.17615, EUR: 0.164823, GBP: 0.137785, MXN: 3.534624, ARS: 285.897432,
  CNY: 1.1841, JPY: 28.485987, KES: 23.008574, CAD: 0.254305, AUD: 0.272519,
  CHF: 0.15295, COP: 609.13617, CLP: 178.819338, PEN: 0.612746,
  UYU: 7.363643, PYG: 1102.188846, BOB: 2.081314,
};
function useFxRates(active) {
  const [rates, setRates] = useState(null);
  useEffect(() => {
    if (!active) return undefined;
    let alive = true;
    const today = new Date().toISOString().slice(0, 10);
    let stale = null;
    try {
      const cached = JSON.parse(localStorage.getItem('luis-portfolio-fx-v2') || 'null');
      if (cached?.rates?.USD && cached?.rates?.EUR) {
        if (cached.date === today) { setRates(cached.rates); return undefined; }
        stale = cached.rates;
      }
    } catch { /* cache inválido: busca de novo */ }
    const pickRates = (r) => (r && r.USD && r.EUR && Object.keys(r).length > 50 ? r : null);
    const save = (next) => {
      try { localStorage.setItem('luis-portfolio-fx-v2', JSON.stringify({ date: today, rates: next })); } catch { /* sem cache */ }
      if (alive) setRates(next);
    };
    (async () => {
      try {
        const r = await fetch('https://open.er-api.com/v6/latest/BRL');
        const next = r.ok ? pickRates((await r.json())?.rates) : null;
        if (next) { save(next); return; }
        throw new Error('fx');
      } catch { /* tenta a segunda fonte */ }
      try {
        const r = await fetch('https://api.frankfurter.dev/v1/latest?from=BRL');
        const next = r.ok ? pickRates((await r.json())?.rates) : null;
        if (next) { save(next); return; }
        throw new Error('fx');
      } catch { /* fallback: cache antigo ou última conhecida */ }
      if (alive) setRates(stale || FX_LAST_KNOWN);
    })();
    return () => { alive = false; };
  }, [active]);
  return rates;
}

// Todas as moedas do mundo, com nome no idioma atual (busca por nome/código).
const FX_POPULAR = ['USD', 'EUR', 'GBP', 'MXN', 'ARS', 'CNY', 'JPY', 'KES', 'CAD', 'AUD', 'CHF', 'COP'];
const normalizeText = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// Link direto de cada projeto: /projeto/<nome-do-projeto>
export const slugify = (text) => normalizeText(text).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'projeto';
export function projectSlug(project, list = []) {
  const base = slugify(project?.title?.pt || project?.id || 'projeto');
  const dup = list.filter((x) => slugify(x?.title?.pt || x?.id || '') === base);
  return dup.length > 1 ? `${base}-${project.order || ''}`.replace(/-$/, '') : base;
}
const slugFromPath = () => {
  const m = window.location.pathname.match(/^\/projeto\/([^/]+)\/?$/);
  return m ? decodeURIComponent(m[1]) : null;
};
function HeartIcon({ filled }) {
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"
      fill={filled ? '#e0245e' : 'none'} stroke={filled ? '#e0245e' : 'currentColor'}
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
  );
}
function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" width="25" height="25" aria-hidden="true" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
      <polyline points="16 6 12 2 8 6" /><line x1="12" y1="2" x2="12" y2="15" />
    </svg>
  );
}
function CommentIcon() {
  return (<svg viewBox="0 0 24 24" width="25" height="25" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" /></svg>);
}
function WhatsAppIcon() {
  return (<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true" fill="currentColor"><path d="M16 3C9.4 3 4 8.3 4 14.9c0 2.4.7 4.7 2 6.7L4 29l7.6-2c1.3.7 2.9 1.1 4.4 1.1 6.6 0 12-5.3 12-11.9S22.6 3 16 3zm0 21.7c-1.4 0-2.8-.4-4-1.1l-.3-.2-3 .8.8-2.9-.2-.3a9.7 9.7 0 0 1-1.5-5.2C7.8 10.4 11.5 6.8 16 6.8s8.2 3.6 8.2 8.1-3.7 9.8-8.2 9.8zm4.5-7.3c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1-.2.3-.6.8-.8 1-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4.1-.2 0-.4 0-.5l-.8-1.9c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.9.9-1.1 2.1-.2 3.7a11.6 11.6 0 0 0 4.5 4c1.7.8 2.3.9 3.1.7.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2 0-.1-.2-.2-.4-.3z"/></svg>);
}
export function NotFound() {
  const lang = localStorage.getItem('luis-portfolio-lang') || 'pt';
  const t = T[lang] || T.pt;
  return (
    <div className="page notfound-page">
      <main className="notfound-card">
        <span className="notfound-code">404</span>
        <h1>{t.notFoundTitle || T.pt.notFoundTitle}</h1>
        <p>{t.notFoundText || T.pt.notFoundText}</p>
        <a className="btn" href="/">{t.notFoundBack || T.pt.notFoundBack}</a>
      </main>
    </div>
  );
}
function ThemeIcon({ dark }) {
  return dark ? (
    <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
    </svg>
  );
}
function currencyList(lang) {
  let codes = [];
  try { codes = Intl.supportedValuesOf('currency'); } catch { codes = Object.keys(FX_LAST_KNOWN); }
  let names = null; let namesEn = null;
  try { names = new Intl.DisplayNames([lang], { type: 'currency' }); } catch { /* sem nomes localizados */ }
  try { namesEn = new Intl.DisplayNames(['en'], { type: 'currency' }); } catch { /* idem */ }
  const nameOf = (c) => { try { return names?.of(c) || namesEn?.of(c) || c; } catch { return c; } };
  const enOf = (c) => { try { return namesEn?.of(c) || ''; } catch { return ''; } };
  const all = codes.filter((c) => c !== 'BRL').map((c) => ({ code: c, name: nameOf(c), hay: normalizeText(`${nameOf(c)} ${enOf(c)} ${c}`) }));
  all.sort((a, b) => a.name.localeCompare(b.name, lang));
  const popular = FX_POPULAR.map((c) => all.find((x) => x.code === c)).filter(Boolean);
  const rest = all.filter((x) => !FX_POPULAR.includes(x.code));
  return [{ code: 'BRL', name: nameOf('BRL'), hay: normalizeText(`${nameOf('BRL')} ${enOf('BRL')} BRL real`) }, ...popular, ...rest];
}

// Projetos/serviços salvos no Firestore antes dos idiomas zh/sw só têm
// pt/en/es/fr. Completa os idiomas que faltam a partir dos padrões do
// código quando o texto em português é o mesmo do padrão (sem inventar
// tradução pra texto editado — nesse caso cai no português até salvar
// de novo no admin, que traduz pra todos os idiomas).
const ALL_LANGS = ['pt', 'en', 'es', 'fr', 'zh', 'sw'];
function fillMissingLangs(field, defaultField) {
  if (!field || typeof field !== 'object' || !defaultField) return field;
  if ((field.pt || '') !== (defaultField.pt || '')) return field;
  const out = { ...field };
  for (const l of ALL_LANGS) if (!out[l] && defaultField[l]) out[l] = defaultField[l];
  return out;
}
function completeProjects(list) {
  return list.map((p) => {
    const def = DEFAULT_PROJECTS.find((d) => d.title.pt === p.title?.pt)
      || DEFAULT_PROJECTS.find((d) => d.order === Number(p.order));
    if (!def) return p;
    return {
      ...p,
      title: fillMissingLangs(p.title, def.title),
      category: fillMissingLangs(p.category, def.category),
      description: fillMissingLangs(p.description, def.description),
    };
  });
}
function completeCombos(list) {
  return list.map((cb) => {
    const def = COMBOS.find((d) => d.id === cb.id);
    if (!def) return cb;
    const items = { ...(cb.items || {}) };
    if (JSON.stringify(items.pt || []) === JSON.stringify(def.items.pt)) {
      for (const l of ALL_LANGS) if (!items[l]?.length && def.items[l]) items[l] = def.items[l];
    }
    return { ...cb, featured: cb.featured ?? def.featured, name: fillMissingLangs(cb.name, def.name), items };
  });
}
function completeServices(list) {
  return list.map((sv) => {
    const def = ESTIMATE_SERVICES.find((d) => d.id === sv.id);
    if (!def) return sv;
    return { ...sv, name: fillMissingLangs(sv.name, def.name), description: fillMissingLangs(sv.description, def.description) };
  });
}

// Cache local da última versão conhecida do Firestore: ao reabrir o site,
// ele já nasce com as fotos/textos atuais salvos, sem piscar o conteúdo
// padrão embutido enquanto o Firestore responde.
const CONTENT_CACHE_KEY = 'luis-portfolio-content-v1';
export function readContentCache() {
  try {
    const c = JSON.parse(localStorage.getItem(CONTENT_CACHE_KEY) || 'null');
    return c && typeof c === 'object' ? c : null;
  } catch { return null; }
}
export function writeContentCache(patch) {
  try {
    const cur = readContentCache() || {};
    localStorage.setItem(CONTENT_CACHE_KEY, JSON.stringify({ ...cur, ...patch }));
  } catch { /* sem cache: o placeholder segura o flash */ }
}

// Foto que só aparece quando a imagem CERTA já carregou: antes disso mostra
// um placeholder neutro na identidade (nunca a foto antiga/padrão). Se a
// foto trocar com o site aberto, a atual fica até a nova terminar de baixar.
function Photo({ src, alt = '', ready = true, loading }) {
  const [shownSrc, setShownSrc] = useState(null);
  useEffect(() => {
    if (!ready || !src) return undefined;
    let alive = true;
    const img = new Image();
    const done = () => { if (alive) setShownSrc(src); };
    img.onload = done;
    img.onerror = done; // erro: mostra o img mesmo assim (fallback do navegador)
    img.src = src;
    if (img.complete && img.naturalWidth) done();
    const safety = setTimeout(done, 4000); // nunca trava no placeholder
    return () => { alive = false; clearTimeout(safety); };
  }, [src, ready]);
  if (!ready || !shownSrc) {
    return <div className="photo-wait" aria-hidden="true"><span>✦</span></div>;
  }
  return <img src={shownSrc} alt={alt} loading={loading} draggable={false} className="photo-in" />;
}

function Magnetic({ children, href, className = '', external = false }) {
  const ref = useRef(null);
  const onMove = (e) => {
    const el = ref.current; if (!el || window.innerWidth < 768) return;
    const r = el.getBoundingClientRect();
    el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.18}px, ${(e.clientY - r.top - r.height / 2) * 0.28}px)`;
  };
  const onLeave = () => { if (ref.current) ref.current.style.transform = ''; };
  return <a ref={ref} href={href} className={`btn ${className}`} onMouseMove={onMove} onMouseLeave={onLeave} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{children}</a>;
}

// Texto editável no lugar (modo editor visual do /admin): clica, escreve, sai do campo.
export function Editable({ value, onCommit, className = '', as: Tag = 'span', multiline = false, style }) {
  if (!onCommit) return <Tag className={className} style={style}>{value}</Tag>;
  return (
    <Tag
      className={`editable ${className}`} style={style} contentEditable suppressContentEditableWarning spellCheck={false}
      title="Clique para editar"
      onBlur={(e) => onCommit(e.currentTarget.textContent.replace(/\s+/g, ' ').trim().slice(0, 2000))}
      onKeyDown={(e) => { if (e.key === 'Enter' && !multiline) { e.preventDefault(); e.currentTarget.blur(); } }}
      onPaste={(e) => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); }}
    >{value}</Tag>
  );
}

export default function App({ editor = null }) {
  const editing = !!editor;
  const [lang, setLang] = useState(() => localStorage.getItem('luis-portfolio-lang') || 'pt');
  const [langOpen, setLangOpen] = useState(false);
  // Modo claro/escuro: lembra a escolha; sem escolha, segue o aparelho.
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('luis-portfolio-theme')
        || (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    } catch { return 'light'; }
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('luis-portfolio-theme', theme); } catch { /* sem storage */ }
    document.querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#0b1220' : '#004AAD');
  }, [theme]);
  // Troca de tema com onda: a nova cor nasce no botão e se espalha em
  // círculo até cobrir a tela. Com View Transitions, o tema novo é
  // revelado dentro do círculo; sem suporte, um círculo da cor nova
  // expande e depois some revelando o tema já trocado.
  const themeAnimating = useRef(false);
  const toggleTheme = (e) => {
    if (themeAnimating.current) return;
    const next = theme === 'dark' ? 'light' : 'dark';
    const apply = () => {
      document.documentElement.dataset.theme = next;
      setTheme(next);
    };
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { apply(); return; }
    const rect = e.currentTarget.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    themeAnimating.current = true;
    if (document.startViewTransition) {
      const root = document.documentElement;
      root.style.setProperty('--theme-x', `${x}px`);
      root.style.setProperty('--theme-y', `${y}px`);
      root.style.setProperty('--theme-r', `${r}px`);
      root.classList.add('theme-waving');
      const transition = document.startViewTransition(() => flushSync(apply));
      transition.finished.finally(() => {
        root.classList.remove('theme-waving');
        themeAnimating.current = false;
      });
      return;
    }
    const wave = document.createElement('div');
    wave.className = 'theme-wave-fallback';
    wave.style.left = `${x}px`;
    wave.style.top = `${y}px`;
    wave.style.width = wave.style.height = `${r * 2}px`;
    wave.style.background = next === 'dark' ? '#0b1220' : '#f7f5ef';
    document.body.appendChild(wave);
    const grow = wave.animate(
      [{ transform: 'translate(-50%,-50%) scale(0)' }, { transform: 'translate(-50%,-50%) scale(1)' }],
      { duration: 650, easing: 'cubic-bezier(.65,0,.25,1)', fill: 'forwards' },
    );
    grow.finished.then(() => {
      apply();
      const fade = wave.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 280, easing: 'ease', fill: 'forwards' });
      return fade.finished;
    }).catch(() => apply()).finally(() => {
      wave.remove();
      themeAnimating.current = false;
    });
  };
  const themeBtn = (
    <button type="button" className="theme-btn" onClick={toggleTheme}
      aria-pressed={theme === 'dark'}
      aria-label={theme === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro'}
      title={theme === 'dark' ? 'Modo claro' : 'Modo escuro'}>
      <span key={theme} className="theme-icon"><ThemeIcon dark={theme === 'dark'} /></span>
    </button>
  );
  // Nasce com a última versão conhecida (cache local); sem cache, as fotos
  // esperam o Firestore atrás de placeholder — nunca mostram a antiga.
  const [initialCache] = useState(() => (editing ? null : readContentCache()));
  const [projects, setProjects] = useState(() => (initialCache?.projects?.length ? completeProjects(initialCache.projects) : DEFAULT_PROJECTS));
  const [texts, setTexts] = useState(() => initialCache?.texts || {});
  const [contentReady, setContentReady] = useState(editing || Boolean(initialCache?.texts && initialCache?.projects));
  const [estSelected, setEstSelected] = useState([]);
  const [estName, setEstName] = useState('');
  const [estPhone, setEstPhone] = useState('');
  const [estNotes, setEstNotes] = useState('');
  const [estError, setEstError] = useState('');
  const [comboIndex, setComboIndex] = useState(0);
  // Feed do projeto aberto (link direto /projeto/<nome>). A curtida é só
  // interativa: fica na memória da página e some ao atualizar — nada é salvo.
  const [feedSlug, setFeedSlug] = useState(() => (editing ? null : slugFromPath()));
  const [likedPosts, setLikedPosts] = useState(() => new Set());
  const [shareMsg, setShareMsg] = useState('');
  const [feedTab, setFeedTab] = useState('feed');
  const [storyIndex, setStoryIndex] = useState(null);
  const [comments, setComments] = useState([]);
  const [commentForms, setCommentForms] = useState({});
  const [commentMsg, setCommentMsg] = useState({});
  const [openComments, setOpenComments] = useState(() => new Set());
  const [deliveredShown, setDeliveredShown] = useState(0);
  const deliveredRef = useRef(null);
  const combosRef = useRef(null);
  const comboDrag = useRef(null);
  const [fxChoice, setFxChoice] = useState(() => localStorage.getItem('luis-portfolio-currency') || '');
  const [fxOpen, setFxOpen] = useState(false);
  const [fxQuery, setFxQuery] = useState('');
  const effLang = editing ? 'pt' : lang;
  const t = editing ? { ...T.pt, ...editor.textsPt } : { ...T[lang], ...(texts[lang] || {}) };
  // Acento do título em PT mesmo se o texto salvo no admin estiver sem acento.
  if (effLang === 'pt' && typeof t.heroTitle === 'string' && t.heroTitle.trim().toUpperCase() === 'PORTFOLIO') t.heroTitle = 'PORTFÓLIO';
  const onText = (key) => (editing ? (v) => editor.onText(key, v) : undefined);
  const Title = ({ k, className = '' }) => (editing
    ? <Editable value={t[k]} onCommit={onText(k)} className={`chunky ${className}`} />
    : <Chunky text={t[k]} className={className} />);
  // Fotos do hero (3 polaroids): URL salva no admin ou foto embutida (fallback).
  const heroDefaults = [IMG_UFOB, IMG_MESA, IMG_PROJETO_ENSAIO];
  const heroSaved = editing ? editor.heroImages : texts.heroImages;
  const siteImages = editing ? editor.siteImages : texts.siteImages;
  const aboutImg = siteImages?.about?.trim() ? siteImages.about : IMG_MESA;
  const educationImg = siteImages?.education?.trim() ? siteImages.education : IMG_UFOB;
  const heroImages = heroDefaults.map((d, i) => (Array.isArray(heroSaved) && typeof heroSaved[i] === 'string' && heroSaved[i].trim() ? heroSaved[i] : d));
  const lastPhotoTap = useRef({ i: -1, at: 0 });
  const onHeroPhotoTap = (i) => {
    if (!editing) return;
    const now = Date.now();
    if (lastPhotoTap.current.i === i && now - lastPhotoTap.current.at < 450) {
      lastPhotoTap.current = { i: -1, at: 0 };
      if (typeof i === 'string') editor.onSiteImageEdit(i); else editor.onHeroImageEdit(i);
    } else lastPhotoTap.current = { i, at: now };
  };
  const marqueeItems = (typeof t.marqueeText === 'string' && t.marqueeText.trim()
    ? t.marqueeText.split(',').map((m) => m.trim()).filter(Boolean)
    : t.marquee);
  useReveal([lang, projects]);
  // Conteúdo público: sem selecionar/copiar (formulários e admin normais).
  useEffect(() => {
    if (editing) return undefined;
    const isField = (t) => t && t.closest && t.closest('input, textarea, select, [contenteditable]');
    const block = (e) => { if (!isField(e.target)) e.preventDefault(); };
    document.addEventListener('copy', block);
    document.addEventListener('cut', block);
    document.addEventListener('contextmenu', block);
    document.addEventListener('selectstart', block);
    return () => {
      document.removeEventListener('copy', block);
      document.removeEventListener('cut', block);
      document.removeEventListener('contextmenu', block);
      document.removeEventListener('selectstart', block);
    };
  }, []);


  // Cursor personalizado só no computador (mouse fino): anel azul que
  // segue o ponteiro e cresce sobre botões/links. Celular não é afetado.
  useEffect(() => {
    if (editing || !window.matchMedia?.('(hover:hover) and (pointer:fine)').matches) return undefined;
    const dot = document.createElement('div'); dot.className = 'custom-cursor-dot';
    const ring = document.createElement('div'); ring.className = 'custom-cursor-ring';
    document.body.append(dot, ring);
    let x = -100; let y = -100; let rx = -100; let ry = -100; let raf = 0;
    const loop = () => {
      rx += (x - rx) * 0.18; ry += (y - ry) * 0.18;
      dot.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`;
      ring.style.transform = `translate(${rx}px,${ry}px) translate(-50%,-50%)`;
      raf = requestAnimationFrame(loop);
    };
    const move = (e) => {
      x = e.clientX; y = e.clientY;
      const hot = e.target.closest?.('a,button,[role="button"],input,textarea,select,label');
      ring.classList.toggle('hot', !!hot);
      document.body.classList.add('cursor-on');
    };
    const leave = () => document.body.classList.remove('cursor-on');
    window.addEventListener('mousemove', move, { passive: true });
    document.addEventListener('mouseleave', leave);
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('mousemove', move); document.removeEventListener('mouseleave', leave); dot.remove(); ring.remove(); document.body.classList.remove('cursor-on'); };
  }, [editing]);

  useEffect(() => {
    if (editing) return undefined;
    const onPop = () => { setFeedSlug(slugFromPath()); };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [editing]);
  useEffect(() => {
    if (!feedSlug) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [feedSlug]);

  useEffect(() => {
    localStorage.setItem('luis-portfolio-lang', lang);
    document.documentElement.lang = lang === 'pt' ? 'pt-BR' : lang;
  }, [lang]);

  // Leitura em tempo real: projeto/texto salvo no admin aparece no site
  // aberto sem precisar recarregar a página.
  useEffect(() => {
    if (editing) return undefined;
    let unsubs = [];
    let cancelled = false;
    // As fotos só são reveladas quando textos E projetos já responderam
    // (ou no timeout de segurança, pra página nunca travar no placeholder).
    const arrived = { texts: false, projects: false };
    const checkReady = () => { if (!cancelled && arrived.texts && arrived.projects) setContentReady(true); };
    const safety = setTimeout(() => { if (!cancelled) setContentReady(true); }, 5000);
    (async () => {
      try {
        const [{ db, firebaseReady }, { collection, doc, query, orderBy, onSnapshot }] = await Promise.all([
          import('./firebase.js'), import('firebase/firestore'),
        ]);
        if (!firebaseReady || !db || cancelled) { setContentReady(true); return; }
        unsubs.push(onSnapshot(
          query(collection(db, 'projects'), orderBy('order')),
          (snap) => {
            // O 1º snapshot pode vir do cache vazio do SDK: só conta o do servidor.
            if (!snap.metadata.fromCache) arrived.projects = true;
            if (!snap.empty) {
              const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
              setProjects(completeProjects(list));
              writeContentCache({ projects: list });
            }
            checkReady();
          },
          () => { /* erro de conexão: quem libera é o timeout de segurança */ },
        ));
        unsubs.push(onSnapshot(
          doc(db, 'settings', 'texts'),
          (s) => {
            if (!s.metadata.fromCache) arrived.texts = true;
            if (s.exists()) { setTexts(s.data()); writeContentCache({ texts: s.data() }); }
            checkReady();
          },
          () => { /* idem */ },
        ));
      } catch { if (!cancelled) setContentReady(true); }
    })();
    return () => { cancelled = true; clearTimeout(safety); unsubs.forEach((u) => u()); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pick = (field) => (typeof field === 'string' ? field : field?.[effLang] || field?.pt || '');
  const money = (v) => new Intl.NumberFormat(lang === 'pt' ? 'pt-BR' : lang, { style: 'currency', currency: 'BRL' }).format(Number(v || 0));
  // Botão "Converter" só fora do português; a moeda é escolhida pela
  // pessoa (todas as moedas do mundo), nunca fixa pelo idioma.
  const showConvert = !editing && lang !== 'pt';
  const fxCurrency = showConvert && fxChoice && fxChoice !== 'BRL' ? fxChoice : null;
  const fxRates = useFxRates(!!fxCurrency || fxOpen);
  const converted = (v) => {
    if (!fxCurrency || !fxRates?.[fxCurrency]) return null;
    const raw = Number(v || 0) * fxRates[fxCurrency];
    try {
      return new Intl.NumberFormat(lang, { style: 'currency', currency: fxCurrency, maximumFractionDigits: raw >= 100 ? 0 : 2 }).format(raw);
    } catch { return null; }
  };
  const chooseCurrency = (code) => {
    const next = code === 'BRL' ? '' : code;
    setFxChoice(next);
    try {
      if (next) localStorage.setItem('luis-portfolio-currency', next);
      else localStorage.removeItem('luis-portfolio-currency');
    } catch { /* sem persistência */ }
    setFxOpen(false);
    setFxQuery('');
  };
  useEffect(() => {
    if (!fxOpen) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setFxOpen(false); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [fxOpen]);
  const services = editing ? editor.services : (Array.isArray(texts.services) && texts.services.length ? completeServices(texts.services) : ESTIMATE_SERVICES);
  const combos = editing ? editor.combos : (Array.isArray(texts.combos) && texts.combos.length ? completeCombos(texts.combos) : COMBOS);
  // Carrossel de combos: swipe nativo no celular; no PC, arrastar com o
  // mouse (com inércia) e setas/pontinhos. A rolagem vertical da página
  // não é travada: só o gesto horizontal anda a área.
  const comboCards = () => [...(combosRef.current?.querySelectorAll('.combo-card') || [])];
  const onCombosScroll = () => {
    const el = combosRef.current; if (!el) return;
    const cards = comboCards(); if (!cards.length) return;
    const mid = el.scrollLeft + el.clientWidth / 2;
    let best = 0; let bestDist = Infinity;
    cards.forEach((c, i) => {
      const center = c.offsetLeft + c.offsetWidth / 2;
      const d = Math.abs(center - mid);
      if (d < bestDist) { bestDist = d; best = i; }
    });
    setComboIndex(best);
  };
  const scrollToCombo = (i) => {
    const el = combosRef.current; const card = comboCards()[i];
    if (!el || !card) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ left: card.offsetLeft - (el.clientWidth - card.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' });
  };
  const onComboDragStart = (e) => {
    if (editing || e.pointerType === 'touch') return; // toque: swipe nativo
    if (e.target.closest('a, button, input, [contenteditable]')) return;
    const el = combosRef.current; if (!el) return;
    comboDrag.current = { id: e.pointerId, startX: e.clientX, startScroll: el.scrollLeft, lastX: e.clientX, lastT: performance.now(), velocity: 0, moved: false };
    el.classList.add('dragging');
    el.setPointerCapture?.(e.pointerId);
  };
  const onComboDragMove = (e) => {
    const d = comboDrag.current; const el = combosRef.current;
    if (!d || !el || e.pointerId !== d.id) return;
    const dx = e.clientX - d.startX;
    if (Math.abs(dx) > 4) d.moved = true;
    const now = performance.now();
    if (now > d.lastT) d.velocity = (e.clientX - d.lastX) / (now - d.lastT); // px/ms
    d.lastX = e.clientX; d.lastT = now;
    el.scrollLeft = d.startScroll - dx;
  };
  const onComboDragEnd = (e) => {
    const d = comboDrag.current; const el = combosRef.current;
    if (!d || !el || e.pointerId !== d.id) return;
    comboDrag.current = null;
    el.classList.remove('dragging');
    if (!d.moved || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { onCombosScroll(); return; }
    // Inércia suave até o snap encaixar no card mais próximo.
    let v = -d.velocity * 16; // px por frame
    const step = () => {
      if (!combosRef.current || Math.abs(v) < 0.6) { el.classList.remove('gliding'); onCombosScroll(); return; }
      el.scrollLeft += v;
      v *= 0.94;
      requestAnimationFrame(step);
    };
    el.classList.add('gliding');
    requestAnimationFrame(step);
    setTimeout(() => el.classList.remove('gliding'), 900);
  };
  const defaultSkills = [1, 2, 3].map((n) => ({ id: `skill${n}`, title: { pt: T.pt[`skill${n}Title`], en: T.en[`skill${n}Title`], es: T.es[`skill${n}Title`], fr: T.fr[`skill${n}Title`], zh: T.zh[`skill${n}Title`], sw: T.sw[`skill${n}Title`] }, text: { pt: T.pt[`skill${n}Text`], en: T.en[`skill${n}Text`], es: T.es[`skill${n}Text`], fr: T.fr[`skill${n}Text`], zh: T.zh[`skill${n}Text`], sw: T.sw[`skill${n}Text`] } }));
  const skillsList = editing ? editor.skills : (Array.isArray(texts.skills) && texts.skills.length ? texts.skills : defaultSkills);
  const defaultExps = [1, 2].map((n) => ({ id: `exp${n}`, title: { pt: T.pt[`exp${n}Title`], en: T.en[`exp${n}Title`], es: T.es[`exp${n}Title`], fr: T.fr[`exp${n}Title`], zh: T.zh[`exp${n}Title`], sw: T.sw[`exp${n}Title`] }, period: { pt: T.pt[`exp${n}Period`], en: T.en[`exp${n}Period`], es: T.es[`exp${n}Period`], fr: T.fr[`exp${n}Period`], zh: T.zh[`exp${n}Period`], sw: T.sw[`exp${n}Period`] }, text: { pt: T.pt[`exp${n}Text`], en: T.en[`exp${n}Text`], es: T.es[`exp${n}Text`], fr: T.fr[`exp${n}Text`], zh: T.zh[`exp${n}Text`], sw: T.sw[`exp${n}Text`] } }));
  const expsList = editing ? editor.experiences : (Array.isArray(texts.experiences) && texts.experiences.length ? texts.experiences : defaultExps);
  // Arrastar caixinha de habilidade: só os seis pontinhos, sem texto.
  // Implementação robusta (a anterior bugava no toque): listeners na JANELA
  // (reordenar move o nó no DOM e o navegador cancela o pointer capture do
  // elemento), transform direto no DOM sem setState por movimento, posições
  // de slot por offset (sem transform) com histerese no meio da caixinha
  // alvo, FLIP das outras via WAAPI e página travada durante o arrastar.
  const dragSkill = useRef(null);
  const skillsRef = useRef(skillsList);
  skillsRef.current = skillsList;
  const editorRef = useRef(editor);
  editorRef.current = editor;
  const onSkillDragStart = (e, id) => {
    if (!editing || dragSkill.current) return;
    const el = document.querySelector(`[data-skill="${CSS.escape(id)}"]`);
    if (!el) return;
    e.preventDefault();
    const grid = el.parentElement;
    const r = el.getBoundingClientRect();
    const d = {
      id, el, grid, pointerId: e.pointerId,
      grabX: e.clientX - r.left, grabY: e.clientY - r.top,
      pointerX: e.clientX, pointerY: e.clientY,
      order: skillsRef.current.map((x) => x.id),
      cleanup: null,
    };
    dragSkill.current = d;
    el.classList.add('dragging');
    el.style.zIndex = '30';
    document.documentElement.classList.add('skill-drag-lock');
    const slotOf = (node) => {
      // Posição de layout (sem transform) relativa à grade.
      const docPos = (start) => {
        let x = 0; let y = 0; let n = start;
        while (n) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
        return { x, y };
      };
      const a = docPos(node); const b = docPos(grid);
      const g = grid.getBoundingClientRect();
      return { left: g.left + (a.x - b.x), top: g.top + (a.y - b.y), width: node.offsetWidth, height: node.offsetHeight };
    };
    const paint = () => {
      const slot = slotOf(el);
      const x = d.pointerX - d.grabX - slot.left;
      const y = d.pointerY - d.grabY - slot.top;
      el.style.setProperty('transform', `translate(${x}px, ${y}px) rotate(1.6deg) scale(1.035)`, 'important');
    };
    const flipOthers = (before) => {
      document.querySelectorAll('[data-skill]').forEach((node) => {
        if (node.dataset.skill === id) return;
        const prev = before[node.dataset.skill];
        if (!prev) return;
        const slot = slotOf(node);
        const dx = prev.left - slot.left; const dy = prev.top - slot.top;
        if (!dx && !dy) return;
        node.getAnimations().forEach((a) => a.cancel());
        node.animate(
          [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0px, 0px)' }],
          { duration: 280, easing: 'cubic-bezier(.2,.9,.3,1.15)' },
        );
      });
    };
    const onMove = (ev) => {
      if (ev.pointerId !== d.pointerId) return;
      ev.preventDefault();
      d.pointerX = ev.clientX; d.pointerY = ev.clientY;
      paint();
      // Índice alvo: centro da arrastada cruzando o meio da caixinha vizinha.
      const slot = slotOf(el);
      const cx = ev.clientX - d.grabX + slot.width / 2;
      const cy = ev.clientY - d.grabY + slot.height / 2;
      const nodes = [...document.querySelectorAll('[data-skill]')];
      let target = d.order.indexOf(id);
      nodes.forEach((node, i) => {
        if (node.dataset.skill === id) return;
        const s2 = slotOf(node);
        const horizontal = Math.abs(s2.top - slot.top) < s2.height / 2 && s2.left !== slot.left;
        if (horizontal) {
          if (s2.left > slot.left && cx > s2.left + s2.width / 2) target = Math.max(target, i);
          if (s2.left < slot.left && cx < s2.left + s2.width / 2) target = Math.min(target, i);
        } else {
          if (s2.top > slot.top && cy > s2.top + s2.height / 2) target = Math.max(target, i);
          if (s2.top < slot.top && cy < s2.top + s2.height / 2) target = Math.min(target, i);
        }
      });
      const from = d.order.indexOf(id);
      if (target !== from) {
        const before = {};
        nodes.forEach((node) => { before[node.dataset.skill] = slotOf(node); });
        d.order.splice(from, 1);
        d.order.splice(target, 0, id);
        d.pendingFlip = before;
        editorRef.current.onSkillsOrder([...d.order]);
      }
    };
    const onEnd = (ev) => {
      if (ev.pointerId !== d.pointerId) return;
      cleanup();
      dragSkill.current = null;
      document.documentElement.classList.remove('skill-drag-lock');
      el.classList.remove('dragging');
      el.classList.add('drag-settle');
      const from = el.style.transform || 'translate(0px,0px)';
      el.style.removeProperty('transform');
      const anim = el.animate(
        [{ transform: from }, { transform: 'translate(0px, 0px) rotate(0deg) scale(1)' }],
        { duration: 300, easing: 'cubic-bezier(.2,.9,.3,1.25)' },
      );
      const done = () => { el.classList.remove('drag-settle'); el.style.zIndex = ''; };
      anim.onfinish = done; anim.oncancel = done;
      setTimeout(done, 400);
    };
    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
    };
    d.cleanup = cleanup;
    d.paint = paint;
    d.flipOthers = flipOthers;
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
    paint();
  };
  // Logo após reordenar (antes do browser pintar): a arrastada continua sob
  // o dedo sem pular um frame, e as outras deslizam abrindo espaço.
  const skillsOrderKey = skillsList.map((x) => x.id).join('|');
  useLayoutEffect(() => {
    const d = dragSkill.current;
    if (!d || !d.pendingFlip) return;
    const before = d.pendingFlip; d.pendingFlip = null;
    d.paint();
    d.flipOthers(before);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skillsOrderKey]);
  useEffect(() => () => {
    if (dragSkill.current?.cleanup) dragSkill.current.cleanup();
    document.documentElement.classList.remove('skill-drag-lock');
  }, []);
  const apps = editing ? editor.apps : (Array.isArray(texts.apps) && texts.apps.length ? texts.apps : APPS);
  const shownProjects = editing ? (editor.projects.length ? editor.projects : DEFAULT_PROJECTS) : projects;
  const realProjects = !editing || editor.projects.length > 0;
  const feedProject = !editing && feedSlug
    ? shownProjects.find((p) => projectSlug(p, shownProjects) === feedSlug || p.id === feedSlug)
    : null;
  const normalizePost = (post) => {
    const media = post?.video || post?.media || post?.image || '';
    const type = post?.type === 'video' || post?.video || /\.(mp4|webm|mov)(\?|#|$)/i.test(media) ? 'video' : 'image';
    return { ...post, media, type, image: post?.image || (type === 'image' ? media : '') };
  };
  const feedPostsRaw = feedProject && Array.isArray(texts.projectFeeds?.[feedProject.id])
    ? texts.projectFeeds[feedProject.id].filter((post) => post && (post.image || post.video || post.media)).map(normalizePost)
    : [];
  const allFeedPosts = feedProject
    ? (feedPostsRaw.length ? feedPostsRaw : [normalizePost({ id: 'capa', image: feedProject.image, caption: feedProject.description })])
    : [];
  const feedPosts = feedTab === 'videos' ? allFeedPosts.filter((post) => post.type === 'video') : allFeedPosts;
  const storiesRaw = feedProject && Array.isArray(texts.projectStories?.[feedProject.id])
    ? texts.projectStories[feedProject.id].filter((st) => st && (st.image || st.video || st.media)).map(normalizePost)
    : [];
  const feedStories = feedProject ? (storiesRaw.length ? storiesRaw : allFeedPosts.slice(0, 8)) : [];
  const testimonials = editing ? editor.testimonials : (Array.isArray(texts.testimonials) ? texts.testimonials : []);
  const deliveredTotal = editing ? Number(editor.deliveredProjects || 0) : Number(texts.deliveredProjects || shownProjects.length || 0);
  const openFeed = (p) => {
    if (editing) return;
    const slug = projectSlug(p, shownProjects);
    setFeedSlug(slug); setShareMsg(''); setFeedTab('feed'); setStoryIndex(null);
    window.history.pushState({}, '', `/projeto/${slug}`);
  };
  const closeFeed = () => {
    setFeedSlug(null); setStoryIndex(null);
    window.history.pushState({}, '', '/');
  };
  const toggleLike = (postId) => setLikedPosts((cur) => {
    const next = new Set(cur);
    if (next.has(postId)) next.delete(postId); else next.add(postId);
    return next;
  });
  const shareProject = async (p) => {
    const url = `${window.location.origin}/projeto/${projectSlug(p, shownProjects)}`;
    const title = pick(p.title);
    try {
      if (navigator.share) { await navigator.share({ title, url }); return; }
      throw new Error('sem compartilhamento nativo');
    } catch (err) {
      if (err?.name === 'AbortError') return;
      try {
        await navigator.clipboard.writeText(url);
        setShareMsg(t.feedCopied || T.pt.feedCopied);
        setTimeout(() => setShareMsg(''), 2600);
      } catch { window.prompt(url, url); }
    }
  };
  // Comentários salvos no Firestore (todo mundo vê; moderação no /admin).
  useEffect(() => {
    if (editing || !feedProject?.id) { setComments([]); return undefined; }
    let unsub; let cancelled = false;
    (async () => {
      try {
        const [{ db, firebaseReady }, { collection, query, where, onSnapshot }] = await Promise.all([
          import('./firebase.js'), import('firebase/firestore'),
        ]);
        if (!firebaseReady || !db || cancelled) return;
        unsub = onSnapshot(query(collection(db, 'comments'), where('projectId', '==', feedProject.id)),
          (snap) => {
            const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
            list.sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0));
            if (!cancelled) setComments(list.slice(-300));
          }, () => {});
      } catch { /* sem comentários se o Firebase falhar */ }
    })();
    return () => { cancelled = true; if (unsub) unsub(); };
  }, [editing, feedProject?.id]);
  const submitComment = async (e, post) => {
    e.preventDefault();
    const form = commentForms[post.id] || {};
    const name = (form.name || '').trim().slice(0, 60);
    const workplace = (form.workplace || '').trim().slice(0, 80);
    const comment = (form.comment || '').trim().slice(0, 500);
    if (form.website) return; // honeypot anti-spam
    if (!name || !comment) { setCommentMsg((cur) => ({ ...cur, [post.id]: t.commentError || T.pt.commentError })); return; }
    if ((comment.match(/https?:\/\//gi) || []).length > 2) { setCommentMsg((cur) => ({ ...cur, [post.id]: t.commentError || T.pt.commentError })); return; }
    const last = Number(localStorage.getItem('luis-portfolio-last-comment') || 0);
    if (Date.now() - last < 30000) { setCommentMsg((cur) => ({ ...cur, [post.id]: t.commentWait || T.pt.commentWait })); return; }
    try {
      const [{ db }, { collection, addDoc, serverTimestamp }] = await Promise.all([
        import('./firebase.js'), import('firebase/firestore'),
      ]);
      await addDoc(collection(db, 'comments'), {
        projectId: feedProject.id, postId: String(post.id), name, workplace, comment,
        createdAt: serverTimestamp(),
      });
      localStorage.setItem('luis-portfolio-last-comment', String(Date.now()));
      setCommentForms((cur) => ({ ...cur, [post.id]: { name, workplace, comment: '', website: '' } }));
      setCommentMsg((cur) => ({ ...cur, [post.id]: t.commentThanks || T.pt.commentThanks }));
    } catch { setCommentMsg((cur) => ({ ...cur, [post.id]: t.commentError || T.pt.commentError })); }
  };
  // Stories: imagem avança sozinha em 5s; vídeo avança ao terminar.
  useEffect(() => {
    if (storyIndex === null || !feedStories[storyIndex] || feedStories[storyIndex].type === 'video') return undefined;
    const timer = setTimeout(() => setStoryIndex((cur) => (cur === null || cur >= feedStories.length - 1 ? null : cur + 1)), 5000);
    return () => clearTimeout(timer);
  }, [storyIndex, feedStories.length]);
  // Contador animado de projetos entregues ao entrar na tela.
  useEffect(() => {
    const el = deliveredRef.current;
    if (!el || editing) { setDeliveredShown(deliveredTotal); return undefined; }
    let raf = 0;
    const io = new IntersectionObserver((entries) => {
      if (!entries[0].isIntersecting) return;
      io.disconnect();
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setDeliveredShown(deliveredTotal); return; }
      const start = performance.now();
      const tick = (now) => {
        const k = Math.min(1, (now - start) / 1600);
        setDeliveredShown(Math.round(deliveredTotal * (1 - Math.pow(1 - k, 3))));
        if (k < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, { threshold: 0.35 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [deliveredTotal, editing]);
  const estChosen = services.filter((sv) => estSelected.includes(sv.id));
  const estTotal = estChosen.reduce((sum, sv) => sum + sv.price, 0);
  const toggleService = (id) => setEstSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  const currencies = fxOpen ? currencyList(lang) : [];
  const sendEstimate = (e) => {
    e.preventDefault();
    if (!estName.trim() || estChosen.length === 0) { setEstError(t.estimateError); return; }
    setEstError('');
    // A mensagem vai no idioma que o cliente está usando no site,
    // com o valor em R$ e, se ele converteu, também o convertido.
    const withConverted = (v) => (converted(v) ? `${money(v)} (≈ ${converted(v)})` : money(v));
    const msg = [
      (t.waGreeting || T.pt.waGreeting).replace('{name}', estName.trim()),
      t.waIntro || T.pt.waIntro,
      ...estChosen.map((sv) => `• ${pick(sv.name)} — ${withConverted(sv.price)}`),
      `${t.estimateTotal}: ${withConverted(estTotal)}`,
      estNotes.trim() ? `${t.waNotes || T.pt.waNotes}: ${estNotes.trim()}` : '',
      estPhone.trim() ? `${t.waPhone || T.pt.waPhone}: ${estPhone.trim()}` : '',
    ].filter(Boolean).join('\n');
    const waDigits = (t.heroPhone || '').replace(/\D/g, '');
    window.open(`https://wa.me/${waDigits.length >= 12 ? waDigits : '5577998674715'}?text=${encodeURIComponent(msg.slice(0, 4000))}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className={`page ${editing ? 'editing' : ''}`} onClickCapture={editing ? (e) => { if (e.target.closest('a')) e.preventDefault(); } : undefined}>
      <header className="topbar">
        <a className="brand" href="#top"><Editable value={t.brandTop} onCommit={onText('brandTop')} /><span><Editable value={t.brandBottom} onCommit={onText('brandBottom')} /></span></a>
        <nav className="nav">
          <a href="#projetos"><Editable value={t.navProjects} onCommit={onText('navProjects')} /></a>
          <a href="#sobre"><Editable value={t.navAbout} onCommit={onText('navAbout')} /></a>
          <a href="#habilidades"><Editable value={t.navSkills} onCommit={onText('navSkills')} /></a>
          <a href="#experiencia"><Editable value={t.navExperience} onCommit={onText('navExperience')} /></a>
          <a href="#contato"><Editable value={t.navContact} onCommit={onText('navContact')} /></a>
        </nav>
        {themeBtn}
        {editing ? <span className="edit-lang-badge">Editando em português · tradução automática ao salvar</span> : (
        <div className="lang">
          <button type="button" className="lang-btn" onClick={() => setLangOpen((v) => !v)} aria-haspopup="listbox" aria-expanded={langOpen}>
            🌐 {LANGS.find((l) => l.code === lang)?.label} ▾
          </button>
          {langOpen && (
            <ul className="lang-menu" role="listbox">
              {LANGS.map((l) => (
                <li key={l.code}>
                  <button type="button" className={l.code === lang ? 'active' : ''} onClick={() => { setLang(l.code); setLangOpen(false); }}>
                    <b>{l.label}</b> {l.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>)}
      </header>

      <main id="top">
        <section className="hero">
          <span className="corner tl"><Editable value={t.cornerLeft1} onCommit={onText('cornerLeft1')} /><br /><Editable value={t.cornerLeft2} onCommit={onText('cornerLeft2')} /></span>
          <span className="corner tr"><Editable value={t.cornerRight1} onCommit={onText('cornerRight1')} /><br /><Editable value={t.cornerRight2} onCommit={onText('cornerRight2')} /></span>
          <Editable className="seal" value={(t.sealYear || '').trim() || String(new Date().getFullYear())}
            onCommit={editing ? (v) => editor.onText('sealYear', v === String(new Date().getFullYear()) ? '' : v) : undefined} />
          <Editable as="p" className="kicker reveal" value={t.heroKicker} onCommit={onText('heroKicker')} />
          <h1 className="hero-title reveal"><Title k="heroTitle" /><Title k="heroTitle2" className="outline" /></h1>
          <Editable as="p" className="role reveal" value={t.heroRole} onCommit={onText('heroRole')} />
          <Editable as="p" className="sub reveal" multiline value={t.heroSub} onCommit={onText('heroSub')} />
          <div className="hero-ctas reveal">
            <Magnetic href="#projetos"><Editable value={t.heroCta} onCommit={onText('heroCta')} /> ↓</Magnetic>
            <Magnetic href="#contato" className="ghost"><Editable value={t.heroCta2} onCommit={onText('heroCta2')} /></Magnetic>
          </div>
          <div className="hero-polaroids" aria-hidden={editing ? undefined : 'true'}>
            {heroImages.map((src, i) => (
              <figure key={i} className={`polaroid p${i + 1} ${editing ? 'editable-photo' : ''}`}
                title={editing ? 'Clique duas vezes para trocar esta foto' : undefined}
                onClick={editing ? () => onHeroPhotoTap(i) : undefined}
                onDoubleClick={editing ? () => editor.onHeroImageEdit(i) : undefined}>
                <Photo src={src} ready={contentReady} />
                {editing && <figcaption className="photo-edit-badge">2× clique p/ trocar</figcaption>}
              </figure>
            ))}
          </div>
          {editing && <p className="edit-hint hero-photo-hint">Clique duas vezes numa das três fotos para trocar a foto dela.</p>}
          <div className="hero-foot">
            <Editable value={t.heroPhone} onCommit={onText('heroPhone')} /><Editable value={t.heroHandle} onCommit={onText('heroHandle')} />
          </div>
        </section>

        <div className="marquee" aria-hidden="true">
          <div className="marquee-track">
            {[0, 1].map((half) => (
              <span key={half} className="marquee-half">
                {(editing ? [0] : [0, 1, 2, 3]).map((rep) => marqueeItems.map((m, i) => (
                  <span key={`${rep}-${i}`} className="marquee-item">
                    {editing
                      ? <Editable value={m} onCommit={(v) => editor.onMarqueeItem(i, v)} />
                      : m} ✦{' '}
                  </span>
                )))}
              </span>
            ))}
          </div>
        </div>
        {editing && (
          <div className="edit-add-row">
            <button type="button" className="edit-add-btn" onClick={editor.onAddMarqueeItem}>+ Adicionar item à faixa azul</button>
            <span className="edit-hint">Clique num item da faixa para editar · apague o texto para remover</span>
          </div>
        )}

        <section id="projetos" className="section">
          <Editable as="p" className="eyebrow reveal" value={t.projectsSub} onCommit={onText('projectsSub')} />
          <h2 className="section-title reveal"><Title k="projectsTitle" /></h2>
          {editing && (
            <div className="edit-add-row left">
              <button type="button" className="edit-add-btn big" onClick={editor.onNewProject}>+ Novo projeto</button>
              {!realProjects && <button type="button" className="edit-add-btn" onClick={editor.onSeedDefaults}>Importar os 4 projetos padrão</button>}
              {!realProjects && <span className="edit-hint">Estes são os projetos padrão — importe para poder editá-los aqui.</span>}
            </div>
          )}
          <div className="projects">
            {shownProjects.map((p, i) => (
              <article key={p.id} className={`project reveal ${i % 2 ? 'flip' : ''}`}>
                <div className="project-photo-wrap">
                <figure className={`polaroid big ${editing ? '' : 'project-open'}`}
                  onClick={editing ? undefined : () => openFeed(p)}
                  role={editing ? undefined : 'button'} tabIndex={editing ? undefined : 0}
                  aria-label={editing ? undefined : `${t.feedView || T.pt.feedView}: ${pick(p.title)}`}
                  onKeyDown={editing ? undefined : (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openFeed(p); } }}>
                  <Photo src={p.image} alt={pick(p.title)} ready={contentReady} loading="lazy" />
                  <figcaption><Editable value={t.projectLabel} onCommit={onText('projectLabel')} /> {String(i + 1).padStart(2, '0')}</figcaption>
                </figure>
                {!editing && <button type="button" className="project-feed-hint" onClick={() => openFeed(p)}>{t.feedHint || T.pt.feedHint}</button>}
                </div>
                <div className="project-info">
                  <Editable as="span" className="chip" value={pick(p.category)} onCommit={editing && realProjects ? (v) => editor.onProjectField(p.id, 'category', v) : undefined} />
                  <Editable as="h3" value={pick(p.title)} onCommit={editing && realProjects ? (v) => editor.onProjectField(p.id, 'title', v) : undefined} />
                  <Editable as="p" multiline value={pick(p.description)} onCommit={editing && realProjects ? (v) => editor.onProjectField(p.id, 'description', v) : undefined} />
                  {editing && realProjects && (
                    <div className="edit-card-actions">
                      <button type="button" onClick={() => editor.onEditProject(p)}>Editar no pop-up</button>
                      <button type="button" onClick={() => editor.onEditFeed(p)}>Editar feed</button>
                      <label className="edit-file-btn">Trocar imagem
                        <input type="file" accept="image/*" onChange={(e) => { editor.onProjectImage(p, e.target.files[0]); e.target.value = ''; }} />
                      </label>
                      <button type="button" className="danger" onClick={() => editor.onDeleteProject(p)}>Excluir</button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="section delivered-section" ref={deliveredRef} aria-label={t.deliveredLabel || T.pt.deliveredLabel}>
          <div className="delivered-card reveal">
            {editing ? (
              <span className="delivered-num"><input type="number" min="0" max="100000" value={editor.deliveredProjects}
                aria-label="Projetos entregues" onChange={(e) => editor.onDeliveredProjects(e.target.value)} />+</span>
            ) : <span className="delivered-num">{deliveredShown}+</span>}
            <div>
              <Editable as="h2" value={t.deliveredLabel || T.pt.deliveredLabel} onCommit={onText('deliveredLabel')} />
              <Editable as="p" multiline value={t.deliveredText || T.pt.deliveredText} onCommit={onText('deliveredText')} />
            </div>
          </div>
        </section>

        {(editing || testimonials.length > 0) && (
          <section id="depoimentos" className="section">
            <Editable as="p" className="eyebrow reveal" value={t.testimonialsSub || T.pt.testimonialsSub} onCommit={onText('testimonialsSub')} />
            <h2 className="section-title reveal"><Title k="testimonialsTitle" /></h2>
            <div className="testimonials">
              {testimonials.map((tm) => (
                <blockquote key={tm.id} className="testimonial reveal">
                  <span className="testimonial-mark" aria-hidden="true">“</span>
                  <Editable as="p" multiline value={editing ? tm.text : pick(tm.text)} onCommit={editing ? (v) => editor.onTestimonialField(tm.id, 'text', v) : undefined} />
                  <footer>
                    <Editable as="b" value={editing ? tm.name : pick(tm.name)} onCommit={editing ? (v) => editor.onTestimonialField(tm.id, 'name', v) : undefined} />
                    <Editable as="span" value={editing ? tm.role : pick(tm.role)} onCommit={editing ? (v) => editor.onTestimonialField(tm.id, 'role', v) : undefined} />
                  </footer>
                  {editing && <button type="button" className="edit-remove-card" onClick={() => editor.onDeleteTestimonial(tm)}>Excluir depoimento</button>}
                </blockquote>
              ))}
            </div>
            {editing && (
              <div className="edit-add-row left">
                <button type="button" className="edit-add-btn big" onClick={editor.onAddTestimonial}>+ Adicionar depoimento</button>
                <span className="edit-hint">Clique no texto, nome e cargo/empresa para editar</span>
              </div>
            )}
          </section>
        )}

        <section id="sobre" className="section split">
          <figure className={`polaroid reveal ${editing ? 'editable-photo' : ''}`} title={editing ? 'Clique duas vezes para trocar esta foto' : undefined}
            onDoubleClick={editing ? () => editor.onSiteImageEdit('about') : undefined} onClick={editing ? () => onHeroPhotoTap('about') : undefined}>
            <Photo src={aboutImg} alt="Mesa de trabalho de Luís" ready={contentReady} loading="lazy" />
            {editing && <span className="photo-edit-badge">2× clique p/ trocar</span>}
            <figcaption><Editable value={t.aboutPhotoCaption} onCommit={onText('aboutPhotoCaption')} /></figcaption></figure>
          <div>
            <h2 className="section-title reveal"><Title k="aboutTitle" /></h2>
            <Editable as="p" className="lead reveal" multiline value={t.aboutText} onCommit={onText('aboutText')} />
          </div>
        </section>

        <section className="section split flip">
          <div>
            <h2 className="section-title reveal"><Title k="educationTitle" /></h2>
            <Editable as="h3" className="school reveal" value={t.educationSchool} onCommit={onText('educationSchool')} />
            <Editable as="p" className="lead reveal" multiline value={t.educationText} onCommit={onText('educationText')} />
          </div>
          <figure className={`polaroid reveal ${editing ? 'editable-photo' : ''}`} title={editing ? 'Clique duas vezes para trocar esta foto' : undefined}
            onDoubleClick={editing ? () => editor.onSiteImageEdit('education') : undefined} onClick={editing ? () => onHeroPhotoTap('education') : undefined}>
            <Photo src={educationImg} alt="UFOB" ready={contentReady} loading="lazy" />
            {editing && <span className="photo-edit-badge">2× clique p/ trocar</span>}
            <figcaption><Editable value={t.educationPhotoCaption} onCommit={onText('educationPhotoCaption')} /></figcaption></figure>
        </section>

        <section id="habilidades" className="section">
          <h2 className="section-title reveal"><Title k="skillsTitle" /></h2>
          <div className="cards">
            {skillsList.map((sk, i) => (
              <article key={sk.id} data-skill={sk.id}
                className="card reveal"
                style={{ '--tilt': `${(i % 3 - 1) * 1.2}deg` }}>
                {editing && (
                  <span className="drag-handle" title="Arraste para mudar de lugar" aria-label="Arraste para mudar de lugar"
                    onPointerDown={(e) => onSkillDragStart(e, sk.id)}>⠿</span>
                )}
                <span className="card-num">{String(i + 1).padStart(2, '0')}</span>
                <Editable as="h3" value={editing ? sk.title : pick(sk.title)} onCommit={editing ? (v) => editor.onSkillField(sk.id, 'title', v) : undefined} />
                <Editable as="p" multiline value={editing ? sk.text : pick(sk.text)} onCommit={editing ? (v) => editor.onSkillField(sk.id, 'text', v) : undefined} />
                {editing && <button type="button" className="edit-remove-card" onClick={() => editor.onDeleteSkill(sk)}>Excluir caixinha</button>}
              </article>
            ))}
          </div>
          {editing && (
            <div className="edit-add-row left">
              <button type="button" className="edit-add-btn big" onClick={editor.onAddSkill}>+ Adicionar habilidade</button>
              <span className="edit-hint">Os números atualizam sozinhos</span>
            </div>
          )}
          <Editable as="p" className="apps-label reveal" value={t.appsTitle} onCommit={onText('appsTitle')} />
          <div className="apps reveal">
            {apps.map((a, i) => (editing ? (
              <span key={`${a}-${i}`} className="chip app edit-chip">
                <Editable value={a} onCommit={(v) => editor.onApp(i, v)} />
                <button type="button" aria-label={`Remover ${a}`} onClick={() => editor.onApp(i, '')}>×</button>
              </span>
            ) : <span key={a} className="chip app">{a}</span>))}
            {editing && <button type="button" className="edit-add-btn" onClick={editor.onAddApp}>+ Adicionar app</button>}
          </div>
        </section>

        <section id="experiencia" className="section">
          <h2 className="section-title reveal"><Title k="experienceTitle" /></h2>
          <div className="timeline">
            {expsList.map((ex) => (
              <article key={ex.id} className="exp reveal">
                <span className="dot" />
                <div>
                  <h3><Editable value={editing ? ex.title : pick(ex.title)} onCommit={editing ? (v) => editor.onExpField(ex.id, 'title', v) : undefined} /> <em><Editable value={editing ? ex.period : pick(ex.period)} onCommit={editing ? (v) => editor.onExpField(ex.id, 'period', v) : undefined} /></em></h3>
                  <Editable as="p" multiline value={editing ? ex.text : pick(ex.text)} onCommit={editing ? (v) => editor.onExpField(ex.id, 'text', v) : undefined} />
                  {editing && <button type="button" className="edit-remove-card" onClick={() => editor.onDeleteExp(ex)}>Excluir experiência</button>}
                </div>
              </article>
            ))}
          </div>
          {editing && (
            <div className="edit-add-row left">
              <button type="button" className="edit-add-btn big" onClick={editor.onAddExp}>+ Adicionar experiência</button>
            </div>
          )}
        </section>


        <section id="combos" className="section combos-section">
          <Editable as="p" className="eyebrow reveal" value={t.combosSub} onCommit={onText('combosSub')} />
          <h2 className="section-title reveal"><Title k="combosTitle" /></h2>
          <Editable as="p" className="lead reveal" multiline value={t.combosText} onCommit={onText('combosText')} />
          <p className="combos-hint reveal" aria-hidden="true"><span className="combos-hint-arrow">←</span><Editable value={t.combosHint} onCommit={onText('combosHint')} /><span className="combos-hint-arrow">→</span></p>
          <div className="combos-viewport reveal" ref={combosRef} onScroll={onCombosScroll}
            onPointerDown={onComboDragStart} onPointerMove={onComboDragMove}
            onPointerUp={onComboDragEnd} onPointerCancel={onComboDragEnd}>
            <div className="combos-track">
              {combos.map((cb, i) => {
                const items = editing ? cb.items : (cb.items?.[effLang]?.length ? cb.items[effLang] : cb.items?.pt || []);
                const name = editing ? cb.name : pick(cb.name);
                const waDigits = (t.heroPhone || '').replace(/\D/g, '');
                const waMsg = (t.combosWa || T.pt.combosWa).replace('{name}', name).replace('{price}', money(cb.price));
                return (
                  <article key={cb.id} className={`combo-card ${cb.featured ? 'featured' : ''}`} style={{ '--tilt': `${(i % 3 - 1) * 1.1}deg` }}>
                    <span className="combo-num">{String(i + 1).padStart(2, '0')}</span>
                    <Editable as="h3" value={name} onCommit={editing ? (v) => editor.onComboField(cb.id, 'name', v) : undefined} />
                    {editing ? (
                      <span className="combo-price-edit">
                        <small><Editable value={t.estimateValueLabel} onCommit={onText('estimateValueLabel')} /></small>
                        <input type="number" min="0" max="1000000" step="1" value={cb.price} aria-label="Valor do combo"
                          onChange={(e) => editor.onComboField(cb.id, 'price', e.target.value)} />
                        <Editable value={t.combosPerMonth} onCommit={onText('combosPerMonth')} />
                      </span>
                    ) : (
                      <p className="combo-price">{money(cb.price)}<small>{t.combosPerMonth}</small>
                        {converted(cb.price) && <span className="combo-converted">≈ {converted(cb.price)}{t.combosPerMonth}</span>}
                      </p>
                    )}
                    <ul className="combo-items">
                      {items.map((item, j) => (
                        <li key={j}><span className="combo-check" aria-hidden="true">✓</span>
                          <Editable value={item} onCommit={editing ? (v) => editor.onComboItem(cb.id, j, v) : undefined} />
                        </li>
                      ))}
                    </ul>
                    {editing && (
                      <div className="combo-edit-actions">
                        <button type="button" className="edit-add-btn" onClick={() => editor.onAddComboItem(cb.id)}>+ Adicionar item</button>
                        <button type="button" className="edit-remove-card" onClick={() => editor.onDeleteCombo(cb)}>Excluir combo</button>
                      </div>
                    )}
                    <a className={`btn combo-cta ${cb.featured ? 'ghost' : ''}`} target="_blank" rel="noopener noreferrer"
                      href={`https://wa.me/${waDigits.length >= 12 ? waDigits : '5577998674715'}?text=${encodeURIComponent(waMsg)}`}>
                      <Editable value={t.combosCta} onCommit={onText('combosCta')} />
                    </a>
                  </article>
                );
              })}
            </div>
          </div>
          <div className="combos-nav reveal">
            <button type="button" className="combos-arrow" aria-label="←" disabled={comboIndex <= 0} onClick={() => scrollToCombo(comboIndex - 1)}>‹</button>
            <span className="combos-dots">
              {combos.map((cb, i) => (
                <button key={cb.id} type="button" aria-label={`${i + 1}`} className={i === comboIndex ? 'active' : ''} onClick={() => scrollToCombo(i)} />
              ))}
            </span>
            <button type="button" className="combos-arrow" aria-label="→" disabled={comboIndex >= combos.length - 1} onClick={() => scrollToCombo(comboIndex + 1)}>›</button>
          </div>
          {editing && (
            <div className="edit-add-row left">
              <button type="button" className="edit-add-btn big" onClick={editor.onAddCombo}>+ Adicionar combo</button>
              <span className="edit-hint">Clique no nome, nos itens e no valor para editar · apague um item para removê-lo</span>
            </div>
          )}
        </section>

        <section id="estimativa" className="section">
          <Editable as="p" className="eyebrow reveal" value={t.estimateSub} onCommit={onText('estimateSub')} />
          <h2 className="section-title reveal"><Title k="estimateTitle" /></h2>
          <Editable as="p" className="lead reveal" multiline value={t.estimateText} onCommit={onText('estimateText')} />
          <form className="estimate reveal" onSubmit={sendEstimate}>
            <div className="estimate-services">
              {services.map((sv) => {
                const active = estSelected.includes(sv.id);
                if (editing) {
                  return (
                    <div key={sv.id} className="estimate-card edit-service">
                      <span className="estimate-info">
                        <Editable as="b" value={sv.name} onCommit={(v) => editor.onServiceField(sv.id, 'name', v)} />
                        <Editable as="small" multiline value={sv.description} onCommit={(v) => editor.onServiceField(sv.id, 'description', v)} />
                      </span>
                      <span className="estimate-price">
                        <small><Editable value={t.estimateValueLabel} onCommit={onText('estimateValueLabel')} /></small>
                        <input type="number" min="0" max="1000000" step="1" value={sv.price} aria-label="Valor do serviço"
                          onChange={(e) => editor.onServiceField(sv.id, 'price', e.target.value)} />
                      </span>
                      <button type="button" className="edit-remove" aria-label="Excluir serviço" onClick={() => editor.onDeleteService(sv)}>×</button>
                    </div>
                  );
                }
                return (
                  <button type="button" key={sv.id} className={`estimate-card ${active ? 'active' : ''}`} onClick={() => toggleService(sv.id)} aria-pressed={active}>
                    <span className="estimate-check">{active ? '✓' : '+'}</span>
                    <span className="estimate-info"><b>{pick(sv.name)}</b><small>{pick(sv.description)}</small></span>
                    <span className="estimate-price"><small>{t.estimateFrom}</small>{money(sv.price)}{converted(sv.price) && <small className="estimate-converted">≈ {converted(sv.price)}</small>}</span>
                  </button>
                );
              })}
              {editing && <button type="button" className="edit-add-btn big" onClick={editor.onAddService}>+ Adicionar serviço</button>}
            </div>
            <div className="estimate-fields">
              <label><Editable value={t.estimateName} onCommit={onText('estimateName')} /><input value={estName} maxLength={80} onChange={(e) => setEstName(e.target.value)} autoComplete="name" /></label>
              <label><Editable value={t.estimatePhone} onCommit={onText('estimatePhone')} /><input value={estPhone} maxLength={20} onChange={(e) => setEstPhone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder={t.estimatePhonePlaceholder} /></label>
              <label className="estimate-wide"><Editable value={t.estimateNotes} onCommit={onText('estimateNotes')} /><textarea value={estNotes} maxLength={1000} onChange={(e) => setEstNotes(e.target.value)} rows="3" /></label>
            </div>
            {editing && (
              <p className="edit-hint">Textos do formulário (clique para editar):{' '}
                <Editable value={t.estimateFrom} onCommit={onText('estimateFrom')} /> ·{' '}
                <Editable value={t.estimateConvert} onCommit={onText('estimateConvert')} /> ·{' '}
                <Editable value={t.estimateConvertTitle} onCommit={onText('estimateConvertTitle')} /> ·{' '}
                <Editable value={t.estimateSearchCurrency} onCommit={onText('estimateSearchCurrency')} /> ·{' '}
                <Editable value={t.estimateNoCurrency} onCommit={onText('estimateNoCurrency')} /> ·{' '}
                <Editable value={t.estimatePhonePlaceholder} onCommit={onText('estimatePhonePlaceholder')} /> ·{' '}
                <Editable value={t.estimateError} onCommit={onText('estimateError')} />
              </p>
            )}
            {estError && <p className="admin-error">{estError}</p>}
            <div className="estimate-total">
              <span><Editable value={t.estimateTotal} onCommit={onText('estimateTotal')} /></span><b>{money(estTotal)}{converted(estTotal) && <span className="estimate-total-converted"> / {converted(estTotal)}</span>}</b>
            </div>
            {showConvert && (
              <button type="button" className="btn ghost estimate-convert" onClick={() => setFxOpen(true)} aria-haspopup="dialog">
                ⇄ {t.estimateConvert}{fxCurrency ? ` · ${fxCurrency}` : ''}
              </button>
            )}
            <button type="submit" className="btn estimate-send" onClick={editing ? (e) => e.preventDefault() : undefined}><Editable value={t.estimateSend} onCommit={onText('estimateSend')} /></button>
          </form>
          {fxOpen && showConvert && (
            <div className="modal-overlay" role="dialog" aria-modal="true" aria-label={t.estimateConvertTitle} onClick={() => setFxOpen(false)}>
              <div className="modal-card currency-card" onClick={(e) => e.stopPropagation()}>
                <div className="modal-head">
                  <h2>{t.estimateConvertTitle}</h2>
                  <button type="button" className="modal-close" aria-label="×" onClick={() => setFxOpen(false)}>×</button>
                </div>
                <input className="currency-search" type="search" value={fxQuery} maxLength={40} autoFocus
                  placeholder={t.estimateSearchCurrency} aria-label={t.estimateSearchCurrency}
                  onChange={(e) => setFxQuery(e.target.value)} />
                <ul className="currency-list">
                  {currencies
                    .filter((c) => !fxQuery.trim() || c.hay.includes(normalizeText(fxQuery.trim())))
                    .map((c) => (
                      <li key={c.code}>
                        <button type="button" className={c.code === (fxCurrency || 'BRL') ? 'active' : ''} onClick={() => chooseCurrency(c.code)}>
                          <b>{c.code}</b><span>{c.name}</span>
                        </button>
                      </li>
                    ))}
                  {currencies.every((c) => fxQuery.trim() && !c.hay.includes(normalizeText(fxQuery.trim()))) && (
                    <li className="currency-empty">{t.estimateNoCurrency}</li>
                  )}
                </ul>
              </div>
            </div>
          )}
        </section>

        <section id="contato" className="section contact">
          <h2 className="section-title center reveal"><Title k="contactTitle" /></h2>
          <Editable as="p" className="lead center reveal" multiline value={t.contactText} onCommit={onText('contactText')} />
          <div className="hero-ctas center reveal">
            <Magnetic href={`https://wa.me/${(t.heroPhone || '').replace(/\D/g, '').length >= 12 ? (t.heroPhone || '').replace(/\D/g, '') : '5577998674715'}`}><Editable value={t.contactWhats} onCommit={onText('contactWhats')} /></Magnetic>
            <Magnetic href={`https://instagram.com/${(t.contactInsta || 'luis.artsz').replace(/^@/, '').replace(/[^A-Za-z0-9._]/g, '') || 'luis.artsz'}`} className="ghost"><Editable value={t.contactInsta} onCommit={onText('contactInsta')} /></Magnetic>
          </div>
          <Editable as="p" className="contact-line reveal" value={t.contactLine} onCommit={onText('contactLine')} />
        </section>
      </main>

      {feedSlug && !editing && (
        <div className="feed-page" role="dialog" aria-modal="true"
          aria-label={feedProject ? pick(feedProject.title) : t.feedView}>
          <div className="feed-topbar">
            <div className="feed-topbar-row">
              <button type="button" className="feed-back" onClick={closeFeed}>← {t.feedBack || T.pt.feedBack}</button>
              <span className="feed-brand">{t.brandTop} {t.brandBottom}</span>
              {themeBtn}
              {feedProject && (
                <button type="button" className="feed-share-top" onClick={() => shareProject(feedProject)}
                  aria-label={t.feedShare || T.pt.feedShare} title={t.feedShare || T.pt.feedShare}>
                  <ShareIcon />
                </button>
              )}
            </div>
            <div className="feed-tabs">
              <span className="feed-foryou" aria-current="page">For You</span>
            </div>
            <div className="feed-mode-tabs" role="tablist" aria-label="Feed">
              <button type="button" role="tab" aria-selected={feedTab === 'feed'}
                className={feedTab === 'feed' ? 'active' : ''} onClick={() => setFeedTab('feed')}>
                {t.feedTab || T.pt.feedTab}
              </button>
              <button type="button" role="tab" aria-selected={feedTab === 'videos'}
                className={feedTab === 'videos' ? 'active' : ''} onClick={() => setFeedTab('videos')}>
                {t.videosTab || T.pt.videosTab}
              </button>
            </div>
          </div>
          {shareMsg && <p className="feed-copied" role="status">{shareMsg}</p>}
          {!feedProject ? (
            <div className="feed-notfound">
              <p>{contentReady ? (t.feedEmpty || T.pt.feedEmpty) : '…'}</p>
              <button type="button" className="btn" onClick={closeFeed}>{t.feedBack || T.pt.feedBack}</button>
            </div>
          ) : (
            <div className="feed-scroll">
              {feedStories.length > 0 && (
                <div className="stories-row" aria-label={t.storiesLabel || T.pt.storiesLabel}>
                  {feedStories.map((story, i) => (
                    <button type="button" key={story.id} className="story-bubble" onClick={() => setStoryIndex(i)}
                      aria-label={`${t.storiesLabel || T.pt.storiesLabel} ${i + 1}`}>
                      <span className="story-ring">
                        {story.type === 'video'
                          ? <video src={story.media} muted playsInline preload="metadata" />
                          : <img src={story.media} alt="" loading="lazy" draggable={false} />}
                      </span>
                      <small>{pick(feedProject.title)}</small>
                    </button>
                  ))}
                </div>
              )}
              {feedPosts.length === 0 && <p className="feed-empty-tab">{t.feedEmpty || T.pt.feedEmpty}</p>}
              {feedPosts.map((post) => {
                const postComments = comments.filter((c) => String(c.postId) === String(post.id));
                const form = commentForms[post.id] || {};
                const setForm = (patch) => setCommentForms((cur) => ({ ...cur, [post.id]: { ...(cur[post.id] || {}), ...patch } }));
                return (
                <article className="feed-post" key={post.id}>
                  <header className="feed-post-head">
                    <span className="feed-avatar small"><Photo src={feedProject.image} alt="" ready={contentReady} /></span>
                    <b>{pick(feedProject.title)}</b>
                  </header>
                  <div className="feed-post-img" onDoubleClick={() => toggleLike(post.id)}>
                    {post.type === 'video' ? (
                      <video src={post.media} poster={post.image || undefined} controls playsInline preload="metadata" />
                    ) : (
                      <img src={post.media} alt={pick(post.caption) || ''} loading="lazy" draggable={false} />
                    )}
                  </div>
                  <div className="feed-post-actions">
                    <button type="button" className={`feed-like ${likedPosts.has(post.id) ? 'liked' : ''}`}
                      onClick={() => toggleLike(post.id)} aria-pressed={likedPosts.has(post.id)}
                      aria-label={t.feedLike || T.pt.feedLike} title={t.feedLike || T.pt.feedLike}>
                      <HeartIcon filled={likedPosts.has(post.id)} />
                    </button>
                    <button type="button" className="feed-share" onClick={() => setOpenComments((cur) => {
                      const next = new Set(cur);
                      if (next.has(post.id)) next.delete(post.id); else next.add(post.id);
                      return next;
                    })} aria-expanded={openComments.has(post.id)}
                      aria-label={t.commentsLabel || T.pt.commentsLabel} title={t.commentsLabel || T.pt.commentsLabel}>
                      <CommentIcon />
                    </button>
                    <button type="button" className="feed-share" onClick={() => shareProject(feedProject)}
                      aria-label={t.feedShare || T.pt.feedShare} title={t.feedShare || T.pt.feedShare}>
                      <ShareIcon />
                    </button>
                  </div>
                  {pick(post.caption) && (
                    <p className="feed-caption"><b>{pick(feedProject.title)}</b> {pick(post.caption)}</p>
                  )}
                  {openComments.has(post.id) && (
                    <section className="comments" aria-label={t.commentsLabel || T.pt.commentsLabel}>
                      <h3>{t.commentsLabel || T.pt.commentsLabel} ({postComments.length})</h3>
                      {postComments.length === 0 && <p className="comments-empty">{t.commentEmpty || T.pt.commentEmpty}</p>}
                      <ul className="comments-list">
                        {postComments.map((c) => (
                          <li key={c.id}>
                            <b>{c.name}</b>{c.workplace ? <span> · {c.workplace}</span> : null}
                            <p>{c.comment}</p>
                          </li>
                        ))}
                      </ul>
                      <form className="comment-form" onSubmit={(e) => submitComment(e, post)}>
                        <input value={form.name || ''} maxLength={60} autoComplete="name"
                          placeholder={t.commentName || T.pt.commentName} aria-label={t.commentName || T.pt.commentName}
                          onChange={(e) => setForm({ name: e.target.value })} />
                        <input value={form.workplace || ''} maxLength={80} autoComplete="organization"
                          placeholder={t.commentWork || T.pt.commentWork} aria-label={t.commentWork || T.pt.commentWork}
                          onChange={(e) => setForm({ workplace: e.target.value })} />
                        <textarea value={form.comment || ''} maxLength={500} rows={3}
                          placeholder={t.commentPlaceholder || T.pt.commentPlaceholder} aria-label={t.commentPlaceholder || T.pt.commentPlaceholder}
                          onChange={(e) => setForm({ comment: e.target.value })} />
                        <input className="comment-honeypot" tabIndex={-1} autoComplete="off" aria-hidden="true"
                          value={form.website || ''} onChange={(e) => setForm({ website: e.target.value })} />
                        {commentMsg[post.id] && <p className="comment-msg" role="status">{commentMsg[post.id]}</p>}
                        <button type="submit" className="btn">{t.commentSend || T.pt.commentSend}</button>
                      </form>
                    </section>
                  )}
                </article>
                );
              })}
            </div>
          )}
          {storyIndex !== null && feedStories[storyIndex] && (
            <div className="story-viewer" role="dialog" aria-modal="true" aria-label={t.storiesLabel || T.pt.storiesLabel}
              onClick={() => setStoryIndex(null)}>
              <div className="story-card" onClick={(e) => e.stopPropagation()}>
                <div className="story-progress">
                  {feedStories.map((story, i) => (
                    <span key={story.id} className={i < storyIndex ? 'done' : i === storyIndex ? 'current' : ''} />
                  ))}
                </div>
                <header className="story-head">
                  <span className="feed-avatar small"><Photo src={feedProject.image} alt="" ready={contentReady} /></span>
                  <b>{pick(feedProject.title)}</b>
                  <button type="button" className="modal-close" aria-label="×" onClick={() => setStoryIndex(null)}>×</button>
                </header>
                {feedStories[storyIndex].type === 'video' ? (
                  <video key={feedStories[storyIndex].id} src={feedStories[storyIndex].media} autoPlay controls playsInline
                    onEnded={() => setStoryIndex((cur) => (cur === null || cur >= feedStories.length - 1 ? null : cur + 1))} />
                ) : (
                  <img key={feedStories[storyIndex].id} src={feedStories[storyIndex].media} alt={pick(feedStories[storyIndex].caption) || ''} draggable={false} />
                )}
                {pick(feedStories[storyIndex].caption) && <p className="story-caption">{pick(feedStories[storyIndex].caption)}</p>}
                <div className="story-nav">
                  <button type="button" disabled={storyIndex <= 0} onClick={() => setStoryIndex(storyIndex - 1)} aria-label="←">‹</button>
                  <button type="button" disabled={storyIndex >= feedStories.length - 1} onClick={() => setStoryIndex(storyIndex + 1)} aria-label="→">›</button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {!editing && (
        <a className="whatsapp-float" target="_blank" rel="noopener noreferrer"
          href={`https://wa.me/${(t.heroPhone || '').replace(/\D/g, '').length >= 12 ? (t.heroPhone || '').replace(/\D/g, '') : '5577998674715'}`}
          aria-label={t.whatsappLabel || T.pt.whatsappLabel} title={t.whatsappLabel || T.pt.whatsappLabel}>
          <WhatsAppIcon />
        </a>
      )}

      <footer className="footer">
        <Editable value={t.footerBrand} onCommit={onText('footerBrand')} />
        <Editable value={t.footer} onCommit={onText('footer')} />
        <span className="footer-rights">© {new Date().getFullYear()} <Editable value={t.footerRights} onCommit={onText('footerRights')} /></span>
        <span className="footer-legal">
          <a href="/privacidade" onClick={editing ? (e) => e.preventDefault() : undefined}><Editable value={t.privacyLabel} onCommit={onText('privacyLabel')} /></a>
          <span aria-hidden="true">·</span>
          <a href="/termos" onClick={editing ? (e) => e.preventDefault() : undefined}><Editable value={t.termsLabel} onCommit={onText('termsLabel')} /></a>
        </span>
      </footer>
    </div>
  );
}
