import * as React from 'react';
import {Icon} from '../ui';
import {IBookIndex} from './common';
import css from '../styles/reader.module.scss';
interface IIndexesProps {indexes: IBookIndex[]; current?: IBookIndex; onSelect(index: IBookIndex): void;}
export function Indexes(props: IIndexesProps) {
  if (!props.indexes?.length) return <p className={css.emptyNotes}>本书没有目录</p>;
  return <ol className={css.chapterList}>{props.indexes.map(index => <li key={index.id}>
    <button type='button' aria-current={props.current?.id === index.id ? 'location' : undefined} onClick={() => props.onSelect(index)}>
      <span>{index.label}</span>{props.current?.id === index.id && <Icon name='check' size={17} />}
    </button>
    {!!index.children?.length && <Indexes indexes={index.children} current={props.current} onSelect={props.onSelect} />}
  </li>)}</ol>;
}
