"""sw.js 에 앱 파일의 확인값과 버전 이름을 적는다. 앱 파일을 고친 뒤, 올리기 전에 돌린다.
사용: python tests/stamp.py          적기
      python tests/stamp.py --check  지금 파일과 맞는지만 보기(맞으면 0)"""
import hashlib, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sw = (ROOT / 'sw.js').read_bytes().decode().replace('\r\n', '\n')
m = re.search(r"const FILES = \[(.*?), \.\.\.\[(.*?)\]\.map", sw)
names = lambda s: re.findall(r"'([^']+)'", s)
files = names(m[1]) + [f'js/{n}.js' for n in names(m[2])]

def data(f):
    b = (ROOT / ('index.html' if f == './' else f)).read_bytes()
    return b if f.endswith('.png') else b.replace(b'\r\n', b'\n')   # 올라가는 파일은 줄 끝이 LF 다

sums = {f: hashlib.sha256(data(f)).hexdigest()[:16] for f in files}
name = 'sarangbang-app-' + hashlib.sha256((json.dumps(sums) + re.sub(r"const SUMS = .*|'sarangbang-app-\w+'", '', sw)).encode()).hexdigest()[:10]
new = re.sub(r'const SUMS = .*', lambda _: 'const SUMS = ' + json.dumps(sums) + ';', sw, count=1)
new = re.sub(r"'sarangbang-app-\w+'", lambda _: f"'{name}'", new, count=1)
if '--check' in sys.argv:
    print('맞음' if new == sw else '다름: python tests/stamp.py 를 돌려 주세요', name); sys.exit(new != sw)
(ROOT / 'sw.js').write_bytes(new.encode()); print(name, len(files), '개')
