/**
 * @File   : Viewer.tsx
 * @Author : dtysky (dtysky@outlook.com)
 * @Link   : dtysky.moe
 * @Date   : 2022/10/20 23:29:09
 */
import * as React from 'react';
import ePub from 'epubjs';

import {mergeCFI, IBookIndex} from './common';
import {Tools} from './Tools';
import {protectBookDocument, protectBookNavigation} from './contentSecurity';
import {IBookNote} from '../../interfaces/protocols';
import css from '../styles/reader.module.scss';

export enum EJumpAction {
  CFI,
  Page,
  Index,
  Next,
  Pre
}

export interface IViewerProps {
  content: ArrayBuffer;
  bookStyle: string;
  pages?: string;
  bookmarks: IBookNote[];
  notes: IBookNote[];
  onLoad(
    indexes: IBookIndex[], pages: string[],
    jump: (action: EJumpAction, cfiOrPageOrIndex?: string | number | IBookIndex) => void,
    syncNotes: (preNotes: IBookNote[], notes: IBookNote[]) => void
  ): void;
  onBookmarkInfo(info: IBookNote, withProgress: boolean): void;
  onChangeNotes(notes: IBookNote[]): void;
  onError(error: Error): void;
  onTap?(): void;
  onPageTap?(next: boolean): void;
  onSelection?(): void;
  onChapter?(href: string): void;
}

type TState = 'Init' | 'Loading' | 'Ready';

let rendition: ePub.Rendition;
let withProgress: boolean = false;
let idToHref: {[id: string]: string};
function convertEPUBIndex(toc: ePub.NavItem, res: IBookIndex[]) {
  const sub: IBookIndex[] = [];
  res.push({id: toc.id, label: toc.label, href: toc.href, children: sub});
  idToHref[toc.id] = toc.href;
  
  toc.subitems?.forEach(t => convertEPUBIndex(t, sub));
}

export function Viewer(props: IViewerProps) {
  const latestProps = React.useRef(props);
  latestProps.current = props;
  const bookRef = React.useRef<ePub.Book>();
  React.useEffect(() => () => { bookRef.current?.destroy(); }, []);
  const [state, setState] = React.useState<TState>('Init');
  const [content, setContent] = React.useState<ePub.Contents>();
  const [noteCFI, setNoteCFI] = React.useState<string>('');
  const noteOpen = React.useRef(false);
  const [style, setStyle] = React.useState<string>();

  function updateProgress(location) {
    latestProps.current.onChapter?.(location.start.href);
    const loc = rendition.book.locations.locationFromCfi(location.start.cfi) as unknown as number;
    latestProps.current.onBookmarkInfo({
      start: location.start.cfi,
      end: location.end.cfi,
      cfi: mergeCFI(location.start.cfi, location.end.cfi),
      page: loc, modified: Date.now()
    }, withProgress);
  }

  React.useEffect(() => {
    if (state === 'Init') {
      setState('Loading');
      const book = ePub(props.content);
      bookRef.current = book;
      book.spine.hooks.content.register(protectBookDocument);
      rendition = book.renderTo('epub-viewer', {
        width: '100%',
        height: '100%',
        stylesheet: props.bookStyle,
        // Book scripts are blocked by the CSP injected before serialization.
        // WebKit needs this sandbox flag for the reader's own DOM callbacks.
        allowScriptedContent: true,
        allowPopups: false
      } as any);
      rendition.hooks.content.register(protectBookNavigation);
      setStyle(props.bookStyle);

      book.loaded.navigation.then(nav => {
        const promise: Promise<string[]> = props.pages ?
          new Promise(resolve => resolve(book.locations.load(props.pages))) :
          book.locations.generate(600);

        return promise.then(pages => {
          idToHref = {};
          const indexes: IBookIndex[] = [];
          nav.toc.forEach(t => {
            convertEPUBIndex(t, indexes);
          });
          rendition.on('relocated', updateProgress);

          const jump = (action: EJumpAction, cfiOrPageOrIndex?: string | number | IBookIndex) => {
            withProgress = action !== EJumpAction.Page;

            if (action === EJumpAction.Pre) {
              rendition.prev();
              return;
            }

            if (action === EJumpAction.Next) {
              rendition.next();
              return;
            }

            if (action === EJumpAction.CFI) {
              // first, jump to chapter
              rendition.display(cfiOrPageOrIndex as string).then(() => {
                // then, jump to note
                rendition.display(cfiOrPageOrIndex as string);
              });
              return;
            }

            if (action === EJumpAction.Index) {
              rendition.display(idToHref[(cfiOrPageOrIndex as IBookIndex).id]);  
              return;
            }

            if (action === EJumpAction.Page) {
              rendition.display(rendition.book.locations.cfiFromLocation(cfiOrPageOrIndex as number));
              return;
            }
          };

          const syncNotes = (preNotes: IBookNote[], notes: IBookNote[]) => {
            if (!rendition.annotations) {
              return;
            }

            preNotes.forEach(note => rendition.annotations.remove(note.cfi, 'highlight'));
            notes.filter(note => !note.removed).forEach(note => rendition.annotations.add('highlight', note.cfi, undefined, undefined, 'awaken-highlight'));
          };

          syncNotes([], props.notes);

          return rendition.display(rendition.book.locations.cfiFromLocation(0)).then(() => {
            setState('Ready');
            return Promise.resolve(props.onLoad(indexes, pages, jump, syncNotes));
          });
        });
      }).catch(props.onError);

      const selecting = new WeakSet<ePub.Contents>();
      const gestures = new WeakMap<ePub.Contents, {x: number; y: number; time: number; moved: boolean}>();
      let selectedAt = 0;
      const selectNote = (cfiRange: string, selectedContent: ePub.Contents) => {
        if (!selectedContent || selecting.has(selectedContent)) { return; }
        selectedAt = Date.now();
        noteOpen.current = true;
        latestProps.current.onSelection?.();
        setContent(selectedContent);
        setNoteCFI(cfiRange);
      };
      const beginSelection = (event: any, selectedContent: ePub.Contents) => {
        selecting.add(selectedContent);
        const point = event.touches?.[0] || event;
        gestures.set(selectedContent, {x: point.clientX, y: point.clientY, time: Date.now(), moved: false});
      };
      const endSelection = (_event: Event, selectedContent: ePub.Contents) => {
        selecting.delete(selectedContent);
        const selection = selectedContent.window.getSelection();
        if (selection?.rangeCount && !selection.isCollapsed) {
          selectNote(selectedContent.cfiFromRange(selection.getRangeAt(0)), selectedContent);
        }
      };

      // epub.js forwards each chapter's selection with its own Contents. Its
      // debounced selected event also handles WebKit selectionchange arriving
      // after mouseup, and selections made with the keyboard.
      rendition.on('selected', selectNote);
      rendition.on('mousedown', beginSelection);
      rendition.on('touchstart', beginSelection);
      rendition.on('mouseup', endSelection);
      rendition.on('touchend', endSelection);
      const moved = (event: any, selectedContent: ePub.Contents) => {
        const start = gestures.get(selectedContent), point = event.touches?.[0] || event;
        if (start && Math.hypot(point.clientX - start.x, point.clientY - start.y) > 10) start.moved = true;
      };
      rendition.on('mousemove', moved);
      rendition.on('touchmove', moved);
      rendition.on('keydown', (event: KeyboardEvent, selectedContent: ePub.Contents) => {
        if (!latestProps.current.onPageTap || !['ArrowLeft', 'ArrowRight'].includes(event.key) ||
          event.shiftKey || event.ctrlKey || event.metaKey || event.altKey || noteOpen.current ||
          selectedContent.window.getSelection()?.isCollapsed === false ||
          (event.target as HTMLElement)?.closest?.('input, textarea, select, [contenteditable=true]')) return;
        event.preventDefault();
        latestProps.current.onPageTap(event.key === 'ArrowRight');
      });
      rendition.on('click', (event: MouseEvent, selectedContent: ePub.Contents) => {
        if (!latestProps.current.onTap || !selectedContent) return;
        const start = gestures.get(selectedContent);
        const selection = selectedContent.window.getSelection();
        if (noteOpen.current || Date.now() - selectedAt < 400 || (selection && !selection.isCollapsed) ||
          start && (start.moved || Date.now() - start.time > 450) ||
          (event.target as HTMLElement)?.closest?.('a, button, input, textarea, select')) return;
        // Let the mark-click listener run first; clicking a saved highlight must
        // open its tools without also toggling the reader chrome or turning.
        setTimeout(() => {
          if (noteOpen.current || Date.now() - selectedAt < 400) return;
          const viewer = document.getElementById('epub-viewer').getBoundingClientRect();
          const frame = (selectedContent.window.frameElement as HTMLElement).getBoundingClientRect();
          const ratio = (event.clientX + frame.left - viewer.left) / viewer.width;
          if (ratio < .22 || ratio > .78) latestProps.current.onPageTap?.(ratio > .78);
          else latestProps.current.onTap?.();
        }, 0);
      });
      rendition.on('markClicked', (cfi: string, _data: any, selectedContent: ePub.Contents) => selectNote(cfi, selectedContent));

      rendition.on('rendered', (_section, view) => {
        const c = view.contents;
        if (process.env.isProd) {
          c.document.body.oncontextmenu = () => false
        }
      });
    } else if (state === 'Ready') {
      if (style !== props.bookStyle) {
        rendition.themes.register('awaken-style', props.bookStyle);
        rendition.themes.select('awaken-style');
        setStyle(props.bookStyle);
      }
    }
  });

  return (
    <>
      <div id='epub-viewer' className={css.viewer} />
      <Tools
        notes={props.notes}
        rendition={rendition}
        content={content}
        cfi={noteCFI}
        onChangeNotes={props.onChangeNotes}
        onClose={() => {noteOpen.current = false; setNoteCFI('');}}
        onError={props.onError}
      />
    </>
  )
}

