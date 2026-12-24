import { useEffect, useRef, useState } from 'react';

// Player de vídeo personalizado no estilo Instagram: botão de play
// grande no centro, barra de tempo azul do site, tempo atual/total,
// som e tela cheia mostrando o vídeo inteiro (object-fit: contain).
export default function VideoPlayer({ src, poster, autoPlay = false, onEnded, playlist = null, playlistIndex = 0, labels = {} }) {
  const L = { play: 'Reproduzir', pause: 'Pausar', mute: 'Silenciar', unmute: 'Ativar som', fullscreen: 'Tela cheia', closeFullscreen: 'Fechar tela cheia', time: 'Tempo do vídeo', like: 'Curtir', share: 'Compartilhar', ...labels };
  const wrapRef = useRef(null);
  const videoRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [showBar, setShowBar] = useState(true);
  const [isFs, setIsFs] = useState(false);
  const [liked, setLiked] = useState(false);
  const hideTimer = useRef(null);
  const lastTap = useRef(0);
  const touchY = useRef(null);
  const [cur, setCur] = useState(playlistIndex);
  const curSrc = playlist && playlist.length ? playlist[cur] : src;

  const fmt = (s) => {
    if (!Number.isFinite(s)) return '0:00';
    const m = Math.floor(s / 60); const sec = Math.floor(s % 60);
    return `${m}:${String(sec).padStart(2, '0')}`;
  };
  const poke = () => {
    setShowBar(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setShowBar(false), 2600);
  };
  useEffect(() => () => clearTimeout(hideTimer.current), []);
  
  useEffect(() => { if (autoPlay || isFs) videoRef.current?.play().catch(() => {}); }, [autoPlay, curSrc, isFs]);

  const toggle = () => {
    const v = videoRef.current; if (!v) return;
    if (v.paused) v.play().catch(() => {}); else v.pause();
    poke();
  };
  // Toque duplo no celular (dblclick não dispara direito no mobile):
  // dois toques rápidos abrem a tela cheia estilo reel.
  const onVideoTap = () => {
    const now = Date.now();
    if (now - lastTap.current < 350) { lastTap.current = 0; fullscreen(); return; }
    lastTap.current = now;
    toggle();
  };
  const seek = (e) => {
    const v = videoRef.current; if (!v || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    v.currentTime = ratio * duration; setTime(v.currentTime); poke();
  };
  // Tela cheia própria estilo reel (overlay em tela inteira).
  // Não usa o player nativo do iPhone, que trocava o visual todo.
  const fullscreen = () => {
    setIsFs((cur) => !cur);
    poke();
  };
  useEffect(() => {
    document.body.style.overflow = isFs ? 'hidden' : '';
    const onKey = (e) => { if (e.key === 'Escape') setIsFs(false); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', onKey); };
  }, [isFs]);
  const pct = duration ? (time / duration) * 100 : 0;

  return (
    <div ref={wrapRef} className={isFs ? 'vp vp-fs' : 'vp'} onMouseMove={poke}
      onTouchStart={(e) => { poke(); touchY.current = e.touches[0].clientY; }}
      onTouchEnd={(e) => {
        if (!isFs || !playlist || touchY.current === null) return;
        const dy = e.changedTouches[0].clientY - touchY.current; touchY.current = null;
        if (dy < -60 && cur < playlist.length - 1) { setCur(cur + 1); setLiked(false); }
        else if (dy > 60 && cur > 0) { setCur(cur - 1); setLiked(false); }
      }}>
      <video ref={videoRef} src={curSrc} poster={poster || undefined} playsInline preload="auto"
        onClick={onVideoTap}
        onPlay={() => { setPlaying(true); poke(); }}
        onPause={() => { setPlaying(false); setShowBar(true); }}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onEnded={onEnded} />
      {!playing && (
        <button type="button" className="vp-play" onClick={toggle} aria-label={L.play}>
          <svg viewBox="0 0 24 24" width="44" height="44" fill="currentColor"><path d="M8 5.5v13l11-6.5z" /></svg>
        </button>
      )}
      {isFs && (
        <button type="button" className="vp-close" aria-label={L.closeFullscreen} onClick={() => setIsFs(false)}>
          <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><path d="M18.3 5.7 12 12l6.3 6.3-1.4 1.4L10.6 13.4 4.3 19.7 2.9 18.3 9.2 12 2.9 5.7 4.3 4.3l6.3 6.3 6.3-6.3z" transform="translate(1.4,0)"/></svg>
        </button>
      )}
      {isFs && (
        <div className="vp-side">
          <button type="button" className={liked ? 'vp-side-btn liked' : 'vp-side-btn'} aria-label={L.like} onClick={() => setLiked(!liked)}>
            <svg viewBox="0 0 24 24" width="34" height="34" fill={liked ? '#ff2e63' : 'currentColor'}><path d="M12 21s-7.5-4.9-10-9.3C.4 8.6 2.3 5 5.7 5c2 0 3.4 1.1 4.3 2.4h4C15 6.1 16.4 5 18.4 5c3.4 0 5.3 3.6 3.6 6.7C19.5 16.1 12 21 12 21z" transform="scale(.92) translate(1,0)"/></svg>
          </button>
          <button type="button" className="vp-side-btn" aria-label={L.share}
            onClick={() => { if (navigator.share) navigator.share({ url: window.location.href }).catch(() => {}); else navigator.clipboard?.writeText(window.location.href); }}>
            <svg viewBox="0 0 24 24" width="32" height="32" fill="currentColor"><path d="M21 3 10.2 13.8 8.8 12.4 18.2 3H13V1h9v9h-2V4.8L10.6 14.2 12 15.6 21 6.6V3zM5 5h6v2H7v10h10v-4h2v6H5V5z" transform="translate(-1,1)"/></svg>
          </button>
          <button type="button" className="vp-side-btn" aria-label={muted ? L.unmute : L.mute}
            onClick={() => { const v = videoRef.current; if (v) { v.muted = !v.muted; setMuted(v.muted); } }}>
            {muted
              ? <svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor"><path d="M4 9v6h4l5 4V5L8 9H4zm13.5 3 3-3-1.4-1.4-3 3-3-3L11.7 9l3 3-3 3 1.4 1.4 3-3 3 3 1.4-1.4-3-3z" /></svg>
              : <svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor"><path d="M4 9v6h4l5 4V5L8 9H4zm13.5 3a3.5 3.5 0 0 0-2-3.15v6.3a3.5 3.5 0 0 0 2-3.15zm-2-7.6v2.1a5.5 5.5 0 0 1 0 11v2.1a7.5 7.5 0 0 0 0-15.2z" /></svg>}
          </button>
        </div>
      )}
      <div className={`vp-bar ${showBar || !playing ? 'show' : ''}`}>
        <button type="button" className="vp-btn" onClick={toggle} aria-label={playing ? L.pause : L.play}>
          {playing
            ? <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M7 5h4v14H7zM13 5h4v14h-4z" /></svg>
            : <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M8 5.5v13l11-6.5z" /></svg>}
        </button>
        <span className="vp-time">{fmt(time)}</span>
        <div className="vp-track" onClick={seek} role="slider" aria-label={L.time} aria-valuenow={Math.round(pct)}>
          <span className="vp-fill" style={{ width: `${pct}%` }} />
          <span className="vp-dot" style={{ left: `${pct}%` }} />
        </div>
        <span className="vp-time">{fmt(duration)}</span>
        <button type="button" className="vp-btn" aria-label={muted ? L.unmute : L.mute}
          onClick={() => { const v = videoRef.current; if (v) { v.muted = !v.muted; setMuted(v.muted); } poke(); }}>
          {muted
            ? <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M4 9v6h4l5 4V5L8 9H4zm13.5 3 3-3-1.4-1.4-3 3-3-3L11.7 9l3 3-3 3 1.4 1.4 3-3 3 3 1.4-1.4-3-3z" /></svg>
            : <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M4 9v6h4l5 4V5L8 9H4zm13.5 3a3.5 3.5 0 0 0-2-3.15v6.3a3.5 3.5 0 0 0 2-3.15zm-2-7.6v2.1a5.5 5.5 0 0 1 0 11v2.1a7.5 7.5 0 0 0 0-15.2z" /></svg>}
        </button>
        <button type="button" className="vp-btn" onClick={fullscreen} aria-label={L.fullscreen}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M4 4h6v2H6v4H4V4zm10 0h6v6h-2V6h-4V4zM4 14h2v4h4v2H4v-6zm14 0h2v6h-6v-2h4v-4z" /></svg>
        </button>
      </div>
    </div>
  );
}
