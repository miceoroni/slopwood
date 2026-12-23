'use strict';
/* global Swo, data, now, el, img, fillParts, settle, $ */
/* exported SwoScreens */
// The top half of the "TV Guide Software Only" guide: What's On Now, Sports, Prime Time and so on, taking
// turns over the video window. What each one says is decided in lib/swo.js. A screen stays for its time,
// shared by its programmes. The changes are cuts: the stored scene asks for a page transition, but a
// recording of July 2019 shows none.
const SwoScreens = (function () {
  const memory = new Map(); // what each screen has shown, so that it moves on
  const pictures = {};      // held so the decoded images stay cached
  let options = null;
  let turn = 0;
  let plain = 0;            // pictures for a screen without programmes, which take turns too

  function picture(kind) {
    if (!pictures[kind]) {
      pictures[kind] = img(Swo.picture(kind, options.brand), 'picture');
      pictures[kind].decode().catch(() => {});
    }
    return pictures[kind];
  }

  function page(entry) {
    const box = el('div', 'text');
    for (const line of Swo.text(entry, now(), options.brand)) box.append(fillParts(el('div', 'line'), line, (file) => img(file)));
    return box;
  }

  function draw(kind, entry) {
    // above a picture that doesn't reach the top (the black theme), its first line goes on
    $('swo').style.backgroundImage = `url('${picture(kind).src}')`;
    $('swo').replaceChildren(picture(kind), ...(entry ? [page(entry)] : []));
    settle($('swo'));
  }

  /** Shows the next screen, one programme after another, then the one after it. */
  function next() {
    const kind = options.show[turn++ % options.show.length];
    let list = [];
    try {
      list = Swo.entries(kind, data.channels || [], now(), memory, options.primeTime);
    } catch (err) {
      console.error('guide: top half:', err.message); // carry on with the next one
    }
    // nothing to name: a picture without text, as the original showed its billboard promos
    if (!list.length) draw(['generic', 'promo'][plain++ % 2]);
    const each = (options.seconds * 1000) / Math.max(1, list.length);
    list.forEach((entry, i) => (i ? setTimeout(draw, i * each, kind, entry) : draw(kind, entry)));
    setTimeout(next, options.seconds * 1000);
  }

  return {
    start(chosen) {
      options = chosen;
      [...options.show, 'generic', 'promo'].forEach(picture);
      $('swo').hidden = false;
      next();
    },
  };
})();
