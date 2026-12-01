# PAS × EDI: testing household energy habits on real Indian data

This is the Probability & Statistics (PAS) course project for the EDI P2P solar-trading platform. It takes 12 parameters that the EDI predictive layer (`src/forecast.py`, `src/datagen.py`) uses or assumes, and checks each one against real Indian data with the tests from the course material.

**Dashboard:** open `dashboard/index.html` in a browser. It is self-contained and works offline.

## Dashboard screenshots

**Overview and the average home hour by hour**

![Overview and the average home hour by hour](docs/screenshots/01_overview.png)

**The 12 factors and what we found**

![The 12 factors and what we found](docs/screenshots/02_factors.png)

**Hotter days mean more electricity (correlation and regression)**

![Hotter days mean more electricity (correlation and regression)](docs/screenshots/03_temperature.png)

**Weekends look like weekdays (paired t-test)**

![Weekends look like weekdays (paired t-test)](docs/screenshots/04_weekend.png)

**Season and time of day matter, the city does not (one-way ANOVA)**

![Season and time of day matter, the city does not (one-way ANOVA)](docs/screenshots/05_anova.png)

**Power cuts come in bunches (Poisson and χ² goodness of fit)**

![Power cuts come in bunches (Poisson and χ² goodness of fit)](docs/screenshots/06_power_cuts.png)

**The PAS concepts that changed the prediction layer**

![The PAS concepts that changed the prediction layer](docs/screenshots/07_concepts.png)

**Changes we are making to the EDI prediction layer**

![Changes we are making to the EDI prediction layer](docs/screenshots/08_changes.png)

## Data (all public)
| Source | What | Size |
|---|---|---|
| CEEW, [High frequency smart meter data, Mathura & Bareilly (UP)](https://dataverse.harvard.edu/dataset.xhtml?persistentId=doi:10.7910/DVN/GOCHJH) | 84 homes with usable data, 3-minute kWh, voltage, current and frequency, May 2019 to Oct 2021 | 21.4 M readings, ~1 GB raw |
| CEEW & ISEP, [India Residential Energy Survey 2020](https://dataverse.harvard.edu/dataset.xhtml?persistentId=doi:10.7910/DVN/U8NYUP) | 14,851 households in 21 states, including Delhi, Mumbai, Bengaluru, Hyderabad, Pune, Kolkata, Chennai and Surat | 54 columns kept |
| [Open-Meteo archive](https://open-meteo.com/) (ERA5) | Hourly temperature, humidity, cloud and irradiance for Mathura and Bareilly | 43,920 hours |

The raw files are not in the repo because they are too large. `data/processed/` holds the reduced tables. `data/clean/` holds the cleaned versions, sorted by date; every test runs on these. `data/clean/CLEANING_LOG.md` lists what was removed or flagged.

## The 12 parameters
1. Daily consumption (kWh) · 2. Hour of day · 3. Weekday vs weekend · 4. Air temperature (cooling degrees) · 5. Humidity · 6. Solar irradiance · 7. Season · 8. Power-cut frequency · 9. Power-cut duration · 10. Supply voltage · 11. Household size & appliances · 12. Income, state & metro city

## PAS concepts used
We kept only the five concepts that changed a decision in the prediction layer:
- **Descriptive statistics (Unit I):** daily use is skewed (mean 8.4, median 5.9 kWh), so the forecaster keeps P10/P50/P90 output.
- **Correlation and regression (Unit IV):** heat above 24 °C becomes the main weather input; humidity is added; weekend is dropped.
- **Paired t-test (Unit IV):** no weekend effect, so the +22% weekend boost in `datagen.py` is removed.
- **One-way ANOVA (Unit IV):** season, hour and state matter, city does not. Storage targets 6 to 11 PM; state-level starting values.
- **Poisson and exponential with χ² goodness of fit (Units II, IV):** both rejected for power cuts, so outage days get a flag and backup is sized for long cuts.

## Headline results
- Temperature is the main driver: r = 0.79, and cooling degrees above 24 °C explain 74% of daily variation. A 6-input regression reaches R² = 0.86.
- There is **no weekend effect** (paired t, p = 0.27). The +22% weekend term in `datagen.py` should be removed.
- Season (ANOVA F = 25.3) and hour of day (F = 290) matter. Demand peaks at 21:00 to 23:00, after the solar window.
- Power cuts are over-dispersed rather than Poisson (variance = 2.5 × mean). Cut durations are not exponential and have planned 60 and 90 minute spikes.
- State explains 38% of the variation in log monthly bills (ANOVA F = 293).

## Reproduce
```bash
pip install pandas numpy scipy
python scripts/fetch_data.py        # downloads raw data into data/raw/ (about 1 GB)
python scripts/build_processed.py   # rebuilds data/processed/ from the raw files
python scripts/extract_ires.py
python scripts/clean_data.py       # cleans and sorts by date -> data/clean/
python analysis/meter_tests.py      # writes results/meter_results.json
python analysis/ires_tests.py       # writes results/ires_results.json
python dashboard/build_dashboard.py # writes dashboard/index.html
```
The committed processed tables were built by a streaming pass in the browser that uses the same rules as `build_processed.py`: a full day has at least 440 of 480 readings, and an outage is a reading with voltage at or below 50 V.

## Presentation

`presentation/PAS_Course_Project.pptx` is a 16-slide deck for the course project. Rebuild it with
`node presentation/build_ppt.js` (needs `pptxgenjs`; set `PPTX_SKILL` to the pptx skill folder for the theme helper).

## Report

`report/PAS_CP_Report_Consumer_Energy.docx` is the course project report, in the department's CP report format.
Rebuild it with `python3 report/make_figures.py` (needs matplotlib) and then `node report/build_report.js` (needs `docx`).
