import * as React from 'react';
import webdav from './webdav';
import css from './styles/app.module.scss';
import {Icon, Sheet} from './ui';

export default function SyncStatus(props: {onRetry(): void; configured: boolean}) {
  const [state, setState] = React.useState(webdav.syncState);
  const [details, setDetails] = React.useState(false);
  React.useEffect(() => webdav.subscribe(setState), []);
  const labels = {
    local: '已保存到本机', pending: '已保存到本机 · 待同步',
    syncing: '正在同步…', synced: '已同步', error: '同步失败 · 本机数据已保留'
  };
  const short = {local: '本机', pending: '待同步', syncing: '同步中', synced: '已同步', error: '同步失败'};
  return <>
    <button type='button' className={`${css.syncStatus} ${state.phase === 'error' ? css.syncError : ''}`}
      aria-label={`同步状态：${labels[state.phase]}`} onClick={() => setDetails(true)}>
      <Icon name={state.phase === 'error' ? 'alert' : 'cloud'} size={21} />
      <span role='status' aria-live='polite'>{short[state.phase]}</span>
    </button>
    {details && <Sheet title='同步状态' onClose={() => setDetails(false)}>
      <strong className={state.phase === 'error' ? css.syncError : ''}>{labels[state.phase]}</strong>
      <p className={css.syncDetail}>
        {state.bookCount !== undefined && `书库：${state.bookCount} 本 · `}
        {state.allBooksPending && '全部书籍待同步 · '}
        {state.lastSync ? `上次成功：${new Date(state.lastSync).toLocaleString('zh-CN')}` : '尚未完成同步'}
        {!props.configured && ' · 可在设定中连接 WebDAV'}
      </p>
      {state.error && <p className={css.syncError}>{state.error}</p>}
    {props.configured && (state.phase === 'pending' || state.phase === 'error') &&
      <button type='button' className={css.syncRetry} onClick={() => {setDetails(false); props.onRetry();}}>{state.phase === 'error' ? '重试同步' : '立即同步'}</button>}
    </Sheet>}
  </>;
}
