/**
 * @File   : index.ts
 * @Author : dtysky (dtysky@outlook.com)
 * @Link   : dtysky.moe
 * @Date   : 2022/11/20 23:11:56
 */
import {proxy} from 'ajax-hook';

import {IWorker, TBaseDir, TToastType} from '../../interfaces/IWorker';
import {defaultThemes, ISystemSettings} from '../../interfaces';
import {atob} from './utils';
import {DAV_PREFIX, webdavStatusText} from '../common';
import {IBook} from '../../interfaces/protocols';

const jsb = window['Awaken'];
export const platform = jsb?.getPlatform() as 'ANDROID' | 'IOS';
const API_PREFIX = platform === 'ANDROID' ? 'http://awaken.api' : 'awaken://awaken.api';

interface IResponse {
  buffer: ArrayBuffer;
  text: string;
  json: any;
  void: void;
}

async function callAPI<T extends keyof IResponse>(
  type: T,
  method: string,
  params: {[key: string]: string},
  data?: ArrayBuffer | string
): Promise<IResponse[T]> {  
  if (data && platform === 'ANDROID') {
    if (typeof data !== 'string') {
      data = atob(data as ArrayBuffer);
    }

    return jsb[method](params.filePath, params.base, data);
  }

  const p = Object.keys(params).map(key => `${key}=${encodeURIComponent(params[key] ?? '')}`).join('&');
  const url = `${API_PREFIX}/${method}?${p}`;

  const res = await fetch(url, {
    method: data ? 'POST' : 'GET',
    cache: 'no-cache',
    body: data
  });

  const errorMessage = res.headers.get('X-Error-Message');
  if (errorMessage) {
    throw new Error(`${errorMessage}: ${method}(${JSON.stringify(params)}`);
  }

  if (type === 'json') {
    return res.json();
  }

  if (type === 'buffer') {
    return res.arrayBuffer() as any;
  }

  if (type === 'text') {
    return res.text() as any;
  }

  return undefined;
}

export const worker: IWorker = {
  loadSettings: async () => {
    let settings: ISystemSettings;

    if (await worker.fs.exists('settings.json', 'Settings')) {
      const txt = await worker.fs.readFile('settings.json', 'utf8', 'Settings') as string;
      settings = JSON.parse(txt);
    } else {
      settings = {
        folder: 'unnecessary',
        webDav: {
          url: '',
          user: '',
          password: ''
        },
        // webDav: {
        //   url: 'http://192.168.2.208:8889/dav',
        //   user: 'dtysky',
        //   password: '114514'
        // },
        read: Object.assign({
          theme: 0,
          font: '',
          fontSize: 1,
          letterSpace: 0,
          lineSpace: 0.2
        }, defaultThemes[0])
      };

      await worker.fs.writeFile('settings.json', JSON.stringify(settings), 'Settings');
    }

    return settings;
  },
  async saveSettings(settings: ISystemSettings) {
    await worker.fs.writeFile('settings.json', JSON.stringify(settings), 'Settings');
  },
  async selectFolder() {
    // unnecessary in native
    return '';
  },
  async selectBook() {
    return new Promise(resolve => {
      window['Awaken_SelectFilesHandler'] = (files: string[]) => {
        resolve(files);
      }

      // mimeTypes: t1|t2...
      jsb.selectFiles('选择书籍', 'application/epub+zip');
    });
  },
  async selectNote() {
    return new Promise(resolve => {
      window['Awaken_SelectFilesHandler'] = (files: string[]) => {
        resolve(files);
      }

      jsb.selectFiles('选择Kindle导出的笔记', 'text/html');
    });
  },
  async setBackground(r: number, g: number, b: number) {
    jsb.setBackground(r, g, b);
  },
  async showMessage(message: string, type: TToastType, title: string = '') {
    jsb.showMessage(message, type, title);
  },
  onAppHide(callback: () => void) {
    window['Awaken_AppHideCB'] = callback;
  },
  getCoverUrl(book: IBook): string {
    return `${API_PREFIX}/readBinaryFile?filePath=${book.hash}/cover.png&base=Books`;
  },
  fs: {
    async readFile(filePath: string, encoding: 'utf8' | 'binary', base: TBaseDir) {
      const isBin = encoding !== 'utf8';

      return callAPI(
        isBin ? 'buffer': 'text',
        isBin ? 'readBinaryFile' : 'readTextFile',
        {filePath, base}
      );
    },
    async writeFile(filePath: string, content: string | ArrayBuffer, base: TBaseDir) {
      const isBin = typeof content !== 'string';

      return callAPI(
        'void',
        isBin ? 'writeBinaryFile' : 'writeTextFile',
        {filePath, base},
        content
      );
    },
    async removeFile(filePath: string, base: TBaseDir) {
      return callAPI('void', 'removeFile', {filePath, base});
    },
    async createDir(dirPath: string, base: TBaseDir) {
      return callAPI('void', 'createDir', {dirPath, base});
    },
    async removeDir(dirPath: string, base: TBaseDir) {
      return callAPI('void', 'removeDir', {dirPath, base});
    },
    async readDir(dirPath: string, base: TBaseDir) {
      return callAPI('json', 'readDir', {dirPath, base});
    },
    async exists(filePath: string, base: TBaseDir) {
      return callAPI('json', 'exists', {filePath, base});
    }
  },
  logger: {} as any
}

if (!!jsb) {
  proxy({
    onRequest: (config, handler) => {
      if (!config.url.startsWith(DAV_PREFIX)) {
        return handler.next(config);
      }

      const url = config.url.replace(DAV_PREFIX, '');
      const binary = config.method.toUpperCase() === 'GET' && config.xhr.responseType === 'arraybuffer';
      const timeout = binary || config.method.toUpperCase() === 'PUT' ? 120000 : 30000;
      const controller = typeof AbortController === 'undefined' ? undefined : new AbortController();
      let timedOut = false;
      let timer: ReturnType<typeof setTimeout>;
      // This bridge bypasses the original XHR, including its timeout. Cover the
      // entire response body and reject even if the native fetch ignores abort.
      const deadline = new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => {
          timedOut = true;
          controller?.abort();
          reject(new Error('WebDAV request timed out'));
        }, timeout);
      });
      const request = Promise.resolve().then(async () => {
        if (config.body && platform === 'ANDROID') {
          const isBase64 = typeof config.body !== 'string';
          const data: string = isBase64 ? atob(config.body as ArrayBuffer) : config.body;
          jsb.setWebdavRequestBody(url, config.method, data, isBase64);
        }
        const res = await fetch(`${API_PREFIX}/webdav?url=${encodeURIComponent(url)}`, {
          method: config.method,
          body: config.body,
          headers: config.headers,
          signal: controller?.signal
        });
        const errorMessage = res.headers.get('X-Error-Message');
        if (errorMessage && res.ok) {
          throw new Error(`${errorMessage}: webdav(${url})`);
        }

        const data = await (binary ? res.arrayBuffer() : res.text());
        return {
          config: config,
          status: res.status,
          statusText: webdavStatusText(res.status, data, res.statusText),
          headers: Object.fromEntries(res.headers.entries()),
          response: data
        };
      });
      Promise.race([request, deadline]).then(response => handler.resolve(response)).catch(() => {
        handler.reject({config, type: timedOut ? 'timeout' : 'error'});
      }).finally(() => clearTimeout(timer));
    }
  });
}
