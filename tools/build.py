#!/usr/bin/env python3
"""
build.py — 由 src/ + template.html 重建出单文件 dist/index.html。

重建结果必须与 original.html 逐字节一致（--verify 校验）。
原理：每个抽走的块在 template.html 里留了原始标签，占位符只替换块**内部**，
所以标签、属性、缩进、换行全部天然保持原样。

用法：
  python3 tools/build.py .              # 生成 dist/index.html
  python3 tools/build.py . --verify     # 生成后与 original.html 逐字节比对
"""

import base64
import hashlib
import re
import sys
from pathlib import Path

ROOT = Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve()
VERIFY = "--verify" in sys.argv

ASSET_MIME = {
    ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
    ".webp": "image/webp", ".gif": "image/gif",
    ".otf": "font/otf", ".woff2": "font/woff2", ".woff": "font/woff",
}


def main() -> int:
    template = (ROOT / "template.html").read_text(encoding="utf-8")
    src = ROOT / "src"
    text = template

    # 1) <!-- @include css/xxx.css -->  ->  样式正文
    #    注意：原始 <style>…</style> 标签在 template.html 里原样保留，
    #    占位符只替换标签内部的正文，所以标签/属性/缩进天然一致。
    def css_repl(m):
        return (src / m.group(1)).read_text(encoding="utf-8")

    text = re.sub(r"<!-- @include (css/[^ ]+) -->", css_repl, text)

    # 2) <!-- @include js/xxx.js -->  ->  脚本正文
    def js_repl(m):
        return (src / m.group(1)).read_text(encoding="utf-8")

    text = re.sub(r"<!-- @include (js/[^ ]+) -->", js_repl, text)

    # 3) <!-- @audio id -->  ->  原始 base64 文本（换行原样）
    def audio_repl(m):
        bid = m.group(1)
        raw_b64 = (src / f"assets/audio/{bid}.b64").read_text(encoding="utf-8")
        return raw_b64

    text = re.sub(r"<!-- @audio ([^ ]+) -->", audio_repl, text)

    # 4) {{asset:path}}  ->  data URI
    def asset_repl(m):
        rel = m.group(1)
        blob = (src / rel).read_bytes()
        mime = ASSET_MIME.get(Path(rel).suffix, "application/octet-stream")
        return f"data:{mime};base64," + base64.b64encode(blob).decode()

    text = re.sub(r"\{\{asset:([^}]+)\}\}", asset_repl, text)

    # 5) {{rawb64:path}}  ->  裸 base64 文本（无 data URI 前缀）
    def rawb64_repl(m):
        rel = m.group(1)
        return (src / (rel + ".b64")).read_text(encoding="utf-8")

    text = re.sub(r"\{\{rawb64:([^}]+)\}\}", rawb64_repl, text)

    dist = ROOT / "dist"
    dist.mkdir(exist_ok=True)
    out = dist / "index.html"
    out.write_text(text, encoding="utf-8")

    sha = hashlib.sha256(text.encode("utf-8")).hexdigest()
    print(f"dist/index.html  {len(text):,} bytes  sha256={sha[:16]}…")

    if VERIFY:
        orig = (ROOT / "original.html").read_text(encoding="utf-8")
        if orig == text:
            print("✓ 与 original.html 逐字节一致")
            return 0
        n = min(len(orig), len(text))
        i = 0
        while i < n and orig[i] == text[i]:
            i += 1
        print("✗ 与 original.html 不一致")
        print(f"  第一处差异 offset {i}（原始 {len(orig):,} / 重建 {len(text):,}）")
        print("  原始:", repr(orig[max(0, i - 100):i + 100]))
        print("  重建:", repr(text[max(0, i - 100):i + 100]))
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
