// 진주 리본 멀티플레이 연결용 서버 (접속한 사람들의 상태를 서로에게 전달만 해요)
const http = require('http');
const { WebSocketServer } = require('ws');
const MAX = 20;
const peers = new Map();
let n = 0, dirty = false;

const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/plain' }); r.end('pearl ribbon server ok · ' + peers.size + ' players'); });
const wss = new WebSocketServer({ server: srv, maxPayload: 16384 });

wss.on('connection', ws => {
  if (peers.size >= MAX) { ws.close(1013, 'full'); return; }
  const id = 'p' + (++n).toString(36) + Math.random().toString(36).slice(2, 5);
  peers.set(id, { ws, p: {} });
  ws.send(JSON.stringify({ t: 'hi', id }));
  dirty = true;
  ws.on('message', d => {
    let m; try { m = JSON.parse(d); } catch { return; }
    if (m.t !== 'p' || !m.p || typeof m.p !== 'object') return;
    const me = peers.get(id); if (!me) return;
    for (const k of Object.keys(m.p)) { if (m.p[k] === null) delete me.p[k]; else me.p[k] = m.p[k]; }
    dirty = true;
  });
  ws.on('close', () => { peers.delete(id); dirty = true; });
  ws.on('error', () => {});
});

setInterval(() => {
  if (!dirty) return; dirty = false;
  const s = JSON.stringify({ t: 's', peers: [...peers].map(([id, v]) => ({ peer: id, presence: v.p })) });
  for (const v of peers.values()) if (v.ws.readyState === 1) v.ws.send(s);
}, 100);
setInterval(() => { for (const v of peers.values()) if (v.ws.readyState === 1) v.ws.ping(); }, 25000);

srv.listen(process.env.PORT || 3000, () => console.log('listening'));
