/* Chapter II — a birthday written in the stars. No external dependencies. */
window.MK = window.MK || {};

MK.Birthday = (() => {
  'use strict';
  const SIGNS = [
    ['♈\uFE0E','Bạch Dương'],['♉\uFE0E','Kim Ngưu'],['♊\uFE0E','Song Tử'],['♋\uFE0E','Cự Giải'],
    ['♌\uFE0E','Sư Tử'],['♍\uFE0E','Xử Nữ'],['♎\uFE0E','Thiên Bình'],['♏\uFE0E','Bọ Cạp'],
    ['♐\uFE0E','Nhân Mã'],['♑\uFE0E','Ma Kết'],['♒\uFE0E','Bảo Bình'],['♓\uFE0E','Song Ngư'],
  ];
  const MEMORIES = [
    ['Một ngày có nắng', 'Xem lại tấm ảnh này, anh vẫn thấy vui. Có những khoảnh khắc rất bình thường mà mình lại muốn giữ lâu.'],
    ['Lúc em cười', 'Anh thích nụ cười tự nhiên này của em. Nhìn lại thôi, một ngày bận rộn cũng nhẹ đi một chút.'],
    ['Giữ lại một khoảnh khắc', 'Ảnh giữ lại một lát của ngày hôm ấy. Còn cảm giác khi nhìn lại, chắc mỗi lần sẽ khác một chút.'],
    ['Một chút dịu dàng', 'Cảm ơn em vì những lần lắng nghe. Sự dịu dàng đôi khi chỉ là vậy: có mặt và thật lòng.'],
    ['Những ngày trong veo', 'Không phải kỷ niệm nào cũng cần một dịp đặc biệt. Những chuyện nhỏ hằng ngày cũng đáng để nhớ.'],
    ['Chậm lại một chút', 'Mong giữa những ngày học hành bận rộn, em vẫn có thời gian nghỉ ngơi và làm điều mình thích.'],
    ['Điều nhỏ thôi', 'Một cuộc trò chuyện, một câu chuyện vui. Anh quý những điều nhỏ như thế trong quãng thời gian biết em.'],
    ['Thật vui vì đã gặp', 'Gần hai tháng chưa phải là lâu, nhưng đã có nhiều điều đáng nhớ. Anh thấy mình may mắn vì được biết em.'],
    ['Theo cách của em', 'Anh quý cách em luôn cố gắng. Cứ đi theo nhịp của mình nhé, không cần vội hơn ai cả.'],
    ['Còn những ngày phía trước', 'Chúc mừng sinh nhật Minh Thư. Mong tuổi mới có nhiều ngày vui, có người để sẻ chia và có những điều em muốn chờ đợi.'],
  ];
  const TOTAL = MEMORIES.length;
  const PERSONAL_LETTER = [
    'Hôm nay là sinh nhật Minh Thư. Mới đó mà anh đã biết em gần hai tháng rồi. Anh thấy mình may mắn vì được gặp em — một người dịu dàng, ấm áp, thông minh và luôn cố gắng.',
    'Anh học được nhiều điều từ em. Những lúc em vui hay cười, anh cũng thấy ngày của mình sáng hơn một chút, có thêm hứng để làm những việc còn đang dang dở.',
    'Tuổi mới, chúc em luôn mạnh khỏe, học thật tốt và có thời gian cho những điều mình thích. Mong em và gia đình luôn bình an, khỏe mạnh và có nhiều ngày vui bên nhau.',
    'Cảm ơn em vì quãng thời gian vừa qua. Anh gửi một chút trời sao vào món quà nhỏ này, mong em sẽ thích. Chúc mừng sinh nhật em nhé!',
  ];
  // Ten real 3D vertices; their perspective projections also drive the hit targets.
  const POINTS = [[300,56],[182,139],[87,239],[166,281],[245,235],[300,163],
    [418,139],[356,236],[436,281],[518,239]];
  const DEPTHS = [65,-35,35,72,-28,90,-35,-28,72,35];
  const EDGES = [[0,1],[0,6],[1,5],[5,6],[0,5],[1,2],[1,4],
    [2,3],[3,4],[6,7],[6,9],[7,8],[8,9]];
  const DRAFT_KEY = 'minh-thu-birthday-wish-draft';
  const TAU = Math.PI * 2;
  const $ = id => document.getElementById(id);
  const clamp = (n, a=0, b=1) => Math.min(b, Math.max(a, n));
  let root, phase = 'off', run = 0, frame = 0, previous = 0, elapsed = 0;
  let reduced = false, visited = new Set(), selected = -1, onReplay;
  let manifest = null, requestController = null, submission = null, submitting = false;
  let stars = [], meteors = [], width = 0, height = 0, gatherAt = 0, meteorCredit = 0;
  let skyTransition = null, frameStats = [], profiling = false, gatherScroll = 0;
  let spatial = null, castingCat = null, castingAt = 0, flightAt = 0;
  const waits = new Set();

  function pause(ms) {
    return tween(ms,()=>{});
  }

  function tween(ms, fn) {
    const start = elapsed, duration = (reduced ? Math.min(ms, 350) : ms)/1000;
    return new Promise(resolve => {
      waits.add({start,duration,fn,resolve});
    });
  }

  function wheelMarkup() {
    let result = '<circle cx="300" cy="300" r="284" class="bd-orbit"/><circle cx="300" cy="300" r="274" class="bd-orbit"/>';
    result += '<circle cx="300" cy="300" r="188" class="bd-orbit"/><circle cx="300" cy="300" r="176" class="bd-orbit"/>';
    for (let i=0; i<144; i++) {
      const a=i*Math.PI/72, major=i%12===0, r=major?258:267;
      result += `<line x1="${300+Math.sin(a)*r}" y1="${300-Math.cos(a)*r}" x2="${300+Math.sin(a)*274}" y2="${300-Math.cos(a)*274}" class="bd-tick ${major?'major':''}"/>`;
    }
    SIGNS.forEach(([glyph,name],i) => {
      const a = i*Math.PI/6, b = a-Math.PI/12;
      result += `<g class="bd-sign ${i===6?'libra':''}" data-sign="${i}">
        <line x1="${300+Math.sin(b)*188}" y1="${300-Math.cos(b)*188}" x2="${300+Math.sin(b)*258}" y2="${300-Math.cos(b)*258}" class="bd-tick"/>
        <g transform="translate(${300+Math.sin(a)*224} ${300-Math.cos(a)*224}) rotate(${i*30})">
          <text class="bd-glyph" y="1">${glyph}</text><text class="bd-sign-name" y="23">${name}</text>
        </g></g>`;
    });
    // A quiet compass inside the astrolabe.
    MK.BirthdaySky.constellations.forEach(([,vertices,bonds],i)=>{
      const a=i*Math.PI/6,cx=300+Math.sin(a)*144,cy=300-Math.cos(a)*144;
      result+=`<g class="bd-mini-constellation" transform="translate(${cx} ${cy}) rotate(${i*30})">`;
      bonds.forEach(([a,b])=>{const A=vertices[a],B=vertices[b];result+=`<line x1="${A[0]*19}" y1="${A[1]*19}" x2="${B[0]*19}" y2="${B[1]*19}"/>`;});
      vertices.forEach(([x,y])=>{result+=`<circle cx="${x*19}" cy="${y*19}" r="1.5"/>`;});
      result+='</g>';
    });
    return result;
  }

  function markup() {
    return `<canvas id="bd-sky" aria-hidden="true"></canvas><div class="bd-grain" aria-hidden="true"></div>
      <div class="bd-shell">
        <header class="bd-header">
          <div class="bd-brand"><span class="bd-brand-star" aria-hidden="true">✧</span><span>LÂU ĐÀI PHÉP THUẬT<small>MỘT CHƯƠNG RIÊNG DÀNH CHO EM</small></span></div>
          <button type="button" id="bd-sound" class="bd-sound" aria-label="Tắt nhạc nền" aria-pressed="true"><span aria-hidden="true">♫</span> <span id="bd-sound-label">Nhạc đang ngân</span></button>
        </header>
        <nav class="bd-steps" aria-label="Hành trình sinh nhật"><span data-step="1" aria-current="step">01 <b>Chòm sao</b></span><i></i><span data-step="2">02 <b>Ký ức</b></span><i></i><span data-step="3">03 <b>Điều ước</b></span></nav>

        <main class="bd-main">
          <section id="bd-zodiac" class="bd-scene bd-zodiac" aria-labelledby="bd-intro-title">
            <div class="bd-intro-copy">
              <p class="bd-eyebrow">CHƯƠNG II · SINH NHẬT GIỮA NHỮNG VÌ SAO</p>
              <h1 id="bd-intro-title" tabindex="-1">Có một vì sao<br>mang tên <em>em.</em></h1>
              <p class="bd-lead">Một góc trời nhỏ, dành tặng<br class="bd-desktop"> công chúa Minh Thư.</p>
              <div class="bd-dedication"><span>✧</span><div>MỘT BÍ MẬT CỦA BẦU TRỜI<small>Quay một vòng, để những vì sao bật mí.</small></div></div>
              <button type="button" id="bd-spin" class="bd-primary">✧ &nbsp; Đánh thức bầu trời <span aria-hidden="true">↗</span></button>
              <p id="bd-spin-hint" class="bd-small">Quay một vòng, xem bầu trời gửi đến em điều gì.</p>
            </div>
            <div class="bd-wheel-scene">
              <span class="bd-wheel-caption">THE SKY HAS A LITTLE SECRET FOR YOU</span>
              <div id="bd-wheel-zoom" class="bd-wheel-zoom">
                <div class="bd-wheel-aura" aria-hidden="true"></div>
                <div id="bd-wheel-rig" class="bd-wheel-rig">
                <div class="bd-gyro bd-gyro-one" aria-hidden="true"></div><div class="bd-gyro bd-gyro-two" aria-hidden="true"></div>
                <div class="bd-wheel-base" aria-hidden="true"></div><div class="bd-wheel-edge" aria-hidden="true"></div>
                <div class="bd-wheel-pointer" aria-hidden="true">✦</div>
                <svg id="bd-wheel" viewBox="0 0 600 600" role="img" aria-label="Vòng tròn 12 cung hoàng đạo">${wheelMarkup()}</svg>
                <div class="bd-wheel-center"><span id="bd-selected-glyph" aria-hidden="true">✧</span><p id="bd-selected-name" role="status">Dành riêng cho em</p><small id="bd-selected-sub">BẦU TRỜI ĐANG ĐỢI</small></div>
                </div>
              </div>
              <div class="bd-wheel-coordinates"><span>12 CHÒM SAO</span><span>MỘT LỜI CHÚC NHỎ</span></div>
            </div>
          </section>

          <section id="bd-memories" class="bd-scene bd-memories" hidden aria-labelledby="bd-memory-title">
            <div class="bd-memory-heading"><div><p class="bd-eyebrow">LIBRA · CHÒM SAO CỦA CÔNG CHÚA</p><h2 id="bd-memory-title" tabindex="-1">Những miền <em>lấp lánh.</em></h2></div><p id="bd-progress" role="status"><b>00</b> / ${TOTAL} <small>ký ức được thắp sáng</small></p></div>
            <div class="bd-memory-layout">
              <div class="bd-map-column">
                <div class="bd-map" id="bd-map" role="group" aria-label="Chòm sao 3D, chạm từng ngôi sao để mở ${TOTAL} kỷ niệm">
                  <canvas id="bd-map-space" aria-hidden="true"></canvas>
                  <svg viewBox="0 0 600 400" aria-hidden="true"><defs><filter id="bd-line-glow"><feGaussianBlur stdDeviation="2"/></filter></defs>
                    ${EDGES.map(([a,b],i)=>`<line id="bd-edge-${i}" x1="${POINTS[a][0]}" y1="${POINTS[a][1]}" x2="${POINTS[b][0]}" y2="${POINTS[b][1]}" class="bd-constellation-line"/>`).join('')}
                    <text x="40" y="70" class="bd-map-decoration">✧</text><text x="543" y="342" class="bd-map-decoration">✧</text><circle cx="518" cy="56" r="2" fill="#b9a5d3"/>
                  </svg>
                  ${POINTS.map(([x,y],i)=>`<button type="button" class="bd-star-node" data-memory="${i}" style="left:${x/6}%;top:${y/4}%" aria-label="Kỷ niệm ${i+1}: ${MEMORIES[i][0]}" aria-pressed="false"><span aria-hidden="true">✦</span><small>${String(i+1).padStart(2,'0')}</small></button>`).join('')}
                </div>
                <p class="bd-map-label">♎ &nbsp; THIÊN BÌNH <span>THE SCALES</span></p>
                <p class="bd-map-hint">Chạm vào từng vì sao.<br>Rê chuột để nghiêng bầu trời 3D.</p>
              </div>
              <figure id="bd-memory-card" class="bd-memory-card">
                <div class="bd-film-top"><span>MINH THƯ · THE LITTLE THINGS</span><span id="bd-film-number">✧</span></div>
                <div class="bd-photo" id="bd-photo">
                  <img id="bd-photo-wash" alt="" aria-hidden="true" hidden><img id="bd-photo-img" alt="" hidden>
                  <div id="bd-photo-empty" class="bd-photo-empty"><span>✧</span><p>Một chạm, một miền nhớ.</p><small>Chọn một ngôi sao để mở kỷ niệm đầu tiên</small></div>
                </div>
                <figcaption aria-live="polite" aria-atomic="true"><p id="bd-memory-kicker" class="bd-eyebrow">NHỮNG ĐIỀU BÉ NHỎ, ĐƯỢC GIỮ RẤT LÂU</p><h3 id="bd-photo-title">Có những khoảnh khắc…</h3><p id="bd-photo-quote">…chỉ cần nhớ lại thôi, cũng đủ làm một ngày trở nên ấm áp.</p></figcaption>
                <button type="button" id="bd-back-stars" class="bd-text-button">↑ &nbsp; Chọn ngôi sao tiếp theo</button>
              </figure>
            </div>
            <div class="bd-memory-next"><span id="bd-memory-help">${TOTAL} vì sao đang chờ được em đánh thức.</span><button type="button" id="bd-gather" class="bd-primary" disabled>Thả những vì sao &nbsp; ↗</button></div>
          </section>

          <section id="bd-meteors" class="bd-scene bd-ritual" hidden aria-labelledby="bd-meteor-title"><span class="bd-ritual-symbol" aria-hidden="true">✧</span><p class="bd-eyebrow">MƯA SAO BĂNG DÀNH RIÊNG CHO EM</p><h2 id="bd-meteor-title" tabindex="-1">Bầu trời đang<br><em>lắng nghe.</em></h2><p class="bd-lead">Nhắm mắt một chút.<br>Giữ trong tim điều em mong nhất, công chúa nhé.</p><button type="button" id="bd-open-wish" class="bd-primary" hidden>Em đã có một điều ước &nbsp; ↗</button></section>

          <section id="bd-wish" class="bd-scene bd-wish-scene" hidden aria-labelledby="bd-wish-title">
            <div class="bd-wish-intro"><span class="bd-letter-star" aria-hidden="true">✧</span><p class="bd-eyebrow">MỘT LÁ THƯ GỬI ĐẾN VŨ TRỤ</p><h2 id="bd-wish-title" tabindex="-1">Viết một điều ước,<br><em>gửi cùng sao trời.</em></h2><p class="bd-lead">Không cần là một điều lớn lao.<br>Chỉ cần là điều khiến em hạnh phúc.</p><p class="bd-wish-signature">Một lá thư nhỏ dưới bầu trời đêm.</p></div>
            <form id="bd-wish-form" class="bd-wish-form">
              <div class="bd-letter-top"><span>GỬI NHỮNG VÌ SAO</span><span aria-hidden="true">♎</span></div>
              <label for="bd-wish-name">Người gửi</label><input id="bd-wish-name" name="name" value="Công chúa Minh Thư" maxlength="80" required autocomplete="name">
              <label for="bd-wish-text">Sinh nhật này, em ước…</label><textarea id="bd-wish-text" name="wish" rows="5" maxlength="2000" required placeholder="Viết điều em mong trong tuổi mới…" aria-describedby="bd-wish-privacy bd-wish-status"></textarea>
              <div class="bd-letter-bottom"><span>Một điều giản dị cũng được.</span><output id="bd-wish-count" for="bd-wish-text">0 / 2000</output></div>
              <p id="bd-wish-privacy" class="bd-privacy">Điều ước sẽ được lưu và gửi đến người chuẩn bị món quà này cho em, không hiển thị công khai.</p>
              <button type="submit" id="bd-send-wish" class="bd-primary">Gửi điều ước lên trời sao &nbsp; ✧</button>
              <p id="bd-wish-status" class="bd-form-status" role="status" aria-live="polite"></p>
            </form>
          </section>

          <section id="bd-casting" class="bd-scene bd-casting" hidden aria-labelledby="bd-casting-title">
            <p class="bd-eyebrow">PHÉP THUẬT CUỐI CÙNG CỦA MIU</p><h2 id="bd-casting-title" tabindex="-1">Gửi điều ước của em<br><em>về phía những vì sao.</em></h2>
            <div class="bd-casting-stage"><div class="bd-spell-floor" aria-hidden="true"></div>
              <canvas id="bd-casting-cat" width="384" height="384" role="img" aria-label="Miu vung đũa phép đưa lá thư bay lên"></canvas>
              <div id="bd-flight" class="bd-flight"><div class="bd-envelope"><div class="bd-envelope-back"></div><div class="bd-envelope-paper"><span>ĐIỀU ƯỚC CỦA CÔNG CHÚA</span><p id="bd-flight-words"></p></div><div class="bd-envelope-front"></div><div class="bd-envelope-flap"></div><span class="bd-envelope-seal">✧</span></div></div>
              <div class="bd-spell-stars" aria-hidden="true">✦ &nbsp; · &nbsp; ✧ &nbsp; · &nbsp; ✦</div>
            </div><p id="bd-casting-status" class="bd-lead" role="status">Điều ước đã được lưu. Miu đang chuẩn bị phép thuật…</p>
          </section>

          <section id="bd-ending" class="bd-scene bd-ending" hidden aria-labelledby="bd-ending-title">
            <p class="bd-eyebrow">ĐIỀU ƯỚC ĐÃ ĐẾN VỚI TRỜI SAO</p><h2 id="bd-ending-title" tabindex="-1">Và có một lá thư<br><em>dành riêng cho em.</em></h2>
            <button type="button" id="bd-open-letter" class="bd-gift-envelope" aria-expanded="false" aria-controls="bd-personal-letter"><span class="bd-gift-to">GỬI CÔNG CHÚA MINH THƯ</span><span class="bd-gift-seal" aria-hidden="true">♥</span><span class="bd-gift-hint">Chạm để mở lá thư anh gửi</span></button>
            <article id="bd-personal-letter" class="bd-personal-letter" hidden aria-labelledby="bd-letter-title"><span class="bd-letter-flower" aria-hidden="true">✧</span><p class="bd-eyebrow">VÀI DÒNG GỬI EM</p><h3 id="bd-letter-title" tabindex="-1">Gửi Minh Thư,</h3><div id="bd-personal-words">${PERSONAL_LETTER.map(p=>`<p>${p}</p>`).join('')}</div><p class="bd-letter-signature">Chúc em một ngày thật vui,<br><span>Minh Quy.</span></p><div class="bd-letter-ps">CHÚC MỪNG SINH NHẬT MINH THƯ ✧</div></article>
            <div class="bd-ending-actions"><button type="button" id="bd-revisit" class="bd-text-button">↺ &nbsp; Ngắm lại những kỷ niệm</button><button type="button" id="bd-replay" class="bd-text-button">Xem lại từ đầu</button></div><p class="bd-sign-off">MỘT MÓN QUÀ NHỎ · MINH QUY</p>
          </section>
        </main>

        <footer class="bd-footer"><div class="bd-guardian"><img id="bd-cat" alt="Miu, vệ sĩ mèo của công chúa" width="72" height="72"><div><p class="bd-cat-name">MIU · VỆ SĨ CỦA CÔNG CHÚA <span>✦</span></p><p id="bd-cat-says" role="status">Công chúa thử bấm nút này nhé. Miu có một điều nhỏ muốn cho người xem.</p></div></div><span class="bd-footer-mark">MỘT ĐÊM ĐÁNG NHỚ <span>✧</span></span></footer>
      </div>`;
  }

  function setPhase(next, scene, step) {
    phase = next;
    root.dataset.phase = next;
    if (scene) {
      root.querySelectorAll('.bd-scene').forEach(el => { el.hidden = el.id !== scene; });
      root.scrollTop = 0;
    }
    if (step) root.querySelectorAll('[data-step]').forEach(el => {
      if (+el.dataset.step === step) el.setAttribute('aria-current','step'); else el.removeAttribute('aria-current');
      el.classList.toggle('done', +el.dataset.step < step);
    });
  }
  function say(text) { $('bd-cat-says').textContent = text; }
  function focusHeading(id) { $(id).focus({preventScroll:true}); }
  function syncSound() {
    const enabled = MK.Audio.enabled;
    $('bd-sound').setAttribute('aria-pressed', String(enabled));
    $('bd-sound').setAttribute('aria-label', enabled?'Tắt nhạc nền':'Bật nhạc nền');
    $('bd-sound-label').textContent = enabled?'Nhạc đang ngân':'Bật nhạc nhé';
    $('btn-sound').classList.toggle('off',!enabled);
    $('btn-sound').textContent=enabled?'🔊':'🔇';
  }

  async function spin() {
    if (phase !== 'invitation') return;
    MK.Audio.unlock(); MK.Audio.birthday(); syncSound();
    setPhase('charging');
    $('bd-spin').disabled = true;
    $('bd-spin').textContent = 'Những vì sao đang tìm em…';
    $('bd-spin-hint').textContent = 'Đợi một chút nhé, phép thuật sắp xảy ra rồi.';
    if (window.innerWidth<=760) $('bd-wheel-zoom').scrollIntoView({block:'center',behavior:reduced?'instant':'smooth'});
    say('Để thần xem nào… giữa mười hai chòm sao, đâu là chòm sao của công chúa nhỉ?');
    MK.Audio.whoosh();MK.Audio.sparkle(8);
    if (!await pause(1800)) return;
    setPhase('spinning');
    let lastSign = -1;
    const updateWheel = degrees => {
      $('bd-wheel').style.transform = `translateZ(14px) rotate(${degrees}deg)`;
      const index = ((Math.round(-degrees/30)%12)+12)%12;
      if (index !== lastSign) {
        lastSign = index;
        $('bd-selected-glyph').textContent = SIGNS[index][0];
        $('bd-selected-name').textContent = SIGNS[index][1];
        if (!reduced) MK.Audio.key();
      }
    };
    // Ease in AND out; zero velocity/acceleration at both ends of the six turns.
    const neighbour = 6*360-7*30;
    if (!await tween(7400,p=>updateWheel(neighbour*MK.BirthdaySky.smooth(p)))) return;
    setPhase('near-miss');
    $('bd-selected-sub').textContent = 'Ơ… LỆCH MỘT CHÚT RỒI!';
    say('Ơ kìa, Bọ Cạp sao? Hình như trời sao đang trêu thần… Chờ một chút, phép thuật vẫn chưa kết thúc đâu ạ!');
    if (!await pause(1800)) return;
    setPhase('correcting');
    MK.Audio.sparkle(5);
    if (!await tween(1100,p=>updateWheel(neighbour+30*(1+2.4*Math.pow(p-1,3)+1.4*Math.pow(p-1,2)))) ) return;
    updateWheel(neighbour+30);
    $('bd-wheel-zoom').classList.add('found');
    $('bd-selected-sub').textContent = 'ĐÚNG LÀ CÔNG CHÚA RỒI';
    $('bd-spin').textContent = '♎\uFE0E Thiên Bình · Chính là em';
    say('Là Thiên Bình rồi! Công chúa đến gần một chút nhé, có vài kỷ niệm đang chờ trong những điểm sáng này.');
    MK.Audio.chime();
    if (!await pause(1900)) return;
    setPhase('zooming');
    $('bd-wheel-zoom').classList.add('zooming');
    if (!await pause(1900)) return;
    openMemories();
  }

  function openMemories() {
    skyTransition=null;
    $('bd-memories').inert=false;
    setPhase('memories','bd-memories',2);
    spatial.prepareMap(elapsed);
    say('Công chúa chạm vào từng điểm sáng nhé. Mỗi điểm sẽ mở một bức ảnh và một lời nhắn nhỏ.');
    focusHeading('bd-memory-title');
  }

  function updateMap() {
    root.querySelectorAll('[data-memory]').forEach(el => {
      const i = +el.dataset.memory;
      el.classList.toggle('visited',visited.has(i));
      el.classList.toggle('selected',selected===i);
      el.setAttribute('aria-pressed',String(selected===i));
      el.setAttribute('aria-label', `Kỷ niệm ${i+1}: ${MEMORIES[i][0]}${visited.has(i)?', đã xem':''}`);
    });
    EDGES.forEach(([a,b],i) => $(`bd-edge-${i}`).classList.toggle('lit',visited.has(a)&&visited.has(b)));
    $('bd-progress').querySelector('b').textContent = String(visited.size).padStart(2,'0');
    const full = visited.size===TOTAL;
    $('bd-gather').disabled = !full;
    $('bd-memory-help').textContent = full?`Đủ ${TOTAL} vì sao. Mình ngắm sao băng nhé.`:`Còn ${TOTAL-visited.size} vì sao đang chờ em.`;
    $('bd-back-stars').textContent = full?'↑ Ngắm lại chòm sao':'↑ Chọn ngôi sao tiếp theo';
    if (full) say('Mười mảnh ký ức đã sáng lên rồi! Công chúa có muốn cùng thần thả chúng thành một trận mưa sao băng không?');
  }

  async function selectMemory(index) {
    if (phase!=='memories') return;
    selected = index; visited.add(index); updateMap();
    MK.Audio.sparkle(2);
    const [title,quote] = MEMORIES[index];
    $('bd-photo-title').textContent = title;
    $('bd-photo-quote').textContent = quote;
    $('bd-memory-kicker').textContent = `KÝ ỨC ${String(index+1).padStart(2,'0')} / ${TOTAL}`;
    $('bd-film-number').textContent = String(index+1).padStart(2,'0');
    if (window.innerWidth<=760) $('bd-memory-card').scrollIntoView({block:'start',behavior:reduced?'instant':'smooth'});
    const img = $('bd-photo-img'), wash = $('bd-photo-wash'), empty = $('bd-photo-empty');
    img.hidden = true; wash.hidden = true; empty.hidden = false;
    empty.querySelector('p').textContent = 'Đang mở một miền nhớ…';
    empty.querySelector('small').textContent = '';
    const id = run;
    const files = await manifest;
    if (run!==id || selected!==index) return;
    const showMissing = () => {
      if (run!==id || selected!==index) return;
      img.hidden = true; wash.hidden = true; empty.hidden = false;
      empty.querySelector('p').textContent = 'Một khoảng trời để dành.';
      empty.querySelector('small').textContent = 'Ảnh kỷ niệm này đang chờ được thêm vào.';
    };
    if (!files.includes(index+1)) { showMissing(); return; }
    const source = `${index+1}.jpg`, preloader = new Image();
    preloader.onload = () => {
      if (run!==id || selected!==index) return;
      img.src = source; img.alt = `Công chúa Minh Thư — ${title}`;
      wash.src = source; img.hidden = false; wash.hidden = false; empty.hidden = true;
      if (!reduced) img.animate([{opacity:0,transform:'scale(1.04)'},{opacity:1,transform:'scale(1)'}],{duration:850,easing:'ease-out'});
    };
    preloader.onerror = showMissing;
    preloader.src = source;
  }

  async function gather() {
    if (phase!=='memories' || visited.size!==TOTAL) return;
    $('bd-gather').disabled = true;
    const memories=[];
    root.querySelectorAll('[data-memory]').forEach((el,i)=>{
      const p=el.getBoundingClientRect();
      memories.push({x:(p.left+p.width/2)/width,y:(p.top+p.height/2)/height,localX:POINTS[i][0],localY:POINTS[i][1]});
    });
    skyTransition=MK.BirthdaySky.createTransition({width,height,memories,edges:EDGES,stars,reduced});
    meteors=[];meteorCredit=0;
    gatherAt = elapsed;
    gatherScroll=root.scrollTop;
    setPhase('gathering');
    $('bd-memories').inert=true;
    say('Công chúa nhìn lên nhé. Mười hai chòm sao đang cùng chuyển mình, để những điểm sáng nối thành một cơn mưa.');
    MK.Audio.whoosh();
    if (!await pause(skyTransition.duration*1000)) return;
    setPhase('meteors','bd-meteors',3);
    MK.Audio.chime();
    say('Sao băng đến rồi. Công chúa cứ thong thả nghĩ một điều mình mong nhé, Miu chờ ở đây.');
    focusHeading('bd-meteor-title');
    if (!await pause(4200)) return;
    $('bd-open-wish').hidden = false;
  }

  function openWish() {
    if (phase!=='meteors') return;
    setPhase('wish','bd-wish',3);
    say('Mời công chúa viết điều ước vào lá thư này. Thần sẽ chuyển nó đến người đã chuẩn bị bầu trời hôm nay cho người.');
    focusHeading('bd-wish-title');
    if (window.innerWidth>760) $('bd-wish-text').focus({preventScroll:true});
  }

  function updateDraft() {
    const wish=$('bd-wish-text').value, name=$('bd-wish-name').value;
    $('bd-wish-count').textContent = `${wish.length} / 2000`;
    $('bd-wish-text').setCustomValidity('');
    $('bd-wish-name').setCustomValidity('');
    // Reuse a request ID after network failure, but not after editing the letter.
    if (submission && (submission.wish!==wish.trim() || submission.name!==name.trim())) submission=null;
    try { sessionStorage.setItem(DRAFT_KEY,JSON.stringify({wish,name,submission})); } catch (e) { /* drafts are optional */ }
  }

  async function flyWish(wish) {
    // This sequence runs only after a durable server receipt, never while saving.
    setPhase('casting','bd-casting',3);
    castingAt=elapsed;flightAt=0;
    $('bd-flight').classList.remove('sealed','flying');
    $('bd-flight-words').textContent=wish;
    $('bd-casting-status').textContent='Điều ước đã được lưu. Miu đang chuẩn bị phép thuật…';
    castingCat=new MK.Kitty.Actor();castingCat.x=192;castingCat.y=326;castingCat.scale=2;castingCat.auraPulse=1;
    castingCat.setClip('raise');
    say('Điều ước đã được lưu rồi. Đợi Miu một chút nhé, mình sẽ gửi lá thư lên cùng những vì sao.');
    focusHeading('bd-casting-title');
    MK.Audio.sparkle(7);
    if (!await pause(1400)) return;
    $('bd-flight').classList.add('sealed');
    $('bd-casting-status').textContent='Miu gấp thư lại, thêm một chút phép màu…';
    castingCat.setClip('cast');MK.Audio.chime();
    if (!await pause(1200)) return;
    setPhase('letter-flight');flightAt=elapsed;
    $('bd-flight').classList.add('flying');
    $('bd-casting-status').textContent='Lá thư của em đang bay cùng những vì sao.';
    say('Thư bay lên rồi kìa. Mong điều công chúa vừa viết sẽ có ngày thành thật.');
    castingCat.setClip('cheer');MK.Audio.whoosh();MK.Audio.sparkle(12);
    for(let i=0;i<(reduced?6:70);i++)addMeteor(i*.025);
    if (!await pause(4300)) return;
    castingCat=null;
    setPhase('ending','bd-ending',3);
    say('Gửi xong rồi. Còn một lá thư nữa, Minh Quy nhờ Miu đưa cho công chúa.');
    MK.Audio.chime();focusHeading('bd-ending-title');
  }

  function openPersonalLetter() {
    if(phase!=='ending')return;
    $('bd-open-letter').setAttribute('aria-expanded','true');
    $('bd-open-letter').hidden=true;
    $('bd-personal-letter').hidden=false;
    $('bd-ending').classList.add('letter-open');
    $('bd-ending-title').innerHTML='Chúc mừng sinh nhật,<br><em>công chúa Minh Thư.</em>';
    say('Miu để công chúa đọc thư nhé. Chúc Minh Thư một sinh nhật thật vui.');
    MK.Audio.sparkle(5);
    $('bd-personal-letter').scrollIntoView({block:'start',behavior:reduced?'instant':'smooth'});
    $('bd-letter-title').focus({preventScroll:true});
  }

  async function sendWish(event) {
    event.preventDefault();
    if (submitting || phase!=='wish') return;
    const name=$('bd-wish-name').value.trim(), wish=$('bd-wish-text').value.trim();
    if (!name || !wish) {
      const input = $(name?'bd-wish-text':'bd-wish-name');
      input.setCustomValidity(name?'Công chúa viết một điều ước trước khi gửi nhé.':'Điền tên người gửi nhé.');
      input.reportValidity(); return;
    }
    const button=$('bd-send-wish'), status=$('bd-wish-status');
    if (location.protocol==='file:') {
      status.textContent='Hãy mở trang qua server để gửi điều ước. Lá thư vẫn được giữ ở đây.';
      return;
    }
    if (!submission) submission={requestId: typeof crypto.randomUUID==='function'?crypto.randomUUID():`wish-${Date.now()}-${Math.random().toString(36).slice(2)}`,name,wish};
    updateDraft();
    submitting=true; button.disabled=true;
    $('bd-wish-text').readOnly=true; $('bd-wish-name').readOnly=true;
    button.textContent='Đang gửi lá thư…'; status.textContent='';
    $('bd-wish-form').setAttribute('aria-busy','true');
    const id=run, controller=new AbortController();
    let saved=false;
    const abort = () => controller.abort();
    requestController.signal.addEventListener('abort',abort,{once:true});
    const timeout=setTimeout(abort,12000);
    try {
      const response=await fetch(MK.WishAPI.endpoint,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',body:JSON.stringify(submission),signal:controller.signal});
      const data=await response.json();
      if (!response.ok || !data.ok || !data.id) throw new Error('not-saved');
      if (id!==run) return;
      try { sessionStorage.removeItem(DRAFT_KEY); } catch (e) { /* optional */ }
      saved=true;
    } catch (error) {
      if (id!==run) return;
      status.textContent='Lá thư chưa được xác nhận đã lưu. Nội dung vẫn còn nguyên; công chúa thử gửi lại khi kết nối ổn định nhé.';
      button.textContent='Gửi lại điều ước ✧';
    } finally {
      clearTimeout(timeout);
      if (requestController) requestController.signal.removeEventListener('abort',abort);
      if (id===run) {
        submitting=false; button.disabled=false;
        $('bd-wish-text').readOnly=false; $('bd-wish-name').readOnly=false;
        $('bd-wish-form').removeAttribute('aria-busy');
      }
    }
    if(saved && id===run) await flyWish(wish);
  }

  function resize() {
    if (phase==='off') return;
    const canvas=$('bd-sky'), dpr=Math.min(window.devicePixelRatio||1,2);
    width=window.innerWidth; height=window.innerHeight;
    canvas.width=Math.round(width*dpr); canvas.height=Math.round(height*dpr);
    canvas.getContext('2d').setTransform(dpr,0,0,dpr,0,0);
  }
  function addMeteor(delay=0) {
    if(meteors.length>=(reduced?18:width<760?165:240))return;
    const depth=.35+Math.random()*.9;
    meteors.push({x:.08+Math.random()*1.5,y:-.3+Math.random()*.95,t:-delay,life:2.2+Math.random()*1.3,speed:(300+Math.random()*360)*depth,length:(140+Math.random()*240)*depth,depth});
  }

  function drawSpell(ctx,dt) {
    if(!castingCat)return;
    const catCanvas=$('bd-casting-cat'), g=catCanvas.getContext('2d');
    g.clearRect(0,0,384,384);castingCat.update(dt);castingCat.draw(g);
    const catRect=catCanvas.getBoundingClientRect(), wand=castingCat.wandWorld();
    const sx=catRect.left+wand.x*catRect.width/384,sy=catRect.top+wand.y*catRect.height/384;
    const letter=$('bd-flight').getBoundingClientRect();
    const tx=letter.left+letter.width/2,ty=letter.top+letter.height/2;
    const count=reduced?9:72;
    for(let i=0;i<count;i++) {
      const p=((elapsed-castingAt)*.65+i/count)%1;
      const spread=Math.sin(p*Math.PI)*(18+i%8*4);
      const x=sx+(tx-sx)*p+Math.cos(p*TAU*2+i)*spread;
      const y=sy+(ty-sy)*p-Math.sin(p*Math.PI)*65+Math.sin(p*TAU*2+i)*spread*.45;
      ctx.globalAlpha=Math.sin(p*Math.PI)*.85;
      ctx.fillStyle=i%4===0?'#dec4ff':'#ffe5ae';
      ctx.beginPath();ctx.arc(x,y,1.3+i%3*.6,0,Math.PI*2);ctx.fill();
    }
    if(phase==='letter-flight') {
      const progress=clamp((elapsed-flightAt)/(reduced ? .4 : 3.8));
      for(let i=0;i<(reduced?8:72);i++) {
        const p=clamp(progress*1.35-i*.003),a=i*2.4;
        const x=width*.52+(width*.17)*p+Math.cos(a+elapsed*1.5)*(1-p)*width*.2;
        const y=height*.6-height*.62*p+Math.sin(a+elapsed)*(1-p)*height*.16;
        ctx.globalAlpha=Math.sin(Math.PI*p)*.95;ctx.fillStyle=i%3?'#ffe6b1':'#c8d8ff';
        ctx.fillRect(x,y,2+i%2,2+i%2);
        ctx.strokeStyle='#e9d8ff60';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-4,y+12+progress*22);ctx.stroke();
      }
    }
    ctx.globalAlpha=1;
  }
  function draw(now) {
    if (phase==='off') return;
    if(document.hidden){previous=0;frame=requestAnimationFrame(draw);return;}
    const workAt=profiling?performance.now():0;
    const interval=previous?now-previous:0;
    const dt=Math.min(interval/1000,.1); previous=now; elapsed+=dt;
    // One RAF clock for wheel, dialogue beats, constellations and their hand-off.
    for(const job of waits) {
      const p=clamp((elapsed-job.start)/job.duration);job.fn(p);
      if(p===1){waits.delete(job);job.resolve(true);}
    }
    const ctx=$('bd-sky').getContext('2d');
    ctx.clearRect(0,0,width,height);
    const collecting=phase==='gathering', time=elapsed-gatherAt;
    if(collecting)root.scrollTop=gatherScroll*(1-MK.BirthdaySky.smooth(time/(reduced?.2:1.1)));
    const transitionTime=reduced?time/.35*7.6:time;
    const starAlpha=skyTransition?(1-MK.BirthdaySky.smooth(transitionTime/.8))*.9+MK.BirthdaySky.smooth((transitionTime-5.5)/3)*.7:1;
    for (const s of stars) {
      const shimmer=reduced ? .65 : .38+.4*(.5+.5*Math.sin(elapsed*s.speed+s.p));
      ctx.fillStyle=`rgba(${s.blue?'178,194,237':'244,224,181'},${shimmer*starAlpha})`;
      const x=s.x*width,y=s.y*height;
      ctx.beginPath();ctx.arc(x,y,s.r,0,Math.PI*2);ctx.fill();
      if(s.r>1.4) {ctx.fillRect(x-4,y-.4,8,.8);ctx.fillRect(x-.4,y-4,.8,8);}
    }
    if(spatial)spatial.draw(ctx,elapsed,dt,phase);
    if(skyTransition)skyTransition.draw(ctx,time,width,height);
    if (['gathering','meteors','wish','casting','letter-flight','ending'].includes(phase)) {
      const intense=['gathering','meteors','casting','letter-flight'].includes(phase);
      const ramp=collecting?MK.BirthdaySky.smooth((transitionTime-4.7)/2.4):1;
      const rate=(reduced?.8:intense?58:22)*ramp;
      meteorCredit+=dt*rate;
      while(meteorCredit>=1){addMeteor();meteorCredit--;}
      meteors=meteors.filter(m=>m.t<m.life);
      meteors.forEach(m=>{
        m.t+=dt;if(m.t<0) return;
        const p=m.t/m.life,x=m.x*width-m.t*m.speed*.86,y=m.y*height+m.t*m.speed*.51;
        const length=(reduced?40:m.length)*Math.sin(Math.PI*clamp(p));
        const alpha=Math.sin(Math.PI*clamp(p))*(reduced ? .3 : .95);
        MK.BirthdaySky.meteor(ctx,x,y,length,alpha,1.1+m.depth);
      });
    }
    if(['casting','letter-flight'].includes(phase))drawSpell(ctx,dt);
    if(profiling && interval>0 && !document.hidden) {
      frameStats.push({phase,interval,cost:performance.now()-workAt,time:elapsed});
      if(frameStats.length>12000)frameStats.shift();
    }
    frame=requestAnimationFrame(draw);
  }

  async function loadManifest(signal) {
    if (location.protocol!=='file:' && !MK.WishAPI.staticMemories) {
      try {
        const response=await fetch('api/memories',{signal});
        if(response.ok) {
          const data=await response.json();
          if(Array.isArray(data.available)) return data.available;
        }
      } catch(e) { /* A static preview can still display bundled photographs. */ }
    }
    return Array.from({length:TOTAL},(_,i)=>i+1);
  }

  function reset() {
    run++;
    phase='off';
    cancelAnimationFrame(frame);
    waits.forEach(job=>job.resolve(false));waits.clear();
    if(requestController) requestController.abort();
    requestController=null;
    MK.Audio.stopBirthday();
    if(spatial)spatial.destroy();spatial=null;castingCat=null;
    skyTransition=null;
    window.removeEventListener('resize',resize);
    document.removeEventListener('visibilitychange',visibilityChanged);
    document.body.classList.remove('birthday-active');
    if(root) {root.hidden=true;root.classList.remove('bd-arrived');}
  }

  function start(options={}) {
    reset();
    onReplay=options.onReplay;
    root=$('birthday');root.innerHTML=markup().replace(/♎(?!\uFE0E)/g,'♎\uFE0E');root.hidden=false;
    reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    visited=new Set();selected=-1;submitting=false;submission=null;
    elapsed=0;previous=0;meteors=[];skyTransition=null;meteorCredit=0;frameStats=[];
    profiling=new URLSearchParams(location.search).get('profile')==='frames';
    requestController=new AbortController();
    manifest=loadManifest(requestController.signal);
    stars=Array.from({length:window.innerWidth<600?170:270},()=>({x:Math.random(),y:Math.random(),r:.35+Math.random()*1.35,p:Math.random()*7,speed:.25+Math.random()*.55,blue:Math.random()<.3}));
    document.body.classList.add('birthday-active');
    setPhase('invitation','bd-zodiac',1);
    $('bd-cat').src=MK.ASSETS.kitty;
    spatial=MK.BirthdaySpace.create({root,points:POINTS,depths:DEPTHS,edges:EDGES,reduced});
    $('bd-spin').addEventListener('click',spin);
    $('bd-sound').addEventListener('click',()=>{MK.Audio.unlock();MK.Audio.toggle();syncSound();});
    root.querySelectorAll('[data-memory]').forEach(el=>el.addEventListener('click',()=>selectMemory(+el.dataset.memory)));
    $('bd-back-stars').addEventListener('click',()=>{
      $('bd-map').scrollIntoView({block:'start',behavior:reduced?'instant':'smooth'});
      const next=POINTS.findIndex((_,i)=>!visited.has(i));
      root.querySelector(`[data-memory="${next<0?0:next}"]`).focus({preventScroll:true});
    });
    $('bd-gather').addEventListener('click',gather);
    $('bd-open-wish').addEventListener('click',openWish);
    $('bd-wish-form').addEventListener('submit',sendWish);
    $('bd-open-letter').addEventListener('click',openPersonalLetter);
    $('bd-wish-text').addEventListener('input',updateDraft);
    $('bd-wish-name').addEventListener('input',updateDraft);
    $('bd-revisit').addEventListener('click',()=>{openMemories();updateMap();});
    $('bd-replay').addEventListener('click',()=>{const replay=onReplay;reset();if(replay) replay();});
    try {
      const draft=JSON.parse(sessionStorage.getItem(DRAFT_KEY)||'null');
      if(draft && typeof draft.wish==='string' && typeof draft.name==='string') {
        $('bd-wish-text').value=draft.wish.slice(0,2000);$('bd-wish-name').value=draft.name.slice(0,80);
        if (draft.submission && typeof draft.submission.requestId==='string') submission=draft.submission;
        updateDraft();
      }
    } catch(e) { /* private browsing can disable storage */ }
    resize();window.addEventListener('resize',resize);
    document.addEventListener('visibilitychange',visibilityChanged);
    MK.Audio.birthday();syncSound();
    const id=run;
    requestAnimationFrame(()=>{if(id===run)root.classList.add('bd-arrived');});
    frame=requestAnimationFrame(draw);
    focusHeading('bd-intro-title');
  }
  function visibilityChanged(){previous=0;}
  return {start,reset,get active(){return phase!=='off';},get phase(){return phase;},
    get frameStats(){return frameStats.slice();},
    get sceneInfo(){return {memories:TOTAL,meteors:meteors.length,spatial:!!spatial,transition:skyTransition?.info||null};}};
})();
