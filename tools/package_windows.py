"""Assemble the Windows ZIP: installer + app + audio list + logo (run after build/build.py)."""
import os, shutil, sys, zipfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'out', 'EspanolParaPapa-Windows.zip')
pkg = os.path.join(ROOT, 'package')
os.makedirs(os.path.join(pkg, 'app'), exist_ok=True)
old = os.path.join(pkg, 'app', 'audio-list.jsonl')
if os.path.exists(old): os.remove(old)
for src, dst in [('dist/espanol-para-papa.html', 'app/espanol-para-papa.html'), ('brand/logo.ico', 'app/logo.ico')]:
    shutil.copyfile(os.path.join(ROOT, src), os.path.join(pkg, dst))
os.makedirs(os.path.dirname(out), exist_ok=True)
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for d, _, fs in os.walk(pkg):
        for f in sorted(fs):
            p = os.path.join(d, f)
            z.write(p, 'EspanolParaPapa/' + os.path.relpath(p, pkg).replace(os.sep, '/'))
print('windows package:', out, os.path.getsize(out), 'bytes')
