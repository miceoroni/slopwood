'use strict';
/* global MiniGuide, config, data, counts, now, clockTime, artUrl, el, ink, settle, $ */
/* exported MiniScreen */
// Draws the mini guide (lib/miniguide.js) in place of the scrolling grid. The pages are cuts, as recorded.
const MiniScreen = (function () {
  let options = null;
  let chosen = null; // the look
  let next = 0;      // the channel the next page starts with
  let turn = 0;      // the bar's messages take turns, one a page

  const box = (className, text) => {
    const node = el('div', className);
    node.append(ink(text));
    return node;
  };

  function row({ channel, name, shows }) {
    const node = el('div', 'line');
    const who = el('div', 'who');
    who.append(box('number', channel), box('name', name));
    node.append(who);
    shows.forEach((show, i) => node.append(box(`time at${i}`, show.time), box(`show at${i}`, show.title)));
    return node;
  }

  function bar() {
    if (chosen.look === 'black') return [box('title at0', 'Now'), box('title at1', 'Next')];
    const messages = options.messages.length ? options.messages : [config.message || ''];
    return [box('title', data.error || messages[turn++ % messages.length])];
  }

  function draw() {
    const { lines, next: after, ended } = MiniGuide.page(data.channels || [], next, now());
    next = after;
    counts.channels += lines.length;
    if (ended) counts.passes++;
    $('mini').replaceChildren(el('div', 'clock'), ...bar(), ...lines.map(row));
    clock();
    settle($('mini'));
  }

  function clock() {
    const time = now();
    const text = `${clockTime(time)}${new Date(time).getHours() < 12 ? 'am' : 'pm'}`;
    const node = $('mini').querySelector('.clock');
    if (node && node.textContent !== text) node.replaceChildren(ink(text));
  }

  return {
    clock,
    start(look) {
      chosen = look;
      options = MiniGuide.options(config.miniGuide);
      $('mini').className = look.look;
      $('mini').style.backgroundImage = `url('${artUrl(look.art)}')`;
      $('mini').hidden = false;
      draw();
      setInterval(draw, options.seconds * 1000);
    },
  };
})();
