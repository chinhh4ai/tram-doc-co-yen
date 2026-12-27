import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const root = import.meta.dirname, pub = path.join(root, 'public');
const lib = JSON.parse(fs.readFileSync(path.join(root, 'data/library.json')));
const stories = JSON.parse(fs.readFileSync(path.join(root, 'data/stories.json')));
const { photos, words } = JSON.parse(fs.readFileSync(path.join(root, 'data/extras.json')));
const books = new Map(lib.books.map(b => [b.id, b]));
const PIN = process.env.TEACHER_PIN;
if (!PIN) throw new Error('Thiếu biến môi trường TEACHER_PIN');
const CLASS_SIZE = 36;

const DB = process.env.DB_PATH || path.join(root, 'nhatky.db');
if (!fs.existsSync(DB)) fs.copyFileSync(path.join(root, 'data/initial.db'), DB); // lần chạy đầu: lấy dữ liệu khởi tạo
const db = new DatabaseSync(DB);
db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS students(id INTEGER PRIMARY KEY, alias TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS entries(id INTEGER PRIMARY KEY, student INTEGER NOT NULL REFERENCES students(id), title TEXT NOT NULL, kind TEXT NOT NULL,
 week INTEGER NOT NULL, minutes INTEGER NOT NULL, mood TEXT NOT NULL, learned TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'cho', stars INTEGER NOT NULL DEFAULT 0,
 comment TEXT NOT NULL DEFAULT '', demo INTEGER NOT NULL DEFAULT 0, created TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS quiz(student INTEGER PRIMARY KEY REFERENCES students(id), score INTEGER NOT NULL, demo INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT NOT NULL);`);
const get = k => db.prepare('SELECT v FROM settings WHERE k=?').get(k)?.v;
const set = (k, v) => db.prepare('INSERT INTO settings VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').run(k, String(v));

const real = process.env.ROSTER_PATH || path.join(root, 'private/lop-4-9.json');
const roster = JSON.parse(fs.readFileSync(fs.existsSync(real) ? real : path.join(root, 'data/lop-mau.json')));
if (roster.students.length !== CLASS_SIZE) throw new Error(`Danh sách lớp phải có ${CLASS_SIZE} học sinh`);
const SAMPLE = 99; // tài khoản mẫu, không tính vào số liệu của lớp
function setup() {
  db.exec('BEGIN');
  const up = db.prepare('INSERT INTO students VALUES(?,?) ON CONFLICT(id) DO UPDATE SET alias=excluded.alias');
  for (const s of roster.students) up.run(s.id, s.name);
  if (!get('week')) set('week', 17);
  if (!get('roster')) { // chuyển từ bản dùng biệt danh: bỏ nhật ký giả, giữ nhật ký thật
    db.exec('DELETE FROM entries WHERE demo=1; DELETE FROM quiz WHERE demo=1');
    up.run(SAMPLE, 'Học sinh mẫu');
    const ins = db.prepare('INSERT INTO entries(student,title,kind,week,minutes,mood,learned,status,stars,comment,demo) VALUES(?,?,?,?,?,?,?,?,?,?,1)');
    for (const e of [['Những hạt thóc giống','van-hoc',11,20,'xuc-dong','Chôm rất dũng cảm vì dám nói thật với nhà vua.','duyet',3,'Em cảm nhận rất tốt!'],['Ngũ Hành Sơn – danh thắng Đà Nẵng','thong-tin',7,15,'to-mo','Em biết thêm về động Huyền Không và làng đá Non Nước.','duyet',2,''],['Cây tre trăm đốt','van-hoc',16,20,'vui','Em thích câu thần chú khắc nhập, khắc xuất.','duyet',2,''],['Cây khế','van-hoc',17,25,'bat-ngo','Không nên tham lam như người anh.','cho',0,'']]) ins.run(SAMPLE, ...e);
    db.prepare('INSERT INTO quiz VALUES(?,5,1)').run(SAMPLE);
    set('roster', 1);
  }
  db.exec('COMMIT');
}
setup();

const sessions = new Map(), fails = [];
const cookie = req => /(?:^|; )sid=([a-f0-9]{64})/.exec(req.headers.cookie || '')?.[1];
class Err extends Error { constructor(code, m) { super(m); this.code = code; } }
const need = (ok, m, code = 400) => { if (!ok) throw new Err(code, m); };
const text = (v, max, name) => { need(typeof v === 'string' && v.trim() && v.length <= max, `${name} chưa hợp lệ (tối đa ${max} ký tự)`); return v.trim(); };
const int = (v, a, b, name) => { need(Number.isInteger(v) && v >= a && v <= b, `${name} phải từ ${a} đến ${b}`); return v; };
const progress = `SELECT s.id, s.alias, COALESCE(SUM(e.status='duyet' AND e.kind='van-hoc'),0) lit, COALESCE(SUM(e.status='duyet' AND e.kind='thong-tin'),0) info,
 COALESCE(SUM(e.status='cho'),0) waiting, COALESCE(SUM(e.stars),0) stars, COALESCE(SUM(CASE WHEN e.status='duyet' THEN e.minutes END),0) minutes,
 (SELECT score FROM quiz q WHERE q.student=s.id) quiz FROM students s LEFT JOIN entries e ON e.student=s.id`;
const hasDemo = () => !!db.prepare('SELECT 1 FROM entries WHERE demo=1 LIMIT 1').get();

const api = {
  'GET /api/health': () => ({ ok: true }),
  'GET /api/boot': (_, me) => ({ me, ...lib, week: +get('week'), demo: hasDemo(), teacher: roster.teacher, students: db.prepare('SELECT * FROM students WHERE id<>?').all(SAMPLE), sample: db.prepare('SELECT * FROM students WHERE id=?').get(SAMPLE) || null,
    classTotal: db.prepare("SELECT COUNT(*) n FROM entries WHERE status='duyet' AND student<>?").get(SAMPLE).n }),
  'POST /api/login': (b, _, res) => {
    let me;
    if (b.role === 'teacher') {
      while (fails.length && fails[0] < Date.now() - 60000) fails.shift();
      need(fails.length < 5, 'Nhập sai nhiều lần, hãy đợi một phút', 429);
      const h = x => crypto.createHash('sha256').update(String(x)).digest();
      if (!crypto.timingSafeEqual(h(b.pin), h(PIN))) { fails.push(Date.now()); throw new Err(401, 'Mã giáo viên chưa đúng'); }
      me = { role: 'teacher' };
    } else {
      const s = db.prepare('SELECT * FROM students WHERE id=?').get(int(b.id, 1, SAMPLE, 'Học sinh')); need(s, 'Không tìm thấy học sinh', 404);
      me = { role: 'student', id: s.id, alias: s.alias, call: roster.students.find(x => x.id === s.id)?.call || 'em' };
    }
    const sid = crypto.randomBytes(32).toString('hex'); sessions.set(sid, me);
    res.setHeader('Set-Cookie', `sid=${sid}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800`);
    return { me };
  },
  'POST /api/logout': (b, me, res, sid) => { sessions.delete(sid); res.setHeader('Set-Cookie', 'sid=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'); return {}; },
  'GET /api/story': (b, me, res, sid, q) => { const s = stories[books.get(q.get('id'))?.story]; need(s, 'Không tìm thấy bài đọc', 404); return { pages: s, photos: photos[q.get('id')] || {}, words }; },
  'GET /api/my': (_, me) => { need(me?.role === 'student', 'Hãy chọn tên của em', 401);
    return { progress: db.prepare(progress + ' WHERE s.id=? GROUP BY s.id').get(me.id), entries: db.prepare('SELECT * FROM entries WHERE student=? ORDER BY id DESC').all(me.id) }; },
  'POST /api/entries': (b, me) => { need(me?.role === 'student', 'Hãy chọn tên của em', 401);
    need(['van-hoc', 'thong-tin'].includes(b.kind), 'Thể loại chưa hợp lệ'); need(['vui', 'xuc-dong', 'to-mo', 'bat-ngo'].includes(b.mood), 'Cảm xúc chưa hợp lệ');
    const r = db.prepare('INSERT INTO entries(student,title,kind,week,minutes,mood,learned) VALUES(?,?,?,?,?,?,?)').run(me.id, text(b.title, 120, 'Tên bài đọc'), b.kind, +get('week'), int(b.minutes, 1, 240, 'Số phút'), b.mood, text(b.learned, 1000, 'Điều em học được'));
    return { id: Number(r.lastInsertRowid) }; },
  'POST /api/quiz': (b, me) => { need(me?.role === 'student', 'Hãy chọn tên của em', 401);
    db.prepare('INSERT INTO quiz VALUES(?,?,0) ON CONFLICT(student) DO UPDATE SET score=excluded.score, demo=0').run(me.id, int(b.score, 0, 6, 'Điểm')); return {}; },
  'GET /api/teacher': () => ({ rows: db.prepare(progress + ' WHERE s.id<>? GROUP BY s.id ORDER BY s.id').all(SAMPLE), survey: JSON.parse(get('survey') || 'null'),
    pending: db.prepare("SELECT e.*, s.alias FROM entries e JOIN students s ON s.id=e.student WHERE status='cho' ORDER BY e.demo, e.id DESC").all() }),
  'POST /api/teacher/review': b => { need(['duyet', 'sua'].includes(b.status), 'Trạng thái chưa hợp lệ');
    const stars = b.status === 'duyet' ? int(b.stars, 1, 3, 'Số sao') : 0; need(typeof b.comment === 'string' && b.comment.length <= 300, 'Lời nhắn quá dài');
    const r = db.prepare("UPDATE entries SET status=?, stars=?, comment=? WHERE id=? AND status='cho'").run(b.status, stars, b.comment.trim(), int(b.id, 1, 1e9, 'Mã')); need(r.changes, 'Bài này đã được xử lý', 409); return {}; },
  'POST /api/teacher/week': b => { set('week', int(b.week, 1, 35, 'Tuần')); return {}; },
  'POST /api/teacher/survey': b => { const chk = a => { need(Array.isArray(a) && a.length === 3, 'Thiếu số liệu'); a.forEach(x => int(x, 0, CLASS_SIZE, 'Số học sinh')); need(a[0] + a[1] + a[2] === CLASS_SIZE, `Mỗi lần khảo sát phải đủ ${CLASS_SIZE} học sinh`); return a; };
    set('survey', JSON.stringify({ before: chk(b.before), after: chk(b.after) })); return {}; },
  'POST /api/teacher/clear-demo': () => { db.exec('BEGIN; DELETE FROM entries WHERE demo=1; DELETE FROM quiz WHERE demo=1'); if (!db.prepare('SELECT 1 FROM entries WHERE student=?').get(SAMPLE)) { db.prepare('DELETE FROM quiz WHERE student=?').run(SAMPLE); db.prepare('DELETE FROM students WHERE id=?').run(SAMPLE); } db.exec('COMMIT'); for (const [k, m] of sessions) if (m.id === SAMPLE) sessions.delete(k); return {}; },
};
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x'), sid = cookie(req), me = sessions.get(sid) || null;
  res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data: https://storage.googleapis.com https://static.storyweaver.org.in; style-src 'self' 'unsafe-inline'; frame-src https://storyweaver.org.in https://thegioicotich.com; frame-ancestors 'self'");
  const send = (c, o) => { res.writeHead(c, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
  try {
    if (url.pathname.startsWith('/api/')) {
      if (url.pathname.startsWith('/api/teacher')) need(me?.role === 'teacher', 'Chỉ dành cho cô giáo', 401);
      if (req.method === 'GET' && url.pathname === '/api/teacher/export.csv') {
        const q = v => { v = String(v ?? ''); if (/^[=+\-@]/.test(v)) v = "'" + v; return `"${v.replaceAll('"', '""')}"`; };
        const rows = [['TT', 'Họ và tên', 'Văn bản văn học (/35)', 'Văn bản thông tin (/18)', 'Chờ duyệt', 'Sao', 'Phút đọc', 'Thám tử thông tin (/6)'],
          ...db.prepare(progress + ' WHERE s.id<>? GROUP BY s.id ORDER BY s.id').all(SAMPLE).map(r => [r.id, r.alias, r.lit, r.info, r.waiting, r.stars, r.minutes, r.quiz])];
        res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="tien-do-doc-4-9.csv"' });
        return res.end('\ufeff' + rows.map(r => r.map(q).join(',')).join('\r\n'));
      }
      const h = api[`${req.method} ${url.pathname}`]; need(h, 'Không tìm thấy', 404);
      let body = {};
      if (req.method === 'POST') {
        need((req.headers['content-type'] || '').startsWith('application/json'), 'Cần gửi JSON', 415);
        let s = ''; req.setEncoding('utf8'); for await (const c of req) { s += c; need(s.length < 20000, 'Dữ liệu quá lớn', 413); }
        try { body = JSON.parse(s || '{}'); } catch { throw new Err(400, 'JSON không hợp lệ'); }
        need(body && typeof body === 'object', 'JSON không hợp lệ');
      }
      return send(200, h(body, me, res, sid, url.searchParams));
    }
    const f = path.join(pub, path.normalize(url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname)));
    need(f.startsWith(pub + path.sep) && fs.existsSync(f) && fs.statSync(f).isFile(), 'Không tìm thấy', 404);
    res.writeHead(200, { 'Content-Type': (types[path.extname(f)] || 'application/octet-stream') + '; charset=utf-8', 'Cache-Control': 'no-cache' });
    fs.createReadStream(f).pipe(res);
  } catch (e) { if (!(e instanceof Err)) console.error(e); if (!res.headersSent) send(e.code > 99 && e instanceof Err ? e.code : 500, { error: e instanceof Err ? e.message : 'Có lỗi, hãy thử lại' }); }
});
server.listen(process.env.PORT || 3000, () => console.log('Trạm đọc Cô Yến đã chạy'));
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { server.close(); server.closeAllConnections(); db.close(); process.exit(0); });
