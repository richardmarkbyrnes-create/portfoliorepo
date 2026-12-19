#!/usr/bin/env python3
"""Local dev server with cache disabled so Chrome always fetches fresh files.

Also hosts the deck's inline text editor (js/deck-edit.js): a POST endpoint that
writes edited slide copy straight back into the HTML on disk. That only works
here — the deployed site is static files on GitHub Pages with nothing to write
to — so the client refuses to load anywhere but localhost.
"""

import json
import os
import re
from html.parser import HTMLParser
from http.server import HTTPServer, SimpleHTTPRequestHandler

ROOT = os.path.realpath(os.getcwd())

# Elements the editor exposes. The client walks the same set in the same order
# with querySelectorAll, so an index means the same element on both sides.
EDITABLE_TAGS = ('p', 'h1', 'h2', 'li')
OPEN_TAG_RE = re.compile(r'<(%s)\b[^>]*>' % '|'.join(EDITABLE_TAGS), re.I)

# contenteditable is a generous host: a paste can arrive carrying divs, fonts and
# inline styles. Only the inline markup the slides actually use survives.
ALLOWED = {
    'span': {'class', 'aria-hidden'},
    'b': {'class'},
    'strong': set(),
    'em': set(),
    'i': set(),
    'br': set(),
    'img': {'class', 'src', 'alt', 'width', 'height', 'loading', 'aria-hidden', 'style'},
}
# The only inline style an image is allowed to carry through a text edit: the
# offset the editor's drag writes. Anything else on a pasted image is junk.
STYLE_KEEP = ('--nudge-x', '--nudge-y')
VOID = {'br', 'img'}
# Unwrapping one of these would weld the line to the one before it. They aren't
# allowed through, but the boundary they mark is preserved as a break.
BLOCK_TAGS = {'div', 'p', 'li', 'section', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'}
# Unwrapping these would leave their source sitting in the slide as visible text.
DROP_CONTENT = {'script', 'style', 'template'}


def keep_style(value):
    """Strip an inline style down to the declarations the editor writes."""
    return '; '.join(
        d.strip() for d in value.split(';')
        if d.strip().lower().startswith(STYLE_KEEP)
    )


class Sanitiser(HTMLParser):
    """Keeps allowed tags and their allowed attributes; unwraps everything else
    so the text inside a stripped tag is preserved rather than lost."""

    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.out = []
        self.muted = 0

    def handle_starttag(self, tag, attrs):
        if tag in DROP_CONTENT:
            self.muted += 1
            return
        if tag not in ALLOWED:
            if tag in BLOCK_TAGS and self.out and not ''.join(self.out).endswith('<br>'):
                self.out.append('<br>')
            return
        kept = []
        for k, v in attrs:
            if k not in ALLOWED[tag] or v is None:
                continue
            if k == 'style':
                v = keep_style(v)
                if not v:
                    continue
            kept.append(' %s="%s"' % (k, v.replace('"', '&quot;')))
        keep = ''.join(kept)
        self.out.append('<%s%s>' % (tag, keep))

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)

    def handle_endtag(self, tag):
        if tag in DROP_CONTENT:
            self.muted = max(0, self.muted - 1)
            return
        if tag in ALLOWED and tag not in VOID:
            self.out.append('</%s>' % tag)

    def handle_data(self, data):
        if not self.muted:
            self.out.append(data)

    def handle_entityref(self, name):
        if not self.muted:
            self.out.append('&%s;' % name)

    def handle_charref(self, name):
        if not self.muted:
            self.out.append('&#%s;' % name)

    def result(self):
        return ''.join(self.out).strip()


def clean(html):
    parser = Sanitiser()
    parser.feed(html)
    parser.close()
    return parser.result()


def resolve_page(url_path):
    """Map a request path to a file inside the repo, refusing anything outside it."""
    rel = url_path.split('?')[0].lstrip('/')
    if rel.endswith('/') or rel == '':
        rel += 'index.html'
    target = os.path.realpath(os.path.join(ROOT, rel))
    if not (target == ROOT or target.startswith(ROOT + os.sep)):
        raise ValueError('path escapes the served directory')
    if not target.endswith('.html'):
        raise ValueError('only .html files are editable')
    if not os.path.isfile(target):
        raise ValueError('no such file')
    return target


def slide_bounds(text, number):
    """Byte range of the body of <section ... aria-label="Slide N"> ... </section>."""
    open_tag = re.search(
        r'<section\b[^>]*aria-label="Slide %d"[^>]*>' % number, text, re.I
    )
    if not open_tag:
        raise ValueError('slide %d not found' % number)
    # Sections are never nested in these decks, so the next close tag is the match.
    close = text.index('</section>', open_tag.end())
    return open_tag.end(), close


WIDTH_RE = re.compile(r'^\d{1,3}(\.\d)?%$')
SIZE_RE = re.compile(r'^\d{1,3}(\.\d)?px$')
NUDGE_RE = re.compile(r'^-?\d{1,4}(\.\d)?px$')

# Images carry their own index, separate from EDITABLE_TAGS: the client walks
# `slide.querySelectorAll('img')`, which is the same document order this finds.
IMG_TAG_RE = re.compile(r'<img\b[^>]*>', re.I)


def set_style(open_tag, prop, value):
    """Rewrite one inline declaration on an element, leaving the rest alone."""
    match = re.search(r'\sstyle="([^"]*)"', open_tag)
    decls = [
        d.strip() for d in (match.group(1) if match else '').split(';')
        if d.strip() and not d.strip().lower().startswith(prop)
    ]
    if value:
        decls.append('%s: %s' % (prop, value))
    style = '; '.join(decls)

    if match:
        replacement = ' style="%s"' % style if style else ''
        return open_tag[:match.start()] + replacement + open_tag[match.end():]
    if style:
        return open_tag[:-1] + ' style="%s">' % style
    return open_tag


def apply_edits(text, number, edits, widths=None, sizes=None, nudges=None,
                img_count=None):
    widths = widths or {}
    sizes = sizes or {}
    nudges = nudges or {}
    start, end = slide_bounds(text, number)
    body = text[start:end]

    spans = []
    for match in OPEN_TAG_RE.finditer(body):
        tag = match.group(1).lower()
        try:
            close = body.index('</%s>' % tag, match.end())
        except ValueError:
            raise ValueError('unclosed <%s> in slide %d' % (tag, number))
        spans.append((match.start(), match.end(), close))

    touched = (set(int(k) for k in edits) | set(int(k) for k in widths)
               | set(int(k) for k in sizes))
    for index in touched:
        if index < 0 or index >= len(spans):
            raise ValueError('element %d out of range for slide %d' % (index, number))

    # Last element first, so edits don't shift the offsets of the ones before
    # them; within an element, the inner content before the opening tag, for the
    # same reason.
    written = 0
    for index in sorted(touched, reverse=True):
        tag_start, inner_start, inner_end = spans[index]
        key = str(index)

        if key in edits:
            body = body[:inner_start] + clean(edits[key]) + body[inner_end:]
            written += 1

        # Both rewrite the opening tag, so they are applied together — doing
        # them in two passes would have the second read a stale offset.
        for prop, source, pattern, label in (
            ('max-width', widths, WIDTH_RE, 'a percentage'),
            ('font-size', sizes, SIZE_RE, 'a px value'),
        ):
            if key not in source:
                continue
            value = source[key]
            if value is not None and not pattern.match(str(value)):
                raise ValueError('bad %s %r — expected %s' % (prop, value, label))
            open_tag = body[tag_start:inner_start]
            new_tag = set_style(open_tag, prop, value)
            body = body[:tag_start] + new_tag + body[inner_start:]
            inner_start += len(new_tag) - len(open_tag)
            written += 1

    # Images last, and re-scanned: a text edit rewrites the copy around them, so
    # any offset taken before that pass would point at stale bytes.
    if nudges:
        tags = list(IMG_TAG_RE.finditer(body))
        if img_count is not None and img_count != len(tags):
            raise ValueError(
                'slide %d holds %d image%s, the page sent %d — reload and retry'
                % (number, len(tags), '' if len(tags) == 1 else 's', img_count)
            )
        for index in sorted((int(k) for k in nudges), reverse=True):
            if index < 0 or index >= len(tags):
                raise ValueError('image %d out of range for slide %d' % (index, number))
            spec = nudges[str(index)] or {}
            tag = tags[index].group(0)
            new_tag = tag
            for prop, key in (('--nudge-x', 'x'), ('--nudge-y', 'y')):
                value = spec.get(key)
                if value is not None and not NUDGE_RE.match(str(value)):
                    raise ValueError('bad %s %r — expected a px value' % (prop, value))
                new_tag = set_style(new_tag, prop, value)
            if new_tag != tag:
                body = body[:tags[index].start()] + new_tag + body[tags[index].end():]
                written += 1

    return text[:start] + body + text[end:], written


class DeckHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    # Single byte ranges (bytes=a-b, bytes=a-, bytes=-n): browsers need these
    # to seek inside an MP4, and GitHub Pages serves them, so the dev server
    # should too or the hero video can't be scrubbed locally.
    def send_head(self):
        rng = self.headers.get('Range')
        path = self.translate_path(self.path)
        m = re.match(r'bytes=(\d*)-(\d*)$', rng or '')
        if not m or os.path.isdir(path) or not os.path.exists(path):
            return super().send_head()
        size = os.path.getsize(path)
        a, b = m.groups()
        if a == '' and b == '':
            return super().send_head()
        if a == '':
            start, end = max(size - int(b), 0), size - 1
        else:
            start = int(a)
            end = min(int(b), size - 1) if b else size - 1
        if start > end or start >= size:
            self.send_response(416)
            self.send_header('Content-Range', 'bytes */%d' % size)
            self.end_headers()
            return None
        f = open(path, 'rb')
        f.seek(start)
        self.send_response(206)
        self.send_header('Content-Type', self.guess_type(path))
        self.send_header('Accept-Ranges', 'bytes')
        self.send_header('Content-Range', 'bytes %d-%d/%d' % (start, end, size))
        self.send_header('Content-Length', str(end - start + 1))
        self.end_headers()
        self._range_remaining = end - start + 1
        return f

    def copyfile(self, source, outputfile):
        remaining = getattr(self, '_range_remaining', None)
        if remaining is None:
            return super().copyfile(source, outputfile)
        self._range_remaining = None
        while remaining > 0:
            chunk = source.read(min(65536, remaining))
            if not chunk:
                break
            outputfile.write(chunk)
            remaining -= len(chunk)

    def _json(self, status, payload):
        body = json.dumps(payload).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _same_origin(self):
        """Only this server's own pages may write. Without this, any site open
        in the browser while the dev server runs could POST here: a JSON body
        sent as text/plain is a "simple" cross-origin request with no preflight.
        The Host check also defeats DNS rebinding, where a hostile domain is
        re-pointed at 127.0.0.1 so its requests look same-origin."""
        port = self.server.server_address[1]
        allowed = {f'localhost:{port}', f'127.0.0.1:{port}'}
        host = self.headers.get('Host', '')
        origin = self.headers.get('Origin', '')
        content_type = self.headers.get('Content-Type', '').split(';')[0].strip()
        return (host in allowed
                and origin in {f'http://{h}' for h in allowed}
                and content_type == 'application/json')

    def do_POST(self):
        if self.path.split('?')[0] != '/__edit':
            self._json(404, {'ok': False, 'error': 'unknown endpoint'})
            return
        if not self._same_origin():
            self._json(403, {'ok': False, 'error': 'edits are only accepted from this dev server'})
            return
        try:
            length = int(self.headers.get('Content-Length') or 0)
            payload = json.loads(self.rfile.read(length) or b'{}')
            path = resolve_page(payload['page'])
            updated, written = apply_edits(
                open(path, encoding='utf-8').read(),
                int(payload['slide']),
                payload.get('edits') or {},
                payload.get('widths') or {},
                payload.get('sizes') or {},
                payload.get('nudges') or {},
                payload.get('imgCount'),
            )
            with open(path, 'w', encoding='utf-8') as handle:
                handle.write(updated)
            rel = os.path.relpath(path, ROOT)
            print('edited %s slide %s (%d element%s)'
                  % (rel, payload['slide'], written, '' if written == 1 else 's'))
            self._json(200, {'ok': True, 'written': written, 'file': rel})
        except Exception as err:  # noqa: BLE001 — surfaced to the editor's banner
            self._json(400, {'ok': False, 'error': str(err)})


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8080"))
    server = HTTPServer(("localhost", port), DeckHandler)
    print(f"Serving at http://localhost:{port} (cache disabled, deck editing on)")
    server.serve_forever()
