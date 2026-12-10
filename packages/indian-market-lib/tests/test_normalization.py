from indian_market_lib.resolution.normalization import normalize_index_name


def test_normalize_index_name():
    assert normalize_index_name("NIFTY SMALL CAP 250") == "NIFTY SMALLCAP 250"
    assert normalize_index_name("NIFTY MID CAP 150") == "NIFTY MIDCAP 150"
    assert normalize_index_name("NIFTY LARGE MID CAP 250") == "NIFTY LARGEMIDCAP 250"
