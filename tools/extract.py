#!/usr/bin/env python3
"""
extract.py — 把单文件 artifact（MinecraftBedrock Edition.html）拆成可维护的源码树。

设计原则：**重建结果必须与原始文件逐字节一致**（可用 build.py --verify 校验）。
所以每个被抽走的块都保留原始标签与原始文本，换行、缩进、base64 换行都不动。

产物：
  src/css/*.css          样式（内含 {{asset:...}} 占位符，build 时还原为 data URI）
  src/js/**/*.js         脚本（vendor=three.js / ui=界面 / app=业务）
  src/assets/ui/**       贴图与图标（从 base64 解出的真实文件）
  src/assets/fonts/**    字体
  src/assets/audio/**    音频：<id>.mp3（真实音频）+ <id>.b64（原始 base64 文本，换行原样保留）
  template.html          HTML 骨架，含 <!-- @include ... --> / <!-- @audio ... --> / {{asset:...}} 占位符
  manifest.json          每个抽走块的元信息

用法：
  python3 tools/extract.py original.html
  python3 tools/build.py . --verify
"""

import base64
import hashlib
import json
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

ASSET_MIME_EXT = {
    "image/png": (".png", "ui"),
    "image/jpeg": (".jpg", "ui"),
    "image/webp": (".webp", "ui"),
    "image/gif": (".gif", "ui"),
    "font/otf": (".otf", "fonts"),
    "font/woff2": (".woff2", "fonts"),
    "font/woff": (".woff", "fonts"),
}


def sha1(b: bytes) -> str:
    return hashlib.sha1(b).hexdigest()


def slug(text: str, fallback: str) -> str:
    """从脚本/样式内容里猜一个可读的文件名。"""
    head = text[:3000]
    m = re.search(r"TOKEN:([A-Z0-9_]{3,40})", head)
    if m:
        return m.group(1).lower().replace("_", "-")
    m = re.search(r"/\*\s*={3,}\s*([A-Z0-9_一-鿿 ]{3,60}?)\s*={3,}\s*\*/", head)
    if m:
        name = re.sub(r"[^a-z0-9\-一-鿿]+", "", m.group(1).strip().lower().replace(" ", "-").replace("_", "-"))
        if name:
            return name
    m = re.search(r"^\s*//\s*=+\s*([^\n=]{3,60}?)\s*=+", head, re.M)
    if m:
        name = re.sub(r"[^a-z0-9\-一-鿿]+", "", m.group(1).strip().lower().replace(" ", "-"))
        if name:
            return name
    m = re.search(r"^\s*/\*\s*([A-Z][A-Z0-9_ ]{3,60}?)\s*\*/", head, re.M)
    if m:
        name = re.sub(r"[^a-z0-9\-一-鿿]+", "", m.group(1).strip().lower().replace(" ", "-").replace("_", "-"))
        if name:
            return name
    return fallback


def sniff_js_kind(text: str) -> str:
    head = text[:400]
    if 'function(t,e){"object"==typeof exports' in head or "THREE.WebGLRenderer" in head:
        return "vendor"
    if "TOKEN:PLAYER_MODEL" in head:
        return "ui"
    if "openSheet" in text and "openCredits" in text:
        return "ui"
    return "app"


def main() -> int:
    src_html = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "original.html"
    raw = src_html.read_bytes()
    text = raw.decode("utf-8")

    # 清空上次产物
    for d in ("src", "template.html", "manifest.json"):
        p = ROOT / d
        if p.is_dir():
            shutil.rmtree(p)
        elif p.exists():
            p.unlink()

    for d in ("src/css", "src/js", "src/js/vendor", "src/js/ui",
              "src/assets/ui", "src/assets/audio", "src/assets/fonts"):
        (ROOT / d).mkdir(parents=True, exist_ok=True)

    manifest = {
        "source": src_html.name,
        "sha256": hashlib.sha256(raw).hexdigest(),
        "bytes": len(raw),
        "assets": [],
        "parts": [],
    }

    # ---------- 1. data URI -> 真实文件 + {{asset:...}} 占位符 ----------
    uri_re = re.compile(r"data:([a-z0-9.+-]+/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=]+)")
    assets_by_hash: dict[str, str] = {}
    uri_repl: dict[str, str] = {}   # 原始 base64 片段 -> 占位符
    for m in uri_re.finditer(text):
        mime, b64 = m.group(1), m.group(2)
        blob = base64.b64decode(b64)
        h = sha1(blob)[:12]
        if h not in assets_by_hash:
            ext, sub = ASSET_MIME_EXT.get(mime, (".bin", "ui"))
            rel = f"assets/{sub}/{h}{ext}"
            (ROOT / "src" / rel).write_bytes(blob)
            assets_by_hash[h] = rel
            manifest["assets"].append({
                "path": rel, "mime": mime, "bytes": len(blob),
                "sha256": hashlib.sha256(blob).hexdigest(),
            })
        rel = assets_by_hash[h]
        ph = "{{asset:" + rel + "}}"
        # 整个 data URI（连前缀一起）-> 占位符
        uri_repl[m.group(0)] = ph

    # ---------- 1b. 裸 base64 字面量（JS 里 D + 'iVBOR...' 这种拼接） ----------
    # 这些是“纯 base64 字符串”，不是 data URI，重建时必须原样还原（不带前缀）。
    standalone_re = re.compile(r"(['\"])([A-Za-z0-9+/=]{200,})\1")
    covered_b64 = set(uri_repl.keys())
    raw_repl: dict[str, str] = {}     # base64 文本 -> 占位符
    for m in standalone_re.finditer(text):
        b = m.group(2)
        if b in covered_b64:
            continue
        try:
            blob = base64.b64decode(b, validate=True)
        except Exception:
            continue
        if blob[:4] != b"\x89PNG" and blob[:3] != b"\xff\xd8\xff":
            continue
        h = sha1(blob)[:12]
        if h not in assets_by_hash:
            ext, sub = ASSET_MIME_EXT.get("image/png" if blob[:4] == b"\x89PNG" else "image/jpeg", (".bin", "ui"))
            rel = f"assets/{sub}/{h}{ext}"
            (ROOT / "src" / rel).write_bytes(blob)
            assets_by_hash[h] = rel
            manifest["assets"].append({
                "path": rel, "mime": "image/png" if blob[:4] == b"\x89PNG" else "image/jpeg",
                "bytes": len(blob), "sha256": hashlib.sha256(blob).hexdigest(),
            })
        rel = assets_by_hash[h]
        ph = "{{rawb64:" + rel + "}}"
        raw_repl[b] = ph
        # 存一份原始 base64 文本，build 时原样取回
        (ROOT / "src" / (rel + ".b64")).write_text(b, encoding="utf-8")

    # ---------- 2. 定位 <script> / <style> 块 ----------
    block_re = re.compile(r"<(script|style)(\b[^>]*?)(/?)>(.*?)</\1>", re.S)
    blocks = []
    for m in block_re.finditer(text):
        blocks.append({
            "tag": m.group(1), "attrs": m.group(2),
            "body": m.group(4), "start": m.start(), "end": m.end(),
            "inner_start": m.start(4), "inner_end": m.end(4),
        })

    audio_blocks = {}
    for b in blocks:
        if b["tag"] != "script":
            continue
        mid = re.search(r'id="([^"]+)"', b["attrs"])
        if mid and b["attrs"].strip().startswith('type="text/plain"'):
            audio_blocks[mid.group(1)] = b

    def apply_assets(body: str) -> str:
        """把 body 里的整个 data URI（含前缀）换成占位符；裸 base64 换成 {{rawb64:...}}。"""
        for original, ph in sorted(uri_repl.items(), key=lambda kv: -len(kv[0])):
            if original in body:
                body = body.replace(original, ph)
        for b, ph in sorted(raw_repl.items(), key=lambda kv: -len(kv[0])):
            if b in body:
                body = body.replace(b, ph)
        return body

    parts: list[dict] = []

    # ---------- 3. CSS ----------
    for b in blocks:
        if b["tag"] != "style":
            continue
        body = apply_assets(b["body"])
        name = slug(body, f"style-{b['start']}")
        rel = f"css/{name}.css"
        target = ROOT / "src" / rel
        n = 1
        while target.exists():
            rel = f"css/{name}-{n}.css"
            target = ROOT / "src" / rel
            n += 1
        target.write_text(body, encoding="utf-8")
        parts.append({"kind": "css", "rel": rel, "start": b["inner_start"], "end": b["inner_end"],
                      "include": f"css/{Path(rel).name}"})

    # ---------- 4. JS ----------
    for b in blocks:
        if b["tag"] != "script" or b in audio_blocks.values():
            continue
        body = b["body"]
        if not body.strip():
            continue
        kind = sniff_js_kind(body)
        name = slug(body, {"vendor": "three", "ui": "ui", "app": "app"}[kind])
        rel = {"vendor": f"js/vendor/{name}.js", "ui": f"js/ui/{name}.js", "app": f"js/{name}.js"}[kind]
        target = ROOT / "src" / rel
        n = 1
        while target.exists():
            stem, ext = rel.rsplit(".", 1)
            rel = f"{stem}-{n}.{ext}"
            target = ROOT / "src" / rel
            n += 1
        target.write_text(apply_assets(body), encoding="utf-8")
        parts.append({"kind": "js", "rel": rel, "start": b["inner_start"], "end": b["inner_end"],
                      "include": rel})

    # ---------- 5. 音频：原始 base64 文本逐字节保留 + 额外解出 mp3 ----------
    for bid, b in audio_blocks.items():
        raw_b64 = b["body"]                      # 原样，含换行
        compact = re.sub(r"\s+", "", raw_b64)
        blob = base64.b64decode(compact)
        (ROOT / "src" / f"assets/audio/{bid}.b64").write_text(raw_b64, encoding="utf-8", newline="")
        (ROOT / "src" / f"assets/audio/{bid}.mp3").write_bytes(blob)
        manifest["assets"].append({
            "path": f"assets/audio/{bid}.mp3", "mime": "audio/mpeg", "bytes": len(blob),
            "sha256": hashlib.sha256(blob).hexdigest(), "id": bid,
        })
        parts.append({"kind": "audio", "rel": f"assets/audio/{bid}.b64", "id": bid,
                      "start": b["inner_start"], "end": b["inner_end"], "include": f"audio/{bid}"})

    # ---------- 6. 组装 template.html ----------
    # 替换区间：block 内部 -> 占位符；block 外的 data URI -> 占位符
    repls: list[tuple[int, int, str]] = []
    for p in parts:
        if p["kind"] == "css":
            token = f"<!-- @include {p['include']} -->"
        elif p["kind"] == "js":
            token = f"<!-- @include {p['include']} -->"
        else:
            token = f"<!-- @audio {p['id']} -->"
        repls.append((p["start"], p["end"], token))

    # block 外的 data URI
    inside = sorted((p["start"], p["end"]) for p in parts)
    for m in uri_re.finditer(text):
        s, e = m.start(), m.end()
        if any(a <= s < bnd for a, bnd in inside):
            continue
        repls.append((s, e, uri_repl[m.group(0)]))
    # block 外的裸 base64
    for m in standalone_re.finditer(text):
        b = m.group(2)
        if b not in raw_repl:
            continue
        s, e = m.start(2), m.end(2)
        if any(a <= s < bnd for a, bnd in inside):
            continue
        repls.append((s, e, raw_repl[b]))

    repls.sort(key=lambda x: x[0])
    # 去重叠：外层优先
    cleaned: list[tuple[int, int, str]] = []
    for item in repls:
        if cleaned and item[0] < cleaned[-1][1]:
            continue
        cleaned.append(item)
    repls = cleaned

    out = []
    cur = 0
    for s, e, token in repls:
        out.append(text[cur:s])
        out.append(token)
        cur = e
    out.append(text[cur:])
    template = "".join(out)
    (ROOT / "template.html").write_text(template, encoding="utf-8")

    manifest["parts"] = [
        {"kind": p["kind"], "rel": p["rel"],
         "bytes": (ROOT / "src" / p["rel"]).stat().st_size}
        for p in sorted(parts, key=lambda x: x["start"])
    ]
    (ROOT / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")

    counts = {k: sum(1 for p in parts if p["kind"] == k) for k in ("css", "js", "audio")}
    print(f"原始文件  {manifest['bytes']:,} bytes  sha256={manifest['sha256'][:16]}…")
    print(f"CSS       {counts['css']} 个")
    print(f"JS        {counts['js']} 个（vendor / ui / app）")
    print(f"音频      {counts['audio']} 个 -> src/assets/audio/*.b64 + *.mp3")
    print(f"静态资源  {len(assets_by_hash)} 个（贴图/图标/字体）")
    print(f"template  {len(template):,} bytes")
    return 0


if __name__ == "__main__":
    sys.exit(main())
