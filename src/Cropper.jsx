import { useEffect, useRef, useState } from 'react';

// Cortador de foto: arrastar para enquadrar, zoom por slider/pinça/roda,
// pré-visualização ao vivo na polaroid igual ao site. Confirmar gera o
// arquivo já cortado (só então sobe pro ImageKit).
export default function Cropper({ file, aspect, title, outputSize, onConfirm, onCancel }) {
  const [url, setUrl] = useState('');
  const [nat, setNat] = useState(null); // {w,h} tamanho natural
  const [frame, setFrame] = useState({ w: 320, h: 320 / aspect });
  const [zoom, setZoom] = useState(1);
  const [off, setOff] = useState({ x: 0, y: 0 });
  const [loadError, setLoadError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const frameRef = useRef(null);
  const pointers = useRef(new Map());
  const gesture = useRef(null);

  useEffect(() => {
    const u = URL.createObjectURL(file);
    setUrl(u);
    const img = new Image();
    img.onload = () => setNat({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => setLoadError('Não consegui abrir essa imagem aqui (formato não suportado pelo navegador, tipo HEIC). Escolhe outra foto, de preferência JPG ou PNG.');
    img.src = u;
    return () => URL.revokeObjectURL(u);
  }, [file]);

  useEffect(() => {
    const measure = () => {
      const el = frameRef.current;
      if (el) setFrame({ w: el.clientWidth, h: el.clientWidth / aspect });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [aspect]);

  const base = nat ? Math.max(frame.w / nat.w, frame.h / nat.h) : 1;
  const dispW = nat ? nat.w * base * zoom : frame.w;
  const dispH = nat ? nat.h * base * zoom : frame.h;
  const clamp = (o, z = zoom) => {
    if (!nat) return o;
    const w = nat.w * base * z; const h = nat.h * base * z;
    return {
      x: Math.min(0, Math.max(frame.w - w, o.x)),
      y: Math.min(0, Math.max(frame.h - h, o.y)),
    };
  };
  // Centraliza ao carregar / trocar de foto.
  useEffect(() => {
    if (nat) { setZoom(1); setOff(clamp({ x: (frame.w - nat.w * base) / 2, y: (frame.h - nat.h * base) / 2 }, 1)); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nat]);

  const applyZoom = (z, cx = frame.w / 2, cy = frame.h / 2) => {
    const nz = Math.min(4, Math.max(1, z));
    setOff((o) => {
      const k = nz / zoom;
      return clamp({ x: cx - (cx - o.x) * k, y: cy - (cy - o.y) * k }, nz);
    });
    setZoom(nz);
  };

  const onPointerDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom };
    } else {
      gesture.current = { x: e.clientX, y: e.clientY, off };
    }
  };
  const onPointerMove = (e) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2 && gesture.current?.dist) {
      const [a, b] = [...pointers.current.values()];
      const rect = frameRef.current.getBoundingClientRect();
      applyZoom(gesture.current.zoom * (Math.hypot(a.x - b.x, a.y - b.y) / gesture.current.dist),
        (a.x + b.x) / 2 - rect.left, (a.y + b.y) / 2 - rect.top);
    } else if (gesture.current && !gesture.current.dist) {
      setOff(clamp({ x: gesture.current.off.x + (e.clientX - gesture.current.x), y: gesture.current.off.y + (e.clientY - gesture.current.y) }));
    }
  };
  const onPointerUp = (e) => {
    pointers.current.delete(e.pointerId);
    gesture.current = null;
  };

  const confirm = () => {
    if (!nat || confirming) return;
    setConfirming(true);
    const scale = base * zoom;
    const sx = -off.x / scale; const sy = -off.y / scale;
    const sw = frame.w / scale; const sh = frame.h / scale;
    const outW = outputSize?.w || Math.min(1200, Math.round(sw));
    const outH = outputSize?.h || Math.round(outW / aspect);
    const canvas = document.createElement('canvas');
    canvas.width = outW; canvas.height = outH;
    const img = new Image();
    img.onload = () => {
      canvas.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
      canvas.toBlob((blob) => {
        if (!blob) { setConfirming(false); setLoadError('Não consegui gerar a foto cortada. Tenta de novo.'); return; }
        const name = (file.name || 'foto').replace(/\.[^.]+$/, '') + '-cortada.jpg';
        onConfirm(new File([blob], name, { type: 'image/jpeg' }));
      }, 'image/jpeg', 0.9);
    };
    img.onerror = () => { setConfirming(false); setLoadError('Não consegui abrir essa imagem. Escolhe outra foto.'); };
    img.src = url;
  };

  const previewW = 150;
  const pk = previewW / frame.w;
  return (
    <div className="modal-overlay crop-overlay" role="dialog" aria-modal="true" aria-label="Cortar foto">
      <div className="modal-card crop-card">
        <div className="modal-head">
          <h2>Cortar foto{title ? ` — ${title}` : ''}</h2>
          <button type="button" className="modal-close" aria-label="Fechar" onClick={onCancel}>×</button>
        </div>
        <p className="admin-hint">Arraste a foto para enquadrar e use o zoom (ou a pinça com dois dedos). É assim que ela vai ficar no site.</p>
        {loadError && <p className="crop-error" role="alert">{loadError}</p>}
        {!nat && !loadError && <p className="admin-hint">Abrindo a foto…</p>}
        <div className="crop-frame" ref={frameRef} style={{ aspectRatio: String(aspect), maxWidth: `min(440px, calc(58dvh * ${aspect}))` }}
          onPointerDown={onPointerDown} onPointerMove={onPointerMove}
          onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
          onWheel={(e) => applyZoom(zoom * (e.deltaY < 0 ? 1.08 : 0.93))}>
          {url && nat && (
            <img src={url} alt="" draggable={false}
              style={{ width: dispW, height: dispH, transform: `translate(${off.x}px, ${off.y}px)` }} />
          )}
          <span className="crop-grid" aria-hidden="true" />
        </div>
        <div className="crop-controls">
          <label className="crop-zoom">Zoom
            <input type="range" min="1" max="4" step="0.01" value={zoom}
              onChange={(e) => applyZoom(Number(e.target.value))} />
          </label>
          <figure className="crop-preview" aria-label="Pré-visualização no site">
            <span className="crop-preview-img" style={{ width: previewW, height: previewW / aspect }}>
              {url && nat && (
                <img src={url} alt="" draggable={false}
                  style={{ width: dispW * pk, height: dispH * pk, transform: `translate(${off.x * pk}px, ${off.y * pk}px)` }} />
              )}
            </span>
            <figcaption>Como fica no site</figcaption>
          </figure>
        </div>
        <div className="admin-actions crop-actions">
          <button type="button" className="btn" onClick={confirm} disabled={!nat || confirming}>
            {confirming ? 'Aplicando a foto…' : 'Confirmar corte'}
          </button>
          <button type="button" className="btn ghost" onClick={onCancel} disabled={confirming}>Cancelar</button>
        </div>
      </div>
    </div>
  );
}
