/* ============================================================
   dialogue.js - the speech bubble the cat talks through.
   DOM based (crisp Vietnamese diacritics, free line wrapping)
   dressed up with a chunky pixel border in CSS.
   ============================================================ */
window.MK = window.MK || {};

MK.Dialogue = (function () {
  'use strict';

  let box, nameTag, textEl, nextEl;
  let typing = null;         // { resolve, timer, full, i }
  let skipHandler = null;

  function ensure() {
    if (box) return;
    box = document.getElementById('dialogue');
    nameTag = box.querySelector('.dlg-name');
    textEl = box.querySelector('.dlg-text');
    nextEl = box.querySelector('.dlg-next');

    const skip = () => { if (typing) finishTyping(); };
    box.addEventListener('click', skip);
    document.addEventListener('keydown', e => {
      if (e.key === ' ' || e.key === 'Enter') { if (typing) { e.preventDefault(); finishTyping(); } }
    });
  }

  function finishTyping() {
    if (!typing) return;
    clearTimeout(typing.timer);
    textEl.textContent = typing.full;
    const r = typing.resolve;
    typing = null;
    nextEl.classList.add('ready');
    r();
  }

  function say(text, opts) {
    ensure();
    opts = opts || {};
    if (typing) finishTyping();
    box.classList.add('show');
    if (opts.name !== undefined) nameTag.textContent = opts.name;
    box.classList.toggle('shout', !!opts.shout);
    nextEl.classList.remove('ready');
    textEl.textContent = '';

    const speed = opts.speed || 27;
    return new Promise(resolve => {
      typing = { resolve, full: text, i: 0, timer: null };
      (function step() {
        if (!typing) return;
        typing.i++;
        textEl.textContent = text.slice(0, typing.i);
        const ch = text.charAt(typing.i - 1);
        if (typing.i % 2 === 0 && ch !== ' ') MK.Audio.blipTalk();
        if (typing.i >= text.length) return finishTyping();
        let d = speed;
        if (ch === ',') d = speed * 4;
        else if (ch === '.' || ch === '!' || ch === '?' || ch === '…') d = speed * 6.5;
        typing.timer = setTimeout(step, d);
      })();
    });
  }

  function wait(ms) { return new Promise(r => setTimeout(r, ms)); }

  return {
    /** type a line, then hold it on screen for `hold` ms */
    async line(text, opts) {
      opts = opts || {};
      await say(text, opts);
      await wait(opts.hold === undefined ? 1300 : opts.hold);
    },
    say,
    hide() { ensure(); if (typing) finishTyping(); box.classList.remove('show'); },
    show() { ensure(); box.classList.add('show'); },
    /** park the bubble on the side of the screen the cat is on */
    place(side) {
      ensure();
      box.classList.toggle('left', side === 'left');
      box.classList.toggle('right', side !== 'left');
    },
  };
})();
