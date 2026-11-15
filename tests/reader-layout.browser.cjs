// Full production UI with an isolated local book / native filesystem fixture.
// Exercises tap routing, stable pagination, modal controls, themes and notes.
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const os = require('node:os');
const assert = require('node:assert/strict');
const JSZip = require('jszip');
const playwright = require(process.env.AWAKEN_PLAYWRIGHT_MODULE || 'playwright-core');
(async () => {
  const zip = new JSZip();
  zip.file('mimetype', 'application/epub+zip');
  zip.file('META-INF/container.xml', '<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container" version="1.0"><rootfiles><rootfile full-path="book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>');
  zip.file('book.opf', '<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">reader-layout</dc:identifier><dc:title>故乡</dc:title><dc:creator>鲁迅</dc:creator><dc:language>zh</dc:language></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="a" href="a.xhtml" media-type="application/xhtml+xml"/><item id="b" href="b.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="a"/><itemref idref="b"/></spine></package>');
  zip.file('nav.xhtml', '<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>目录</title></head><body><nav epub:type="toc"><ol><li><a href="a.xhtml">故乡</a></li><li><a href="b.xhtml">第二章</a></li></ol></nav></body></html>');
  for (const chapter of ['a', 'b']) zip.file(chapter + '.xhtml', `<html xmlns="http://www.w3.org/1999/xhtml"><head><title>${chapter}</title><style>body{font-family:serif;}h1{font-size:1.5em;margin:.5em 0;}p{margin:1em 0;text-indent:2em;}</style></head><body><h1>${chapter === 'a' ? '故乡' : '第二章'}</h1><p id="target">我冒了严寒，回到相隔二千余里，别了二十余年的故乡去。</p>${'<p>时候既然是深冬；渐近故乡时，天气又阴晦了，冷风吹进船舱中，呜呜的响。我的心禁不住悲凉起来了。</p>'.repeat(45)}</body></html>`);
  const epub = [...await zip.generateAsync({type: 'uint8array'})];
  const hash = 'a'.repeat(32);
  const root = path.resolve(__dirname, '../dist');
  const server = http.createServer(async (req, res) => {
    try {
      const file = req.url === '/' ? 'index.html' : req.url.slice(1);
      if (file.includes('..')) throw new Error('path');
      res.setHeader('Content-Type', file.endsWith('.js') ? 'application/javascript' : file.endsWith('.css') ? 'text/css' : file.endsWith('.png') ? 'image/png' : 'text/html');
      res.end(await fs.readFile(path.join(root, file)));
    } catch {res.writeHead(404); res.end();}
  });
  let browser, deadline;
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    browser = process.env.AWAKEN_CHROMIUM_PATH ? await playwright.chromium.launch({headless: true, executablePath: process.env.AWAKEN_CHROMIUM_PATH}) : await playwright.webkit.launch({headless: true});
    deadline = setTimeout(() => {console.error('Reader UI test exceeded 90s'); browser.close();}, 90000);
    for (const width of [390, 900]) {
      const page = await browser.newPage({viewport: {width, height: 844}}); page.setDefaultTimeout(8000);
      const errors = [];page.on('pageerror', e => errors.push(e.message));
      await page.addInitScript(({epub, hash}) => {
        const books = Array.from({length: 12}, (_, i) => ({hash: i ? i.toString(16).padStart(32, '0') : hash, type: 'EPUB', name: i ? ['沙之书', '基督山伯爵', '局外人', '唐璜', '少年维特的烦恼', '安徒生童话', '城堡', '尤比克', '漫长的书名在窄屏上应该省略', '呐喊', '读书笔记'][i - 1] : '故乡', author: '测试作者', ts: 1}));
        const settings = {folder: '/library', webDav: {url: '', user: '', password: ''}, read: {theme: 0, name: '岁月', font: '', fontSize: 1.1875, letterSpace: 0, lineSpace: .75, color: '#30342d', background: '#faf6ea', highlight: '#99bb90'}};
        const initial = {settings: JSON.stringify(settings), '/library/books.json': JSON.stringify(books)};
        for (const b of books) {
          initial['/library/' + b.hash] = null;
          if (b.hash === hash || parseInt(b.hash, 16) % 2 === 0) initial[`/library/${b.hash}/${b.name}.epub`] = epub;
          initial[`/library/${b.hash}/config.json`] = JSON.stringify({ts: 1, progress: 0, lastProgress: 0, notes: [], bookmarks: []});
        }
        window.fixtureFiles = JSON.parse(localStorage.getItem('reader-fixture') || 'null') || initial;
        window.fixtureConfig = () => JSON.parse(window.fixtureFiles[`/library/${hash}/config.json`]);
        window.__TAURI_IPC__ = request => {
          const m = request.message, files = window.fixtureFiles, key = m.path === 'settings.json' ? 'settings' : m.path;
          let value;
          if (request.__tauriModule === 'Dialog') {window.fixtureMessage = m.message; window['_' + request.callback](); return;}
          if (request.__tauriModule !== 'Fs') {window['_' + request.error]('Unexpected module'); return;}
          if (m.cmd === 'exists') value = Object.hasOwn(files, key);
          else if (m.cmd === 'readTextFile') value = files[key];
          else if (m.cmd === 'writeFile') files[key] = key.includes('.epub') ? m.contents : new TextDecoder().decode(new Uint8Array(m.contents));
          else if (m.cmd === 'renameFile') {files[m.newPath] = files[m.oldPath]; delete files[m.oldPath]; localStorage.setItem('reader-fixture', JSON.stringify(files));}
          else {window['_' + request.error]('Unexpected file command ' + m.cmd); return;}
          window['_' + request.callback](value);
        };
        const fetch = window.fetch;
        window.fetch = (input, options) => {
          if (String(input).startsWith('asset:')) {
            const key = decodeURIComponent(String(input).slice('asset://'.length));
            const value = window.fixtureFiles[key];
            return Promise.resolve(new Response(Array.isArray(value) ? new Uint8Array(value) : value, {status: value === undefined ? 404 : 200}));
          }
          return fetch(input, options);
        };
      }, {epub, hash});
      await page.goto(`http://127.0.0.1:${server.address().port}`);
      await page.getByRole('button', {name: '阅读《故乡》', exact: true}).waitFor();
      assert.equal(await page.getByAltText('Awaken · 认知建构自由').count(), 1);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      const first = await page.getByRole('button', {name: '阅读《故乡》', exact: true}).boundingBox();assert.ok(first.y < 140);
      await page.screenshot({path: path.join(os.tmpdir(), `awaken-library-redesign-${width}.png`)});
      await page.getByRole('button', {name: '更多选项', exact: true}).click();
      await page.getByRole('menuitem', {name: '同步全部'}).waitFor();
      await page.keyboard.press('Escape');
      await page.getByRole('button', {name: '阅读《故乡》', exact: true}).click();
      await page.frameLocator('iframe').locator('#target').waitFor();
      await page.locator('.hana-loading-wrap').waitFor({state: 'hidden'});
      assert.equal(await page.getByRole('button', {name: '返回书库', exact: true}).isVisible(), false);
      await page.screenshot({path: path.join(os.tmpdir(), `awaken-reader-immersive-${width}.png`)});
      const before = await page.locator('#epub-viewer').boundingBox();
      const frameClick = async (ratio = .5) => {
        const frame = await page.locator('#epub-viewer').boundingBox();
        await page.mouse.click(frame.x + frame.width * ratio, frame.y + frame.height * .45);
      };
      await frameClick();
      await page.getByRole('button', {name: '返回书库', exact: true}).waitFor();
      assert.deepEqual(await page.locator('#epub-viewer').boundingBox(), before, 'opening controls must not repaginate the book');
      await page.screenshot({path: path.join(os.tmpdir(), `awaken-reader-controls-${width}.png`)});
      await page.getByRole('button', {name: '添加书签', exact: true}).click();
      await page.waitForFunction(() => window.fixtureConfig().bookmarks.some(n => !n.removed));
      await page.getByRole('button', {name: '取消书签', exact: true}).click();
      await page.waitForFunction(() => window.fixtureConfig().bookmarks.every(n => n.removed));
      await page.getByRole('button', {name: '排版', exact: true}).click();
      const settings = page.getByRole('dialog', {name: '阅读排版'});
      await settings.getByRole('button', {name: '增大字号'}).click();
      await settings.getByRole('button', {name: '夜间', exact: true}).click();
      await page.screenshot({path: path.join(os.tmpdir(), `awaken-reader-settings-${width}.png`)});
      await settings.getByRole('button', {name: '完成', exact: true}).click();
      await page.waitForFunction(() => JSON.parse(window.fixtureFiles.settings).read.theme === 3);
      await page.locator('.hana-loading-wrap').waitFor({state: 'hidden'});
      // Restore paper before selection testing, keeping the chosen font size.
      await page.getByRole('button', {name: '排版', exact: true}).click();
      await settings.getByRole('button', {name: '护眼', exact: true}).click();
      await settings.getByRole('button', {name: '完成', exact: true}).click();
      await page.locator('.hana-loading-wrap').waitFor({state: 'hidden'});
      await frameClick();
      await page.getByRole('button', {name: '返回书库', exact: true}).waitFor({state: 'hidden'});
      await page.evaluate(() => {
        const doc = document.querySelector('iframe').contentDocument;
        const range = doc.createRange(); range.setStart(doc.querySelector('#target').firstChild, 0); range.setEnd(doc.querySelector('#target').firstChild, 8);
        doc.defaultView.getSelection().removeAllRanges();doc.defaultView.getSelection().addRange(range);
      });
      await page.getByRole('button', {name: '写笔记', exact: true}).waitFor();
      assert.equal(await page.getByRole('button', {name: '返回书库', exact: true}).isVisible(), false);
      await page.getByRole('button', {name: '写笔记', exact: true}).click();
      await page.getByRole('textbox', {name: '笔记内容'}).fill('测试笔记：重开后保留。');
      await page.getByRole('button', {name: '保存', exact: true}).click();
      await page.waitForFunction(() => window.fixtureConfig().notes.some(n => n.annotation === '测试笔记：重开后保留。'));
      await page.getByRole('button', {name: '取消标记', exact: true}).click();
      await page.waitForFunction(() => window.fixtureConfig().notes.every(n => n.removed));
      // Focus inside the EPUB frame: keyboard page turns must still reach the reader.
      await page.frameLocator('iframe').locator('body').click({position: {x: 140, y: 150}});
      await page.keyboard.press('ArrowRight');
      await page.waitForFunction(() => window.fixtureConfig().progress > 0);
      await page.getByRole('button', {name: '显示阅读工具'}).click();
      await page.getByRole('button', {name: '目录', exact: true}).click();
      await page.getByRole('dialog', {name: '目录'}).getByRole('button', {name: '第二章', exact: true}).click();
      await page.frameLocator('iframe').getByRole('heading', {name: '第二章'}).waitFor();
      assert.equal(await page.getByRole('dialog').count(), 0);
      await page.getByRole('button', {name: '显示阅读工具'}).click();
      await page.getByRole('button', {name: '笔记', exact: true}).click();
      await page.getByRole('tab', {name: /^书签/}).click();
      await page.getByRole('dialog', {name: '笔记与书签'}).getByRole('button', {name: '关闭', exact: true}).click();
      await page.getByRole('button', {name: '返回书库', exact: true}).click();
      await page.getByRole('button', {name: '阅读《故乡》', exact: true}).waitFor();
      await page.reload();
      await page.getByRole('button', {name: '阅读《故乡》', exact: true}).waitFor();
      assert.equal(await page.evaluate(() => window.fixtureConfig().notes[0].annotation), '测试笔记：重开后保留。');
      assert.deepEqual(errors, []);
      console.log(`PASS ${width}px: compact library, immersive tap controls with stable pagination, bookmarks, typography/themes, highlight/edit/delete persistence, contents and note sheets`);
      await page.close();
    }
  } finally {clearTimeout(deadline);await browser?.close();await new Promise(resolve => server.close(resolve));}
})().catch(error => {console.error(error);process.exitCode = 1;});
