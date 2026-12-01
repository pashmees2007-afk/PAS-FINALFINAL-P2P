"""Clean the processed tables and sort every one chronologically -> data/clean/

Rules (each is counted in data/clean/CLEANING_LOG.md):
  meter_day      drop duplicate (meter, date) rows, rows with no readings, negative kWh and days
                 above 100 kWh (impossible for a single-phase home); add city, readable
                 timestamps, coverage %, mean voltage, outage minutes and a full_day flag
                 (>= 440 of 480 readings). Sorted by date, city, meter.
  city_hour      real timestamp (IST) from the hour index, city name, kWh per reporting meter,
                 mean voltage. Sorted by timestamp, city.
  weather_*      city names and timestamps, out-of-range values dropped. Sorted by time, city.
  profile        city, average kWh in that hour per recorded day. Sorted by meter, hour.
  outage_dur     sorted by duration; durations above 7 days flagged as meter-offline gaps.
  ires           parse the mixed interview_date formats (MM-DD-YYYY and M/D/YYYY) to ISO,
                 flag dates outside the Nov 2019 - Mar 2020 fieldwork window, recode
                 "don't know" (88) income to blank, blank out zero / impossible bills.
                 Sorted by interview date and time, then state and district.
"""
import pathlib
import numpy as np, pandas as pd

ROOT = pathlib.Path(__file__).resolve().parents[1]
P, C = ROOT/"data"/"processed", ROOT/"data"/"clean"
C.mkdir(parents=True, exist_ok=True)
CITY = {"M": "Mathura", "B": "Bareilly", 0: "Mathura", 1: "Bareilly"}
T0 = pd.Timestamp("2019-05-01 00:00")
log = []

def note(name, before, after, *lines):
    log.append(f"### {name}\nrows in: {before:,} · rows out: {after:,}\n" + "".join(f"- {l}\n" for l in lines))

# --- meter_day
m = pd.read_csv(P/"meter_day.csv"); n0 = len(m)
dup = m.duplicated(["meter", "date"]).sum(); m = m.drop_duplicates(["meter", "date"])
empty = (m.n == 0).sum(); m = m[m.n > 0]
bad = ((m.kwh < 0) | (m.kwh > 100)).sum(); m = m[(m.kwh >= 0) & (m.kwh <= 100)]
m.insert(1, "city", np.where(m.meter.str.startswith("M"), "Mathura", "Bareilly"))
m["date"] = pd.to_datetime(m.date)
m.insert(3, "weekday", m.date.dt.day_name())
m["coverage_pct"] = (m.n / 480 * 100).round(1)
m["full_day"] = m.n >= 440
m["v_mean"] = (m.vsum / m.von.replace(0, np.nan)).round(1)
m["outage_min"] = m.outn * 3
m = m.sort_values(["date", "city", "meter"]).reset_index(drop=True)
m["date"] = m.date.dt.strftime("%Y-%m-%d")
m.to_csv(C/"meter_day.csv", index=False)
note("meter_day.csv", n0, len(m), f"duplicates removed: {dup}", f"days with no readings removed: {empty}",
     f"impossible kWh removed: {bad}", f"full days (>= 440 readings): {int(m.full_day.sum()):,}",
     f"date range {m.date.iloc[0]} to {m.date.iloc[-1]}, {m.meter.nunique()} meters")

# --- city_hour
h = pd.read_csv(P/"city_hour.csv"); n0 = len(h)
h["city"] = h.city.map(CITY)
h.insert(0, "timestamp", (T0 + pd.to_timedelta(h.hi, unit="h")).dt.strftime("%Y-%m-%d %H:00"))
h = h[h.nm > 0]
h["kwh_per_meter"] = (h.kwh / h.nm).round(4)
h["v_mean"] = (h.vsum / h.von.replace(0, np.nan)).round(1)
h = h.sort_values(["hi", "city"]).reset_index(drop=True)
h.to_csv(C/"city_hour.csv", index=False)
note("city_hour.csv", n0, len(h), "timestamps are IST, hour index hi counts hours from 2019-05-01 00:00",
     f"range {h.timestamp.iloc[0]} to {h.timestamp.iloc[-1]}")

# --- weather
wh = pd.read_csv(P/"weather_hourly.csv"); n0 = len(wh)
wh["city"] = wh.city.map(CITY)
wh.insert(0, "timestamp", (T0 + pd.to_timedelta(wh.i, unit="h")).dt.strftime("%Y-%m-%d %H:00"))
ok = wh.temp.between(-10, 55) & wh.rh.between(0, 100) & wh.cloud.between(0, 100) & wh.ghi.between(0, 1400)
wh = wh[ok].sort_values(["i", "city"]).reset_index(drop=True)
wh.to_csv(C/"weather_hourly.csv", index=False)
note("weather_hourly.csv", n0, len(wh), f"out-of-range rows dropped: {int((~ok).sum())}")
wd = pd.read_csv(P/"weather_daily.csv"); n0 = len(wd)
wd["city"] = wd.city.map(CITY)
wd = wd.sort_values(["date", "city"]).reset_index(drop=True)
wd.to_csv(C/"weather_daily.csv", index=False)
note("weather_daily.csv", n0, len(wd), f"range {wd.date.iloc[0]} to {wd.date.iloc[-1]}")

# --- profile and outage durations
pr = pd.read_csv(P/"profile.csv")
days = m.groupby("meter").size()
pr.insert(1, "city", np.where(pr.meter.str.startswith("M"), "Mathura", "Bareilly"))
pr["kwh_avg_per_day"] = (pr.kwh / pr.meter.map(days)).round(4)
pr = pr.sort_values(["meter", "h"]).reset_index(drop=True); pr.to_csv(C/"profile.csv", index=False)
note("profile.csv", len(pr), len(pr), "kwh is the total over the study period; kwh_avg_per_day divides by recorded days")
od = pd.read_csv(P/"outage_dur.csv").sort_values("dur").reset_index(drop=True)
od["offline_gap"] = od.dur > 7*24*60
od.to_csv(C/"outage_dur.csv", index=False)
note("outage_dur.csv", len(od), len(od), f"bins over 7 days flagged offline_gap: {int(od.offline_gap.sum())}")

# --- IRES
d = pd.read_csv(P/"ires.csv", dtype={"hhid": str}); n0 = len(d)
parts = d.interview_date.astype(str).str.extract(r"^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$").astype(float)
d["interview_date"] = pd.to_datetime(dict(year=parts[2], month=parts[0], day=parts[1]), errors="coerce")
d["interview_time"] = pd.to_datetime(d.interview_start_time, format="%I:%M %p", errors="coerce").dt.strftime("%H:%M")
d = d.drop(columns="interview_start_time")
win = d.interview_date.between("2019-10-01", "2020-03-31")
d["date_in_fieldwork_window"] = win
d["area"] = d.q103_survey_type.map({1: "Rural", 2: "Urban"})
dk = (d.q236_income_category == 88).sum(); d.loc[d.q236_income_category == 88, "q236_income_category"] = np.nan
zb = (d.avg_monthly_bill <= 0).sum(); d.loc[d.avg_monthly_bill <= 0, "avg_monthly_bill"] = np.nan
for c in ["s_name", "state_abbv", "d_name"]: d[c] = d[c].astype(str).str.strip()
dupe = d.duplicated("hhid").sum(); d = d.drop_duplicates("hhid")
d = d.sort_values(["interview_date", "interview_time", "s_name", "d_name"], na_position="last").reset_index(drop=True)
d["interview_date"] = d.interview_date.dt.strftime("%Y-%m-%d")
front = ["hhid", "interview_date", "interview_time", "date_in_fieldwork_window", "s_name", "state_abbv", "d_name", "area"]
d = d[front + [c for c in d.columns if c not in front]]
d.to_csv(C/"ires.csv", index=False)
note("ires.csv", n0, len(d), f"duplicate households removed: {dupe}", f"'don't know' income (88) set blank: {dk}",
     f"zero or negative bills set blank: {zb}", f"interview dates outside Oct 2019 - Mar 2020 (kept, flagged): {int((~win).sum())}",
     f"range {d.interview_date.dropna().iloc[0]} to {d.interview_date.dropna().iloc[-1]}")

(C/"CLEANING_LOG.md").write_text("# Cleaning log\n\nGenerated by `scripts/clean_data.py`. Every table is sorted chronologically.\n\n" + "\n".join(log))
print("\n".join(log))
