"""로컬 확인용 서버. Firebase 의 로그인·저장 규칙을 흉내 내 두 기기 동기화를 시험한다.
사용: python tests/dev_server.py 8765 [--local]   (--local: 동기화 없이)
localhost 와 127.0.0.1 로 각각 열면 서로 다른 기기처럼 동작한다. 데이터는 메모리에만 있다."""
import json, secrets, sys, threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parent.parent
LOCAL = '--local' in sys.argv
NOPICS = '--nopics' in sys.argv   # 사진 규칙을 넣기 전의 서버 흉내
users, tokens, vaults, pics, lock = {}, {}, {}, {}, threading.Lock()
sent = {'GET': 0, 'PUT': 0, 'DELETE': 0}   # 저장소가 내려보낸 양(/__sent 로 확인)
CONFIG = "export const CONFIG={apiKey:'test',databaseURL:location.origin+'/db',account:'sarangbang-leader@example.com',authBase:location.origin+'/id',tokenBase:location.origin+'/tok'};"

class H(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()
    def out(self, code, obj, ctype='application/json'):
        b = (obj if isinstance(obj, str) else json.dumps(obj)).encode()
        if code == 200 and self.command != 'GET' and 'print=silent' in self.path: code, b = 204, b''
        if self.path.startswith('/db/'): sent[self.command] += len(b)
        self.send_response(code); self.send_header('Content-Type', ctype); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)
    def body(self): return self.rfile.read(int(self.headers.get('Content-Length', 0))).decode()
    def err(self, m, code=400): self.out(code, {'error': {'message': m}})
    def session(self, email):
        t, u = secrets.token_hex(8), users[email]; tokens[t] = email
        self.out(200, {'localId': u['uid'], 'idToken': t, 'refreshToken': t, 'expiresIn': '3600'})
    def vault(self):
        u = urlparse(self.path); email = tokens.get(parse_qs(u.query).get('auth', [''])[0]); parts = u.path[len('/db/vaults/'):].removesuffix('.json').split('/')
        return (parts, bool(email) and users[email]['uid'] == parts[0])
    def pic(self, method):
        u = urlparse(self.path); email = tokens.get(parse_qs(u.query).get('auth', [''])[0]); uid, pid = (u.path[len('/db/pics/'):].removesuffix('.json').split('/') + [''])[:2]
        n = json.loads(self.body()) if method == 'PUT' else None
        if NOPICS or not email or users[email]['uid'] != uid or (n and not (isinstance(n.get('iv'), str) and isinstance(n.get('ct'), str) and len(n['ct']) < 2000000)): return self.out(401, {'error': 'Permission denied'})
        if method == 'PUT': pics[uid + pid] = n
        if method == 'DELETE': pics.pop(uid + pid, None)
        self.out(200, pics.get(uid + pid))
    def do_DELETE(self): self.pic('DELETE')
    def do_GET(self):
        if self.path.startswith('/db/pics/'): return self.pic('GET')
        if self.path == '/__sent': return self.out(200, sent)
        if self.path == '/__pics': return self.out(200, len(pics))
        if self.path.startswith('/js/config.js'): return self.out(200, "export const CONFIG={apiKey:'',databaseURL:'',account:'sarangbang-leader@example.com'};" if LOCAL else CONFIG, 'text/javascript')
        if self.path.startswith('/db/'):
            parts, ok = self.vault()
            if not ok: return self.out(401, {'error': 'Permission denied'})
            v = vaults.get(parts[0]); return self.out(200, v.get(parts[1]) if v and len(parts) > 1 else v)
        super().do_GET()
    def do_PUT(self):
        if self.path.startswith('/db/pics/'): return self.pic('PUT')
        parts, ok = self.vault(); n = json.loads(self.body())
        with lock:
            old = vaults.get(parts[0])
            if not ok or not all(k in n for k in ('rev', 'header', 'iv', 'ct')) or n['rev'] != (old['rev'] + 1 if old else 1): return self.out(401, {'error': 'Permission denied'})
            vaults[parts[0]] = n
        self.out(200, n)
    def do_POST(self):
        p = urlparse(self.path).path; raw = self.body()
        if p.startswith('/tok/'): return self.err('TOKEN_EXPIRED')
        b = json.loads(raw); op = p.rsplit(':', 1)[-1]
        if op == 'signUp':
            if b['email'] in users: return self.err('EMAIL_EXISTS')
            users[b['email']] = {'uid': secrets.token_hex(6), 'pw': b['password']}; return self.session(b['email'])
        if op == 'signInWithPassword':
            u = users.get(b['email'])
            return self.session(b['email']) if u and u['pw'] == b['password'] else self.err('INVALID_LOGIN_CREDENTIALS')
        if op == 'update':
            e = tokens.get(b['idToken'])
            if not e: return self.err('INVALID_ID_TOKEN')
            users[e]['pw'] = b['password']
            for t in [t for t, x in tokens.items() if x == e]: del tokens[t]
            return self.session(e)
        self.err('UNKNOWN')

H.extensions_map = {**H.extensions_map, '.js': 'text/javascript', '.webmanifest': 'application/manifest+json'}
ThreadingHTTPServer.request_queue_size = 64   # 여러 창이 한꺼번에 열려도 접속을 거절하지 않게
ThreadingHTTPServer(('127.0.0.1', int(sys.argv[1]) if len(sys.argv) > 1 else 8765), partial(H, directory=str(ROOT))).serve_forever()
