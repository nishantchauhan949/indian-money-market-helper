def calculate_wealth_projections(
    cagr_list: dict[str, float],
    lump_sum: float,
    sip_monthly: float,
    step_up_pct: float,
    projection_years: list[int],
) -> dict:
    """
    Calculates future wealth for given lump sum and step-up SIP scenarios.
    cagr_list is a dict mapping asset names to their expected CAGR (as a percentage, e.g., 12.0 for 12%).
    """
    results = {"lump_sum": [], "sip": []}

    for asset, cagr in cagr_list.items():
        r = cagr / 100.0

        for years in projection_years:
            # Lump Sum
            ls_value = lump_sum * ((1 + r) ** years)
            results["lump_sum"].append(
                {"asset": asset, "years": years, "future_value": ls_value}
            )

            # Step-up SIP
            # We calculate this iteratively per month for accuracy with annual step up
            total_value = 0.0
            current_sip = sip_monthly
            monthly_rate = (1 + r) ** (1 / 12) - 1

            for m in range(1, years * 12 + 1):
                total_value = (total_value + current_sip) * (1 + monthly_rate)
                # Step up after every 12 months
                if m % 12 == 0:
                    current_sip *= 1 + step_up_pct / 100.0

            results["sip"].append(
                {"asset": asset, "years": years, "future_value": total_value}
            )

    return results
