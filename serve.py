"""Run:  python serve.py   then the browser opens at http://localhost:8000"""
import functools, http.server, pathlib, threading, webbrowser

class Handler(http.server.SimpleHTTPRequestHandler):
    # Windows sometimes maps .js to text/plain, which breaks ES modules
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".mjs": "text/javascript"}

root = pathlib.Path(__file__).parent
server = http.server.ThreadingHTTPServer(("127.0.0.1", 8000), functools.partial(Handler, directory=str(root)))
print("GestureTalk AI running at http://localhost:8000  (Ctrl+C to stop)")
threading.Timer(0.8, webbrowser.open, ["http://localhost:8000"]).start()
server.serve_forever()
