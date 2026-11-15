import * as React from 'react';
import {Icon, IconButton, Sheet} from '../ui';
import webdav from '../webdav';
import {INoteMarkStatus} from './common';
import {defaultThemes, IReadSettings} from '../../interfaces';
import css from '../styles/reader.module.scss';

interface IMenuProps {
  readSettings: IReadSettings;
  bookmarkStatus?: INoteMarkStatus;
  visible?: boolean;
  title?: string;
  progress?: React.ReactNode;
  onReturn(): void;
  onUpdateSettings(settings: IReadSettings): void;
  onSync(): void;
  onIndexes(): void;
  onNotes(): void;
  onBookmark(): void;
}

export function Menu(props: IMenuProps) {
  const [draft, setDraft] = React.useState<IReadSettings>();
  const [moreThemes, setMoreThemes] = React.useState(false);
  const [syncState, setSyncState] = React.useState(webdav.syncState);
  React.useEffect(() => webdav.subscribe(setSyncState), []);
  const change = (patch: Partial<IReadSettings>) => setDraft(value => ({...value, ...patch}));
  const chooseTheme = (theme: number) => change({theme, ...defaultThemes[theme]});
  const themeLabel = (index: number) => ({0: '护眼', 3: '夜间', 4: '白纸'}[index] || defaultThemes[index].name);
  return <>
    {props.visible && <>
      <header className={css.readerTop}>
        <IconButton icon='back' label='返回书库' onClick={props.onReturn} />
        <span title={props.title}>{props.title}</span>
        <IconButton icon='bookmark' label={props.bookmarkStatus?.exist ? '取消书签' : '添加书签'}
          aria-pressed={!!props.bookmarkStatus?.exist} disabled={!props.bookmarkStatus}
          className={props.bookmarkStatus?.exist ? css.bookmarked : ''} onClick={props.onBookmark} />
      </header>
      <div className={css.readerControls}>
        {props.progress}
        <nav className={css.readerToolbar} aria-label='阅读工具'>
          <button type='button' onClick={props.onIndexes}><Icon name='list' /><span>目录</span></button>
          <button type='button' onClick={props.onNotes}><Icon name='note' /><span>笔记</span></button>
          <button type='button' onClick={() => {setDraft({...props.readSettings}); setMoreThemes(false);}}><Icon name='type' /><span>排版</span></button>
          <button type='button' onClick={props.onSync} disabled={syncState.phase === 'syncing'}
            className={syncState.phase === 'error' ? css.syncFailed : css.syncTool}
            title={syncState.error || (syncState.phase === 'pending' ? '本机修改待同步' : '同步当前书籍的笔记与进度')}>
            <Icon name={syncState.phase === 'error' ? 'alert' : 'cloud'} />
            <span>{syncState.phase === 'syncing' ? '同步中' : syncState.phase === 'error' ? '重试同步' : '同步'}</span>
            {syncState.phase === 'pending' && <i aria-label='待同步' />}
          </button>
        </nav>
      </div>
    </>}
    {draft && <Sheet title='阅读排版' onClose={() => setDraft(undefined)}
      actions={<button type='button' className={css.textAction} onClick={() => {props.onUpdateSettings(draft); setDraft(undefined);}}>完成</button>}>
      <div className={css.typePreview} style={{background: draft.background, color: draft.color,
        fontSize: `${draft.fontSize * 16}px`, lineHeight: `${(draft.fontSize + draft.lineSpace) * 16}px`, letterSpacing: `${draft.letterSpace * 16}px`}}>读到喜欢的句子，就停一会儿。</div>
      <div className={css.settingRow}><span>字号</span><div className={css.fontSize}>
        <button type='button' aria-label='减小字号' disabled={draft.fontSize <= .75} onClick={() => change({fontSize: Math.max(.75, draft.fontSize - 1 / 16)})}>A−</button>
        <output>{Math.round(draft.fontSize * 16)}</output>
        <button type='button' aria-label='增大字号' disabled={draft.fontSize >= 2.5} onClick={() => change({fontSize: Math.min(2.5, draft.fontSize + 1 / 16)})}>A+</button>
      </div></div>
      <label className={css.settingRow}><span>行距</span><input aria-label='行距' type='range' min='0' max='2' step='.05' value={draft.lineSpace} onChange={e => change({lineSpace: Number(e.target.value)})} /></label>
      <label className={css.settingRow}><span>字距</span><input aria-label='字距' type='range' min='0' max='1' step='.025' value={draft.letterSpace || 0} onChange={e => change({letterSpace: Number(e.target.value)})} /></label>
      <div className={css.themeOptions} aria-label='阅读主题'>
        {(moreThemes ? defaultThemes.map((_, index) => index) : Array.from(new Set([4, 0, 3, ...([4, 0, 3].includes(draft.theme) ? [] : [draft.theme])]))).map(index =>
          <button type='button' key={index} aria-pressed={draft.theme === index} onClick={() => chooseTheme(index)}>
            <span style={{background: defaultThemes[index].background, color: defaultThemes[index].color}}>{draft.theme === index && <Icon name='check' size={18} />}</span>
            {themeLabel(index)}
          </button>)}
      </div>
      <button type='button' className={css.moreThemes} onClick={() => setMoreThemes(value => !value)}>{moreThemes ? '收起主题' : '更多主题'}</button>
    </Sheet>}
  </>;
}
