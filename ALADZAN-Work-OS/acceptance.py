import os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox'])
 for w in [1366,390]:
  c=b.new_context(viewport=dict(width=w,height=844),permissions=['clipboard-read','clipboard-write'],is_mobile=w<500,has_touch=w<500)
  p=c.new_page()
  p.on('pageerror',lambda e:print(e))
  p.on('dialog',lambda d:d.accept('ok') if d.type=='prompt' else d.accept())
  p.set_default_timeout(3500)
  def click(t):
   p.get_by_role('button',name=t,exact=True).first.click()
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),t
  p.goto('http://127.0.0.1:4173')
  p.wait_for_selector('.score')
  p.evaluate("navigator.serviceWorker.ready.then(r=>r.active.state)")
  assert p.evaluate("fetch(document.querySelector('link[rel=manifest]').href).then(r=>r.json()).then(m=>m.display)")=="standalone"
  assert p.locator('.score').all_text_contents()==['92.5','18.0']
  click('Workspace');click('Salin perintah')
  assert p.evaluate('navigator.clipboard.readText()')=='npm run dev'
  click('Pekerjaan')
  for k in ['Area','Proyek','Tugas','Milestone']:
   click(k);click('+ Tambah '+k)
   if k!='Area':p.locator('[name=parent]').select_option(index=1)
   p.locator('[name=name]').fill('Sample');click('Simpan')
   def edit(s):p.locator('article').filter(has_text=s).get_by_text('Edit').click()
   edit('Sample');p.locator('[name=name]').fill('Changed');click('Simpan')
   p.reload();click('Pekerjaan');click(k);edit('Changed');click('Hapus')
   assert not p.get_by_text('Changed').count()
  click('Hari ini');click('Mulai fokus');click('Mulai')
  p.wait_for_timeout(2200);p.reload();p.wait_for_selector('.hero h1')
  print(w,p.locator('.hero h1').inner_text())
  assert p.locator('.hero h1').inner_text().startswith('24:')
  click('Jeda');t=p.locator('.hero h1').inner_text();p.wait_for_timeout(1500);p.reload();assert p.locator('.hero h1').inner_text()==t
  click('Lanjut');click('Selesai sesi');click('Fokus');p.get_by_text('Istirahat 0').first.wait_for()
  click('Review');p.get_by_text('Uji iklan · ok').wait_for()
  print(w,'PASS');c.close()
