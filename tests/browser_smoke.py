"""Local Chromium integration test; requires playwright and Chromium."""
import os, tempfile, subprocess, sys, time, urllib.request, json
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]

def main():
    server=subprocess.Popen([sys.executable,'-m','uvicorn','server.app:app','--host','127.0.0.1','--port','8000'],cwd=ROOT)
    try:
        for _ in range(50):
            if server.poll() is not None: raise RuntimeError('Server failed to start; port 8000 must be free')
            try:
                urllib.request.urlopen('http://127.0.0.1:8000/health',timeout=.3).close();break
            except OSError: time.sleep(.2)
        else: raise RuntimeError('Server unavailable')
        with sync_playwright() as p, tempfile.TemporaryDirectory() as profile:
            ext=str(ROOT/'extension')
            options=dict(headless=True,channel='chromium',args=[f'--disable-extensions-except={ext}',f'--load-extension={ext}','--no-sandbox'])
            if os.environ.get('CHROMIUM_PATH'): options['executable_path']=os.environ['CHROMIUM_PATH']
            ctx=p.chromium.launch_persistent_context(profile,**options)
            worker=ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker',timeout=15000)
            url=worker.url.rsplit('/',1)[0]+'/index.html'
            a,b,c=[ctx.new_page() for _ in range(3)]
            for page in (a,b,c): page.goto(url)
            a.click('#generate'); secret=a.input_value('#secret')
            for page,name,key in [(a,'Alice',secret),(b,'Bob',secret),(c,'Carol','01'*32)]:
                page.fill('#sender',name);page.fill('#secret',key);page.click('#connect');page.wait_for_function("!document.querySelector('#send').disabled")
            text='Локальный тест 2026 🔐'
            a.fill('#message',text);a.click('#send');b.wait_for_function('(t)=>document.querySelector("#messages").textContent.includes(t)',arg=text)
            c.wait_for_function("document.querySelector('#messages').textContent.includes('отклонено')")
            data=json.load(urllib.request.urlopen('http://127.0.0.1:8000/rooms/lab'))
            assert text not in json.dumps(data,ensure_ascii=False) and secret not in json.dumps(data)
            b.fill('#message','Ответ Bob');b.click('#send');a.wait_for_function("document.querySelector('#messages').textContent.includes('Ответ Bob')")
            print('PASS: Chromium extension loaded; two-way delivery; wrong key rejected; server envelope inspected.')
            ctx.close()
    finally:
        server.terminate();server.wait(timeout=10)
if __name__=='__main__':main()
