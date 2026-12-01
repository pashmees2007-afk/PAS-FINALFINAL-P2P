// Builds presentation/PAS_Course_Project.pptx from results/*.json
const pptxgen = require("pptxgenjs");
const path = require("path"), fs = require("fs");
const SK = process.env.PPTX_SKILL;
const { applyTheme } = require(path.join(SK, "scripts/apply_theme.js"));
const ROOT = path.resolve(__dirname, "..");
const M = JSON.parse(fs.readFileSync(path.join(ROOT, "results/meter_results.json")));
const I = JSON.parse(fs.readFileSync(path.join(ROOT, "results/ires_results.json")));
const f = (x, d = 2) => Number(x).toLocaleString("en-IN", { maximumFractionDigits: d, minimumFractionDigits: d });
const pf = p => (p < 1e-4 ? "< 0.0001" : f(p, 4));

const THEME = { name: "PAS Report", headFontFace: "Calibri", bodyFontFace: "Calibri",
  colors: { dk1: "1A1A1A", lt1: "FFFFFF", dk2: "3D3D3D", lt2: "F3F5F8", accent1: "1F5FBF", accent2: "C0392B", accent3: "7A8CA8", accent4: "C9C9C9", accent5: "2E7D4F", accent6: "B07A1F", hlink: "1F5FBF", folHlink: "5A3E9B" } };
const HEX = { ink: "1A1A1A", mute: "5C5C5C", blue: "1F5FBF", red: "C0392B", grey: "C9C9C9", grid: "E6E6E6", tint: "F3F5F8" };

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.33 x 7.5
pres.title = "PAS course project: what drives electricity use in Indian homes";
pres.theme = { headFontFace: "Calibri", bodyFontFace: "Calibri" };
const C = pres.SchemeColor;

pres.defineSlideMaster({ title: "TITLE", background: { color: "FFFFFF" }, objects: [
  { placeholder: { options: { name: "title", type: "title", x: 0.8, y: 2.2, w: 11.7, h: 1.6, fontSize: 44, bold: true, color: C.text1, align: "left", valign: "bottom", margin: 0 }, text: "" } },
  { placeholder: { options: { name: "body", type: "body", x: 0.8, y: 4.0, w: 11.7, h: 1.6, fontSize: 20, color: C.text2, valign: "top", margin: 0 }, text: "" } } ] });
pres.defineSlideMaster({ title: "CONTENT", background: { color: "FFFFFF" }, margin: [0.5, 0.6, 0.6, 0.6],
  slideNumber: { x: 12.3, y: 7.0, w: 0.6, h: 0.3, fontSize: 10, color: "8A8A8A", align: "right" },
  objects: [
  { text: { text: "PAS course project · EDI prediction layer", options: { x: 0.6, y: 7.0, w: 8, h: 0.3, fontSize: 10, color: "8A8A8A", margin: 0 } } },
  { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.4, w: 12.1, h: 0.9, fontSize: 32, bold: true, color: C.text1, align: "left", valign: "top", margin: 0 }, text: "" } } ] });

const chartText = { catAxisLabelColor: HEX.mute, valAxisLabelColor: HEX.mute, catAxisLabelFontSize: 12, valAxisLabelFontSize: 12,
  catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt", dataLabelFontFace: "+mn-lt", legendFontFace: "+mn-lt", titleFontFace: "+mn-lt",
  valGridLine: { color: HEX.grid, size: 0.75 }, catGridLine: { style: "none" }, catAxisLineShow: false, valAxisLineShow: false };
const opts = o => Object.assign({}, chartText, o);
const text = (s, t, o) => s.addText(t, Object.assign({ isTextBox: true, fontSize: 16, color: HEX.ink, margin: 0, valign: "top" }, o));
const bullets = (s, items, o) => s.addText(items.map((t, i) => ({ text: t, options: { bullet: true, breakLine: i < items.length - 1 } })),
  Object.assign({ isTextBox: true, fontSize: 16, color: HEX.ink, paraSpaceAfter: 8, valign: "top", margin: 0 }, o));
const stat = (s, x, y, big, small, w = 3.6) => { text(s, big, { x, y, w, h: 0.9, fontSize: 40, bold: true, color: HEX.blue }); text(s, small, { x, y: y + 0.9, w, h: 0.6, fontSize: 14, color: HEX.mute }); };
const howBox = (s, concept, how, effect, x = 7.6, y = 1.5, w = 5.1) => {
  s.addShape(pres.shapes.RECTANGLE, { x, y, w, h: 5.2, fill: { color: HEX.tint }, line: { color: HEX.tint }, objectName: "concept panel" });
  s.addText([
    { text: "Concept", options: { bold: true, color: HEX.blue, breakLine: true } }, { text: concept, options: { breakLine: true } }, { text: " ", options: { fontSize: 8, breakLine: true } },
    { text: "How we used it", options: { bold: true, color: HEX.blue, breakLine: true } }, { text: how, options: { breakLine: true } }, { text: " ", options: { fontSize: 8, breakLine: true } },
    { text: "Effect on the prediction layer", options: { bold: true, color: HEX.blue, breakLine: true } }, { text: effect } ],
    { isTextBox: true, x: x + 0.3, y: y + 0.3, w: w - 0.6, h: 4.6, fontSize: 15, color: HEX.ink, valign: "top", margin: 0 }); };
const slide = (sec, title) => { const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: sec }); s.addText(title, { placeholder: "title" }); return s; };

// 1 title
pres.addSection({ title: "Introduction" });
let s = pres.addSlide({ masterName: "TITLE", sectionTitle: "Introduction" });
s.addText("What drives electricity use in Indian homes", { placeholder: "title" });
s.addText("Probability and Statistics course project\nTesting the inputs of the EDI solar-trading prediction layer on real Indian data", { placeholder: "body" });
s.addNotes("This project uses the PAS course concepts to check the assumptions behind the prediction layer of our EDI project, a peer-to-peer solar energy trading platform for housing societies.");

// 2 problem
s = slide("Introduction", "Why we ran these tests");
bullets(s, ["The EDI platform forecasts each home's electricity use and solar surplus every 15 minutes, so homes can trade energy with neighbours.",
  "The forecaster was built and tested on simulated data. That data assumes things like a 22% jump in use on weekends.",
  "Question: which of these assumptions hold for real Indian homes, and what should change?"], { x: 0.6, y: 1.5, w: 6.4, h: 4.5, fontSize: 18 });
stat(s, 7.8, 1.6, String(M.meta.meters), "homes with 3-minute smart meters");
stat(s, 7.8, 3.3, f(M.meta.readings / 1e6, 1) + " M", "meter readings, May 2019 to Oct 2021");
stat(s, 7.8, 5.0, "14,851", "surveyed households in 21 states");
s.addNotes("The forecaster gives P10, P50 and P90 for each home. Its inputs are past use, time of day, weekday or weekend, temperature, solar irradiance and household details.");

// 3 data and cleaning
s = slide("Introduction", "Data sources and cleaning");
const cols = [["Smart meters", "CEEW, Mathura and Bareilly (Uttar Pradesh). kWh, voltage and current every 3 minutes for 84 homes."],
  ["Household survey", "CEEW and ISEP, India Residential Energy Survey 2020. Bills, appliances, income and supply hours for 14,851 homes."],
  ["Weather", "Open-Meteo hourly archive for both cities: temperature, humidity, cloud cover and solar irradiance."]];
cols.forEach(([h, b], i) => { const x = 0.6 + i * 4.1; text(s, h, { x, y: 1.5, w: 3.8, h: 0.5, fontSize: 20, bold: true, color: HEX.blue }); text(s, b, { x, y: 2.05, w: 3.8, h: 1.6, fontSize: 15 }); });
text(s, "Cleaning steps", { x: 0.6, y: 3.9, w: 6, h: 0.5, fontSize: 20, bold: true });
bullets(s, ["Removed duplicates and impossible values. Kept only complete days (at least 440 of 480 readings).",
  "Marked a power cut wherever the voltage fell to 50 V or below.",
  "Treated \"don't know\" survey answers and zero bills as missing. Parsed the mixed date formats.",
  "Sorted every table by date. The cleaning log is in the repository."], { x: 0.6, y: 4.45, w: 12, h: 2.3, fontSize: 15 });

// 4 factors table
pres.addSection({ title: "Results" });
s = slide("Results", "The 12 factors we tested");
const P = [["Daily consumption", "Mean 8.4, median 5.9 kWh; skewed", "Keep quantile forecasts"], ["Hour of day", "Peak at 10 to 11 PM", "Plan storage for the evening"],
  ["Weekday or weekend", "No difference (p = " + f(M.t_weekend.p, 2) + ")", "Remove the weekend boost"], ["Temperature", "Explains 74% of daily variation", "Use degrees above 24 °C"],
  ["Humidity", "Adds use in humid heat", "Add as an input"], ["Solar irradiance", "1 kW covers midday on 85% of days", "Keep"], ["Season", "Monsoon is 2.5× winter", "Keep"],
  ["Power-cut frequency", "3.8 a day, bunched", "Add an outage-day flag"], ["Power-cut duration", "Median 9 min; 16% over 1 hour", "Size backup for long cuts"],
  ["Supply voltage", "Average 243 V vs 230 V", "Log voltage on the meter"], ["Household size and appliances", "AC adds about ₹673 a month", "Use per-home data"],
  ["Income, state and city", "State explains 38% of bill variation", "State-level starting values"]];
const hdr = ["#", "Factor", "What we found", "Change to the prediction layer"].map(t => ({ text: t, options: { bold: true, color: HEX.mute, fontSize: 13 } }));
s.addTable([hdr].concat(P.map((r, i) => [String(i + 1), { text: r[0], options: { bold: true } }, r[1], r[2]])),
  { x: 0.6, y: 1.35, w: 12.1, colW: [0.5, 3.3, 4.3, 4.0], fontSize: 13, fontFace: "Calibri", color: HEX.ink, border: { type: "solid", pt: 0.5, color: "DDDDDD" }, rowH: 0.4, margin: [2, 6, 2, 6] });

// 5 skew
const dd = M.daily_desc;
s = slide("Results", "Most days are small, a few are very large");
s.addChart(pres.charts.BAR, [{ name: "Household-days", labels: dd.hist.map((_, i) => (i == 30 - 1 ? "29+" : String(i))), values: dd.hist }],
  opts({ x: 0.6, y: 1.4, w: 7.0, h: 5.2, barDir: "col", barGapWidthPct: 25, chartColors: [HEX.blue], showLegend: false, showTitle: true, title: "Household-days by daily kWh", titleFontSize: 14, titleColor: HEX.ink, catAxisLabelFrequency: 5 }));
howBox(s, "Mean, median, SD, IQR, skewness, histogram, box plot (Unit I)",
  `On ${dd.n.toLocaleString("en-IN")} complete days: mean ${f(dd.mean)} kWh, median ${f(dd.median)} kWh, SD ${f(dd.sd)}, Pearson skewness ${f(dd.pearson_skew)}. ${f(dd.outliers_iqr * 100, 1)}% of days are outliers by the IQR rule.`,
  "A \"mean ± SD\" forecast would miss heavy days. This supports keeping the forecaster's P10, P50 and P90 output.");

// 6 temperature
const ct = M.corr_temp;
s = slide("Results", "Hotter days mean more electricity");
const mt = M.scatter_temp.filter(r => r[0] == "Mathura"), bt = M.scatter_temp.filter(r => r[0] == "Bareilly");
const xs = M.scatter_temp.map(r => r[1]);
const yM = M.scatter_temp.map(r => (r[0] == "Mathura" ? r[2] : null)), yB = M.scatter_temp.map(r => (r[0] == "Bareilly" ? r[2] : null));
const yFit = xs.map(t => ct.cdd_intercept + ct.cdd_slope * Math.max(0, t - 24));
s.addChart(pres.charts.SCATTER, [{ name: "Temperature", values: xs }, { name: "Mathura", values: yM }, { name: "Bareilly", values: yB }],
  opts({ x: 0.6, y: 1.4, w: 7.0, h: 5.2, chartColors: [HEX.blue, HEX.red], lineSize: 0, lineDataSymbolSize: 4, showLegend: true, legendPos: "b", legendFontSize: 12,
    showTitle: true, title: "Daily kWh per home vs daily mean temperature (°C)", titleFontSize: 14, titleColor: HEX.ink, valAxisMinVal: 0, catAxisMinVal: 5, catAxisMaxVal: 40 }));
howBox(s, "Pearson and Spearman correlation, simple linear regression (Unit IV)",
  `r = ${f(ct.pearson, 3)}, ρ = ${f(ct.spearman, 3)}. Below 24 °C use is flat. Above it: kWh = ${f(ct.cdd_intercept)} + ${f(ct.cdd_slope)} × (°C above 24), R² = ${f(ct.cdd_r2, 2)}. A straight line on raw temperature gives only ${f(ct.r2, 2)}.`,
  "Temperature becomes the main weather input, entered as degrees above 24 °C.");

// 7 regression
const ml = M.mlr_daily;
s = slide("Results", "Weather and context predict 86% of daily use");
const names = ["Intercept", "Degrees above 24 °C", "Degrees below 18 °C", "Humidity (%)", "Solar irradiance (kWh/m²)", "Weekend", "Lockdown", "Bareilly (vs Mathura)"];
s.addTable([["Input", "β", "t", "p-value"].map(t => ({ text: t, options: { bold: true, color: HEX.mute } }))].concat(names.map((n, i) => [n,
  { text: f(ml.beta[i], 2), options: { align: "right" } }, { text: f(ml.t[i], 1), options: { align: "right" } }, { text: pf(ml.p[i]), options: { align: "right", color: ml.p[i] < 0.05 ? HEX.ink : HEX.red, bold: ml.p[i] >= 0.05 } }])),
  { x: 0.6, y: 1.5, w: 6.6, colW: [3.3, 1.0, 1.0, 1.3], fontSize: 15, fontFace: "Calibri", color: HEX.ink, border: { type: "solid", pt: 0.5, color: "DDDDDD" }, rowH: 0.48 });
text(s, `R² = ${f(ml.r2, 3)}, typical error ${f(ml.rmse, 1)} kWh a day, n = ${ml.n} city-days`, { x: 0.6, y: 6.0, w: 6.6, h: 0.4, fontSize: 14, color: HEX.mute });
howBox(s, "Multiple linear regression, t-test on each coefficient (Unit IV)",
  "One least-squares model with all inputs. Each coefficient was tested against zero. Weekend is the only one that is not significant (shown in red).",
  `This is the input list for the forecaster. Weekend can go. Lockdown days were ${f(-ml.beta[6], 1)} kWh lower after allowing for weather.`);

// 8 season and hour
const as = M.anova_season, ab = M.anova_band, so = ["Winter", "Summer", "Monsoon", "Post-monsoon"];
s = slide("Results", "Season and time of day matter; the city does not");
s.addChart(pres.charts.LINE, [{ name: "Mathura", labels: [...Array(24).keys()].map(h => h + ":00"), values: M.hour_profile.Mathura }, { name: "Bareilly", labels: [...Array(24).keys()].map(h => h + ":00"), values: M.hour_profile.Bareilly }],
  opts({ x: 0.6, y: 1.4, w: 6.2, h: 3.0, chartColors: [HEX.blue, HEX.red], lineSize: 2, lineDataSymbol: "none", showLegend: true, legendPos: "b", legendFontSize: 12, showTitle: true, title: "Average home, kW by hour", titleFontSize: 14, titleColor: HEX.ink, catAxisLabelFrequency: 3, valAxisMinVal: 0.2, valAxisLabelFormatCode: "0.0" }));
s.addChart(pres.charts.BAR, [{ name: "kWh a day", labels: so, values: so.map(k => as.means[k]) }],
  opts({ x: 0.6, y: 4.5, w: 6.2, h: 2.3, barDir: "col", chartColors: [HEX.blue], showLegend: false, showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "0.0", dataLabelFontSize: 12, dataLabelColor: HEX.ink, showTitle: true, title: "Average daily kWh per home, by season", titleFontSize: 14, titleColor: HEX.ink }));
howBox(s, "One-way ANOVA with the F-test (Unit IV)",
  `Season: F(${as.dfb}, ${as.dfw}) = ${f(as.F, 1)}, p ${pf(as.p)}, η² = ${f(as.eta2, 2)}. Five times of day: F = ${f(ab.F, 0)}, p ${pf(ab.p)}. Mathura vs Bareilly: F = ${f(M.anova_city.F, 3)}, p = ${f(M.anova_city.p, 2)}.`,
  "Season and hour-of-day terms stay. One model serves both cities. Storage should target the late-evening peak.");

// 9 weekend & lockdown
const tw = M.t_weekend, tl = M.t_lockdown;
s = slide("Results", "Weekends look like weekdays");
s.addChart(pres.charts.BAR, [{ name: "kWh a day", labels: ["Weekday", "Weekend", "May 2019", "May 2020 (lockdown)"], values: [tw.weekday, tw.weekend, tl.may19, tl.may20] }],
  opts({ x: 0.6, y: 1.4, w: 7.0, h: 5.2, barDir: "col", chartColors: [HEX.blue], showLegend: false, showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "0.0", dataLabelFontSize: 13, dataLabelColor: HEX.ink, showTitle: true, title: "Average daily kWh per home", titleFontSize: 14, titleColor: HEX.ink, valAxisMinVal: 0 }));
howBox(s, "Paired t-test (one-sample t on differences), confidence interval (Unit IV)",
  `Each home vs itself. Weekend: t(${tw.n - 1}) = ${f(tw.t, 2)}, p = ${f(tw.p, 2)}; the 95% CI (${f(tw.ci[0], 2)} to ${f(tw.ci[1], 2)} kWh) contains 0. Lockdown: ${f(tl.mean_diff, 1)} kWh a day, p ${pf(tl.p)}, though May 2020 was also ${f(tl.temp["2019"] - tl.temp["2020"], 1)} °C cooler.`,
  "We are removing the 22% weekend boost from the simulated data.");

// 10 power cuts
const po = M.poisson_outages, ex = M.exp_durations;
s = slide("Results", "Power cuts come in bunches and some last for hours");
s.addChart(pres.charts.BAR, [{ name: "Observed", labels: ["0", "1", "2", "3", "4", "5", "6", "7", "8+"], values: po.obs }, { name: "Poisson expected", labels: ["0", "1", "2", "3", "4", "5", "6", "7", "8+"], values: po.exp.map(v => Math.round(v)) }],
  opts({ x: 0.6, y: 1.4, w: 6.2, h: 2.65, barDir: "col", chartColors: [HEX.blue, HEX.grey], showLegend: true, legendPos: "r", legendFontSize: 12, showTitle: true, title: "Days by number of cuts", titleFontSize: 14, titleColor: HEX.ink }));
const el = ["≤6 m", "6-15", "15-30", "30-60", "1-2 h", "2-4 h", "4-8 h", "8-24 h"];
s.addChart(pres.charts.BAR, [{ name: "Observed", labels: el, values: ex.obs }, { name: "Exponential expected", labels: el, values: ex.exp.map(v => Math.round(v)) }],
  opts({ x: 0.6, y: 4.15, w: 6.2, h: 2.65, barDir: "col", chartColors: [HEX.blue, HEX.grey], showLegend: true, legendPos: "r", legendFontSize: 12, showTitle: true, title: "Cuts by length", titleFontSize: 14, titleColor: HEX.ink }));
howBox(s, "Poisson and exponential distributions, memoryless property, chi-square goodness of fit (Units II and IV)",
  `Cuts per day: mean ${f(po.lam, 2)}, variance ${f(po.var, 2)}; χ² = ${f(po.chi2, 0)}, so Poisson is rejected. Lengths: median ${f(ex.median, 0)} min against ${f(ex.median_exp, 0)} min under the exponential, with spikes at 60 and 90 min. P(> 2 h given > 1 h) = ${f(ex.p_gt120_given60_emp, 2)}, not ${f(ex.p_gt60_exp, 2)}.`,
  "Outage days get their own flag and a wider forecast band. Battery backup is sized for long cuts.");

// 11 voltage and z
const zv = M.z_voltage, zs = M.zscore, cm = M.ci_meter_means;
s = slide("Results", "High voltage and more extreme days than expected");
stat(s, 0.6, 1.5, f(zv.mean, 0) + " V", "average supply voltage (nominal 230 V)", 3.4);
stat(s, 4.2, 1.5, f(zv.share_high * 100, 0) + "%", "of readings more than 10% above nominal", 3.2);
stat(s, 0.6, 3.5, f(zs.share_gt3 * 100, 2) + "%", "of days have |z| > 3; a normal curve predicts " + f(zs.normal_gt3 * 100, 2) + "%", 3.4);
stat(s, 4.2, 3.5, f(cm.mean, 1) + " kWh", "average home per day, 95% CI " + f(cm.ci[0], 1) + " to " + f(cm.ci[1], 1), 3.2);
howBox(s, "Normal distribution, z-scores, one-sample Z-test, confidence interval (Units III and IV)",
  `Voltage vs 230 V: Z = ${f(zv.z, 0)}, p ${pf(zv.p)}. Each day was standardised against its own home and the tail shares compared with normal areas. A t-interval was built from the 84 home means.`,
  "Voltage becomes a data-quality check. |z| > 3 flags abnormal meter days. A 50-home society plans on about " + f(cm.mean * 50, 0) + " kWh a day.");

// 12 states
const st = [...I.states].sort((a, b) => a.bill_median - b.bill_median), asb = I.anova_state_bill;
s = slide("Results", "Where you live changes the bill more than anything else");
s.addChart(pres.charts.BAR, [{ name: "Median monthly bill (₹)", labels: st.map(r => r.s_name), values: st.map(r => r.bill_median) }],
  opts({ x: 0.6, y: 1.35, w: 6.8, h: 5.45, barDir: "bar", chartColors: [HEX.blue], showLegend: false, showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "#,##0", dataLabelFontSize: 10, dataLabelColor: HEX.ink, catAxisLabelFontSize: 11, valAxisHidden: true, valGridLine: { style: "none" }, showTitle: true, title: "Median monthly bill by state (₹)", titleFontSize: 14, titleColor: HEX.ink }));
howBox(s, "Bar chart (Unit I), one-way ANOVA on log bills, paired t-test (Unit IV)",
  `Across 21 states: F(${asb.dfb}, ${asb.dfw}) = ${f(asb.F, 0)}, p ${pf(asb.p)}; state explains ${f(asb.eta2 * 100, 0)}% of the variation. Summer bills average ₹${f(I.t_summer_winter.mean_diff, 0)} a month more than winter (t = ${f(I.t_summer_winter.t, 1)}). Across 9 metro areas, F = ${f(I.anova_metro_bill.F, 1)}.`,
  "The prediction layer needs state-level starting values for tariff, supply hours and appliance mix.");

// 13 AC
const ci = I.chi_income_ac, bz = I.bayes, bn = I.binom_ac_society, sl = I.ac_slots;
s = slide("Results", "Air conditioners follow income and run at night");
s.addChart(pres.charts.BAR, [{ name: "% owning an AC", labels: ["Lowest", "Low", "Middle", "High", "Highest"], values: ci.ac_rate.map(v => v * 100) }],
  opts({ x: 0.6, y: 1.4, w: 3.3, h: 5.3, barDir: "col", chartColors: [HEX.blue], showLegend: false, showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "0.0", dataLabelFontSize: 11, dataLabelColor: HEX.ink, showTitle: true, title: "AC ownership by income (%)", titleFontSize: 13, titleColor: HEX.ink }));
s.addChart(pres.charts.BAR, [{ name: "% of AC owners", labels: sl.labels, values: sl.count.map(c => c / 469 * 100) }],
  opts({ x: 4.0, y: 1.4, w: 3.4, h: 5.3, barDir: "col", chartColors: [HEX.red], showLegend: false, showTitle: true, title: "When AC owners use it (% by slot)", titleFontSize: 13, titleColor: HEX.ink, catAxisLabelFontSize: 10 }));
howBox(s, "Chi-square independence and goodness of fit; conditional probability, Bayes' theorem, binomial, normal approximation (Units II to IV)",
  `Income × AC: χ² = ${f(ci.chi2, 0)}, p ${pf(ci.p)}. AC use is not spread evenly over the day (χ² = ${f(sl.chi2, 0)}). P(AC | bill over ₹1,500) = ${f(bz.p_ac_given_highbill * 100, 0)}% vs ${f(bz.p_ac * 100, 0)}% overall. In a 50-home city society: ${f(bn.mean, 1)} ± ${f(bn.sd, 1)} AC homes, P(5 or more) = ${f(bn.p_ge5, 2)}.`,
  "A society's income mix gives a starting estimate of the evening peak before any meter data comes in.");

// 14 concepts table
pres.addSection({ title: "Conclusion" });
s = slide("Conclusion", "How each PAS concept helped the prediction layer");
const CT = [["Descriptive statistics, histogram, box plot", "I", "Kept quantile (P10/P50/P90) forecasts"], ["Probability, Bayes' theorem", "II", "Estimate appliance mix from bills"],
  ["Binomial distribution", "II", "Starting estimate of peak size and number of sellers"], ["Poisson distribution", "II", "Rejected, so outage days get a flag"],
  ["Exponential distribution", "II", "Rejected; battery sized for long cuts"], ["Normal distribution, z-scores", "III", "|z| > 3 flags abnormal days"],
  ["One-sample Z-test", "III", "Voltage added as a data-quality check"], ["Confidence intervals", "IV", "Planning number for a society"],
  ["Paired t-test", "IV", "Removed the weekend boost"], ["Chi-square tests", "IV", "Income mix used as an input"],
  ["One-way ANOVA", "IV", "Season and hour terms kept; one model for both cities"], ["Correlation and regression", "IV", "Chose the inputs: degrees above 24 °C, humidity, sunshine"]];
s.addTable([["Concept", "Unit", "What it changed"].map(t => ({ text: t, options: { bold: true, color: HEX.mute, fontSize: 13 } }))].concat(CT.map(r => [{ text: r[0], options: { bold: true } }, r[1], r[2]])),
  { x: 0.6, y: 1.35, w: 12.1, colW: [4.6, 0.9, 6.6], fontSize: 14, fontFace: "Calibri", color: HEX.ink, border: { type: "solid", pt: 0.5, color: "DDDDDD" }, rowH: 0.41, margin: [2, 6, 2, 6] });

// 15 changes
s = slide("Conclusion", "Changes we are making to the EDI prediction layer");
const R = [["Make heat above 24 °C the main input", "Explains 74% of daily use on its own"], ["Remove the 22% weekend boost", "No weekend effect in real homes"],
  ["Add humidity as an input", "Significant even with temperature included"], ["Flag outage days and widen the band", "Cuts bunch together and some last hours"],
  ["Target 6 PM to 11 PM for storage and bids", "Peak demand with zero solar output"], ["Use state-level starting values", "State explains 38% of bill variation"]];
R.forEach(([h, b], i) => { const col = i % 2, row = Math.floor(i / 2), x = 0.6 + col * 6.2, y = 1.5 + row * 1.75;
  s.addShape(pres.shapes.OVAL, { x, y, w: 0.6, h: 0.6, fill: { color: HEX.blue }, line: { color: HEX.blue }, objectName: "step " + (i + 1) });
  text(s, String(i + 1), { x, y, w: 0.6, h: 0.6, fontSize: 18, bold: true, color: "FFFFFF", align: "center", valign: "middle" });
  text(s, h, { x: x + 0.8, y: y - 0.02, w: 5.1, h: 0.5, fontSize: 18, bold: true });
  text(s, b, { x: x + 0.8, y: y + 0.5, w: 5.1, h: 0.5, fontSize: 15, color: HEX.mute }); });

// 16 conclusion
s = slide("Conclusion", "Conclusion and limitations");
text(s, "What we learned", { x: 0.6, y: 1.5, w: 5.8, h: 0.5, fontSize: 20, bold: true, color: HEX.blue });
bullets(s, ["Weather, and temperature most of all, explains most of the day-to-day change in household use.",
  "Two assumptions in our simulated data are wrong for India: the weekend boost, and smooth, random power cuts.",
  "Demand peaks after sunset, so the P2P market's real shortage is in the evening."], { x: 0.6, y: 2.1, w: 5.8, h: 4.2, fontSize: 16 });
text(s, "Limitations", { x: 6.9, y: 1.5, w: 5.8, h: 0.5, fontSize: 20, bold: true, color: HEX.blue });
bullets(s, ["The meter data covers two cities in one state. Other states come only from the survey.",
  "Neither dataset has rooftop solar meters, so solar output is estimated from irradiance.",
  "With very large samples, most tests are significant, so we report effect sizes alongside p-values.",
  "The May 2020 lockdown and cooler weather happened together. The regression separates them only partly."], { x: 6.9, y: 2.1, w: 5.8, h: 4.2, fontSize: 16 });

(async () => { const out = path.join(__dirname, "PAS_Course_Project.pptx"); await pres.writeFile({ fileName: out }); await applyTheme(out, THEME); console.log("wrote", out); })();
