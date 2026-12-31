import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const read = path => readFileSync(new URL('../docs/' + path, import.meta.url), 'utf8');
const layout = read('_layouts/play.html');
const script = layout.match(/<script>([\s\S]*?)<\/script>/)[1];

test('each game has a fixed destination and a no-script fallback', () => {
  for (const game of ['knewit', 'subtext', 'sorted']) {
    assert.ok(read('play/' + game + '/index.html').includes('layout: play\ngame: ' + game + '\n'));
    const project = read('projects/' + game + '.md');
    assert.ok(project.includes('art: ' + game + '\n'));
    assert.ok(project.includes('play_url: https://' + game + '.jwalk.io/\n'));
  }
  assert.match(layout, /<noscript>.*url={{ game.play_url \| escape }}/);
  assert.match(layout, /id="game" href="{{ game.play_url \| escape }}"/);
  assert.match(layout, /analytics.html manual=true/);
  assert.match(read('_includes/analytics.html'), /if include.manual.*send_page_view: false/);
});

for (const blocked of [true, false]) {
  test('visit goes to the game exactly once with analytics ' + (blocked ? 'blocked' : 'enabled'), () => {
    const href = 'https://subtext.jwalk.io/';
    const visited = [];
    let timer, callback;
    runInNewContext(script, {
      document: { getElementById: id => id === 'game' && { href } },
      location: { search: '?url=https://example.org/', replace: url => visited.push(url) },
      setTimeout(fn, delay) {
        assert.ok(delay > 0 && delay <= 1000);
        timer = fn;
      },
      gtag(action, event, options) {
        assert.equal(action, 'event');
        assert.equal(event, 'page_view');
        callback = options.event_callback;
      },
    });
    assert.deepEqual(visited, []);
    if (!blocked) callback();
    assert.deepEqual(visited, blocked ? [] : [href]);
    timer();
    assert.deepEqual(visited, [href]);
    callback();
    assert.deepEqual(visited, [href]);
  });
}
