/* No persistent token, third-party code, telemetry, HTML interpolation or cookies. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  let token = '', next = null, pending = null, generation = 0;
  const dateFormat = new Intl.DateTimeFormat('vi-VN', {timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'medium', timeStyle: 'short'});
  function lock() {
    generation++;
    pending?.abort(); pending = null;
    token = ''; next = null;
    $('token').value = '';
    $('login').hidden = false; $('toolbar').hidden = true; $('more').hidden = true;
    $('letters').replaceChildren(); $('status').textContent = 'Hộp thư đã khóa.';
    $('status').className = '';
    $('login').querySelector('button').disabled = false;
  }
  function letter(row) {
    const article = document.createElement('article'), title = document.createElement('h2');
    const time = document.createElement('time'), body = document.createElement('p');
    title.textContent = row.name;
    time.dateTime = row.createdAt; time.textContent = dateFormat.format(new Date(row.createdAt));
    body.className = 'wish'; body.textContent = row.wish;
    article.append(title, time, body);
    return article;
  }
  async function load(append = false) {
    if (pending) return;
    const epoch = generation, controller = new AbortController(); pending = controller;
    const timer = setTimeout(() => controller.abort(), 12000);
    $('status').className = ''; $('status').textContent = 'Đang mở những lá thư…';
    for (const button of document.querySelectorAll('button:not(#lock)')) button.disabled = true;
    try {
      const url = '/api/admin/wishes' + (append && next ? '?before=' + encodeURIComponent(next) : '');
      const response = await fetch(url, {headers: {Authorization: 'Bearer ' + token}, cache: 'no-store', credentials: 'omit', signal: controller.signal});
      if (epoch !== generation) return;
      if (response.status === 401) {
        lock(); $('status').className = 'error';
        $('status').textContent = 'Khóa truy cập chưa đúng. Hãy kiểm tra lại.';
        return;
      }
      const data = await response.json();
      if (epoch !== generation) return;
      if (!response.ok || !data.ok || !Array.isArray(data.items)) throw new Error('Hộp thư tạm gián đoạn, hãy thử lại sau.');
      if (!append) $('letters').replaceChildren();
      $('letters').append(...data.items.map(letter));
      next = data.next;
      $('login').hidden = true; $('toolbar').hidden = false; $('more').hidden = !next;
      $('token').value = '';
      const count = $('letters').childElementCount;
      $('status').textContent = count ? 'Đã mở ' + count + ' lá thư' + (next ? ' · còn thư trước đó.' : '.') : 'Chưa có điều ước nào. Thư mới sẽ hiện ở đây sau khi gửi thành công.';
    } catch (error) {
      if (epoch !== generation) return;
      $('status').className = 'error';
      $('status').textContent = error.name === 'AbortError' ? 'Kết nối hơi lâu. Hãy thử làm mới hộp thư.' : error.message;
    } finally {
      clearTimeout(timer);
      if (pending === controller) pending = null;
      if (epoch === generation) for (const button of document.querySelectorAll('button')) button.disabled = false;
    }
  }
  $('login').addEventListener('submit', event => { event.preventDefault(); token = $('token').value.trim(); load(); });
  $('refresh').addEventListener('click', () => load());
  $('more').addEventListener('click', () => load(true));
  $('lock').addEventListener('click', lock);
  window.addEventListener('pagehide', lock);
})();
