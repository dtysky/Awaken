/**
 * @File   : Menu.tsx
 * @Author : dtysky (dtysky@outlook.com)
 * @Link   : dtysky.moe
 * @Date   : 2022/9/16 23:12:38
 */
import * as React from 'react';
import { Button, Modal, Form, FormItem, Text, FormGroup } from 'hana-ui';

import bk from '../../backend';
import { ISystemSettings } from '../../interfaces';
import { selectBook, selectFolder } from '../utils';
import css from '../styles/books.module.scss';
import {Icon, IconButton, Sheet} from '../ui';
import {IBook} from '../../interfaces/protocols';

interface IMenuProps {
  books: IBook[];
  syncStatus: React.ReactNode;
  bookshelfListState: [string[], React.Dispatch<React.SetStateAction<string[]>>];
  selectedBookshelfState: [string, React.Dispatch<React.SetStateAction<string>>];
  settings: ISystemSettings;
  onUpdateSettings(settings: ISystemSettings): void;
  onAddBooks(files: string[]): void;
  onSync(): void;
  onSyncAll(): void;
}

export function Menu(props: IMenuProps) {
  const [settings, setSettings] = React.useState<ISystemSettings>();
  const [showMore, setShowMore] = React.useState(false);
  const moreRef = React.useRef<HTMLDivElement>();
  const moreButton = React.useRef<HTMLButtonElement>();
  React.useEffect(() => {
    if (!showMore) return undefined;
    moreRef.current?.querySelector('button')?.focus();
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') {setShowMore(false); moreButton.current?.focus();} };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, [showMore]);
  const [showConfig, setShowConfig] = React.useState<boolean>(false);
  const [showConfirm, setShowConfirm] = React.useState<boolean>(false);
  const [confirmText, setConfirmText] = React.useState<string[]>([]);
  const [showAbout, setShowAbout] = React.useState<boolean>(false);
  const [showBookshelf, setShowBookshelf] = React.useState<boolean>(false);
  const [showAddBookshelf, setShowAddBookshelf] = React.useState<boolean>(false);
  const [newBookshelfName, setNewBookshelfName] = React.useState<string>('');
  const [bookshelfList, setBookshelfList] = props.bookshelfListState;
  const [selectedBookshelf, setSelectedBookshelf] = props.selectedBookshelfState;
  const forceUpdate: () => void = React.useState({})[1].bind(null, {})

  return (
    <>
      <header className={css.header}>
        <div className={css.appBar}>
          <img className={css.brand} src={require('../assets/logo.png')} alt='Awaken · 认知建构自由' />
          <div className={css.headerActions}>
            {props.syncStatus}
            <IconButton icon='refresh' label='同步书目' onClick={props.onSync} />
            <button type='button' ref={moreButton} className={css.moreButton} aria-label='更多选项'
              aria-expanded={showMore} aria-haspopup='menu' onClick={() => setShowMore(value => !value)}>
              <Icon name='more' className={css.verticalMore} />
            </button>
          </div>
          {showMore && <>
            <button className={css.menuBackdrop} tabIndex={-1} aria-label='关闭更多选项' onClick={() => setShowMore(false)} />
            <div ref={moreRef} role='menu' aria-label='更多选项' className={css.moreMenu} onKeyDown={event => {
              if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
              event.preventDefault();
              const buttons = Array.from(moreRef.current.querySelectorAll('button'));
              const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
              buttons[event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 :
                (index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length]?.focus();
            }}>
              <button role='menuitem' onClick={() => {setShowMore(false); props.onSyncAll();}}><Icon name='download' />同步全部</button>
              <button role='menuitem' onClick={() => {
                setShowMore(false);
                setSettings({...props.settings, webDav: {...props.settings.webDav}, read: {...props.settings.read}});
                setShowConfig(true);
              }}><Icon name='settings' />设置</button>
              <button role='menuitem' onClick={() => {setShowMore(false); setShowAbout(true);}}><Icon name='info' />关于</button>
            </div>
          </>}
        </div>
        <div className={css.shelfBar}>
          <button className={css.shelfSwitch} type='button' aria-label='切换书架' aria-haspopup='dialog'
            onClick={() => setShowBookshelf(true)}><strong>{selectedBookshelf || '默认书架'}</strong><Icon name='down' size={18} /></button>
          <span className={css.shelfCount}>{props.books.filter(book => !book.removed && (book.bookshelf?.value || null) === selectedBookshelf).length} 本</span>
          {bk.supportAddDeleteBook && <IconButton icon='plus' label='添加书籍' className={css.addBook}
            onClick={() => {selectBook().then(files => {if (files.length) props.onAddBooks(files);}).catch(error => bk.worker.showMessage(error.message || String(error), 'error'));}} />}
        </div>
      </header>

      <Modal
        title={'设置'}
        show={showConfig}
        closeOnClickBg={false}
        confirm={() => {
          const text: string[] = [];

          if (
            props.settings.webDav.url !== settings.webDav.url ||
            props.settings.webDav.user !== settings.webDav.user
          ) {
            text.push('WebDAV账号更新，重新同步远端书籍。');
          }

          if (props.settings.folder !== settings.folder) {
            text.push('本地路径更新，移动本地文件。');
          }

          if (!text.length) {
            props.onUpdateSettings(settings);
            setShowConfig(false);
          } else {
            setConfirmText(text);
            setShowConfirm(true);
          }
        }}
        cancel={() => setShowConfig(false)}
      >
        {
          settings && (
            <Form labelPosition='top'>
              {
                bk.supportChangeFolder && (
                  <FormGroup label="存储目录">
                    <FormItem status='normal'>
                      <Text value={settings.folder} disabled />
                    </FormItem>

                    <FormItem>
                      <Button
                        onClick={() => {
                          selectFolder(false).then(folder => {
                            if (folder) {
                              settings.folder = folder;
                              forceUpdate();
                            }
                          })
                        }}
                      >
                        选择
                      </Button>
                    </FormItem>
                  </FormGroup>
                )
              }

              <FormGroup label="WebDAV" elementStyle={{ flexFlow: 'column' }}>
                <FormItem label="地址（WebDAV 根目录或书库目录）" status='normal'>
                  <Text
                    defaultValue={settings.webDav.url}
                    auto
                    onChange={e => {
                      settings.webDav.url = (e.target as any).value;
                    }}
                  />
                </FormItem>

                <FormItem label="用户名" status='normal'>
                  <Text
                    defaultValue={settings.webDav.user}
                    auto
                    onChange={e => {
                      settings.webDav.user = (e.target as any).value;
                    }}
                  />
                </FormItem>

                <FormItem label="密码" status='normal'>
                  <Text
                    defaultValue={settings.webDav.password}
                    auto
                    onChange={e => {
                      settings.webDav.password = (e.target as any).value;
                    }}
                    mode='password'
                  />
                </FormItem>
              </FormGroup>
            </Form>
          )
        }
      </Modal>

      <Modal
        show={showConfirm}
        closeOnClickBg={false}
        title='请确认重要信息更新'
        confirm={() => {
          props.onUpdateSettings(settings);
          setShowConfig(false);
          setShowConfirm(false);
        }}
        cancel={() => setShowConfirm(false)}
        titleStyle={{ color: 'red' }}
        contentStyle={{ color: 'red' }}
      >
        {
          confirmText.map(t => (
            <p key={t}>{t}</p>
          ))
        }
      </Modal>

      <Modal
        show={showAbout}
        confirm={() => setShowAbout(false)}
        showClose={false}
      >
        <div className={css.about}>
          <img
            className={css.aboutLogo}
            src={require('../assets/logo.png')}
          />
          <div className={css.aboutSlogan}>
            <p>作为演员的时候，</p>
            <p>我们不可忘却愤怒。</p>
            <p>作为观众的时候，</p>
            <p>我们不可忘却叹息。</p>
          </div>
          <p className={css.aboutLinks}>
            <a href="https://github.com/dtysky/Awaken" target='_blank'>项目主页</a>
            <a href="https://github.com/dtysky/Awaken/blob/master/CHANGELOG.md" target='_blank'>检查更新</a>
          </p>

          <div className={css.aboutCopyright}>
            <p>Copyright © 2022</p>
            <p>戴天宇, Tianyu Dai (dtysky@outlook.com) 拥有所有权利</p>
            <p>本软件为自由软件，遵循协议</p>
            <a href="https://www.gnu.org/licenses/lgpl-3.0.html" target='_blank'>GNU Lesser General Public License (LGPL)</a>
          </div>
        </div>
      </Modal>
      {showBookshelf && <Sheet title='书架' onClose={() => setShowBookshelf(false)}>
        <div className={css.shelfChoices}>
          {[null, ...bookshelfList].map(shelf => <button type='button' key={shelf || ''}
            className={selectedBookshelf === shelf ? css.bookshelfButtonActive : ''}
            onClick={() => {setSelectedBookshelf(shelf); setShowBookshelf(false);}}>
            <span>{shelf || '默认书架'}</span>
            <small>{props.books.filter(book => !book.removed && (book.bookshelf?.value || null) === shelf).length} 本</small>
            {selectedBookshelf === shelf && <Icon name='check' size={18} />}
          </button>)}
          <button type='button' onClick={() => {setShowBookshelf(false); setShowAddBookshelf(true);}}><Icon name='plus' />新建书架</button>
        </div>
      </Sheet>}

      <Modal
        show={showAddBookshelf}
        confirm={() => {
          const name = newBookshelfName.trim();
          if (name.length) {
            if (bookshelfList.indexOf(name) >= 0 || name === '默认书架') {
              alert('书架已存在！');
              return;
            }
            setBookshelfList([...bookshelfList, name]);
            setNewBookshelfName('');
            setShowAddBookshelf(false);
          }
        }}
        cancel={() => {
          setShowAddBookshelf(false);
          setNewBookshelfName('');
        }}
      >
        <div>
          <h3>添加书架</h3>
          <hr />
          <p>请输入书架名称</p>
          <Text
            value={newBookshelfName}
            onChange={(e, _) => setNewBookshelfName((e.target as any).value)}
          />
        </div>
      </Modal>
    </>
  )
}
