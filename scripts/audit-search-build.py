"""Apply the Website Starter Standard scanners to Stardew build artifacts."""
import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))

from geo_audit import audit as audit_geo
from seo_audit import audit as audit_seo


def read_config(name):
    return json.loads((ROOT / "src/config" / name).read_text(encoding="utf-8"))


def write_report(output, name, report):
    (output / name).write_text(
        json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )


def geo_contract(pages, guides, evidence, references, release):
    core_slugs = {page["slug"] for page in pages}
    if set(guides) != core_slugs or set(evidence["tools"]) != core_slugs:
        raise ValueError("Every core route needs a guide and evidence")
    if evidence["referenceVersion"] != references["gameVersion"]:
        raise ValueError("Visible reference version differs from the reference manifest")
    registry = {entry["path"]: entry for entry in references["features"]}
    routes = []
    for page in pages:
        slug, route = page["slug"], page["path"]
        guide, proof = guides[slug], evidence["tools"][slug]
        reference = registry[route]
        sources = proof["sources"]
        if not sources or any(source["url"] not in reference["sources"] for source in sources):
            raise ValueError(f"{route} needs a game source from the reference manifest")
        routes.append({
            "route": route,
            "html": slug + "/index.html" if slug else "index.html",
            "visible_phrases": [
                page["guideText"], guide["example"], proof["limitations"],
                "Tool reference: Stardew Valley " + evidence["referenceVersion"],
            ],
            "proof_assets": [{
                "url": source["url"],
                "claim": guide["example"],
                "method": "Field & Farm worked example using documented reference rules.",
                "source_version": evidence["referenceVersion"],
                "limitations": proof["limitations"],
                "license": "External reference link; rights status tracked in reference manifest.",
                "reproduction": guide["example"],
                "update_trigger": "Game patch, source change or change to tool behavior.",
                "visible_excerpt": source["label"],
            } for source in sources],
        })
    return {
        "version": 1,
        "brand": release["brand"],
        "measurement_plan": "See docs/SEO-GEO.md, Search and AI measurement.",
        "distribution_plan": "See docs/SEO-GEO.md, Distribution.",
        "crawler_policy": "Allow public production crawling. Keep Preview and Workspace blocked.",
        "robots_directives": ["User-agent: *", "Allow: /"],
        "routes": routes,
        "llms_path": None,
    }


# Keep the pinned upstream scanner unchanged. Explain only findings that are
# independently verified against our intentional indexation or static-file policy.
def review_production_warnings(report, root, origin, paths, held_paths=()):
    from urllib.parse import urljoin, urlsplit, unquote
    from xml.etree import ElementTree as ET
    support = {"/404.html", "/about/", "/contact/", "/privacy/", "/terms/", "/licenses/", "/art/credits.html"} | set(held_paths) | {"/workspace" + route for route in [*paths, *held_paths]}
    root = root.resolve()
    pages = {p["route"]: p for p in report["pages"]}
    locs = {element.text for element in ET.parse(root / "sitemap.xml").iter()
            if element.tag.rsplit("}", 1)[-1] == "loc"}
    if locs != {origin + path for path in paths}:
        raise ValueError("Sitemap must contain exactly the selected indexable tool URLs")
    for route in support:
        page = pages.get(route)
        if not page or not any("noindex" in value.lower().split(",") for value in
                               [value.replace(" ", "") for value in page["robots_meta"]]):
            raise ValueError(f"{route} must explicitly request noindex")
        if origin + route in locs or page["canonical"]:
            raise ValueError(f"{route} must stay outside the indexable tool set")
    reviewed, unresolved = [], []
    for finding in report["findings"]:
        if finding["severity"] != "warning":
            continue
        route, code = finding["page"], finding["code"]
        reason = None
        if route in support and code in {"CANONICAL_COUNT", "NOINDEX"}:
            reason = "Intentional non-indexable support page; absent from sitemap and explicitly noindex."
        elif route == "/404.html" and code == "ORPHAN_PAGE":
            reason = "Intentional error document, not a navigation destination."
        elif code == "BROKEN_INTERNAL_LINK":
            target = urlsplit(urljoin(origin + route, finding["message"]))
            file = (root / unquote(target.path).lstrip("/")).resolve()
            if (target.scheme == "https" and target.netloc == urlsplit(origin).netloc
                    and file.is_relative_to(root) and file.is_file()
                    and file.suffix in {".json", ".txt"} and file.stat().st_size > 0):
                if file.suffix == ".json":
                    json.loads(file.read_text(encoding="utf-8"))
                reason = "Non-HTML local resource exists in the actual build; raw scanner resolves HTML routes only."
        if reason:
            reviewed.append({**finding, "disposition": reason})
        else:
            unresolved.append(finding)
    return {"reviewed": reviewed, "unresolved": unresolved,
            "raw_warning_count": report["summary"]["warning"]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--site-dir", type=Path, required=True)
    parser.add_argument("--origin", required=True)
    parser.add_argument("--mode", choices=["preview", "production", "free-index"], required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    if not args.site_dir.is_dir():
        parser.error("No built site at --site-dir")
    args.origin = args.origin.rstrip("/")
    pages = read_config("pages.json")
    paths = [page["path"] for page in pages]
    held_paths = []
    if args.mode == "free-index":
        publication = read_config("free-publication.json")
        held_paths = publication["excludedPaths"]
        indexed = publication["indexPaths"]
        if len(paths) != 16 or held_paths not in ([], ["/", "/farm-comparison/"]) or len(indexed) != 16 - len(held_paths) or len(set(indexed)) != len(indexed) or set(paths) != set(indexed) | set(held_paths) or set(indexed) & set(held_paths):
            raise ValueError("Invalid free-index scope")
        paths = [path for path in paths if path in indexed]
    if args.mode == "preview":
        policy = {
            "mode": "preview",
            "preview_noindex_via": "meta",
            "required_routes": paths,
        }
    else:
        policy = {"mode": "production", "indexable_routes": paths}
    args.output.mkdir(parents=True, exist_ok=True)
    seo = audit_seo(args.site_dir, args.origin, policy)
    write_report(args.output, "seo.json", seo)
    print(f"{args.mode}: SEO scanned {seo['pages_scanned']} HTML files: {seo['summary']}")
    errors = [finding for finding in seo["findings"] if finding["severity"] == "error"]
    for finding in errors:
        print(finding)
    if args.mode == "preview":
        return bool(errors)

    dispositions = review_production_warnings(seo, args.site_dir, args.origin, paths, held_paths)
    write_report(args.output, "seo-disposition.json", dispositions)
    print(f"{args.mode}: {len(dispositions['reviewed'])} verified warning dispositions; {len(dispositions['unresolved'])} unresolved warnings")
    for finding in dispositions["unresolved"]:
        print(finding)

    contract = geo_contract(
        pages, read_config("tool-guides.json"), read_config("tool-evidence.json"),
        read_config("reference-manifest.json"), read_config("release.json"),
    )
    # The GEO scanner requires production canonicals. Held routes retain noindex
    # and are fully checked in the separate 16-route production rehearsal.
    if args.mode == "free-index":
        contract["routes"] = [route for route in contract["routes"] if route["route"] in paths]
    write_report(args.output, "geo-contract.json", contract)
    geo = audit_geo(args.site_dir, contract, args.origin)
    write_report(args.output, "geo.json", geo)
    print(f"{args.mode}: GEO {geo['status']} across {len(contract['routes'])} core routes")
    for check in geo["checks"]:
        if check["status"] != "PASS":
            print(check)
    return bool(errors) or bool(dispositions["unresolved"]) or geo["status"] != "PASS"


if __name__ == "__main__":
    raise SystemExit(main())
