import * as React from 'react';
import {IconButton, Sheet} from '../ui';
import {IBookNote} from '../../interfaces/protocols';
import {changeNote, ENoteAction} from './common';
import css from '../styles/reader.module.scss';
interface INotesProps {
  bookmarks: IBookNote[]; notes: IBookNote[]; pagesLen: number;
  onJump(note: IBookNote): void; onChangeNotes(notes: IBookNote[]): void;
}
export function Notes(props: INotesProps) {
  const [tab, setTab] = React.useState<'notes' | 'bookmarks'>('notes');
  const [editing, setEditing] = React.useState<IBookNote>();
  const [annotation, setAnnotation] = React.useState('');
  const [error, setError] = React.useState('');
  const visible = props[tab].filter(note => !note.removed);
  return <>
    <div className={css.noteTabs} role='tablist' aria-label='笔记分类'>
      <button role='tab' aria-selected={tab === 'notes'} onClick={() => setTab('notes')}>笔记 {props.notes.filter(n => !n.removed).length}</button>
      <button role='tab' aria-selected={tab === 'bookmarks'} onClick={() => setTab('bookmarks')}>书签 {props.bookmarks.filter(n => !n.removed).length}</button>
    </div>
    {error && <p role='alert' className={css.syncFailed}>{error}</p>}
    {!visible.length && <p className={css.emptyNotes}>{tab === 'notes' ? '选中文字即可标记，也可以写下笔记。' : '点击阅读页右上角的书签，记录当前位置。'}</p>}
    {visible.map(note => <article key={note.cfi} className={css.notesItem}>
      <div className={css.noteMeta}><button type='button' onClick={() => props.onJump(note)}>{tab === 'notes' ? '笔记' : '书签'} · {Math.round(note.page / Math.max(1, props.pagesLen - 1) * 100)}%</button>
        {tab === 'notes' && <>
          <IconButton icon='copy' label='复制笔记' onClick={() => navigator.clipboard.writeText(note.text + '\n\n' + (note.annotation || '')).catch(e => setError(e.message || '复制失败'))} />
          <IconButton icon='note' label='编辑笔记' onClick={() => {setEditing(note); setAnnotation(note.annotation || '');}} />
        </>}
      </div>
      {note.text && <button type='button' className={css.notesText} onClick={() => props.onJump(note)}>{note.text}</button>}
      {note.annotation && <p className={css.notesAnnotation}>{note.annotation}</p>}
    </article>)}
    {editing && <Sheet title='编辑笔记' onClose={() => setEditing(undefined)}>
      <blockquote className={css.noteQuote}>{editing.text}</blockquote>
      <textarea className={css.noteInput} aria-label='笔记内容' value={annotation} onChange={e => setAnnotation(e.target.value)} />
      <div className={css.noteSave}><button type='button' onClick={() => {
        const index = props.notes.findIndex(note => note.cfi === editing.cfi);
        if (index >= 0) {const next = [...props.notes]; changeNote(next, {...next[index], annotation}, {exist: true, index}, ENoteAction.Update); props.onChangeNotes(next);}
        setEditing(undefined);
      }}>保存</button></div>
    </Sheet>}
  </>;
}
