# PAS × EDI: testing household energy habits on real Indian data

This is the Probability & Statistics (PAS) course project for the EDI P2P solar-trading platform. It takes 12 parameters that the EDI predictive layer (`src/forecast.py`, `src/datagen.py`) uses or assumes, and checks each one against real Indian data with the tests from the course material.

**Dashboard:** open `dashboard/index.html` in a browser. It is self-contained and works offline.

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
- **Unit I:** mean, median, mode, SD, CV, IQR, Pearson skewness, kurtosis, histogram, box plot, bar chart
- **Unit II:** relative-frequency probability, conditional probability and Bayes, Binomial, Poisson, Exponential (memoryless property), discrete uniform
- **Unit III:** Normal distribution, z-scores, tail areas, Normal approximation to the Binomial, one-sample Z-test
- **Unit IV:** confidence intervals, one-sample and paired t-tests, χ² goodness of fit, χ² independence, one-way ANOVA, Pearson and Spearman correlation, simple and multiple regression

## Headline results
- Temperature is the main driver: r = 0.79, and cooling degrees above 24 °C explain 74% of daily variation. A 6-input regression reaches R² = 0.86.
- There is **no weekend effect** (paired t, p = 0.27). The +22% weekend term in `datagen.py` should be removed.
- Season (ANOVA F = 25.3) and hour of day (F = 290) matter. Demand peaks at 21:00 to 23:00, after the solar window.
- Power cuts are over-dispersed rather than Poisson (variance = 2.5 × mean). Cut durations are not exponential and have planned 60 and 90 minute spikes.
- Mean supply voltage is 243 V against a 230 V nominal (Z = 176), and 29% of readings are above +10%.
- State explains 38% of the variation in log monthly bills (ANOVA F = 293). AC ownership depends on income (χ² = 790, V = 0.25), and AC use is concentrated at night.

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
