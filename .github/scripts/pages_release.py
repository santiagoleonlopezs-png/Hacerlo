"""Make each Pages release independently identifiable and verify public files."""
import argparse
import hashlib
import html
import json
import os
from pathlib import Path
import re
import time
from urllib.error import URLError
from urllib.parse import urljoin, urlsplit, urlunsplit
from urllib.request import Request, urlopen

ASSET = re.compile(r'(?P<prefix>\b(?:src|href)=")(?P<url>[^"]+)(?P<suffix>")', re.I)
CRITICAL = [
    "assets/css/app.css",
    "assets/css/disenos-activacion.css",
    "src/core/personas-audiencias.js",
    "src/core/app.js",
    "src/modules/analisis/tableros-ia.js",
    "src/modules/analisis/grafos.js",
    "src/modules/medicion/dashboard.js",
    "src/modules/medicion/dashboard.css",
    "src/modules/medicion/integrada.js",
    "src/modules/diseno/audiencias.js",
    "src/modules/diseno/audiencias-home.js",
    "src/modules/diseno/disenos-activacion.js",
    "src/modules/implementacion/operaciones.js",
]


def local_asset(url):
    parts = urlsplit(html.unescape(url))
    return not parts.scheme and not parts.netloc and parts.path.lower().endswith((".js", ".css"))


def release_url(url, sha):
    if not local_asset(url):
        return url
    parts = urlsplit(html.unescape(url))
    query = "&".join(x for x in parts.query.split("&") if x and not x.startswith("release="))
    query = "&".join(filter(None, [query, f"release={sha}"]))
    return html.escape(urlunsplit((parts.scheme, parts.netloc, parts.path, query, parts.fragment)), quote=True)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def prepare(site, sha, run):
    if not re.fullmatch(r"[0-9a-f]{40}", sha) or not re.fullmatch(r"[0-9]+", run):
        raise ValueError("Invalid release ID")
    for page in site.rglob("*.html"):
        source = page.read_text(encoding="utf-8")
        source = ASSET.sub(lambda m: m["prefix"] + release_url(m["url"], sha) + m["suffix"], source)
        if page == site / "index.html":
            source = source.replace("</head>", f'<meta name="hacerlo-release" content="{sha}"></head>', 1)
            source = source.replace("Todos los derechos reservados.</", f'Todos los derechos reservados. <span title="Publicación {sha}">· v{run}</span></')
        page.write_text(source, encoding="utf-8")
    index = (site / "index.html").read_text(encoding="utf-8")
    refs = {urlsplit(html.unescape(m["url"])).path: html.unescape(m["url"])
            for m in ASSET.finditer(index) if local_asset(m["url"])}
    checks = [{"url": "/", "sha256": digest((site / "index.html").read_bytes())}]
    for file in CRITICAL:
        if file not in refs or f"release={sha}" not in refs[file]:
            raise ValueError(f"Missing versioned entry point: {file}")
        checks.append({"url": "/" + refs[file], "sha256": digest((site / file).read_bytes())})
    release = {"commit": sha, "run": run, "checks": checks}
    (site / "release.json").write_text(json.dumps(release, indent=2) + "\n", encoding="utf-8")
    print(f"Prepared version {run} ({sha[:12]}) with {len(checks)} public checks.")


def fetch(base, path):
    request = Request(urljoin(base, path), headers={"Cache-Control": "no-cache", "User-Agent": "HACERLO-Pages-Release-Check/1.0", "Accept-Encoding": "identity"})
    with urlopen(request, timeout=15) as response:
        final = urlsplit(response.geturl())
        wanted = urlsplit(base)
        if (final.scheme, final.netloc) != (wanted.scheme, wanted.netloc):
            raise ValueError(f"Unexpected redirect: {response.geturl()}")
        return response.read()


def verify(site, base, attempts):
    release = json.loads((site / "release.json").read_text(encoding="utf-8"))
    for i in range(attempts):
        try:
            served = json.loads(fetch(base, "/release.json?release=" + release["commit"]))
            if served["commit"] != release["commit"]:
                raise ValueError(f"Previous release served: {served.get('commit')}")
            for check in release["checks"]:
                actual = digest(fetch(base, check["url"]))
                if actual != check["sha256"]:
                    raise ValueError(f"Different content on {check['url'].split('?')[0]}: {actual[:12]} (expected {check['sha256'][:12]})")
                print(f"OK {check['url'].split('?')[0]}", flush=True)
            print(f"Verified live version {release['run']} at {base}", flush=True)
            return
        except (URLError, OSError, ValueError, KeyError) as e:
            print(f"Verification {i+1}/{attempts}: {e}", flush=True)
            if i + 1 < attempts:
                time.sleep(15)
    raise SystemExit("Public files could not be verified; deployment status alone is not sufficient.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("mode", choices=["prepare", "verify"])
    parser.add_argument("--site", type=Path, default=Path("_site"))
    parser.add_argument("--base", default="https://app.hacerlofc.com/")
    parser.add_argument("--attempts", type=int, default=4)
    args = parser.parse_args()
    if args.mode == "prepare":
        prepare(args.site, os.environ["GITHUB_SHA"], os.environ["GITHUB_RUN_NUMBER"])
    else:
        verify(args.site, args.base, args.attempts)

