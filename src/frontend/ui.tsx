import * as React from 'react';
import {createPortal} from 'react-dom';
import css from './styles/ui.module.scss';

const paths = {
  back: 'm15 18-6-6 6-6', next: 'm9 18 6-6-6-6', down: 'm6 9 6 6 6-6',
  plus: 'M12 5v14M5 12h14', close: 'm6 6 12 12M6 18 18 6',
  check: 'm5 12 4 4L19 6', more: 'M5 12h.01M12 12h.01M19 12h.01',
  refresh: 'M20 7v5h-5M4 17v-5h5M6 6a8 8 0 0 1 13 3M18 18A8 8 0 0 1 5 15',
  cloud: 'M7 18H6a4 4 0 0 1-.8-7.9A7 7 0 0 1 18.7 9 4.5 4.5 0 0 1-.2 9H17m-8-3 2 2 4-4',
  download: 'M12 10v10m-4-4 4 4 4-4M7 17H6a4 4 0 0 1-.8-7.9A7 7 0 0 1 18.7 8a4.5 4.5 0 0 1 .3 8.9',
  bookmark: 'M6 3h12v18l-6-4-6 4V3Z',
  list: 'M8 5h12M8 12h12M8 19h12M3 5h.01M3 12h.01M3 19h.01',
  note: 'M14 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-9M9 15l1-4L19 2l3 3-9 9-4 1Z',
  shelf: 'M3 4h4v16H3V4Zm6 0h4v16H9V4Zm6 1 4-1 4 15-4 1-4-15Z',
  trash: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7',
  settings: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1 1-3Z',
  info: 'M12 11v6M12 7h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
  alert: 'M12 3 2 21h20L12 3Zm0 6v5m0 3h.01',
  copy: 'M9 8h12v13H9V8ZM5 16H3V3h12v2'
};
export type IconName = keyof typeof paths | 'type';
export function Icon({name, size = 22, className = ''}: {name: IconName; size?: number; className?: string}) {
  if (name === 'type') return <span aria-hidden='true' className={className} style={{fontSize: size, lineHeight: 1}}>Aa</span>;
  return <svg aria-hidden='true' focusable='false' width={size} height={size} viewBox='0 0 24 24'
    fill='none' stroke='currentColor' strokeWidth={name === 'more' ? 3 : 1.7} strokeLinecap='round' strokeLinejoin='round' className={className}>
    <path d={paths[name]} />
  </svg>;
}
export function IconButton({icon, label, children, className = '', ...props}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: IconName; label: string;
}) {
  return <button type='button' aria-label={label} title={label} className={`${css.iconButton} ${className}`} {...props}>
    <Icon name={icon} />{children}
  </button>;
}

// Shared mobile sheet / desktop dialog: Escape, focus trap and focus restoration.
export function Sheet({title, onClose, children, actions, className = ''}: {
  title: string; onClose(): void; children: React.ReactNode; actions?: React.ReactNode; className?: string;
}) {
  const ref = React.useRef<HTMLDivElement>();
  const titleId = React.useId();
  const close = React.useRef(onClose); close.current = onClose;
  React.useEffect(() => {
    const previous = document.activeElement as HTMLElement;
    ref.current?.focus({preventScroll: true});
    return () => { if (previous?.isConnected) previous.focus({preventScroll: true}); };
  }, []);
  return createPortal(<div className={css.overlay} onClick={event => {
    if (event.target === event.currentTarget) close.current();
  }}><div ref={ref} tabIndex={-1} className={`${css.sheet} ${className}`} role='dialog' aria-modal='true' aria-labelledby={titleId}
    onKeyDown={event => {
      if (event.key === 'Escape') { event.stopPropagation(); close.current(); }
      if (event.key !== 'Tab') return;
      const targets = Array.from(ref.current.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), a[href]'));
      const first = targets[0], last = targets[targets.length - 1];
      if (!first) { event.preventDefault(); return; }
      if (event.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }}>
    <div className={css.handle} />
    <header className={css.sheetHeader}><h2 id={titleId}>{title}</h2>{actions || <IconButton icon='close' label='关闭' onClick={onClose} />}</header>
    <div className={css.sheetContent}>{children}</div>
  </div></div>, document.body);
}
