"""Build compact data files for the interactive website from data/clean/ -> website/data/"""
import pandas as pd, pathlib
R = pathlib.Path(__file__).resolve().parents[1]; C = R/"data"/"clean"; O = R/"website"/"data"
md = pd.read_csv(C/"meter_day.csv"); md = md[md.full_day]
w = pd.read_csv(C/"weather_daily.csv")[["city","date","tmean","rh","ghi_kwh_m2"]]
d = md.merge(w, on=["city","date"], how="left")
d = d[["meter","city","date","kwh","eve","night","solar","oute","outage_min","v_mean","tmean","rh","ghi_kwh_m2"]].rename(columns={"ghi_kwh_m2":"ghi"})
d.to_csv(O/"days.csv", index=False, float_format="%.4g")
s = pd.read_csv(C/"ires.csv"); s = s[s.q301_grid_yn == 1]
s = pd.DataFrame({"state": s.s_name, "urban": s.q103_survey_type.eq(2).astype(int), "members": s.q213_no_members,
  "income": s.q236_income_category, "hrs": s.q302_grid_hrs_no, "bill": s.avg_monthly_bill, "summer": s.q315_a_bill_mar_jun,
  "winter": s.q315_c_bill_nov_feb, "ac": s.q427_ac_yn, "cooler": s.q421_air_coolers_yn, "fridge": s.q466_fridge_yn, "asset": s.asset_decile_2})
s.to_csv(O/"survey.csv", index=False, float_format="%.6g")
pd.read_csv(C/"profile.csv").to_csv(O/"profile.csv", index=False)
pd.read_csv(C/"outage_dur.csv").to_csv(O/"outages.csv", index=False)
for f in sorted(O.iterdir()): print(f.name, f.stat().st_size)
