"""Run from an isolated loopback origin with the unpacked original release."""
import argparse
import functools
import http.server
import os
from pathlib import Path
import threading
import webbrowser

parser = argparse.ArgumentParser()
parser.add_argument('original', type=Path, help='Directory containing v1.1.2 index.html')
parser.add_argument('--previous', action='store_true', help='Test a direct v1.2.3 R1 update instead of the legacy database migration')
args = parser.parse_args()
release = Path(__file__).resolve().parents[1]
original = args.original.resolve()
entry = 'js/rates.js' if args.previous else 'js/calculation.js'
if not (original / entry).is_file():
    parser.error('Expected the unpacked original release for the chosen scenario.')
finished = threading.Event()
result = {'passed': False}

class Server(http.server.SimpleHTTPRequestHandler):
    upgraded = False
    offline = False

    def translate_path(self, path):
        virtual = Path(super().translate_path(path)).relative_to(Path(self.directory))
        if virtual.parts and virtual.parts[0] in ('daybox', 'old'):
            app = release if self.upgraded and virtual.parts[0] == 'daybox' else original
            return str(app.joinpath(*virtual.parts[1:]))
        return str(release / 'tests' / 'absent')

    def reply(self, content, mime):
        raw = content.encode()
        self.send_response(200)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self):
        if self.path == '/test.html':
            self.reply('<meta charset=utf-8><iframe></iframe><pre></pre><script type=module src="/verify.mjs"></script>', 'text/html')
        elif self.path == '/verify.mjs':
            self.reply((release / 'tests' / ('previous-scenario.txt' if args.previous else 'browser-scenario.txt')).read_text(encoding='utf-8'), 'text/javascript')
        elif self.offline and self.path.startswith('/daybox/'):
            self.close_connection = True
        else:
            # A fixture unpacked later can have a newer mtime than the release.
            if self.upgraded and self.path.startswith('/daybox/'):
                if 'If-Modified-Since' in self.headers:
                    del self.headers['If-Modified-Since']
            super().do_GET()

    def do_POST(self):
        if self.path == '/upgrade':
            Server.upgraded = True
        elif self.path == '/offline':
            Server.offline = True
        elif self.path == '/report':
            message = self.rfile.read(int(self.headers['Content-Length'])).decode()
            print(message, flush=True)
            if message == 'COMPLETE' or message.startswith('FAIL'):
                result['passed'] = message == 'COMPLETE'
                finished.set()
        self.reply('', 'text/plain')

    def log_message(self, *args):
        pass

with http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Server, directory=os.getcwd())) as server:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{server.server_port}/test.html'
    print(url, flush=True)
    threading.Thread(target=webbrowser.open, args=(url,), daemon=True).start()
    finished.wait(150)
raise SystemExit(0 if result['passed'] else 1)
