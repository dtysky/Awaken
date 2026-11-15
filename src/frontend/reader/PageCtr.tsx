import * as React from 'react';
import {IconButton} from '../ui';
import css from '../styles/reader.module.scss';

interface IPageCtrProps {
  color: string;
  start: number;
  max: number;
  current: number;
  onJump(progress: number): void;
  onPre(): void;
  onNext(): void;
}
export function PageCtr(props: IPageCtrProps) {
  const [draft, setDraft] = React.useState<number>();
  const latest = React.useRef(props); latest.current = props;
  React.useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement)?.closest?.('input, textarea, select, [contenteditable=true]') || document.querySelector('[role=dialog], [data-selection-open=true]')) return;
      if (event.key === 'ArrowLeft') {event.preventDefault(); latest.current.onPre();}
      if (event.key === 'ArrowRight') {event.preventDefault(); latest.current.onNext();}
    };
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, []);
  const percentage = Math.round(Math.max(0, Math.min(1, (draft ?? props.current) / (props.max || 1))) * 100);
  const commit = (value: string) => {setDraft(undefined); if (Number(value) !== props.current) props.onJump(Number(value));};
  return <div className={css.pageCtr}>
    <div className={css.progressLabel}><span>阅读进度</span><output>{percentage}%</output></div>
    <div className={css.progressInput}>
      <IconButton icon='back' label='上一页' onClick={props.onPre} />
      <input type='range' aria-label='阅读进度' min={props.start} max={props.max} step='1' value={draft ?? props.current}
        disabled={!props.max} onChange={e => setDraft(Number(e.target.value))}
        onPointerUp={e => commit(e.currentTarget.value)} onKeyUp={e => commit(e.currentTarget.value)}
        onBlur={e => {if (draft !== undefined) commit(e.currentTarget.value);}} />
      <IconButton icon='next' label='下一页' onClick={props.onNext} />
    </div>
  </div>;
}
