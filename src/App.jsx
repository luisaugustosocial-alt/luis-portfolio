import { useEffect, useRef, useState } from 'react';
import { LANGS, T, DEFAULT_PROJECTS, APPS } from './i18n.js';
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
  const t = { ...T[lang], ...(texts[lang] || {}) };
  useReveal([lang, projects]);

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
            {[0, 1].map((n) => (
              <span key={n}>{t.marquee.map((m) => <span key={m} className="marquee-item">{m} ✦ </span>)}</span>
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
          <div className="apps reveal">{APPS.map((a) => <span key={a} className="chip app">{a}</span>)}</div>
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

        <section id="contato" className="section contact">
          <h2 className="section-title center reveal"><Chunky text={t.contactTitle} /></h2>
          <p className="lead center reveal">{t.contactText}</p>
          <div className="hero-ctas center reveal">
            <Magnetic href="https://wa.me/5577998674715">{t.contactWhats}</Magnetic>
            <Magnetic href="https://instagram.com/luis.artsz" className="ghost">@luis.artsz</Magnetic>
            <Magnetic href="https://luis-artz-ashen.vercel.app" className="ghost" external>{t.contactSite} ↗</Magnetic>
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
