import time
import requests
import logging
from ..fetchers.base import retry_with_backoff
from indian_market_lib.config import config


def _do_search_query(q: str) -> list:
    def _fetch():
        resp = requests.get(
            f"{config.mfapi_base_url}/search",
            params={"q": q},
            timeout=config.request_timeout,
        )
        resp.raise_for_status()
        return resp.json()

    try:
        return retry_with_backoff(_fetch)
    except Exception as e:
        logging.warning(f"Search API error for '{q}': {e}")
        return []


def find_scheme_code_exact(exact_name: str) -> str:
    """Resolve a scheme code from the FULL, OFFICIAL scheme name."""
    words = exact_name.split()
    tries = [exact_name]
    if len(words) > 4:
        tries.append(" ".join(words[:4]))
    if len(words) > 2:
        tries.append(" ".join(words[:2]))

    results = []
    for q in tries:
        r = _do_search_query(q)
        if r:
            results = r
            break
        time.sleep(config.request_delay_seconds)

    if not results:
        raise ValueError(
            f"No mfapi.in results at all for exact name lookup: {exact_name!r}"
        )

    def normalize(s: str) -> str:
        return " ".join(s.lower().split())

    target = normalize(exact_name)
    exact_matches = [r for r in results if normalize(r["schemeName"]) == target]

    if not exact_matches:
        raise ValueError(
            f"No exact match found for '{exact_name}'. "
            "Check spelling or use partial/fuzzy matching instead."
        )

    best = exact_matches[0]
    logging.info(
        f"Resolved EXACT MF '{exact_name}' -> [{best['schemeCode']}] {best['schemeName']}"
    )
    return str(best["schemeCode"])


def search_mutual_fund(
    search_phrase: str, must_include: list, must_exclude: list
) -> str:
    """Fuzzy resolver: search a short phrase and filter candidates using include/exclude keywords."""
    must_include = [s.lower() for s in must_include]
    must_exclude = [s.lower() for s in must_exclude]

    words = search_phrase.split()
    tries = [search_phrase]
    if len(words) > 2:
        tries.append(" ".join(words[:2]))
    if len(words) > 1:
        tries.append(words[0])

    results = []
    for q in tries:
        r = _do_search_query(q)
        if r:
            results = r
            break
        time.sleep(config.request_delay_seconds)

    if not results:
        raise ValueError(f"No mfapi.in results found for query '{search_phrase}'")

    def passes_filters(name_lower: str) -> bool:
        if any(bad in name_lower for bad in must_exclude):
            return False
        return all(good in name_lower for good in must_include)

    filtered = [r for r in results if passes_filters(r["schemeName"].lower())]

    if not filtered:
        raise ValueError(
            f"No candidate for '{search_phrase}' passed the include/exclude filters."
        )

    filtered.sort(key=lambda r: len(r["schemeName"]))  # Shortest name wins ties
    best = filtered[0]
    logging.info(
        f"Resolved PARTIAL MF '{search_phrase}' -> [{best['schemeCode']}] {best['schemeName']}"
    )
    return str(best["schemeCode"])
