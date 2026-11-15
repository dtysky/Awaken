/**
 * @File   : Books.tsx
 * @Author : dtysky (dtysky@outlook.com)
 * @Link   : dtysky.moe
 * @Date   : 2022/9/16 23:12:26
 */
import * as React from 'react';
import ColorHash from 'color-hash'
import { Modal } from 'hana-ui';
import {Icon, IconButton, Sheet} from '../ui';

import bk from '../../backend';
import { IBook } from '../../interfaces/protocols';
import { Menu } from './Menu';
import ShelfPicker from './ShelfPicker';
import { ISystemSettings } from '../../interfaces';

import css from '../styles/books.module.scss';


export interface IBooksProps {
  syncStatus?: React.ReactNode;
  bookshelfList: [string[], React.Dispatch<React.SetStateAction<string[]>>];
  settings: ISystemSettings;
  books: [IBook[], React.Dispatch<React.SetStateAction<IBook[]>>];
  downloaded: {[hash: string]: boolean};
  onDownload(book: IBook): Promise<void>;
  onMoveBook(book: IBook, shelf: string | null): Promise<void>;
  onSelect(index: number): void;
  onUpdateSettings(config: ISystemSettings): void;
  onAddBooks(files: string[]): void;
  onRemoveBook(book: IBook): void;
  onImportBookNotes(book: IBook): void;
  onSync(): void;
  onSyncAll(): void;
}

export default function Books(props: IBooksProps) {
  const [showDelete, setShowDelete] = React.useState<boolean>(false);
  const [bookDelete, setBookDelete] = React.useState<IBook>();
  const [bookAddToBookshelf, setBookAddToBookshelf] = React.useState<IBook>();
  const [movedTo, setMovedTo] = React.useState<{shelf: string | null}>();
  const [selectedBookshelf, setSelectedBookshelf] = React.useState<string>(null);
  const [bookshelfList, setBookshelfList] = props.bookshelfList;
  const [books, setBooks] = props.books;

  return (
    <div className={css.books}>
      <Menu
        books={books}
        syncStatus={props.syncStatus}
        bookshelfListState={[bookshelfList, setBookshelfList]}
        selectedBookshelfState={[selectedBookshelf, shelf => {setSelectedBookshelf(shelf); setMovedTo(undefined);}]}
        settings={props.settings}
        onUpdateSettings={props.onUpdateSettings}
        onAddBooks={props.onAddBooks}
        onSync={props.onSync}
        onSyncAll={props.onSyncAll}
      />
      {movedTo && <div className={css.shelfFeedback} role='status'>
        <span>已移入“{movedTo.shelf || '默认书架'}”</span>
        <button type='button' onClick={() => {setSelectedBookshelf(movedTo.shelf); setMovedTo(undefined);}}>查看书架</button>
        <IconButton icon='close' label='关闭移动提示' onClick={() => setMovedTo(undefined)} />
      </div>}
      <div className={css.list}>
        {books.map((book, index) => !book.removed && (book.bookshelf?.value == selectedBookshelf) && (
          <Book
            key={book.hash}
            book={book}
            downloaded={!!props.downloaded[book.hash]}
            onDownload={() => props.onDownload(book)}
            onSelect={() => {
              props.onSelect(index)
            }}
            onDelete={() => {
              setBookDelete(book);
              setShowDelete(true);
            }}
            onImportNotes={() => {
              props.onImportBookNotes(book)
            }}
            onAddToBookshelf={() => {
              setBookAddToBookshelf(book);
            }}
          />
        ))}
      </div>

      <Modal
        show={showDelete}
        title='确认删除书籍？'
        titleStyle={{ color: 'red' }}
        contentStyle={{ color: 'red' }}
        confirm={() => {
          setShowDelete(false);
          props.onRemoveBook(bookDelete);
        }}
        cancel={() => setShowDelete(false)}
      >
        <p>书籍《{bookDelete?.name}》将会被删除。</p>
        <p>包括服务端副本，并会同步给所有终端。</p>
        <p>但笔记将会保留，再次添加相同书籍可恢复。</p>
      </Modal>

      {bookAddToBookshelf && <ShelfPicker book={bookAddToBookshelf} books={books} shelves={bookshelfList}
        onClose={() => setBookAddToBookshelf(undefined)}
        onMove={async shelf => {
          await props.onMoveBook(bookAddToBookshelf, shelf);
          if (shelf) { setBookshelfList(previous => Array.from(new Set([...previous, shelf]))); }
          setMovedTo({shelf});
        }} />}
    </div>
  );
}

interface IBookProps {
  book: IBook;
  downloaded: boolean;
  onDownload(): Promise<void>;
  onSelect(): void;
  onDelete(): void;
  onImportNotes(): void;
  onAddToBookshelf(): void;
}

const colorHash = new ColorHash();
function Book(props: IBookProps) {
  const [downloading, setDownloading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [showActions, setShowActions] = React.useState(false);
  const pending = React.useRef(false);
  const {book} = props;
  return <article className={css.book}>
    <div className={css.cover}>
      <button type='button' className={css.bookBg} aria-label={`阅读《${book.name}》`} onClick={props.onSelect}
        style={book.cover ? {backgroundImage: `url(${book.cover})`} : {backgroundColor: colorHash.hex(book.hash)}}>
        {!book.cover && <span className={css.bookInfo}><span className={css.bookName}>{book.name}</span><span className={css.bookAuthor}>{book.author}</span></span>}
      </button>
      {props.downloaded ? <span className={css.downloaded} role='img' aria-label='已下载 · 离线可读' title='已下载 · 离线可读'><Icon name='check' size={15} /></span> :
        <button type='button' className={`${css.downloadButton} ${error ? css.downloadFailed : ''}`}
          disabled={downloading} aria-label={downloading ? `正在下载《${book.name}》` : error ? `重试下载《${book.name}》` : `下载《${book.name}》到本机`}
          title={error || '下载到本机'} onClick={async () => {
            if (pending.current) return;
            pending.current = true; setDownloading(true); setError('');
            try { await props.onDownload(); }
            catch (error) {setError(error.message || String(error));}
            finally {pending.current = false; setDownloading(false);}
          }}><span className={downloading ? css.downloadSpinner : ''}><Icon name={error ? 'alert' : 'download'} size={18} /></span></button>}
    </div>
    <div className={css.bookCaption}>
      <span title={book.name}>{book.name}</span>
      <IconButton icon='more' label={`《${book.name}》的更多操作`} aria-haspopup='dialog' onClick={() => setShowActions(true)} />
    </div>
    {error && <p className={css.downloadError} role='alert'>{error}</p>}
    {showActions && <Sheet title={book.name} onClose={() => setShowActions(false)}>
      <div className={css.bookMenu}>
        <button type='button' aria-label={`将《${book.name}》移入书架`} onClick={() => {setShowActions(false); props.onAddToBookshelf();}}><Icon name='shelf' />移入书架</button>
        <button type='button' onClick={() => {setShowActions(false); props.onImportNotes();}}><Icon name='note' />导入笔记</button>
        {bk.supportAddDeleteBook && <button type='button' className={css.danger} onClick={() => {setShowActions(false); props.onDelete();}}><Icon name='trash' />删除书籍</button>}
      </div>
    </Sheet>}
  </article>;
}
