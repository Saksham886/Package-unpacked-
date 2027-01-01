"""Joins the files in src/ into one page, index.html. Run it after every change: python3 build.py"""

from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent
PAGES = ['start', 'ctc', 'compare', 'parts', 'later', 'tax', 'itr']  # in menu order


def read(name):
    return (ROOT / 'src' / name).read_text(encoding='utf8')


def icon():
    """The logo as the browser tab's icon, written into the page so that it stays a single file."""
    return 'data:image/svg+xml,' + quote((ROOT / 'logo.svg').read_text(encoding='utf8').strip(), safe="/:=' ,.-()")


def build():
    lists = read('lists.js')
    for mark, name in {'/*PAY-PARTS*/': 'pay-parts.js', '/*SOURCES*/': 'sources.js'}.items():
        assert lists.count(mark) == 1, f'lists.js should have {mark} once'
        lists = lists.replace(mark, read(name).strip())
    page = ''.join(
        [
            read('head.html').replace('LOGO.SVG', icon()),
            *(read(f'{name}.html') for name in PAGES),
            read('foot.html'),
            '<script>\n',
            read('calc.js').strip(),
            '\n</script>\n',
            '<script>\n{\n',
            lists.rstrip(),
            '\n',
            read('intro.js').rstrip(),
            '\n\n',
            read('visits.js').rstrip(),
            '\n\n',
            read('app.js').rstrip(),
            '\n}\n</script>\n',
            read('hot.html').strip(),  # only matters inside Claude: keeps what you typed when the page updates
            '\n</body>\n</html>\n',
        ]
    )
    (ROOT / 'index.html').write_text(page, encoding='utf8')
    return page


if __name__ == '__main__':
    print('built index.html,', len(build()), 'characters')
