# PAS Live Energy Lab (interactive website)

A dynamic companion to the static `dashboard/`. It loads the cleaned data and recomputes every chart and test in the browser as you change the filters.

- **Explore:** filter by city, season, months, home and lockdown; KPIs and charts update live.
- **Hypothesis lab:** paired t-test, one-way ANOVA, regression, Welch t-test, Poisson χ² fit and χ² independence. Choose α; see H₀/H₁, working, p-value, decision and the sampling distribution with its rejection region.
- **Forecast:** a multiple regression fitted live to the selected days; sliders for weather and rooftop panels give P10/P50/P90 use and the P2P surplus.
- **Survey by state, Power cuts, Data:** clickable state comparison, outage models, and a sortable, searchable table.

Run it:

```bash
python3 website/build_data.py              # refresh website/data/ from data/clean/
python3 -m http.server 8000 --directory website
```

Then open http://localhost:8000. It must be served over HTTP (not opened as a file) because it fetches its CSVs.
