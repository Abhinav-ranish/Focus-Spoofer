import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker, { pickLang, languageRedirect, geoHeader, prefersMarkdown } from '../../site-proxy/src/index.js';

const req = (path, headers = {}, method = 'GET') => new Request('https://focus.oddworks.us' + path, { method, headers });

test('pickLang: first supported language ranked above English', () => {
    assert.equal(pickLang('uk-UA,uk;q=0.9,ru;q=0.8,en;q=0.7'), 'uk');
    assert.equal(pickLang('en-US,en;q=0.9,bn;q=0.8'), 'en');
    assert.equal(pickLang('bn-BD,bn;q=0.9,en-US;q=0.8'), 'bn');
    assert.equal(pickLang('pt-PT,pt;q=0.9'), 'pt-br');
    assert.equal(pickLang('de-DE,de;q=0.9'), null);
    assert.equal(pickLang('de;q=0.9,ml;q=0.95'), 'ml');
    assert.equal(pickLang('ru;q=0,en'), 'en');
    assert.equal(pickLang(''), null);
});

test('first visit: browser language picks the page; English and unknown stay put', () => {
    const r = languageRedirect(req('/', { 'accept-language': 'uk-UA,uk;q=0.9,en;q=0.5' }));
    assert.equal(r.status, 302);
    assert.equal(r.headers.get('location'), '/uk/');
    assert.equal(languageRedirect(req('/test', { 'accept-language': 'ml-IN,ml' })).headers.get('location'), '/ml/test');
    assert.equal(languageRedirect(req('/', { 'accept-language': 'en-GB,en' })), null);
    assert.equal(languageRedirect(req('/', { 'accept-language': 'fr-FR' })), null);
    assert.equal(languageRedirect(req('/privacy', { 'accept-language': 'uk' })), null);
    assert.equal(languageRedirect(req('/uk/', { 'accept-language': 'en' })), null);
});

test('remembered choice wins over the browser; crawlers and POSTs are never redirected', () => {
    assert.equal(languageRedirect(req('/', { 'accept-language': 'uk', cookie: 'lang=en' })), null);
    assert.equal(languageRedirect(req('/', { 'accept-language': 'en', cookie: 'a=1; lang=bn' })).headers.get('location'), '/bn/');
    assert.equal(languageRedirect(req('/', { 'accept-language': 'uk', 'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1)' })), null);
    assert.equal(languageRedirect(req('/', { 'accept-language': 'uk' }, 'POST')), null);
});

test('?hl= from the language menu sets the cookie and cleans the URL', () => {
    const r = languageRedirect(req('/?hl=en'));
    assert.equal(r.headers.get('location'), '/');
    assert.match(r.headers.get('set-cookie'), /^lang=en; Path=\/; Max-Age=31536000/);
    const u = languageRedirect(req('/uk/test?hl=uk'));
    assert.equal(u.headers.get('location'), '/uk/test');
    assert.match(u.headers.get('set-cookie'), /^lang=uk;/);
    const bad = languageRedirect(req('/?hl=zz'));
    assert.equal(bad.headers.get('set-cookie'), null);
});

test('/en is an alias for the English root', () => {
    assert.equal(languageRedirect(req('/en')).headers.get('location'), '/');
    assert.equal(languageRedirect(req('/en/test')).headers.get('location'), '/test');
    assert.equal(languageRedirect(req('/en/')).status, 301);
});

test('Chinese splits by script/region; Hungarian, Turkish, Japanese route', () => {
    assert.equal(pickLang('zh-CN,zh;q=0.9'), 'zh-cn');
    assert.equal(pickLang('zh-TW,zh;q=0.9'), 'zh-tw');
    assert.equal(pickLang('zh-Hant-HK'), 'zh-tw');
    assert.equal(pickLang('zh'), 'zh-cn');
    assert.equal(pickLang('hu-HU,hu;q=0.9,en;q=0.8'), 'hu');
    assert.equal(pickLang('tr-TR'), 'tr');
    assert.equal(pickLang('ja,en-US;q=0.9'), 'ja');
    assert.equal(languageRedirect(req('/', { 'accept-language': 'zh-TW' })).headers.get('location'), '/zh-tw/');
});

test('geoHeader keeps known fields and stays header-safe', () => {
    const h = geoHeader({ country: 'BR', city: 'São Paulo', asn: 26599, latitude: '-23.5', colo: 'GRU' });
    assert.match(h, /^[\x21-\x7e]+$/);
    assert.deepEqual(JSON.parse(decodeURIComponent(h)), { country: 'BR', city: 'São Paulo', asn: 26599, colo: 'GRU' });
    assert.deepEqual(JSON.parse(decodeURIComponent(geoHeader(undefined))), {});
    assert.equal(languageRedirect(req('/opensource', { 'accept-language': 'uk' })), null);
});

test('prefersMarkdown: only when Markdown outranks HTML', () => {
    assert.equal(prefersMarkdown('text/markdown'), true);
    assert.equal(prefersMarkdown('text/markdown, text/html;q=0.9'), true);
    assert.equal(prefersMarkdown('text/*'), true);
    assert.equal(prefersMarkdown('text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'), false);
    assert.equal(prefersMarkdown('*/*'), false);
    assert.equal(prefersMarkdown('text/html, text/markdown'), false);
    assert.equal(prefersMarkdown('text/markdown;q=0'), false);
    assert.equal(prefersMarkdown('text/markdown;q=0, text/*'), false);
    assert.equal(prefersMarkdown('text/*, text/html;q=0.5'), true);
    assert.equal(prefersMarkdown(''), false);
});

// Runs the Worker against a stub origin that records the upstream URL.
async function proxied(path, headers = {}, upstream = { status: 200, type: 'text/html' }) {
    const seen = [];
    const realFetch = globalThis.fetch;
    globalThis.fetch = async (u) => {
        seen.push(new URL(u).pathname);
        return new Response('body', { status: upstream.status, headers: { 'content-type': upstream.type, vary: 'Accept-Encoding' } });
    };
    try {
        const res = await worker.fetch(req(path, headers), { ORIGIN: 'https://focus-toggle.pages.dev', FEEDBACK_ORIGIN: 'https://feedback.example' });
        return { res, upstream: seen[0] };
    } finally {
        globalThis.fetch = realFetch;
    }
}

test('Accept: text/markdown gets the Markdown twin, even with a non-English browser', async () => {
    const { res, upstream } = await proxied('/', { accept: 'text/markdown', 'accept-language': 'uk' });
    assert.equal(res.status, 200);
    assert.equal(upstream, '/index.md');
    assert.equal(res.headers.get('content-type'), 'text/markdown; charset=utf-8');
    assert.equal(res.headers.get('link'), '<https://focus.oddworks.us/>; rel="canonical"');
    assert.match(res.headers.get('vary'), /Accept$/);
    assert.equal((await proxied('/test', { accept: 'text/markdown' })).upstream, '/test.md');
    assert.equal((await proxied('/privacy', { accept: 'text/markdown' })).upstream, '/privacy.md');
});

test('browsers get HTML that advertises the Markdown twin', async () => {
    const { res, upstream } = await proxied('/test', { accept: 'text/html,*/*;q=0.8' });
    assert.equal(upstream, '/test');
    assert.equal(res.headers.get('link'), '</test.md>; rel="alternate"; type="text/markdown"');
    assert.equal(res.headers.get('vary'), 'Accept-Language, Cookie, Accept');
    const other = await proxied('/uk/', { accept: 'text/markdown' });
    assert.equal(other.upstream, '/uk/');
    assert.equal(other.res.headers.get('link'), null);
});

test('direct .md URLs are served as UTF-8 Markdown with the HTML page as canonical', async () => {
    const { res, upstream } = await proxied('/test.md', {}, { status: 200, type: 'application/octet-stream' });
    assert.equal(upstream, '/test.md');
    assert.equal(res.headers.get('content-type'), 'text/markdown; charset=utf-8');
    assert.equal(res.headers.get('link'), '<https://focus.oddworks.us/test>; rel="canonical"');
    const missing = await proxied('/index.md', {}, { status: 404, type: 'text/html' });
    assert.equal(missing.res.headers.get('content-type'), 'text/html');
});
