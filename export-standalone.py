#!/usr/bin/env python3
"""Inline the prototype's local CSS and classic JavaScript for one-file sharing."""

import argparse
import base64
import mimetypes
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
LOCAL_STYLE = re.compile(r'<link rel="stylesheet" href="(?P<path>[^"#?]+)">')
LOCAL_SCRIPT = re.compile(r'<script src="(?P<path>[^"#?]+)"></script>')


LOCAL_CSS_ASSET = re.compile(r'''url\(\s*["'](?P<path>\.\.?/[^"']+)["']\s*\)''')


def local_data_url(source: re.Match, css_path: Path) -> str:
    asset = (css_path.parent / source['path']).resolve()
    if not asset.is_relative_to(ROOT):
        raise ValueError(f'CSS asset must be inside the prototype directory: {asset}')
    file_type = mimetypes.guess_type(asset.name)[0] or 'application/octet-stream'
    encoded = base64.b64encode(asset.read_bytes()).decode('ascii')
    return f'url("data:{file_type};base64,{encoded}")'


def inline_asset(source: re.Match, tag: str) -> str:
    asset = (ROOT / source['path']).resolve()
    if not asset.is_relative_to(ROOT):
        raise ValueError(f'Asset must be inside the prototype directory: {asset}')
    text = asset.read_text(encoding='utf-8')
    if tag == 'style':
        text = LOCAL_CSS_ASSET.sub(lambda match: local_data_url(match, asset), text)
    if re.search(rf'</{tag}(?:\s|/|>)', text, re.IGNORECASE):
        raise ValueError(f'{asset.name} contains a closing {tag} tag')
    return f'<{tag}>{text}</{tag}>'


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path, help='Path for the exported HTML')
    args = parser.parse_args()
    output = args.output.resolve()
    if output == ROOT / 'index.html':
        parser.error('Export to a different file from index.html')
    page = (ROOT / 'index.html').read_text(encoding='utf-8')
    page = LOCAL_STYLE.sub(lambda source: inline_asset(source, 'style'), page)
    page = LOCAL_SCRIPT.sub(lambda source: inline_asset(source, 'script'), page)
    output.write_text(page, encoding='utf-8')


if __name__ == '__main__':
    main()
