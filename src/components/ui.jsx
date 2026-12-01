import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Check, Info, X } from 'lucide-react';
import { FAILED_STATUSES } from '../lib/api.js';

export function ReachMark({ size = 32 }) {
  return (
    <span className="reach-mark" style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 331 284" fill="none">
        <g stroke="currentColor" strokeWidth="34" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="24,243 114,155 165,205 295,72" />
          <polyline points="228,66 302,66 302,140" />
        </g>
      </svg>
    </span>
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

export function LoadingBar() {
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const update = (event) => {
      const active = Boolean(event.detail);
      setLoading(active);
      setProgress((value) => (active ? Math.max(value, 12) : Math.max(value, 100)));
    };
    window.addEventListener('reach:loading', update);
    return () => window.removeEventListener('reach:loading', update);
  }, []);
  useEffect(() => {
    if (!loading) return undefined;
    const timer = window.setInterval(() => setProgress((value) => Math.min(92, value + 4)), 180);
    return () => window.clearInterval(timer);
  }, [loading]);
  useEffect(() => {
    if (loading || progress < 100) return undefined;
    const timer = window.setTimeout(() => setProgress(0), 260);
    return () => window.clearTimeout(timer);
  }, [loading, progress]);
  return (
    <div className={progress > 0 ? 'loading-bar is-visible' : 'loading-bar'} role="progressbar" aria-label="Loading" aria-valuemin="0" aria-valuemax="100" aria-valuenow={progress} aria-hidden={progress === 0}>
      <span style={{ width: `${progress}%` }} />
    </div>
  );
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
  useEffect(() => {
    confirmRef.current?.focus();
    const onKey = (event) => { if (event.key === 'Escape') onCancel(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onCancel]);
  return (
    <div className="dialog-backdrop" onPointerDown={(event) => { if (event.target === event.currentTarget) onCancel(); }}>
      <div className="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dialog-title">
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
