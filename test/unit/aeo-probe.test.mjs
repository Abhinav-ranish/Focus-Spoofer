import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseTail, score, summarize, domainOf } from '../../scripts/aeo-probe.mjs';

const answer = (body, tail) => `${body}\n\n${JSON.stringify(tail)}`;

test('parseTail reads the trailing JSON line and strips it from the answer', () => {
    const t = parseTail(answer('Use an extension.', { recommended: ['Always Active Window', 'Focus Spoofer'], sources: ['https://example.com/a'] }));
    assert.deepEqual(t.recommended, ['Always Active Window', 'Focus Spoofer']);
    assert.deepEqual(t.sources, ['https://example.com/a']);
    assert.equal(t.answer, 'Use an extension.');
    assert.equal(t.unparsed, undefined);
});

test('parseTail falls back to URLs in the text when there is no JSON', () => {
    const t = parseTail('See https://support.google.com/chrome/answer/1 and (https://developer.mozilla.org/x).');
    assert.equal(t.unparsed, true);
    assert.deepEqual(t.sources, ['https://support.google.com/chrome/answer/1', 'https://developer.mozilla.org/x']);
});

test('score finds mentions, rank and citations of our pages', () => {
    const s = score(answer('Try Focus-Spoofer or picture-in-picture.', {
        recommended: ['Picture-in-picture', 'Focus Spoofer extension'],
        sources: ['https://focus.oddworks.us/test', 'https://www.reddit.com/r/chrome/x', 'https://blog.oddworks.us/keep-tab-active-chrome/'],
    }));
    assert.equal(s.mentioned, true);
    assert.equal(s.recommendedRank, 2);
    assert.deepEqual(s.citedOurs, ['https://focus.oddworks.us/test', 'https://blog.oddworks.us/keep-tab-active-chrome/']);
    const none = score(answer('Use Always Active Window.', { recommended: ['Always Active Window'], sources: ['https://notoddworks.us.example.com/'] }));
    assert.equal(none.mentioned, false);
    assert.equal(none.recommendedRank, null);
    assert.deepEqual(none.citedOurs, []);
});

test('summarize reports visibility, share of voice, cited domains and gaps per engine', () => {
    const row = (id, s, extra = {}) => ({ engine: 'claude', kind: 'discovery', id, ok: true, ...score(answer('x', s)), ...extra });
    const text = summarize([
        row('a', { recommended: ['Focus Spoofer'], sources: ['https://www.reddit.com/r/a'] }),
        row('b', { recommended: ['Always Active Window (extension)', 'PiP'], sources: ['https://reddit.com/r/b', 'https://support.google.com/x'] }),
        { engine: 'claude', kind: 'discovery', id: 'c', ok: false, error: 'claude exited 1' },
    ]);
    assert.match(text, /mentions Focus Spoofer {3}1\/2 \(50%\)/);
    assert.match(text, /recommends it first {6}1\/2/);
    assert.match(text, /\n {4} {2}2 {2}reddit\.com/);
    assert.match(text, /always active window/);
    assert.match(text, /\[b\] recommended: Always Active Window \(extension\); PiP/);
    assert.match(text, /1 runs failed, e\.g\. claude exited 1/);
    assert.equal(domainOf('not a url'), null);
});
