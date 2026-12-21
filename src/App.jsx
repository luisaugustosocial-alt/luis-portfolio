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

export default function App() {
  const [lang, setLang] = useState(() => localStorage.getItem('luis-portfolio-lang') || 'pt');
  const [langOpen, setLangOpen] = useState(false);
  const [projects, setProjects] = useState(DEFAULT_PROJECTS);
  const [texts, setTexts] = useState({});
  const [estSelected, setEstSelected] = useState([]);
  const [estName, setEstName] = useState('');
  const [estPhone, setEstPhone] = useState('');
  const [estNotes, setEstNotes] = useState('');
  const [estError, setEstError] = useState('');
  const t = { ...T[lang], ...(texts[lang] || {}) };
  const marqueeItems = (typeof t.marqueeText === 'string' && t.marqueeText.trim()
    ? t.marqueeText.split(',').map((m) => m.trim()).filter(Boolean)
    : t.marquee);
  useReveal([lang, projects]);
  // Conteúdo público: sem selecionar/copiar (formulários e admin normais).
  useEffect(() => {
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

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { db, firebaseReady } = await import('./firebase.js');
        if (!firebaseReady || !db) return;
        const { collection, getDocs, doc, getDoc, query, orderBy } = await import('firebase/firestore');
        const snap = await getDocs(query(collection(db, 'projects'), orderBy('order')));
        if (alive && !snap.empty) setProjects(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        const s = await getDoc(doc(db, 'settings', 'texts'));
        if (alive && s.exists()) setTexts(s.data());
      } catch { /* fallback: conteúdo padrão */ }
    })();
    return () => { alive = false; };
  }, []);

  const pick = (field) => (typeof field === 'string' ? field : field?.[lang] || field?.pt || '');
  const money = (v) => new Intl.NumberFormat(lang === 'pt' ? 'pt-BR' : lang, { style: 'currency', currency: 'BRL' }).format(Number(v || 0));
  const services = Array.isArray(texts.services) && texts.services.length ? texts.services : ESTIMATE_SERVICES;
  const apps = Array.isArray(texts.apps) && texts.apps.length ? texts.apps : APPS;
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
    <div className="page">
      <header className="topbar">
        <a className="brand" href="#top">LUÍS<span>AUGUSTO</span></a>
        <nav className="nav">
          <a href="#projetos">{t.navProjects}</a>
          <a href="#sobre">{t.navAbout}</a>
          <a href="#habilidades">{t.navSkills}</a>
          <a href="#experiencia">{t.navExperience}</a>
          <a href="#contato">{t.navContact}</a>
        </nav>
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
        </div>
      </header>

      <main id="top">
        <section className="hero">
          <span className="corner tl">CREATIVE<br />PORTFOLIO</span>
          <span className="corner tr">LUÍS<br />AUGUSTO</span>
          <span className="seal">2026</span>
          <p className="kicker reveal">{t.heroKicker}</p>
          <h1 className="hero-title reveal"><Chunky text={t.heroTitle} /><Chunky text={t.heroTitle2} className="outline" /></h1>
          <p className="role reveal">{t.heroRole}</p>
          <p className="sub reveal">{t.heroSub}</p>
          <div className="hero-ctas reveal">
            <Magnetic href="#projetos">{t.heroCta} ↓</Magnetic>
            <Magnetic href="#contato" className="ghost">{t.heroCta2}</Magnetic>
          </div>
          <div className="hero-polaroids" aria-hidden="true">
            <figure className="polaroid p1"><img src={IMG_UFOB} alt="" /></figure>
            <figure className="polaroid p2"><img src={IMG_MESA} alt="" /></figure>
            <figure className="polaroid p3"><img src={IMG_PROJETO_ENSAIO} alt="" /></figure>
          </div>
          <div className="hero-foot">
            <span>+55 77 99867-4715</span><span>@LUIS.ARTSZ</span>
          </div>
        </section>

        <div className="marquee" aria-hidden="true">
          <div className="marquee-track">
            {[0, 1].map((half) => (
              <span key={half} className="marquee-half">
                {[0, 1, 2, 3].map((rep) => marqueeItems.map((m, i) => (
                  <span key={`${rep}-${i}`} className="marquee-item">{m} ✦ </span>
                )))}
              </span>
            ))}
          </div>
        </div>

        <section id="projetos" className="section">
          <p className="eyebrow reveal">{t.projectsSub}</p>
          <h2 className="section-title reveal"><Chunky text={t.projectsTitle} /></h2>
          <div className="projects">
            {projects.map((p, i) => (
              <article key={p.id} className={`project reveal ${i % 2 ? 'flip' : ''}`}>
                <figure className="polaroid big">
                  <img src={p.image} alt={pick(p.title)} loading="lazy" />
                  <figcaption>{t.projectLabel} {String(i + 1).padStart(2, '0')}</figcaption>
                </figure>
                <div className="project-info">
                  <span className="chip">{pick(p.category)}</span>
                  <h3>{pick(p.title)}</h3>
                  <p>{pick(p.description)}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="sobre" className="section split">
          <figure className="polaroid reveal"><img src={IMG_MESA} alt="Mesa de trabalho de Luís" loading="lazy" /><figcaption>@luis.artsz</figcaption></figure>
          <div>
            <h2 className="section-title reveal"><Chunky text={t.aboutTitle} /></h2>
            <p className="lead reveal">{t.aboutText}</p>
          </div>
        </section>

        <section className="section split flip">
          <div>
            <h2 className="section-title reveal"><Chunky text={t.educationTitle} /></h2>
            <h3 className="school reveal">{t.educationSchool}</h3>
            <p className="lead reveal">{t.educationText}</p>
          </div>
          <figure className="polaroid reveal"><img src={IMG_UFOB} alt="UFOB" loading="lazy" /><figcaption>UFOB · Santa Maria da Vitória</figcaption></figure>
        </section>

        <section id="habilidades" className="section">
          <h2 className="section-title reveal"><Chunky text={t.skillsTitle} /></h2>
          <div className="cards">
            {[[t.skill1Title, t.skill1Text], [t.skill2Title, t.skill2Text], [t.skill3Title, t.skill3Text]].map(([title, text], i) => (
              <article key={title} className="card reveal" style={{ '--tilt': `${(i - 1) * 1.2}deg` }}>
                <span className="card-num">{String(i + 1).padStart(2, '0')}</span>
                <h3>{title}</h3><p>{text}</p>
              </article>
            ))}
          </div>
          <p className="apps-label reveal">{t.appsTitle}</p>
          <div className="apps reveal">{apps.map((a) => <span key={a} className="chip app">{a}</span>)}</div>
        </section>

        <section id="experiencia" className="section">
          <h2 className="section-title reveal"><Chunky text={t.experienceTitle} /></h2>
          <div className="timeline">
            {[[t.exp1Title, t.exp1Period, t.exp1Text], [t.exp2Title, t.exp2Period, t.exp2Text]].map(([title, period, text]) => (
              <article key={title} className="exp reveal">
                <span className="dot" />
                <div><h3>{title} <em>{period}</em></h3><p>{text}</p></div>
              </article>
            ))}
          </div>
        </section>


        <section id="estimativa" className="section">
          <p className="eyebrow reveal">{t.estimateSub}</p>
          <h2 className="section-title reveal"><Chunky text={t.estimateTitle} /></h2>
          <p className="lead reveal">{t.estimateText}</p>
          <form className="estimate reveal" onSubmit={sendEstimate}>
            <div className="estimate-services">
              {services.map((sv) => {
                const active = estSelected.includes(sv.id);
                return (
                  <button type="button" key={sv.id} className={`estimate-card ${active ? 'active' : ''}`} onClick={() => toggleService(sv.id)} aria-pressed={active}>
                    <span className="estimate-check">{active ? '✓' : '+'}</span>
                    <span className="estimate-info"><b>{pick(sv.name)}</b><small>{pick(sv.description)}</small></span>
                    <span className="estimate-price"><small>{t.estimateFrom}</small>{money(sv.price)}</span>
                  </button>
                );
              })}
            </div>
            <div className="estimate-fields">
              <label>{t.estimateName}<input value={estName} onChange={(e) => setEstName(e.target.value)} autoComplete="name" /></label>
              <label>{t.estimatePhone}<input value={estPhone} onChange={(e) => setEstPhone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="(77) 99999-9999" /></label>
              <label className="estimate-wide">{t.estimateNotes}<textarea value={estNotes} onChange={(e) => setEstNotes(e.target.value)} rows="3" /></label>
            </div>
            {estError && <p className="admin-error">{estError}</p>}
            <div className="estimate-total">
              <span>{t.estimateTotal}</span><b>{money(estTotal)}</b>
            </div>
            <button type="submit" className="btn estimate-send">{t.estimateSend}</button>
          </form>
        </section>

        <section id="contato" className="section contact">
          <h2 className="section-title center reveal"><Chunky text={t.contactTitle} /></h2>
          <p className="lead center reveal">{t.contactText}</p>
          <div className="hero-ctas center reveal">
            <Magnetic href="https://wa.me/5577998674715">{t.contactWhats}</Magnetic>
            <Magnetic href="https://instagram.com/luis.artsz" className="ghost">@luis.artsz</Magnetic>
          </div>
          <p className="contact-line reveal">+55 77 99867-4715 · @luis.artsz</p>
        </section>
      </main>

      <footer className="footer">
        <span>CREATIVE PORTFOLIO</span>
        <span>{t.footer}</span>
        <a href="/admin">Admin</a>
      </footer>
    </div>
  );
}
