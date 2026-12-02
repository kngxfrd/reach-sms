import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AlertTriangle, Check, Info, Moon, Sun, X } from 'lucide-react';
import { FAILED_STATUSES } from '../lib/api.js';

/* ---------- Theme: light by default; the person's own choice is remembered ---------- */
const THEME_KEY = 'reach_theme';
const themeListeners = new Set();
const readTheme = () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
const storedTheme = () => { try { const value = localStorage.getItem(THEME_KEY); return value === 'light' || value === 'dark' ? value : null; } catch { return null; } };
const applyTheme = (theme) => {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#f5f9f4' : '#0f1411');
  themeListeners.forEach((listener) => listener());
};
if (typeof window !== 'undefined') applyTheme(storedTheme() || 'light');

export function useTheme() {
  const theme = useSyncExternalStore((listener) => { themeListeners.add(listener); return () => themeListeners.delete(listener); }, readTheme);
  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(THEME_KEY, next); } catch { /* private mode: still switch for this visit */ }
    applyTheme(next);
  };
  return [theme, toggle];
}

export function ThemeToggle() {
  const [theme, toggle] = useTheme();
  const label = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
  return <button type="button" className="icon-btn theme-toggle" onClick={toggle} aria-label={label} title={label}>{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button>;
}

/* ---------- Brand ---------- */
export function ReachMark({ size = 24 }) {
  return (
    <svg className="reach-mark" width={size} height={size * 0.86} viewBox="0 0 331 284" fill="none" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="38" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="24,243 114,155 165,205 295,72" />
        <polyline points="228,66 302,66 302,140" />
      </g>
    </svg>
  );
}

export function Brand({ size, as: Tag = 'span', ...props }) {
  return <Tag className="brand" {...props}><ReachMark size={size} /><span className="brand-word">reach</span></Tag>;
}

/** Closes a popover on outside click or Escape. */
export function useDismiss(open, onClose) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event) => { if (ref.current && !ref.current.contains(event.target)) onClose(); };
    const onKey = (event) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onPointer); document.removeEventListener('keydown', onKey); };
  }, [open, onClose]);
  return ref;
}

/** Keeps keyboard focus inside `ref` while `active`: moves focus in, wraps Tab, and returns focus on close. */
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
export function useFocusTrap(active = true, { initialFocus } = {}) {
  const ref = useRef(null);
  // Remember the opener during render: autoFocus inside the dialog moves focus before effects run.
  const openerRef = useRef(null);
  if (!active) openerRef.current = null;
  else if (!openerRef.current && typeof document !== 'undefined') openerRef.current = document.activeElement;
  useEffect(() => {
    const node = ref.current;
    if (!active || !node) return undefined;
    const previous = openerRef.current;
    const items = () => [...node.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement);
    if (!node.contains(document.activeElement)) (initialFocus?.current || node.querySelector('[autofocus]') || items()[0] || node).focus?.();
    const onKey = (event) => {
      if (event.key !== 'Tab') return;
      const list = items();
      if (!list.length) { event.preventDefault(); return; }
      const first = list[0]; const last = list[list.length - 1];
      if (event.shiftKey && (document.activeElement === first || !node.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || !node.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); if (previous && previous !== document.body) window.requestAnimationFrame(() => { if (document.contains(previous)) previous.focus?.(); }); };
  }, [active]);
  return ref;
}

/**
 * Top-of-page progress bar driven by `reach:loading` events from api().
 * Runs outside React state so it animates smoothly: it eases towards 90% while requests
 * are pending, waits briefly so back-to-back requests count as one load, then fills to
 * 100%, fades out, and resets out of sight (it never animates backwards on screen).
 */
export function LoadingBar() {
  const barRef = useRef(null);
  useEffect(() => {
    const bar = barRef.current;
    const fill = bar.firstElementChild;
    let progress = 0;
    let running = false;
    let trickle = null;
    let settle = null;
    let fade = null;
    let reset = null;
    const set = (value, animate = true) => {
      progress = value;
      fill.style.transition = animate ? '' : 'none';
      fill.style.transform = `scaleX(${value / 100})`;
      if (!animate) void fill.offsetWidth; // apply the jump before the next animated change
    };
    const start = () => {
      window.clearTimeout(settle);
      if (running) return;
      running = true;
      window.clearTimeout(fade); window.clearTimeout(reset);
      if (progress >= 100 || !bar.classList.contains('is-visible')) set(0, false);
      bar.classList.add('is-visible');
      set(Math.max(progress, 18));
      trickle = window.setInterval(() => set(progress + (90 - progress) * 0.08), 220);
    };
    const finish = () => {
      if (!running) return;
      window.clearTimeout(settle);
      settle = window.setTimeout(() => {
        running = false;
        window.clearInterval(trickle);
        set(100);
        fade = window.setTimeout(() => {
          bar.classList.remove('is-visible');
          reset = window.setTimeout(() => set(0, false), 320);
        }, 220);
      }, 120);
    };
    const onLoading = (event) => (event.detail ? start() : finish());
    window.addEventListener('reach:loading', onLoading);
    return () => {
      window.removeEventListener('reach:loading', onLoading);
      [settle, fade, reset].forEach((timer) => window.clearTimeout(timer));
      window.clearInterval(trickle);
    };
  }, []);
  return <div ref={barRef} className="loading-bar" aria-hidden="true"><span /></div>;
}

export function EmptyState({ icon: Icon, title, text, action, actionIcon: ActionIcon, onClick }) {
  return (
    <div className="empty-state">
      <span className="empty-icon"><Icon size={22} /></span>
      <h3>{title}</h3>
      <p>{text}</p>
      {action && <button className="btn btn-primary" onClick={onClick}>{ActionIcon && <ActionIcon size={16} />}{action}</button>}
    </div>
  );
}

export function statusTone(status = '') {
  const value = String(status).toLowerCase();
  if (FAILED_STATUSES.map((s) => s.toLowerCase()).includes(value) || value === 'rejected') return 'danger';
  if (['delivered', 'active', 'approved', 'paid'].includes(value)) return 'success';
  if (['scheduled', 'pending', 'review'].includes(value)) return 'warning';
  return 'info';
}

export function StatusPill({ status, label }) {
  return <span className={`pill pill-${statusTone(status)}`}><i aria-hidden="true" />{label || status}</span>;
}

const avatarHues = [262, 290, 320, 200, 160, 30, 12, 228];
export function Avatar({ name = '', size = 40 }) {
  const initial = (name.trim().charAt(0) || '?').toUpperCase();
  const hue = avatarHues[[...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % avatarHues.length];
  return <span className="avatar" style={{ width: size, height: size, '--hue': hue, fontSize: size * 0.4 }} aria-hidden="true">{initial}</span>;
}

export function Toast({ notice, onClose }) {
  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(onClose, notice.tone === 'error' ? 7000 : 4500);
    return () => window.clearTimeout(timer);
  }, [notice, onClose]);
  if (!notice) return null;
  const Icon = notice.tone === 'error' ? AlertTriangle : notice.tone === 'info' ? Info : Check;
  return (
    <div className={`toast toast-${notice.tone}`} role={notice.tone === 'error' ? 'alert' : 'status'}>
      <span className="toast-icon"><Icon size={16} /></span>
      <span className="toast-text">{notice.text}</span>
      <button className="icon-btn icon-btn-sm" onClick={onClose} aria-label="Dismiss"><X size={14} /></button>
    </div>
  );
}

/** Promise-based confirmation dialog: `const ok = await confirm({...})`. */
export function useConfirm() {
  const [state, setState] = useState(null);
  const confirm = (options) => new Promise((resolve) => setState({ ...options, resolve }));
  const close = (result) => { state?.resolve(result); setState(null); };
  const dialog = state && <ConfirmDialog {...state} onCancel={() => close(false)} onConfirm={() => close(true)} />;
  return [confirm, dialog];
}

function ConfirmDialog({ title, text, confirmLabel = 'Confirm', tone = 'danger', onCancel, onConfirm }) {
  const confirmRef = useRef(null);
  const trapRef = useFocusTrap(true, { initialFocus: confirmRef });
  useEffect(() => {
    confirmRef.current?.focus();
    const onKey = (event) => { if (event.key === 'Escape') onCancel(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onCancel]);
  return (
    <div className="dialog-backdrop" onPointerDown={(event) => { if (event.target === event.currentTarget) onCancel(); }}>
      <div ref={trapRef} className="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dialog-title">
        <span className={`dialog-icon dialog-icon-${tone}`}><AlertTriangle size={20} /></span>
        <h2 id="dialog-title">{title}</h2>
        {text && <p>{text}</p>}
        <div className="dialog-actions">
          <button className="btn btn-secondary" onClick={onCancel}>Cancel</button>
          <button ref={confirmRef} className={tone === 'danger' ? 'btn btn-danger' : 'btn btn-primary'} onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}
