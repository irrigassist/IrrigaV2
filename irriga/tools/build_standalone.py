#!/usr/bin/env python3
"""Builds dist/Irriga-standalone.html: the whole app in ONE file (CSS and JS inlined).
Open it straight from a file manager, WhatsApp, email, a USB cable - it needs no other files.
Trade-offs: no service worker / install-to-home-screen (browsers only allow that over https), and Chrome may treat a
file opened from a file manager as a temporary origin, so saved data is less dependable than on a hosted https page.
Usage: python3 tools/build_standalone.py"""
import re, os, sys
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = open(os.path.join(root, 'index.html'), encoding='utf-8').read()

def read(rel): return open(os.path.join(root, rel), encoding='utf-8').read()

# 1) stylesheets, in the order they appear (the order matters: later files override earlier ones)
css = []
def take_css(m): css.append(read(m.group(1))); return '@@CSS@@' if len(css) == 1 else ''
html = re.sub(r'<link rel="stylesheet" href="(css/[^"]+)">\n?', take_css, src)
html = html.replace('@@CSS@@', '<style>\n' + '\n'.join(c.rstrip('\n') for c in css) + '\n</style>\n')

# 2) local scripts become inline scripts, same order; third-party (https) scripts are left alone
def inline_js(m):
    rel = m.group(1)
    if rel == 'js/pwa.js': return ''        # service workers cannot register from a file; skip the registration script
    code = read(rel)
    if re.search(r'</script', code, re.I): sys.exit('refusing to inline %s: contains </script' % rel)
    return '<script>\n' + code.rstrip('\n') + '\n</script>\n'
html = re.sub(r'<script src="(js/[^"]+)"></script>\n?', inline_js, html)

# 3) drop links that point at files which will not exist next to a single file
html = re.sub(r'<link rel="(?:manifest|icon|apple-touch-icon)"[^>]*>\n?', '', html)

# 4) safety: nothing local may remain
left = re.findall(r'(?:href|src)="((?:css|js|assets)/[^"]+|manifest\.webmanifest)"', html)
if left: sys.exit('local references remain: %s' % left)
os.makedirs(os.path.join(root, 'dist'), exist_ok=True)
out = os.path.join(root, 'dist', 'Irriga-standalone.html')
open(out, 'w', encoding='utf-8').write(html)
print('wrote %s (%.0f KB, %d css files + %d scripts inlined)' % (out, len(html) / 1024, len(css), len(re.findall(r'<script>\n', html))))
