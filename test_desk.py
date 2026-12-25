from playwright.sync_api import sync_playwright
from reportlab.pdfgen.canvas import Canvas
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile
import sys
def sample(i):
 b=BytesIO()
 a=Canvas(b);a.drawString(72,720,'Synthetic sample '+str(i));a.save()
 return dict(name=str(i)+'.pdf',mimeType='application/pdf',buffer=b.getvalue())
files=[sample(i) for i in range(4)]
with sync_playwright() as pw:
 browser=pw.chromium.launch(channel='msedge')
 p=browser.new_page(viewport={'width':375,'height':820})
 p.set_default_timeout(5000)
 requests=[]
 p.on('request',lambda r:requests.append(r.url))
 p.on('pageerror',lambda e:print(e))
 p.goto(sys.argv[1] if len(sys.argv)>1 else Path('index.html').resolve().as_uri())
 p.set_input_files('#paper',dict(name='bad.pdf',mimeType='application/pdf',buffer=b'bad'))
 p.wait_for_selector('#error:not(:empty)')
 assert not p.is_visible('main')
 p.set_input_files('#paper',files[0]);p.wait_for_selector('main')
 assert p.is_disabled('#mark') and p.is_disabled('#sim')
 p.check('#all');assert p.is_disabled('#mark')
 p.check('#none');p.click('#mark')
 p.set_input_files('#sim',files[0]);p.wait_for_selector('#error:not(:empty)')
 assert p.is_disabled('#save')
 p.set_input_files('#sim',files[1]);p.wait_for_function("document.querySelector('#sname').textContent==='1.pdf'")
 assert p.is_disabled('#save')
 def check(names,idx):
  with p.expect_download() as dl:p.click('#save')
  assert dl.value.suggested_filename=='0-reports.zip'
  with ZipFile(dl.value.path()) as z:
   assert z.namelist()==names and all(z.read(n)==files[i]['buffer'] for n,i in zip(names,idx))
   print(names)
 p.check('#skip');check(['Similarity.pdf'],[1]);p.uncheck('#skip')
 p.set_input_files('#ai',files[2])
 names=['Similarity.pdf','AI-Writing.pdf']
 check(names,[1,2]);p.check('#original');check(names+['Original.pdf'],[1,2,0])
 assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 p.set_input_files('#paper',files[3]);p.wait_for_function("document.querySelector('#cases').length===2")
 assert p.is_disabled('#save')
 p.select_option('#cases','0');assert p.is_enabled('#save')
 print(requests);assert len(requests)==1
 browser.close()
