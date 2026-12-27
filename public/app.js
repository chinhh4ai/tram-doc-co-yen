import { scene, welcome, teacherArt } from './art.js';
const $ = s => document.querySelector(s), app = $('#app');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const api = async (u, body) => { const r = await fetch('/api/' + u, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}); const j = await r.json(); if (!r.ok) throw Error(j.error); return j; };
const toast = m => { const t = $('#toast'); t.textContent = m; t.className = 'on'; clearTimeout(toast.t); toast.t = setTimeout(() => t.className = '', 3200); };
const attempt = f => async e => { e?.preventDefault?.(); try { await f(e); } catch (x) { toast(x.message); } };
const kinds = { 'van-hoc': 'Văn học', 'thong-tin': 'Thông tin' }, moods = { vui: 'Vui', 'xuc-dong': 'Xúc động', 'to-mo': 'Tò mò', 'bat-ngo': 'Bất ngờ' };
const states = { cho: 'Chờ cô xem', duyet: 'Đã duyệt', sua: 'Cần bổ sung' }, colors = ['#17564a', '#a8402f', '#7a5a10', '#2f5f8a', '#8a3f66', '#5b5a1f', '#37706b', '#5a4a86'];
let S, filter = { q: '', theme: '', kind: '', mode: '' };
const load = async () => { S = await api('boot'); };
const go = h => location.hash === h ? render() : location.hash = h;

function nav() {
  const t = S.me?.role === 'teacher', cur = location.hash || '#/';
  const L = t ? [['#/', 'Bảng của cô'], ['#/sach', 'Tủ sách'], ['#/khao-sat', 'Khảo sát']] : S.me ? [['#/', 'Hôm nay'], ['#/sach', 'Tủ sách'], ['#/nhat-ky', 'Nhật ký'], ['#/tham-tu', 'Thám tử thông tin']] : [];
  $('#nav').innerHTML = L.map(([h, n]) => `<a href="${h}" ${cur === h ? 'class="on" aria-current="page"' : ''}>${n}</a>`).join('') + (S.me ? `<button id="out">Thoát</button>` : '');
  $('#out')?.addEventListener('click', attempt(async () => { await api('logout', {}); await load(); go('#/'); })); $('#demo').hidden = !(S.demo && S.me?.id === S.sample?.id && S.me);
}
const label = b => ({ local: 'Đọc ngay', embed: 'Đọc trong khung', link: 'Mở trang nguồn', paper: 'Sách ở thư viện' })[b.mode];
const card = b => `<article class="book"><div class="cover" style="--c:${colors[b.theme - 1]}">${b.cover ? `<img src="${esc(b.cover)}" alt="" loading="lazy">` : scene(b.id, 0) || (b.photo ? `<img src="${esc(b.photo)}" alt="" loading="lazy">` : esc(b.title))}</div><div><h3>${esc(b.title)}</h3><small>${esc(b.author)}</small><small>${kinds[b.kind]} · ${esc(S.themes[b.theme - 1])}</small><div class="go"><a class="btn ${b.mode === 'local' || b.mode === 'embed' ? '' : 'alt'}" href="#/doc/${b.id}">${label(b)}</a></div></div></article>`;

function login() {
  const w = S.weeks[S.week - 1], tint = ['#17564a', '#b8432f', '#2f5f8a', '#8a3f66', '#8a5f0c', '#5a4a86'];
  const tag = s => { const p = s.alias.split(' '), last = p.pop(); return `<button data-id="${s.id}" aria-label="${esc(s.alias)}" style="--c:${tint[(s.id * 5) % 6]}"><i aria-hidden="true">${esc(last[0])}</i><span><small>${esc(p.join(' '))}</small><b>${esc(last)}</b></span></button>`; };
  app.innerHTML = `<section class="hero"><div class="heroin"><div class="say"><h1>Chào em,<br>hôm nay mình đọc gì?</h1><p>Mở một cuốn sách, gặp một người bạn mới. Cô Yến và cả lớp 4/9 đang chờ em ở trạm đọc.</p><a class="btn go" href="#chon-ten">Chọn tên của em</a><p class="week"><b>Nhiệm vụ tuần ${w.week}</b>${esc(w.task)}</p></div><div class="scene">${welcome()}</div></div></section>
  <section class="pick" id="chon-ten"><div class="pickhead"><h2>Em là bạn nào?</h2><label class="find"><span class="sr">Tìm tên của em</span><input id="find" type="search" autocomplete="off" placeholder="Gõ tên để tìm, ví dụ: Ngân"></label></div><div class="names">${S.students.map(tag).join('')}</div><p id="none" class="mut" hidden>Không thấy tên này. Em thử gõ lại hoặc hỏi cô nhé.</p>${S.sample ? `<p class="mut trial">Muốn xem thử? <button class="alt" data-id="${S.sample.id}">Mở tài khoản mẫu</button></p>` : ''}</section>
  <section class="cogiao"><div class="face">${teacherArt()}</div><div><h2>Góc của cô ${esc(S.teacher)}</h2><p>Giao nhiệm vụ tuần, đọc nhật ký và tặng sao cho các em.</p><form class="row"><label>Mã giáo viên<input name="pin" type="password" autocomplete="off" required></label><button>Vào bảng của cô</button></form></div></section>`;
  $('.go').onclick = e => { e.preventDefault(); $('#find').focus({ preventScroll: true }); $('#chon-ten').scrollIntoView(); };
  const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replaceAll('đ', 'd');
  $('#find').oninput = e => { let n = 0; app.querySelectorAll('.names button').forEach(b => { b.hidden = !plain(b.getAttribute('aria-label')).includes(plain(e.target.value.trim())); n += !b.hidden; }); $('#none').hidden = n > 0; };
  const enter = b => attempt(async () => { await api('login', b()); await load(); go('#/'); });
  app.querySelectorAll('[data-id]').forEach(b => b.onclick = enter(() => ({ role: 'student', id: +b.dataset.id })));
  const f = app.querySelector('form'); f.onsubmit = e => enter(() => ({ role: 'teacher', pin: f.pin.value }))(e);
}
const bar = (n, max, t) => `<div><b>${t}</b><div class="bar"><i style="width:${Math.min(100, n / max * 100)}%"></i></div><small>${n} trên ${max} văn bản</small></div>`;
async function home() {
  const { progress: p } = await api('my'), w = S.weeks[S.week - 1], sug = S.books.filter(b => (b.theme === w.theme || b.weeks.includes(w.week)) && b.mode !== 'paper').sort((a, b) => b.weeks.includes(w.week) - a.weeks.includes(w.week)).slice(0, 5);
  const goal = 53 * S.students.length;
  app.innerHTML = `<p class="hello">Chào ${esc(S.me.call)}, chúc em một buổi đọc thật vui!</p><section class="task"><div><p>Tuần ${w.week} · ${esc(S.themes[w.theme - 1])}</p><h1>${esc(w.task)}</h1></div><a class="btn" href="#/nhat-ky">Ghi nhật ký</a></section>
  <h2>Hành trình năm học của em</h2><div class="two"><div class="panel">${bar(p.lit, 35, 'Văn bản văn học')}<br>${bar(p.info, 18, 'Văn bản thông tin')}</div>
  <div class="panel"><span class="num">${p.stars} sao</span><p>${p.stars >= 30 ? 'Em đã đủ sao để nhận thẻ đặc quyền. Hãy báo cô nhé!' : `Thêm ${30 - p.stars} sao nữa là em nhận được thẻ đặc quyền.`}</p><b>Mục tiêu chung cả lớp</b><div class="bar"><i style="width:${S.classTotal / goal * 100}%"></i></div><small>Cả lớp đã đọc ${S.classTotal} trên ${goal} văn bản</small></div></div>
  <h2>Gợi ý cho tuần này</h2><div class="books">${sug.map(card).join('')}</div>`;
}
function shelf() {
  const o = (v, n, k) => `<option value="${v}" ${String(filter[k]) === String(v) ? 'selected' : ''}>${n}</option>`;
  app.innerHTML = `<h1>Tủ sách của lớp</h1><form class="filters"><input name="q" aria-label="Tìm sách" placeholder="Tìm tên sách, tác giả" value="${esc(filter.q)}"><select name="theme" aria-label="Chủ điểm">${o('', 'Mọi chủ điểm', 'theme')}${S.themes.map((t, i) => o(i + 1, t, 'theme')).join('')}</select><select name="kind" aria-label="Thể loại">${o('', 'Mọi thể loại', 'kind')}${Object.entries(kinds).map(([v, n]) => o(v, n, 'kind')).join('')}</select><select name="mode" aria-label="Cách đọc">${o('', 'Mọi cách đọc', 'mode')}${o('in', 'Đọc trên web', 'mode')}${o('link', 'Mở trang nguồn', 'mode')}${o('paper', 'Sách giấy', 'mode')}</select></form><div class="books" id="list"></div>`;
  const f = app.querySelector('form'), plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replaceAll('đ', 'd');
  const draw = () => { filter = Object.fromEntries(new FormData(f)); const r = S.books.filter(b => (!filter.theme || b.theme == filter.theme) && (!filter.kind || b.kind === filter.kind) && (!filter.mode || (filter.mode === 'in' ? ['local', 'embed'].includes(b.mode) : b.mode === filter.mode)) && plain(b.title + ' ' + b.author).includes(plain(filter.q)));
    $('#list').innerHTML = r.map(card).join('') || '<p>Chưa có sách phù hợp. Em thử bỏ bớt điều kiện lọc nhé.</p>'; };
  f.oninput = draw; f.onsubmit = e => e.preventDefault(); draw();
}
async function read(id) {
  const b = S.books.find(x => x.id === id); if (!b) return go('#/sach');
  const src = b.link ? `<a class="btn alt" href="${esc(b.link)}" target="_blank" rel="noopener noreferrer">Mở trang nguồn</a>` : '';
  const info = `<p class="mut">${esc(b.author)} · ${esc(b.source)}</p><p>${esc(b.desc)}</p>`, L = b.mode === 'local';
  app.innerHTML = `<div class="rhead"><a class="btn alt" href="#/sach">Về tủ sách</a><h1>${esc(b.title)}</h1></div>${L ? '' : info}<div id="r"></div><p class="row" style="margin-top:18px">${S.me.role === 'student' ? `<a class="btn" href="#/nhat-ky/${b.id}">Đọc xong, ghi nhật ký</a>` : ''}${src}</p>${L ? info : ''}`;
  const r = $('#r');
  if (b.mode === 'embed') { r.innerHTML = `${b.cover ? '<p class="mut">Bấm nút mở rộng màu vàng dưới bìa để bắt đầu, rồi bấm mũi tên để lật trang.</p>' : ''}<div class="reader"><iframe title="Khung đọc: ${esc(b.title)}" src="${esc(b.embed)}" sandbox="allow-scripts allow-same-origin" allow="fullscreen"></iframe></div>`; return; }
  if (b.mode !== 'local') return;
  const { pages, photos, words } = await api('story?id=' + encodeURIComponent(id)); let i = 0, fs = +(localStorage.getItem('co-chu') || 26);
  r.innerHTML = `<section class="storybook" tabindex="-1" aria-label="Sách tranh" style="--c:${colors[b.theme - 1]};--fs:${fs}px"><div class="tools"><button id="sp">Nghe đọc</button><button id="sm" aria-label="Chữ nhỏ hơn">A−</button><button id="lg" aria-label="Chữ to hơn">A+</button><button id="se" aria-pressed="false">Nền dịu mắt</button><button id="fu">Toàn màn hình</button><span id="n"></span></div><div class="spread" aria-live="polite"></div><div class="pager"><button id="pv">Trang trước</button><div class="dots">${pages.map((_, k) => `<button aria-label="Trang ${k + 1}"></button>`).join('')}</div><button id="nx">Trang sau</button></div></section>`;
  const bk = $('.storybook'), sp = $('.spread'), synth = window.speechSynthesis, stop = () => { synth?.cancel(); if ($('#sp')) $('#sp').textContent = 'Nghe đọc'; };
  const draw = dir => {
    stop(); const last = i === pages.length - 1, ph = photos[i], t = pages[i].replace(/^Cùng nghĩ nhé: /, ''), hard = Object.entries(words).filter(([w]) => t.toLowerCase().includes(w) && !pages.slice(0, i).some(p => p.toLowerCase().includes(w)));
    sp.innerHTML = `<figure class="pic">${ph ? `<img src="${esc(ph.src)}" alt="${esc(ph.alt)}"><figcaption>Ảnh: <a href="${esc(ph.url)}" target="_blank" rel="noopener noreferrer">${esc(ph.by)}</a>, ${esc(ph.license)}</figcaption>` : scene(id, i)}</figure><div class="words">${last ? '<p class="q">Cùng nghĩ nhé!</p>' : ''}<p class="t">${esc(t)}</p>${hard.length ? `<p class="hard">${hard.map(([w, m]) => `<span><b>${esc(w[0].toUpperCase() + w.slice(1))}</b>${esc(m)}</span>`).join('<br>')}</p>` : ''}</div>`;
    sp.className = 'spread'; void sp.offsetWidth; if (dir) sp.classList.add(dir);
    $('#n').textContent = `Trang ${i + 1} trên ${pages.length}`; $('#pv').disabled = !i; $('#nx').disabled = last;
    bk.querySelectorAll('.dots button').forEach((d, k) => { d.className = k === i ? 'on' : ''; d.toggleAttribute('aria-current', k === i); });
  };
  const to = k => { if (k < 0 || k >= pages.length || k === i) return; const dir = k > i ? 'next' : 'prev'; i = k; draw(dir); };
  $('#pv').onclick = () => to(i - 1); $('#nx').onclick = () => to(i + 1); bk.querySelectorAll('.dots button').forEach((d, k) => d.onclick = () => to(k));
  bk.onkeydown = e => { if (e.key === 'ArrowRight') to(i + 1); if (e.key === 'ArrowLeft') to(i - 1); };
  let x0; sp.ontouchstart = e => x0 = e.touches[0].clientX; sp.ontouchend = e => { const d = e.changedTouches[0].clientX - x0; if (Math.abs(d) > 60) to(i + (d < 0 ? 1 : -1)); };
  const size = d => () => { fs = Math.max(20, Math.min(40, fs + d)); localStorage.setItem('co-chu', fs); bk.style.setProperty('--fs', fs + 'px'); }; $('#sm').onclick = size(-3); $('#lg').onclick = size(3);
  $('#se').onclick = e => e.target.setAttribute('aria-pressed', bk.classList.toggle('sepia'));
  $('#fu').onclick = attempt(async () => document.fullscreenElement ? document.exitFullscreen() : bk.requestFullscreen()); bk.onfullscreenchange = () => $('#fu').textContent = document.fullscreenElement ? 'Thu nhỏ' : 'Toàn màn hình';
  $('#sp').onclick = () => { if (synth?.speaking) return stop(); const v = synth?.getVoices().find(v => v.lang.startsWith('vi')); if (!v) return toast('Thiết bị này chưa có giọng đọc tiếng Việt'); const u = new SpeechSynthesisUtterance(pages[i]); u.voice = v; u.lang = 'vi-VN'; u.rate = .85; u.onend = stop; synth.speak(u); $('#sp').textContent = 'Dừng đọc'; };
  synth?.getVoices(); draw(); bk.focus({ preventScroll: true });
}
async function journal(id) {
  const b = S.books.find(x => x.id === id), { entries } = await api('my'), opt = (o, s) => Object.entries(o).map(([v, n]) => `<option value="${v}" ${v === s ? 'selected' : ''}>${n}</option>`).join('');
  app.innerHTML = `<h1>Nhật ký đọc của em</h1><div class="two" style="align-items:start"><form class="panel"><label>Em đã đọc bài hoặc sách nào?<input name="title" required maxlength="120" value="${esc(b?.title)}"></label><div class="two"><label>Thể loại<select name="kind">${opt(kinds, b?.kind)}</select></label><label>Số phút đọc<input name="minutes" type="number" min="1" max="240" value="20" required></label></div><label>Cảm xúc của em<select name="mood">${opt(moods)}</select></label><label>Em học được điều gì hoặc thích nhân vật nào?<textarea name="learned" rows="5" maxlength="1000" required></textarea></label><button>Gửi cô</button></form>
  <div class="panel">${entries.map(e => `<div class="entry"><h3>${esc(e.title)}</h3><small>Tuần ${e.week} · ${kinds[e.kind]} · ${e.minutes} phút · ${moods[e.mood]}</small><p>${esc(e.learned)}</p><span class="tag ${e.status}">${states[e.status]}${e.stars ? ` · ${e.stars} sao` : ''}</span>${e.comment ? `<p><b>Cô nhắn:</b> ${esc(e.comment)}</p>` : ''}</div>`).join('') || '<p>Em chưa có trang nhật ký nào. Trang đầu tiên bắt đầu từ hôm nay nhé!</p>'}</div></div>`;
  const f = app.querySelector('form'); f.onsubmit = attempt(async () => { const d = Object.fromEntries(new FormData(f)); d.minutes = +d.minutes; await api('entries', d); toast('Đã gửi nhật ký cho cô'); go('#/nhat-ky'); });
}
const Q = [['Em cần tìm truyện về lòng trung thực. Từ khóa nào tốt nhất?', ['truyện', 'truyện thiếu nhi về lòng trung thực', 'hay nhất', 'trung'], 1, 'Từ khóa nên có cả thể loại và chủ đề.'],
  ['Trang web hỏi địa chỉ nhà và số điện thoại mới cho đọc tiếp. Em làm gì?', ['Điền thật nhanh', 'Điền thông tin của bạn', 'Dừng lại và hỏi người lớn', 'Gửi cho bạn thử trước'], 2, 'Thông tin cá nhân cần được giữ kín.'],
  ['Dấu hiệu nào cho thấy bài viết đáng tin hơn?', ['Có tên tác giả và nguồn rõ ràng', 'Chữ thật to, nhiều màu', 'Có nhiều quảng cáo', 'Tiêu đề gây sốc'], 0, 'Biết ai viết và lấy tin từ đâu giúp em kiểm tra lại.'],
  ['Hai trang viết khác nhau về cùng một sự kiện. Em nên làm gì?', ['Tin trang mở đầu tiên', 'Tin trang có ảnh đẹp', 'Tìm thêm nguồn khác và hỏi cô', 'Bỏ qua'], 2, 'So sánh nhiều nguồn là cách của thám tử giỏi.'],
  ['Em muốn dùng tranh của người khác trong poster. Em cần làm gì?', ['Xóa tên họa sĩ', 'Ghi tên tác giả và nguồn', 'Nói là mình vẽ', 'Không cần làm gì'], 1, 'Ghi nguồn là tôn trọng công sức người khác.'],
  ['Đọc trên màn hình bao lâu thì nên cho mắt nghỉ?', ['Khi nào mỏi rã rời', '3 giờ', 'Không cần nghỉ', 'Khoảng 20 phút'], 3, 'Nghỉ đều đặn và nhìn ra xa giúp mắt đỡ mỏi.']];
function quiz() {
  let i = 0, score = 0;
  const draw = () => { const [q, a, ok, why] = Q[i]; app.innerHTML = `<h1>Thám tử thông tin</h1><div class="panel"><small>Câu ${i + 1} trên ${Q.length}</small><h2 style="margin-top:4px">${q}</h2><div class="opt">${a.map(x => `<button>${x}</button>`).join('')}</div><div id="why" role="status"></div></div>`;
    const bs = [...app.querySelectorAll('.opt button')]; bs.forEach((b, k) => b.onclick = () => { bs.forEach(x => x.disabled = true); bs[ok].className = 'ok'; if (k === ok) score++; else b.className = 'no'; $('#why').innerHTML = `<p><b>${k === ok ? 'Đúng rồi!' : 'Chưa đúng.'}</b> ${why}</p><button>${i + 1 < Q.length ? 'Câu tiếp theo' : 'Xem kết quả'}</button>`;
      $('#why button').onclick = attempt(async () => { if (++i < Q.length) return draw(); await api('quiz', { score }); app.innerHTML = `<h1>Em trả lời đúng ${score} trên ${Q.length} câu</h1><p>${score > 4 ? 'Em đã sẵn sàng tìm bài đọc an toàn trên mạng.' : 'Em đọc bài “Tìm bài đọc trên mạng an toàn” rồi thử lại nhé.'}</p><a class="btn" href="#/doc/tim-tin-an-toan">Mở bài đọc</a>`; }); }); };
  draw();
}
async function teacher() {
  const d = await api('teacher'), sum = k => d.rows.reduce((a, r) => a + r[k], 0);
  app.innerHTML = `<p class="hello">Chào cô ${esc(S.teacher)}!</p><h1>Lớp 4/9 đang đọc thế nào?</h1><p>${S.students.length} học sinh · ${sum('lit') + sum('info')} văn bản đã duyệt · ${d.pending.length} nhật ký chờ cô xem</p>
  <form class="row panel" id="wk"><label>Nhiệm vụ tuần<select name="week">${S.weeks.map(w => `<option value="${w.week}" ${w.week === S.week ? 'selected' : ''}>Tuần ${w.week}: ${esc(w.task)}</option>`).join('')}</select></label><button>Giao cho lớp</button></form>
  <h2>Nhật ký chờ duyệt</h2><div class="panel" id="pend">${d.pending.slice(0, 8).map(e => `<form class="entry" data-id="${e.id}"><h3>${esc(e.alias)}: ${esc(e.title)}</h3><small>Tuần ${e.week} · ${kinds[e.kind]} · ${e.minutes} phút · ${moods[e.mood]}</small><p>${esc(e.learned)}</p><div class="row"><label>Sao<select name="stars"><option>1</option><option selected>2</option><option>3</option></select></label><label style="flex:1;min-width:180px">Lời nhắn<input name="comment" maxlength="300"></label><button value="duyet">Duyệt</button><button class="alt" value="sua">Cần bổ sung</button></div></form>`).join('') || '<p>Cô đã xem hết nhật ký.</p>'}</div>
  <div class="row" style="justify-content:space-between;margin-top:32px"><h2 style="margin:0">Tiến độ từng em</h2><a class="btn alt" href="/api/teacher/export.csv">Tải bảng CSV</a></div>
  <div class="scroll" style="margin-top:12px"><table><thead><tr><th>Họ và tên</th><th>Văn học /35</th><th>Thông tin /18</th><th>Chờ duyệt</th><th>Sao</th><th>Phút đọc</th><th>Thám tử /6</th></tr></thead><tbody>${d.rows.map(r => `<tr><td>${r.id}. ${esc(r.alias)}</td><td>${r.lit}</td><td>${r.info}</td><td>${r.waiting}</td><td>${r.stars}</td><td>${r.minutes}</td><td>${r.quiz ?? 'Chưa làm'}</td></tr>`).join('')}</tbody></table></div>
  ${S.demo ? '<p style="margin-top:28px"><button class="danger" id="clr">Xóa tài khoản mẫu</button></p>' : ''}`;
  $('#wk').onsubmit = attempt(async e => { await api('teacher/week', { week: +e.target.week.value }); await load(); toast('Đã giao nhiệm vụ tuần'); });
  app.querySelectorAll('#pend form').forEach(f => f.onsubmit = attempt(async e => { await api('teacher/review', { id: +f.dataset.id, status: e.submitter?.value || 'duyet', stars: +f.stars.value, comment: f.comment.value }); toast('Đã lưu nhận xét'); await load(); await teacher(); }));
  $('#clr')?.addEventListener('click', attempt(async () => { if (!confirm('Xóa tài khoản mẫu và nhật ký minh họa? Nhật ký của 36 học sinh vẫn giữ nguyên. Không thể hoàn tác.')) return; await api('teacher/clear-demo', {}); await load(); render(); }));
}
async function survey() {
  const { survey: s } = await api('teacher'), L = ['Ít khi đọc', 'Thỉnh thoảng đọc', 'Thường xuyên đọc'], pc = n => (n / 36 * 100).toFixed(1).replace('.', ',') + '%';
  app.innerHTML = `<h1>Khảo sát mức độ đọc</h1><p>Cô nhập kết quả đếm được từ phiếu khảo sát. Mỗi lần phải đủ 36 học sinh.</p><form><div class="scroll"><table><thead><tr><th>Mức độ</th><th>Trước</th><th>Tỉ lệ</th><th>Sau</th><th>Tỉ lệ</th></tr></thead><tbody>${L.map((n, i) => `<tr><td>${n}</td>${['before', 'after'].map(k => `<td><input aria-label="${n}, ${k === 'before' ? 'trước' : 'sau'}" name="${k}" type="number" min="0" max="36" required value="${s ? s[k][i] : ''}" style="width:92px"></td><td class="pc"></td>`).join('')}</tr>`).join('')}<tr><td><b>Tổng</b></td><td id="t0"></td><td></td><td id="t1"></td><td></td></tr></tbody></table></div><p style="margin-top:16px"><button>Lưu khảo sát</button></p></form>`;
  const f = app.querySelector('form'), val = k => [...f.elements[k]].map(x => +x.value), calc = () => { [...f.querySelectorAll('input')].forEach((x, i) => f.querySelectorAll('.pc')[i].textContent = x.value === '' ? '' : pc(+x.value)); ['before', 'after'].forEach((k, i) => $('#t' + i).textContent = val(k).reduce((a, b) => a + b) + '/36'); };
  f.oninput = calc; calc(); f.onsubmit = attempt(async () => { await api('teacher/survey', { before: val('before'), after: val('after') }); toast('Đã lưu khảo sát'); });
}
async function render() {
  window.speechSynthesis?.cancel(); nav(); const [, p, id] = (location.hash || '#/').split('/'), t = S.me?.role === 'teacher';
  try { if (!S.me) login(); else if (p === 'sach') shelf(); else if (p === 'doc') await read(id); else if (t) await (p === 'khao-sat' ? survey() : teacher()); else if (p === 'nhat-ky') await journal(id); else if (p === 'tham-tu') quiz(); else { await load(); await home(); } } catch (e) { toast(e.message); }
  window.scrollTo(0, 0);
}
addEventListener('hashchange', render);
load().then(render).catch(() => app.textContent = 'Không kết nối được ứng dụng. Hãy tải lại trang.');
