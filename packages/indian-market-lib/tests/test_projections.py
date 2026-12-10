from indian_market_lib.analysis.projections import calculate_wealth_projections


def test_calculate_wealth_projections():
    res = calculate_wealth_projections({"Asset A": 10.0}, 100000, 10000, 10.0, [10])
    assert "lump_sum" in res
    assert "sip" in res
    assert len(res["lump_sum"]) == 1
    assert len(res["sip"]) == 1
