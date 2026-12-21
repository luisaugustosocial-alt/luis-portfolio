import { useEffect, useRef, useState } from 'react';
import { LANGS, T, DEFAULT_PROJECTS, APPS, ESTIMATE_SERVICES } from './i18n.js';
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

// Cotação diária (BRL → USD/EUR/CNY/KES) de API pública sem chave, com
// cache no navegador por dia. Cadeia de fallback: open.er-api.com →
// api.frankfurter.dev → última cotação em cache (qualquer dia) → última
// cotação conhecida embutida, pra conversão nunca sumir da tela.
// (Os domínios precisam estar no connect-src do CSP em vercel.json.)
const FX_CURRENCY = { en: 'USD', es: 'EUR', fr: 'EUR', zh: 'CNY', sw: 'KES' };
const FX_LAST_KNOWN = { USD: 0.17615, EUR: 0.164823, CNY: 1.1841, KES: 23.008574 }; // 21/12/2026
function useFxRates(active) {
  const [rates, setRates] = useState(null);
  useEffect(() => {
    if (!active) return undefined;
    let alive = true;
    const today = new Date().toISOString().slice(0, 10);
    let stale = null;
    try {
      const cached = JSON.parse(localStorage.getItem('luis-portfolio-fx') || 'null');
      if (cached?.rates?.USD && cached?.rates?.EUR) {
        if (cached.date === today) { setRates(cached.rates); return undefined; }
        stale = cached.rates;
      }
    } catch { /* cache inválido: busca de novo */ }
    const pickRates = (r) => {
      const next = { USD: r?.USD, EUR: r?.EUR, CNY: r?.CNY, KES: r?.KES };
      return next.USD && next.EUR && next.CNY && next.KES ? next : null;
    };
    const save = (next) => {
      try { localStorage.setItem('luis-portfolio-fx', JSON.stringify({ date: today, rates: next })); } catch { /* sem cache */ }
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
        const r = await fetch('https://api.frankfurter.dev/v1/latest?from=BRL&to=USD,EUR,CNY,KES');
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
function completeServices(list) {
  return list.map((sv) => {
    const def = ESTIMATE_SERVICES.find((d) => d.id === sv.id);
    if (!def) return sv;
    return { ...sv, name: fillMissingLangs(sv.name, def.name), description: fillMissingLangs(sv.description, def.description) };
  });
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
      onBlur={(e) => onCommit(e.currentTarget.textContent.replace(/\s+/g, ' ').trim())}
      onKeyDown={(e) => { if (e.key === 'Enter' && !multiline) { e.preventDefault(); e.currentTarget.blur(); } }}
      onPaste={(e) => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); }}
    >{value}</Tag>
  );
}

export default function App({ editor = null }) {
  const editing = !!editor;
  const [lang, setLang] = useState(() => localStorage.getItem('luis-portfolio-lang') || 'pt');
  const [langOpen, setLangOpen] = useState(false);
  const [projects, setProjects] = useState(DEFAULT_PROJECTS);
  const [texts, setTexts] = useState({});
  const [estSelected, setEstSelected] = useState([]);
  const [estName, setEstName] = useState('');
  const [estPhone, setEstPhone] = useState('');
  const [estNotes, setEstNotes] = useState('');
  const [estError, setEstError] = useState('');
  const effLang = editing ? 'pt' : lang;
  const t = editing ? { ...T.pt, ...editor.textsPt } : { ...T[lang], ...(texts[lang] || {}) };
  const onText = (key) => (editing ? (v) => editor.onText(key, v) : undefined);
  const Title = ({ k, className = '' }) => (editing
    ? <Editable value={t[k]} onCommit={onText(k)} className={`chunky ${className}`} />
    : <Chunky text={t[k]} className={className} />);
  // Fotos do hero (3 polaroids): URL salva no admin ou foto embutida (fallback).
  const heroDefaults = [IMG_UFOB, IMG_MESA, IMG_PROJETO_ENSAIO];
  const heroSaved = editing ? editor.heroImages : texts.heroImages;
  const heroImages = heroDefaults.map((d, i) => (Array.isArray(heroSaved) && typeof heroSaved[i] === 'string' && heroSaved[i].trim() ? heroSaved[i] : d));
  const lastPhotoTap = useRef({ i: -1, at: 0 });
  const onHeroPhotoTap = (i) => {
    if (!editing) return;
    const now = Date.now();
    if (lastPhotoTap.current.i === i && now - lastPhotoTap.current.at < 450) {
      lastPhotoTap.current = { i: -1, at: 0 };
      editor.onHeroImageEdit(i);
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


  useEffect(() => {
    localStorage.setItem('luis-portfolio-lang', lang);
    document.documentElement.lang = lang === 'pt' ? 'pt-BR' : lang;
  }, [lang]);

  // Leitura em tempo real: projeto/texto salvo no admin aparece no site
  // aberto sem precisar recarregar a página.
  useEffect(() => {
    let unsubs = [];
    let cancelled = false;
    (async () => {
      try {
        const { db, firebaseReady } = await import('./firebase.js');
        if (!firebaseReady || !db || cancelled) return;
        const { collection, doc, query, orderBy, onSnapshot } = await import('firebase/firestore');
        unsubs.push(onSnapshot(
          query(collection(db, 'projects'), orderBy('order')),
          (snap) => { if (!snap.empty) setProjects(completeProjects(snap.docs.map((d) => ({ id: d.id, ...d.data() })))); },
          () => { /* fallback: conteúdo padrão */ },
        ));
        unsubs.push(onSnapshot(
          doc(db, 'settings', 'texts'),
          (s) => { if (s.exists()) setTexts(s.data()); },
          () => { /* fallback: conteúdo padrão */ },
        ));
      } catch { /* fallback: conteúdo padrão */ }
    })();
    return () => { cancelled = true; unsubs.forEach((u) => u()); };
  }, []);

  const pick = (field) => (typeof field === 'string' ? field : field?.[effLang] || field?.pt || '');
  const money = (v) => new Intl.NumberFormat(lang === 'pt' ? 'pt-BR' : lang, { style: 'currency', currency: 'BRL' }).format(Number(v || 0));
  // Fora do português: valor convertido ao lado do BRL (EN→USD, ES/FR→EUR).
  const fxCurrency = !editing ? FX_CURRENCY[lang] : null;
  const fxRates = useFxRates(!!fxCurrency);
  const converted = (v) => {
    if (!fxCurrency || !fxRates?.[fxCurrency]) return null;
    return new Intl.NumberFormat(lang, { style: 'currency', currency: fxCurrency, maximumFractionDigits: 0 })
      .format(Number(v || 0) * fxRates[fxCurrency]);
  };
  const services = editing ? editor.services : (Array.isArray(texts.services) && texts.services.length ? completeServices(texts.services) : ESTIMATE_SERVICES);
  const apps = editing ? editor.apps : (Array.isArray(texts.apps) && texts.apps.length ? texts.apps : APPS);
  const shownProjects = editing ? (editor.projects.length ? editor.projects : DEFAULT_PROJECTS) : projects;
  const realProjects = !editing || editor.projects.length > 0;
  const estChosen = services.filter((sv) => estSelected.includes(sv.id));
  const estTotal = estChosen.reduce((sum, sv) => sum + sv.price, 0);
  const toggleService = (id) => setEstSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  const sendEstimate = (e) => {
    e.preventDefault();
    if (!estName.trim() || !estPhone.trim() || estChosen.length === 0) { setEstError(t.estimateError); return; }
    setEstError('');
    const msg = [
      `Olá! Meu nome é ${estName.trim()}.`,
      'Gostaria de solicitar um orçamento para:',
      ...estChosen.map((sv) => `• ${pick(sv.name)} — ${money(sv.price)}`),
      `Pré-orçamento estimado: ${money(estTotal)}`,
      estNotes.trim() ? `Observações: ${estNotes.trim()}` : '',
      `Meu WhatsApp: ${estPhone.trim()}`,
    ].filter(Boolean).join('\n');
    window.open(`https://wa.me/5577998674715?text=${encodeURIComponent(msg)}`, '_blank');
  };

  return (
    <div className={`page ${editing ? 'editing' : ''}`} onClickCapture={editing ? (e) => { if (e.target.closest('a')) e.preventDefault(); } : undefined}>
      <header className="topbar">
        <a className="brand" href="#top">LUÍS<span>AUGUSTO</span></a>
        <nav className="nav">
          <a href="#projetos"><Editable value={t.navProjects} onCommit={onText('navProjects')} /></a>
          <a href="#sobre"><Editable value={t.navAbout} onCommit={onText('navAbout')} /></a>
          <a href="#habilidades"><Editable value={t.navSkills} onCommit={onText('navSkills')} /></a>
          <a href="#experiencia"><Editable value={t.navExperience} onCommit={onText('navExperience')} /></a>
          <a href="#contato"><Editable value={t.navContact} onCommit={onText('navContact')} /></a>
        </nav>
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
          <span className="corner tl">CREATIVE<br />PORTFOLIO</span>
          <span className="corner tr">LUÍS<br />AUGUSTO</span>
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
                <img src={src} alt="" draggable={false} />
                {editing && <figcaption className="photo-edit-badge">2× clique p/ trocar</figcaption>}
              </figure>
            ))}
          </div>
          {editing && <p className="edit-hint hero-photo-hint">Clique duas vezes numa das três fotos para trocar a foto dela.</p>}
          <div className="hero-foot">
            <span>+55 77 99867-4715</span><span>@LUIS.ARTSZ</span>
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
                <figure className="polaroid big">
                  <img src={p.image} alt={pick(p.title)} loading="lazy" />
                  <figcaption>{t.projectLabel} {String(i + 1).padStart(2, '0')}</figcaption>
                </figure>
                <div className="project-info">
                  <Editable as="span" className="chip" value={pick(p.category)} onCommit={editing && realProjects ? (v) => editor.onProjectField(p.id, 'category', v) : undefined} />
                  <Editable as="h3" value={pick(p.title)} onCommit={editing && realProjects ? (v) => editor.onProjectField(p.id, 'title', v) : undefined} />
                  <Editable as="p" multiline value={pick(p.description)} onCommit={editing && realProjects ? (v) => editor.onProjectField(p.id, 'description', v) : undefined} />
                  {editing && realProjects && (
                    <div className="edit-card-actions">
                      <button type="button" onClick={() => editor.onEditProject(p)}>Editar no pop-up</button>
                      <label className="edit-file-btn">Trocar imagem
                        <input type="file" accept="image/*" onChange={(e) => editor.onProjectImage(p, e.target.files[0])} />
                      </label>
                      <button type="button" className="danger" onClick={() => editor.onDeleteProject(p)}>Excluir</button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="sobre" className="section split">
          <figure className="polaroid reveal"><img src={IMG_MESA} alt="Mesa de trabalho de Luís" loading="lazy" /><figcaption>@luis.artsz</figcaption></figure>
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
          <figure className="polaroid reveal"><img src={IMG_UFOB} alt="UFOB" loading="lazy" /><figcaption>UFOB · Santa Maria da Vitória</figcaption></figure>
        </section>

        <section id="habilidades" className="section">
          <h2 className="section-title reveal"><Title k="skillsTitle" /></h2>
          <div className="cards">
            {[1, 2, 3].map((n, i) => (
              <article key={n} className="card reveal" style={{ '--tilt': `${(i - 1) * 1.2}deg` }}>
                <span className="card-num">{String(i + 1).padStart(2, '0')}</span>
                <Editable as="h3" value={t[`skill${n}Title`]} onCommit={onText(`skill${n}Title`)} />
                <Editable as="p" multiline value={t[`skill${n}Text`]} onCommit={onText(`skill${n}Text`)} />
              </article>
            ))}
          </div>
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
            {[1, 2].map((n) => (
              <article key={n} className="exp reveal">
                <span className="dot" />
                <div>
                  <h3><Editable value={t[`exp${n}Title`]} onCommit={onText(`exp${n}Title`)} /> <em><Editable value={t[`exp${n}Period`]} onCommit={onText(`exp${n}Period`)} /></em></h3>
                  <Editable as="p" multiline value={t[`exp${n}Text`]} onCommit={onText(`exp${n}Text`)} />
                </div>
              </article>
            ))}
          </div>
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
                        <small>valor (R$)</small>
                        <input type="number" min="0" step="1" value={sv.price} aria-label="Valor do serviço"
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
              <label>{t.estimateName}<input value={estName} onChange={(e) => setEstName(e.target.value)} autoComplete="name" /></label>
              <label>{t.estimatePhone}<input value={estPhone} onChange={(e) => setEstPhone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="(77) 99999-9999" /></label>
              <label className="estimate-wide">{t.estimateNotes}<textarea value={estNotes} onChange={(e) => setEstNotes(e.target.value)} rows="3" /></label>
            </div>
            {estError && <p className="admin-error">{estError}</p>}
            <div className="estimate-total">
              <span>{t.estimateTotal}</span><b>{money(estTotal)}{converted(estTotal) && <span className="estimate-total-converted"> / {converted(estTotal)}</span>}</b>
            </div>
            <button type="submit" className="btn estimate-send">{t.estimateSend}</button>
          </form>
        </section>

        <section id="contato" className="section contact">
          <h2 className="section-title center reveal"><Title k="contactTitle" /></h2>
          <Editable as="p" className="lead center reveal" multiline value={t.contactText} onCommit={onText('contactText')} />
          <div className="hero-ctas center reveal">
            <Magnetic href="https://wa.me/5577998674715"><Editable value={t.contactWhats} onCommit={onText('contactWhats')} /></Magnetic>
            <Magnetic href="https://instagram.com/luis.artsz" className="ghost">@luis.artsz</Magnetic>
          </div>
          <p className="contact-line reveal">+55 77 99867-4715 · @luis.artsz</p>
        </section>
      </main>

      <footer className="footer">
        <span>CREATIVE PORTFOLIO</span>
        <Editable value={t.footer} onCommit={onText('footer')} />
        <a href="/admin">Admin</a>
      </footer>
    </div>
  );
}
