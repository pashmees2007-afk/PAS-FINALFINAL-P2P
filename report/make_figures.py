"""Draws the report figures from results/*.json into report/figures/."""
import json, os
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "report", "figures")
M = json.load(open(os.path.join(ROOT, "results", "meter_results.json")))
I = json.load(open(os.path.join(ROOT, "results", "ires_results.json")))
BLUE, RED, GREY, INK = "#1F5FBF", "#C0392B", "#BDBDBD", "#1A1A1A"
plt.rcParams.update({"font.family": "DejaVu Serif", "font.size": 10, "axes.spines.top": False, "axes.spines.right": False,
                     "axes.edgecolor": "#888888", "axes.grid": True, "axes.grid.axis": "y", "grid.color": "#E6E6E6", "axes.axisbelow": True})

def save(fig, name):
    fig.tight_layout(); fig.savefig(os.path.join(OUT, name), dpi=200); plt.close(fig)

# 1 pipeline
fig, ax = plt.subplots(figsize=(9, 2.2)); ax.axis("off"); ax.set_xlim(0, 10); ax.set_ylim(0, 2)
steps = ["Fetch\nCEEW meters,\nIRES survey,\nweather", "Clean and\nsort by date", "Aggregate\nto days and\nhours", "Run PAS\ntests", "Decide on\nprediction-\nlayer inputs", "Dashboard,\nslides,\nreport"]
for i, s in enumerate(steps):
    x = 0.1 + i * 1.65
    ax.add_patch(FancyBboxPatch((x, 0.35), 1.35, 1.3, boxstyle="round,pad=0.02", fc="#F3F5F8", ec=BLUE, lw=1.2))
    ax.text(x + 0.675, 1.0, s, ha="center", va="center", fontsize=9)
    if i < len(steps) - 1: ax.annotate("", xy=(x + 1.62, 1.0), xytext=(x + 1.38, 1.0), arrowprops=dict(arrowstyle="->", color=INK))
save(fig, "fig1_pipeline.png")

# 2 hourly profile
fig, ax = plt.subplots(figsize=(6.5, 2.8))
ax.axvspan(10, 16, color="#FFF4D6", label="Hours of strongest solar output")
for c, col in (("Mathura", BLUE), ("Bareilly", RED)): ax.plot(range(24), M["hour_profile"][c], color=col, lw=2, label=c)
ax.set_xticks(range(0, 24, 3)); ax.set_xticklabels([f"{h}:00" for h in range(0, 24, 3)]); ax.set_ylabel("kW per home"); ax.legend(frameon=False, fontsize=8)
save(fig, "fig2_hourly.png")

# 3 histogram
dd = M["daily_desc"]; fig, ax = plt.subplots(figsize=(6.5, 2.8))
ax.bar(range(len(dd["hist"])), dd["hist"], color=BLUE, width=0.85)
ax.axvline(dd["median"], color=INK, ls="--", lw=1); ax.axvline(dd["mean"], color=RED, ls="--", lw=1)
ax.text(dd["median"] - 0.3, max(dd["hist"]) * 0.95, f"median {dd['median']:.1f}", ha="right", fontsize=8)
ax.text(dd["mean"] + 0.3, max(dd["hist"]) * 0.95, f"mean {dd['mean']:.1f}", color=RED, fontsize=8)
ax.set_xlabel("kWh per home per day (last bar is 29 or more)"); ax.set_ylabel("household-days")
save(fig, "fig3_histogram.png")

# 4 temperature
ct = M["corr_temp"]; fig, ax = plt.subplots(figsize=(6.5, 3.2))
for c, col in (("Mathura", BLUE), ("Bareilly", RED)):
    pts = [r for r in M["scatter_temp"] if r[0] == c]; ax.scatter([r[1] for r in pts], [r[2] for r in pts], s=5, alpha=.45, color=col, label=c)
a, b = ct["cdd_intercept"], ct["cdd_slope"]; ax.plot([5, 24, 40], [a, a, a + b * 16], color=INK, lw=2, label="Fitted line (heat above 24 °C)")
ax.set_xlabel("Daily mean temperature (°C)"); ax.set_ylabel("kWh per home per day"); ax.legend(frameon=False, fontsize=8); ax.set_xlim(5, 40)
save(fig, "fig4_temperature.png")

# 5 season and time of day
so = ["Winter", "Summer", "Monsoon", "Post-monsoon"]; fig, (a1, a2) = plt.subplots(1, 2, figsize=(7, 2.8))
v = [M["anova_season"]["means"][k] for k in so]; a1.bar(["Winter", "Summer", "Monsoon", "Post-\nmonsoon"], v, color=BLUE); a1.tick_params(axis="x", labelsize=8)
for i, y in enumerate(v): a1.text(i, y + .2, f"{y:.1f}", ha="center", fontsize=8)
a1.set_ylabel("kWh per home per day"); a1.set_title("By season", fontsize=10)
bo = ["Night 0-6", "Morning 6-10", "Midday 10-16", "Late afternoon 16-18", "Evening 18-23"]
v2 = [M["anova_band"]["means"][k] for k in bo]; a2.bar([k.split(" ")[0] + ("\n" + k.split(" ")[-1]) for k in bo], v2, color=[BLUE, BLUE, BLUE, BLUE, RED])
a2.set_ylabel("kW per home"); a2.set_title("By time of day", fontsize=10); a2.tick_params(axis="x", labelsize=7)
save(fig, "fig5_anova.png")

# 6 weekend and lockdown
tw, tl = M["t_weekend"], M["t_lockdown"]; fig, ax = plt.subplots(figsize=(6, 2.8))
lab = ["Weekday", "Weekend", "May 2019", "May 2020\n(lockdown)"]; v = [tw["weekday"], tw["weekend"], tl["may19"], tl["may20"]]
ax.bar(lab, v, color=[BLUE, BLUE, GREY, GREY])
for i, y in enumerate(v): ax.text(i, y + .2, f"{y:.1f}", ha="center", fontsize=8)
ax.set_ylabel("kWh per home per day")
save(fig, "fig6_paired.png")

# 7 Poisson and 8 exponential
po, ex = M["poisson_outages"], M["exp_durations"]
def obs_exp(lbl, o, e, name, xl):
    fig, ax = plt.subplots(figsize=(6.5, 2.7)); x = range(len(lbl))
    ax.bar([i - .2 for i in x], o, width=.4, color=BLUE, label="Observed"); ax.bar([i + .2 for i in x], e, width=.4, color=GREY, label="Expected under the model")
    ax.set_xticks(list(x)); ax.set_xticklabels(lbl); ax.set_xlabel(xl); ax.legend(frameon=False, fontsize=8)
    ax.yaxis.set_major_formatter(matplotlib.ticker.FuncFormatter(lambda v, p: f"{v/1000:.0f}k" if v else "0")); save(fig, name)
obs_exp(["0", "1", "2", "3", "4", "5", "6", "7", "8+"], po["obs"], po["exp"], "fig7_poisson.png", "Power cuts in a day (Poisson, λ = %.2f)" % po["lam"])
obs_exp(["≤6 min", "6-15", "15-30", "30-60", "1-2 h", "2-4 h", "4-8 h", "8-24 h"], ex["obs"], ex["exp"], "fig8_exponential.png", "Length of a power cut (exponential, mean %.0f min)" % ex["mean"])

# 9 states
st = sorted(I["states"], key=lambda r: r["bill_median"]); fig, ax = plt.subplots(figsize=(6.5, 5))
ax.barh([r["s_name"] for r in st], [r["bill_median"] for r in st], color=[RED if r["s_name"] == "Uttar Pradesh" else BLUE for r in st])
for i, r in enumerate(st): ax.text(r["bill_median"] + 15, i, f"₹{r['bill_median']:,.0f}", va="center", fontsize=7)
ax.grid(False); ax.set_xticks([]); ax.spines["bottom"].set_visible(False); ax.tick_params(axis="y", labelsize=8)
ax.set_xlabel("Median monthly electricity bill (Uttar Pradesh, where the meters are, in red)")
save(fig, "fig9_states.png")
print("figures written to", OUT)
