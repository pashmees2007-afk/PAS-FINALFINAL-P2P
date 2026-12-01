"""Download the raw public datasets used in this project into data/raw/.

Sources (all open access):
  * CEEW, "High frequency smart meter data from two districts in India (Mathura and Bareilly)",
    Harvard Dataverse, doi:10.7910/DVN/GOCHJH  (~1 GB, 3-minute readings, May 2019 - Oct 2021)
  * CEEW & ISEP, "India Residential Energy Survey (IRES) 2020",
    Harvard Dataverse, doi:10.7910/DVN/U8NYUP  (14,850 households, 21 states)
  * Open-Meteo historical weather archive (ERA5 based), hourly, Mathura and Bareilly.

Usage:  python scripts/fetch_data.py
"""
import json, pathlib, urllib.request

RAW = pathlib.Path(__file__).resolve().parents[1] / "data" / "raw"
RAW.mkdir(parents=True, exist_ok=True)
DV = "https://dataverse.harvard.edu/api/access/datafile/{}?format=original"

METER_FILES = {
    5425311: "Mathura_2019.csv", 5425313: "Mathura_2020.csv", 5425312: "Mathura_2021.csv",
    5425325: "Bareilly_2019.csv", 5425310: "Bareilly_2020.csv", 5425314: "Bareilly_2021.csv",
    5425483: "CEEW_meter_ReadMe.txt",
}
IRES_FILES = {4905063: "IRES_2020.csv", 4909504: "IRES_ReadMe.txt", 4905064: "IRES_Questionnaire.pdf"}
WEATHER = ("https://archive-api.open-meteo.com/v1/archive?latitude=27.49,28.37&longitude=77.67,79.43"
           "&start_date=2019-05-01&end_date=2021-10-31"
           "&hourly=temperature_2m,relative_humidity_2m,cloud_cover,shortwave_radiation,precipitation"
           "&timezone=Asia%2FKolkata")


def get(url, dest):
    if dest.exists():
        print("have", dest.name); return
    print("downloading", dest.name)
    with urllib.request.urlopen(url) as r, open(dest, "wb") as f:
        while chunk := r.read(1 << 20):
            f.write(chunk)


if __name__ == "__main__":
    for fid, name in {**METER_FILES, **IRES_FILES}.items():
        get(DV.format(fid), RAW / name)
    get(WEATHER, RAW / "openmeteo_mathura_bareilly.json")
