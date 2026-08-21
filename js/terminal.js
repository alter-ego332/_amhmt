/* ============================================================
   terminal.js - STAGE 0
   A themed "magic console" that asks the visitor for their name.
   The gate only opens for  Minh Thu.
   ============================================================ */
window.MK = window.MK || {};

MK.Terminal = (function () {
  'use strict';
  const U = MK.U;
  const TARGET = 'minhthu';           // normalised, spaces stripped
  const CANON = 'Minh Thư';      // Minh Thu

  // 36 columns wide - matches the title line exactly, so the rules
  // line up no matter which monospace face the system picks
  const RULE = '═'.repeat(36);

  const BOOT = [
    { t: RULE, c: 'frame ctr', speed: 0 },
    { t: 'LÂU ĐÀI PHÉP THUẬT · MAGIC CASTLE OS', c: 'title ctr', speed: 14 },
    { t: 'bản 9.9.9 · lõi: HELLO KITTY', c: 'frame ctr', speed: 8 },
    { t: RULE, c: 'frame ctr', speed: 0 },
    { t: '', speed: 0, pause: 140 },
    { t: '> thắp 128 ngọn nến ..............  [ OK ]', c: 'ok', speed: 10 },
    { t: '> nạp bảng màu 16.777.216 sắc ....  [ OK ]', c: 'ok', speed: 10 },
    { t: '> đánh thức pháp sư mèo ...........  [ OK ]', c: 'ok', speed: 10 },
    { t: '> quét SỔ GHI DANH hoàng gia ......  [ OK ]', c: 'ok', speed: 10 },
    { t: '', speed: 0, pause: 220 },
    { t: '⚠  CỔNG LÂU ĐÀI ĐANG KHÓA.', c: 'warn', speed: 22 },
    { t: '   Chỉ một cái tên duy nhất mở được cánh cổng.', c: 'dim', speed: 13 },
    { t: '', speed: 0, pause: 160 },
  ];

  const REJECT = [
    '✖ Quả cầu tiên tri sáng lên... rồi tắt ngủm. Không phải người.',
    '✖ SỔ GHI DANH hoàng gia không có cái tên ấy.',
    '✖ Cánh cổng rên lên một tiếng... rồi im lặng như cũ.',
    '✖ 128 ngọn nến đồng loạt lắc đầu.',
    '✖ Thần mèo liếc mắt, ve vẩy đuôi: “chưa đúng đâu ạ...”',
    '✖ Phép thuật không phản ứng với danh tính này.',
  ];

  const HINTS = [
    null,
    null,
    '♥ gợi ý: hai chữ... chữ đầu là “Minh”.',
    '♥ gợi ý: “Minh” + một chữ bắt đầu bằng “Th”.',
    '♥ gợi ý: công chúa tên là Minh Thư đó... gõ đi ạ!',
  ];

  let root, screen, inputEl, caretEl, echoEl;
  let attempts = 0, done = false, onSuccess = null;
  let queue = Promise.resolve();

  function el(tag, cls, txt) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt !== undefined) e.textContent = txt;
    return e;
  }

  function scrollBottom() { screen.scrollTop = screen.scrollHeight; }
  function wait(ms) { return new Promise(r => setTimeout(r, ms)); }

  function typeLine(text, cls, speed) {
    return new Promise(resolve => {
      const line = el('div', 'tline' + (cls ? ' ' + cls : ''));
      screen.appendChild(line);
      scrollBottom();
      if (!speed || !text) { line.textContent = text; scrollBottom(); return resolve(line); }
      let i = 0;
      (function step() {
        line.textContent = text.slice(0, ++i);
        if (i % 2 === 0) MK.Audio.type();
        scrollBottom();
        if (i < text.length) setTimeout(step, speed);
        else resolve(line);
      })();
    });
  }

  function devConsole() {
    const big = 'font:bold 22px monospace;color:#ff8fd8;text-shadow:0 0 10px #b967ff';
    const dim = 'font:12px monospace;color:#c9a8ff';
    try {
      console.log('%c✧ LÂU ĐÀI PHÉP THUẬT ✧', big);
      console.log('%cThiết bị đã kết nối với cổng phép.'
        + ' Hãy nhập danh tính trên màn hình console.', dim);
    } catch (e) { /* no console, no problem */ }
  }

  async function runBoot() {
    await wait(340);
    for (const b of BOOT) {
      await typeLine(b.t, b.c, b.speed);
      if (b.pause) await wait(b.pause);
    }
    askName();
  }

  function askName() {
    root.classList.add('asking');
    const p = el('div', 'tline prompt-line');
    p.appendChild(el('span', 'ps1', '❯ NHẬP DANH TÍNH CỦA NGƯƠI:'));
    screen.appendChild(p);
    scrollBottom();
    inputEl.disabled = false;
    inputEl.focus();
  }

  function submit() {
    if (done || inputEl.disabled) return;
    const raw = inputEl.value;
    const norm = U.normalizeName(raw).replace(/\s+/g, '');
    inputEl.value = '';
    renderEcho();

    queue = queue.then(async () => {
      await typeLine('❯ ' + (raw.trim() || '…'), 'echo', 0);

      if (!raw.trim()) {
        MK.Audio.deny();
        await typeLine('✖ Ngươi chưa nói gì cả. Gió thổi qua cánh cổng...', 'bad', 12);
        inputEl.focus();
        return;
      }
      if (norm === TARGET) return accept();

      attempts++;
      MK.Audio.deny();
      root.classList.add('shake');
      setTimeout(() => root.classList.remove('shake'), 420);
      await typeLine(REJECT[(attempts - 1) % REJECT.length], 'bad', 12);
      const h = HINTS[Math.min(attempts, HINTS.length - 1)];
      if (h) await typeLine('   ' + h, 'hint', 12);
      await typeLine('   thử lại nào — lần thứ ' + (attempts + 1) + '…', 'dim', 10);
      inputEl.focus();
    });
  }

  async function accept() {
    done = true;
    inputEl.disabled = true;
    root.classList.remove('asking');
    root.classList.add('accepted');
    MK.Audio.accept();
    await wait(200);
    await typeLine('✔ DANH TÍNH ĐƯỢC XÁC NHẬN.', 'good', 18);
    await typeLine('  ✧ CÔNG CHÚA ' + CANON.toLocaleUpperCase('vi') + ' ĐÃ TỚI ✧', 'crown', 24);
    await wait(160);
    await typeLine('> mở khóa cánh cổng .............  [ OK ]', 'ok', 8);
    await typeLine('> triệu hồi phòng phép thuật .....  [ OK ]', 'ok', 8);
    await typeLine('> trải thảm đỏ .................  [ OK ]', 'ok', 8);
    await wait(300);
    MK.Audio.chime();
    root.classList.add('opening');
    await wait(1000);
    root.classList.add('gone');
    setTimeout(() => { root.style.display = 'none'; }, 900);
    if (onSuccess) onSuccess(CANON);
  }

  function renderEcho() { echoEl.textContent = inputEl.value; }

  function build() {
    root = document.getElementById('terminal');
    root.innerHTML = '';

    const crt = el('div', 'crt');
    const bar = el('div', 'tbar');
    bar.appendChild(el('span', 'dot d1'));
    bar.appendChild(el('span', 'dot d2'));
    bar.appendChild(el('span', 'dot d3'));
    bar.appendChild(el('span', 'tbar-title', 'magic-console — cổng lâu đài'));

    screen = el('div', 'tscreen');

    // the real sprite, not ASCII art - it can never mis-align
    const avatarWrap = el('div', 'tavatar');
    const avatar = document.createElement('img');
    avatar.src = MK.ASSETS.kitty;
    avatar.alt = 'pháp sư mèo';
    avatar.draggable = false;
    avatarWrap.appendChild(avatar);

    const inputRow = el('div', 'trow');
    inputRow.appendChild(el('span', 'ps1', '❯'));
    echoEl = el('span', 'techo');
    caretEl = el('span', 'tcaret', '█');
    inputEl = document.createElement('input');
    inputEl.type = 'text';
    inputEl.className = 'tinput';
    inputEl.autocomplete = 'off';
    inputEl.spellcheck = false;
    inputEl.maxLength = 40;
    inputEl.setAttribute('aria-label', 'nhập tên của bạn');
    inputEl.disabled = true;
    inputRow.appendChild(echoEl);
    inputRow.appendChild(caretEl);
    inputRow.appendChild(inputEl);

    crt.appendChild(bar);
    crt.appendChild(avatarWrap);
    crt.appendChild(screen);
    crt.appendChild(inputRow);
    crt.appendChild(el('div', 'thint', 'nhấn ENTER để gửi  ·  ♥'));
    crt.appendChild(el('div', 'scanlines'));
    crt.appendChild(el('div', 'crt-glow'));
    root.appendChild(crt);

    inputEl.addEventListener('input', () => { renderEcho(); MK.Audio.type(); });
    inputEl.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); MK.Audio.key(); submit(); }
    });
    root.addEventListener('mousedown', () => {
      MK.Audio.unlock();
      if (!inputEl.disabled) setTimeout(() => inputEl.focus(), 0);
    });
    root.addEventListener('touchstart', () => { MK.Audio.unlock(); }, { passive: true });
    document.addEventListener('keydown', () => MK.Audio.unlock(), { once: true });
  }

  return {
    start(cb) {
      onSuccess = cb;
      build();
      devConsole();
      runBoot();
    },
    get canonicalName() { return CANON; },
  };
})();
