import { useEffect, useRef, useState } from 'react';

const LIMIT = 80;

// التحديث بالسحب: يعمل من أعلى الصفحة، ولا يعمل إن كان هناك نموذج مفتوح حتى لا يضيع المكتوب
export default function PullRefresh({ onRefresh }) {
  const [pull, setPull] = useState(0);
  const cb = useRef(onRefresh);
  cb.current = onRefresh;
  useEffect(() => {
    let y = null;
    let d = 0;
    const busy = () =>
      !!document.querySelector('.vm-back') ||
      /^(edit|upload|notify)/.test(document.body.dataset.v || '') ||
      [...document.querySelectorAll('textarea, input[type=url], input[type=number], input[type=email], input[type=datetime-local]')].some((e) => e.offsetParent);
    const start = (e) => {
      y = e.touches.length === 1 && window.scrollY <= 0 && !busy() ? e.touches[0].clientY : null;
      d = 0;
    };
    const move = (e) => {
      if (y === null) return;
      d = Math.max(0, (e.touches[0].clientY - y) / 2);
      setPull(Math.min(d, LIMIT));
    };
    const end = () => {
      if (y !== null && d >= LIMIT) cb.current();
      y = null;
      setPull(0);
    };
    const opt = { passive: true };
    window.addEventListener('touchstart', start, opt);
    window.addEventListener('touchmove', move, opt);
    window.addEventListener('touchend', end);
    window.addEventListener('touchcancel', end);
    return () => {
      window.removeEventListener('touchstart', start);
      window.removeEventListener('touchmove', move);
      window.removeEventListener('touchend', end);
      window.removeEventListener('touchcancel', end);
    };
  }, []);
  if (!pull) return null;
  return (
    <div role="status" style={{ position: 'fixed', top: `calc(env(safe-area-inset-top, 0px) + ${pull / 2}px)`, left: 0, right: 0, zIndex: 50, textAlign: 'center', pointerEvents: 'none' }}>
      <span className="btn p">{pull >= LIMIT ? 'أفلت للتحديث' : 'اسحب للتحديث'}</span>
    </div>
  );
}
