import re


def normalize_index_name(symbol: str) -> str:
    """Normalize common typos/spacings in NSE index names to match nselib naming expectations."""
    sym = symbol.strip().replace("'", "").replace('"', "")
    sym = sym.upper()
    sym = re.sub(r"\bSMALL\s+CAP\b", "SMALLCAP", sym)
    sym = re.sub(r"\bMID\s+CAP\b", "MIDCAP", sym)
    sym = re.sub(r"\bLARGE\s+MID", "LARGEMID", sym)
    sym = re.sub(r"\s+", " ", sym)
    return sym
