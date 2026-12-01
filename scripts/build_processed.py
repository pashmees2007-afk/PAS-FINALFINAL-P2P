"""Turn the raw downloads into the small tables in data/processed/.

Same logic as the in-browser streaming pass that produced the committed files:
  meter_day.csv   one row per meter per day (kWh, evening/night/midday kWh, readings,
                  outage readings, voltage sums, low/high-voltage readings, max 3-min kWh, outage events)
  city_hour.csv   per city per hour: total kWh, meters reporting, voltage sum
  profile.csv     per meter x hour-of-day total kWh
  outage_dur.csv  histogram of outage durations in minutes
  weather_daily.csv / weather_hourly.csv
  ires.csv        54 selected IRES columns
An outage is a 3-minute reading with voltage <= 50 V.
"""
import csv, json, pathlib, datetime as dt
from collections import defaultdict

ROOT = pathlib.Path(__file__).resolve().parents[1]
RAW, OUT = ROOT / "data" / "raw", ROOT / "data" / "processed"
OUT.mkdir(parents=True, exist_ok=True)
T0 = dt.datetime(2019, 5, 1)

def meters():
    MD = defaultdict(lambda: [0.0]*12); CH = {}; PROF = defaultdict(float); ODUR = defaultdict(int); OPEN = {}
    for name, city in [("Mathura_2019.csv","M"),("Mathura_2020.csv","M"),("Mathura_2021.csv","M"),
                       ("Bareilly_2019.csv","B"),("Bareilly_2020.csv","B"),("Bareilly_2021.csv","B")]:
        with open(RAW/name, newline="") as f:
            for row in csv.reader(f):
                if len(row) < 6 or not row[0].startswith("2"): continue
                ts = dt.datetime.strptime(row[0][:16], "%Y-%m-%d %H:%M")
                try: kwh = float(row[1]); v = float(row[2] or 0)
                except ValueError: continue
                m = row[5].strip(); r = MD[(m, ts.date().isoformat())]; r[4] += 1
                off = not v > 50; tsec = ts.timestamp()
                if off:
                    r[5] += 1
                    if not OPEN.get(m): OPEN[m] = tsec; r[11] += 1
                else:
                    if OPEN.get(m): ODUR[round((tsec-OPEN[m])/60)] += 1; OPEN[m] = 0
                    r[6] += v; r[7] += 1; r[8] += v < 207; r[9] += v > 253
                if 0 <= kwh < 5:
                    h = ts.hour; r[0] += kwh
                    if 18 <= h < 23: r[1] += kwh
                    if h < 6: r[2] += kwh
                    if 10 <= h < 16: r[3] += kwh
                    r[10] = max(r[10], kwh)
                    hi = int((ts-T0).total_seconds()//3600); c = CH.setdefault((city, hi), [0.0, set(), 0.0, 0])
                    c[0] += kwh; c[1].add(m)
                    if not off: c[2] += v; c[3] += 1
                    PROF[(m, h)] += kwh
    with open(OUT/"meter_day.csv","w",newline="") as f:
        w = csv.writer(f); w.writerow("meter,date,kwh,eve,night,solar,n,outn,vsum,von,vlow,vhigh,max3,oute".split(","))
        for (m,d), r in MD.items(): w.writerow([m,d,*(round(x,3) for x in r[:4]),int(r[4]),int(r[5]),round(r[6]),int(r[7]),int(r[8]),int(r[9]),r[10],int(r[11])])
    with open(OUT/"city_hour.csv","w",newline="") as f:
        w = csv.writer(f); w.writerow(["city","hi","kwh","nm","vsum","von"])
        for (ci,h), c in CH.items(): w.writerow([ci,h,round(c[0],3),len(c[1]),round(c[2]),c[3]])
    with open(OUT/"profile.csv","w",newline="") as f:
        w = csv.writer(f); w.writerow(["meter","h","kwh"]); [w.writerow([m,h,round(v,3)]) for (m,h),v in PROF.items()]
    with open(OUT/"outage_dur.csv","w",newline="") as f:
        w = csv.writer(f); w.writerow(["dur","cnt"]); [w.writerow([d,c]) for d,c in sorted(ODUR.items())]

def weather():
    J = json.load(open(RAW/"openmeteo_mathura_bareilly.json"))
    with open(OUT/"weather_hourly.csv","w",newline="") as fh, open(OUT/"weather_daily.csv","w",newline="") as fd:
        wh, wd = csv.writer(fh), csv.writer(fd)
        wh.writerow(["city","i","temp","rh","cloud","ghi"]); wd.writerow(["city","date","tmean","tmax","rh","cloud","ghi_kwh_m2","precip"])
        for ci, c in enumerate(J):
            h = c["hourly"]; days = defaultdict(list)
            for i, t in enumerate(h["time"]):
                wh.writerow([ci,i,h["temperature_2m"][i],h["relative_humidity_2m"][i],h["cloud_cover"][i],h["shortwave_radiation"][i]]); days[t[:10]].append(i)
            for d, ix in days.items():
                mean = lambda k: sum(h[k][i] for i in ix)/len(ix)
                wd.writerow([ci,d,round(mean("temperature_2m"),1),max(h["temperature_2m"][i] for i in ix),round(mean("relative_humidity_2m")),
                             round(mean("cloud_cover")),round(sum(h["shortwave_radiation"][i] for i in ix)/1000,2),round(sum(h["precipitation"][i] for i in ix),1)])

if __name__ == "__main__":
    weather(); meters()
    print("IRES: run scripts/extract_ires.py")
