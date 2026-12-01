// Builds report/PAS_CP_Report_Consumer_Energy.docx from results/*.json and report/figures/.
// Layout follows the department's course-project report format (A4, Times New Roman, numbered sections).
const fs = require("fs"), path = require("path");
const D = require("docx");
const { Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell, WidthType, AlignmentType, HeadingLevel,
  BorderStyle, ShadingType, Header, Footer, PageNumber, PageBreak, LevelFormat, ExternalHyperlink, TabStopType, VerticalAlign } = D;

const ROOT = path.resolve(__dirname, "..");
const FIG = path.join(__dirname, "figures");
const M = JSON.parse(fs.readFileSync(path.join(ROOT, "results/meter_results.json")));
const I = JSON.parse(fs.readFileSync(path.join(ROOT, "results/ires_results.json")));
const PAGES = fs.existsSync(path.join(__dirname, "toc_pages.json")) ? JSON.parse(fs.readFileSync(path.join(__dirname, "toc_pages.json"))) : {};
const REPO = "https://github.com/pashmees2007-afk/PAS-FINALFINAL-P2P";
const DASH = "https://claude.ai/artifact/J4CJEf6oPeTAmCjySQEfhx";
const TITLE = "What Drives Electricity Use in Indian Homes";
const f = (x, d = 2) => Number(x).toLocaleString("en-IN", { maximumFractionDigits: d, minimumFractionDigits: d });
const pf = p => (p < 1e-4 ? "< 0.0001" : f(p, 4));
const FONT = "Times New Roman";
const W = 9026; // A4 text width in DXA with 1" margins

// ---------- helpers ----------
const runs = (t, o = {}) => {
  // **bold** inline markup
  const out = []; t.split(/(\*\*[^*]+\*\*)/).forEach(s => { if (!s) return; if (s.startsWith("**")) out.push(new TextRun({ text: s.slice(2, -2), bold: true, ...o })); else out.push(new TextRun({ text: s, ...o })); });
  return out;
};
const P = (t, o = {}) => new Paragraph({ children: runs(t, o.run || {}), alignment: o.align || AlignmentType.JUSTIFIED, spacing: { after: o.after ?? 120, line: 276 }, ...(o.p || {}) });
const H1 = t => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(t)], pageBreakBefore: true });
const H1nb = t => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(t)] });
const H2 = t => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(t)] });
const H3 = t => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun(t)] });
const B = (t, lvl = 0) => new Paragraph({ numbering: { reference: "bul", level: lvl }, children: runs(t), alignment: AlignmentType.JUSTIFIED, spacing: { after: 80, line: 276 } });
const N = (t, ref = "num") => new Paragraph({ numbering: { reference: ref, level: 0 }, children: runs(t), alignment: AlignmentType.JUSTIFIED, spacing: { after: 80, line: 276 } });
let tabN = 0, figN = 0;
const tcap = t => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 120, after: 80 }, keepNext: true, children: [new TextRun({ text: `Table ${++tabN}: ${t}`, italics: true, size: 20 })] });
const fcap = t => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 60, after: 200 }, children: [new TextRun({ text: `Figure ${++figN}: ${t}`, italics: true, size: 20 })] });
const img = (file, wIn) => {
  const buf = fs.readFileSync(path.join(FIG, file));
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  const wpx = wIn * 96, hpx = Math.round(wpx * h / w);
  return new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 120, after: 0 }, children: [new ImageRun({ type: "png", data: buf, transformation: { width: wpx, height: hpx }, altText: { title: file, description: file, name: file } })] });
};
const border = { style: BorderStyle.SINGLE, size: 4, color: "808080" };
const borders = { top: border, bottom: border, left: border, right: border };
const cell = (t, w, o = {}) => new TableCell({ borders, width: { size: w, type: WidthType.DXA }, shading: o.head ? { fill: "D9E2F3", type: ShadingType.CLEAR, color: "auto" } : undefined,
  margins: { top: 50, bottom: 50, left: 90, right: 90 }, verticalAlign: VerticalAlign.CENTER,
  children: String(t).split("\n").map(line => new Paragraph({ alignment: o.align || (o.head ? AlignmentType.CENTER : AlignmentType.LEFT), spacing: { after: 0 }, children: runs(line, { size: 20, bold: o.head || o.bold }) })) });
const table = (cols, rows, opts = {}) => {
  const total = cols.reduce((a, b) => a + b, 0);
  return new Table({ width: { size: total, type: WidthType.DXA }, columnWidths: cols, rows: [
    new TableRow({ tableHeader: true, children: rows[0].map((t, i) => cell(t, cols[i], { head: true })) }),
    ...rows.slice(1).map(r => new TableRow({ cantSplit: true, children: r.map((t, i) => cell(t, cols[i], { bold: opts.boldFirst && i === 0, align: opts.right && opts.right.includes(i) ? AlignmentType.RIGHT : AlignmentType.LEFT })) })) ] });
};
const gap = () => new Paragraph({ spacing: { after: 60 }, children: [] });
const link = (url, text) => new ExternalHyperlink({ link: url, children: [new TextRun({ text: text || url, style: "Hyperlink" })] });

// ---------- numbers used in the text ----------
const dd = M.daily_desc, ct = M.corr_temp, ml = M.mlr_daily, as = M.anova_season, ab = M.anova_band, ac = M.anova_city;
const tw = M.t_weekend, tl = M.t_lockdown, po = M.poisson_outages, ex = M.exp_durations, asb = I.anova_state_bill, amb = I.anova_metro_bill;
const st = [...I.states].sort((a, b) => b.bill_median - a.bill_median);

// ---------- cover ----------
const center = (t, size, o = {}) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: o.after ?? 0, line: 276 }, children: [new TextRun({ text: t, bold: o.bold ?? true, size, italics: false })] });
const logo = fs.readFileSync(path.join(FIG, "vit_logo.png"));
const cover = [
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 }, children: [new ImageRun({ type: "png", data: logo, transformation: { width: 72, height: 96 }, altText: { title: "VIT logo", description: "Vishwakarma Institute of Technology logo", name: "logo" } })] }),
  center("Department of CSE IoT CSBT, VIT, Pune", 28), center("Affiliated to", 26), center("Savitribai Phule Pune University", 28, { after: 240 }),
  center("Second Year (SY)", 26), center("Course Project (CP)", 26, { after: 240 }),
  center("Project Report on", 28, { after: 80 }), center(TITLE, 36), center("using Probability and Statistics on Real Indian Energy Data", 28, { after: 200 }),
  center("Course Name: Probability and Statistics (PAS)", 24, { bold: false, after: 300 }),
  center("Submitted by", 28, { after: 120 }),
  table([1900, 800, 1300, 3100, 1300], [["Student Name", "Roll No.", "PRN", "Email", "Phone"],
    ["Aarush Sangle", "22", "1251050006", "aarush.1251050006@vit.edu", "8097394348"], ["Pashmee Salunkhe", "17", "1251050233", "pashmee.1251050233@vit.edu", "9665154330"],
    ["Rohan Rangapure", "13", "1251050187", "rohan.1251050187@vit.edu", "9175137508"], ["Sanchali Patil", "19", "1251050234", "sanchali.1251050234@vit.edu", "9588418580"]]),
  new Paragraph({ spacing: { after: 240 }, children: [] }),
  center("Department / Class: Department of CSE (IoT, CSBT), Second Year B.Tech", 24, { bold: false, after: 60 }),
  center("Guide Name: Prof. Pallavi Rege", 24, { after: 60 }),
  center("Institute: Vishwakarma Institute of Technology, Pune", 24, { bold: false, after: 60 }),
  center("Academic Year: 2026-2027 (SEM-I)", 24, { bold: false, after: 200 }),
  new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "Project repository: ", size: 22 }), new ExternalHyperlink({ link: REPO, children: [new TextRun({ text: REPO, style: "Hyperlink", size: 22 })] })] }),
];

// ---------- front matter ----------
const ack = [
  H1("Acknowledgment"),
  P(`We would like to express our sincere gratitude to everyone who supported us in completing this course project, **${TITLE}**.`),
  P("First and foremost, we thank our guide, **Prof. Pallavi Rege**, for her constant guidance and feedback throughout the project. Her advice to keep only the concepts that actually changed a decision, rather than listing every topic in the syllabus, shaped the final form of this report."),
  P("We are grateful to the Head of the Department of CSE (IoT, CSBT) and to all the faculty members of the department for giving us the chance to apply Probability and Statistics to a real problem from our own EDI project. We also thank **Vishwakarma Institute of Technology, Pune**, for the computing and library facilities that made this work possible."),
  P("We thank the Council on Energy, Environment and Water (CEEW) and the Initiative for Sustainable Energy Policy (ISEP) for publishing their smart-meter data and the India Residential Energy Survey on Harvard Dataverse, and Open-Meteo for its free historical weather archive. Without this open data the project could not have been done on real Indian homes."),
  P("Finally, we thank each other for the teamwork, and our families and friends for their patience and support."),
  new Paragraph({ alignment: AlignmentType.RIGHT, spacing: { before: 400 }, children: [new TextRun({ text: "Aarush Sangle, Pashmee Salunkhe, Rohan Rangapure and Sanchali Patil", bold: true })] }),
];
const abs = [
  H1("Abstract"),
  P("**Problem.** Our EDI project is a peer-to-peer solar energy trading platform for housing societies. Its prediction layer forecasts each home's electricity use and solar surplus every 15 minutes, so that homes with spare solar power can sell it to their neighbours. The forecaster was built and tested on simulated data, and that data rests on assumptions nobody had checked against real Indian homes, such as a 22% rise in use on weekends and power cuts that arrive at random."),
  P(`**Approach (PAS concepts).** We tested 12 factors that the prediction layer depends on, using ${f(M.meta.readings / 1e6, 1)} million three-minute smart-meter readings from ${M.meta.meters} homes in Mathura and Bareilly (May 2019 to October 2021), a survey of 14,851 households in 21 states, and hourly weather for both cities. Out of the course syllabus we kept only the five concepts that changed a decision: **descriptive statistics**, **correlation and regression**, the **paired t-test**, **one-way ANOVA**, and the **Poisson and exponential distributions checked with a chi-square goodness-of-fit test**.`),
  P(`**Key results.** Daily use is strongly skewed (mean ${f(dd.mean, 1)} kWh, median ${f(dd.median, 1)} kWh), so the forecaster keeps its quantile output. Temperature is the main driver, but only above 24 °C: degrees above that point explain ${f(ct.cdd_r2 * 100, 0)}% of daily variation, and a six-input regression explains ${f(ml.r2 * 100, 0)}%. Weekends do not differ from weekdays (p = ${f(tw.p, 2)}), so the weekend boost is removed. Season, time of day and state matter strongly, while the two cities behave the same. Power cuts fit neither the Poisson nor the exponential model, so outage days get their own flag. The code, data, dashboard and slides are public at ${REPO}.`),
  new Paragraph({ spacing: { before: 120 }, children: [new TextRun({ text: "Keywords: ", bold: true }), new TextRun("electricity demand, smart meters, regression, ANOVA, paired t-test, Poisson distribution, chi-square test, peer-to-peer solar trading.")] }),
];

const TOC = [
  ["Acknowledgment", 0], ["Abstract", 0], ["Table of Contents", 0],
  ["1. Introduction", 0], ["1.1 Background of the problem", 1], ["1.2 Motivation", 1], ["1.3 Real-world relevance", 1],
  ["2. Problem Statement", 0], ["2.1 Definition", 1], ["2.2 Input and output specification", 1], ["2.3 Constraints", 1],
  ["3. Objectives", 0],
  ["4. Literature Review", 0], ["4.1 Existing solutions and approaches", 1], ["4.2 Limitations of current methods", 1],
  ["5. Methodology", 0], ["5.1 System design / approach", 1], ["5.2 PAS concepts used", 1], ["5.3 Tests implemented", 1], ["5.4 Implementation details", 1], ["5.5 Significance level and effect size", 1],
  ["6. Results and Tests", 0], ["6.1 Results and output", 1], ["6.2 Summary of all tests", 1], ["6.3 Effect on the EDI prediction layer", 1], ["6.4 Dashboard and presentation", 1],
  ["7. Conclusion and Future Scope", 0], ["7.1 Applications", 1], ["7.2 Limitations", 1], ["7.3 Summary of work done", 1], ["7.4 Learning outcomes", 1], ["7.5 Future scope", 1], ["7.6 Project repository", 1],
  ["8. References", 0]];
const toc = [H1("Table of Contents"), ...TOC.map(([t, l]) => new Paragraph({ indent: { left: l ? 567 : 0 }, spacing: { after: l ? 40 : 100, before: l ? 0 : 80 },
  tabStops: [{ type: TabStopType.RIGHT, position: W, leader: "dot" }], children: [new TextRun({ text: t, bold: !l }), new TextRun({ text: "\t" + (PAGES[t] || ""), bold: !l })] }))];

// ---------- 1 ----------
const s1 = [
  H1("1. Introduction"),
  H2("1.1 Background of the problem"),
  P("Rooftop solar is spreading quickly in Indian cities, but a home with panels usually produces the most power around noon, when its own use is low. A peer-to-peer (P2P) market lets that home sell its spare power to a neighbour instead of exporting it to the grid at a low rate. For such a market to work, the platform has to know in advance how much each home will use and how much it will produce."),
  P("This forecasting job is done by the **prediction layer** of our EDI project. For each home and each 15-minute interval it gives three numbers: a low estimate (P10), a middle estimate (P50) and a high estimate (P90). Its inputs are the home's recent use, the hour of the day, whether the day is a weekday or a weekend, the temperature, solar irradiance and some household details."),
  P("Until now the forecaster was trained and tested only on simulated data. Simulated data is only as good as the assumptions written into it, and three difficulties make real Indian demand hard to model:"),
  B("**Weather.** Cooling with fans, coolers and air conditioners dominates use for much of the year, and its effect on demand is not a straight line."),
  B("**Unreliable supply.** Power cuts are common, and they change both what a home uses and what it can trade."),
  B("**Variety across the country.** Tariffs, supply hours, incomes and appliances differ greatly from state to state."),
  H2("1.2 Motivation"),
  P("A forecaster that is wrong in a systematic way is worse than one that is noisy, because the market will keep making the same mistake. If it expects too much demand on weekends, sellers will hold back power that nobody buys. If it misjudges power cuts, the battery reserve will be too small on exactly the days it is needed."),
  P("Probability and Statistics gives us the tools to check each assumption properly: describe the data, test a claim with a stated null hypothesis, and measure how large an effect is. The project was also a chance to apply the course to a problem that our own EDI work depends on, using a dataset big enough to be taken seriously."),
  H2("1.3 Real-world relevance"),
  B("**Housing societies** that share rooftop solar need reliable forecasts to set prices and plan battery use."),
  B("**Electricity distribution companies** forecast demand to plan supply, and the same factors (heat, season, time of day) drive their load."),
  B("**Policy makers** can see how much demand depends on state, income and appliances, which matters for tariff design."),
  B("**Students and researchers** get a worked example of statistical testing on public Indian energy data, with all code available."),
];

// ---------- 2 ----------
const s2 = [
  H1("2. Problem Statement"),
  H2("2.1 Definition"),
  P("Using real Indian household electricity data, **find out which of the factors used by the EDI prediction layer actually affect consumption, test the assumptions built into its simulated data, and decide what the forecaster should change**, using only the Probability and Statistics concepts that lead to such a decision."),
  H2("2.2 Input and output specification"),
  tcap("Input and output specification"),
  table([2200, 6826], [["", "Specification"],
    ["Input: smart meters", `CEEW smart-meter data for ${M.meta.meters} homes in Mathura and Bareilly, Uttar Pradesh. One reading every 3 minutes with energy (kWh), voltage and current, from 1 May 2019 to 31 October 2021: ${f(M.meta.readings / 1e6, 1)} million readings.`],
    ["Input: survey", "India Residential Energy Survey (IRES) 2020 by CEEW and ISEP: 14,851 households in 21 states, with monthly bills by season, appliances, income, household size and hours of supply."],
    ["Input: weather", "Open-Meteo hourly archive for both cities: temperature, relative humidity, cloud cover and solar irradiance (IST)."],
    ["Output", "For each of 12 factors: the test used, the statistic, the p-value, the effect size and the decision for the prediction layer. A dashboard, a slide deck and this report."]]),
  H2("2.3 Constraints"),
  B("**Data coverage.** The meter data covers two cities in one state. Other states come only from the survey, which gives monthly bills, not 3-minute readings."),
  B("**No solar meters.** Neither dataset has rooftop solar generation, so solar output is estimated from measured irradiance (0.78 kWh per kW of panels per kWh/m² of irradiance)."),
  B("**Complete days only.** A day is used only if it has at least 440 of its 480 readings, so that missing data does not look like low use."),
  B("**Large samples.** With tens of thousands of days, even tiny effects are statistically significant, so every test also reports an effect size."),
  B("**Network.** The data had to be downloaded through a browser and processed in slices, so the cleaning and aggregation steps were written to be repeatable from the raw files."),
];

// ---------- 3 ----------
const s3 = [
  H1("3. Objectives"),
  P("The project aims to achieve the following:"),
  tcap("Objectives and the PAS concept used for each"),
  table([500, 4400, 4126], [["#", "Objective", "PAS concept / where it is met"],
    ["1", "Find and clean a large, real Indian dataset on household electricity use", "Data cleaning, sorting by date (scripts/clean_data.py)"],
    ["2", "Describe the shape of daily consumption", "Mean, median, SD, IQR, skewness, histogram (analysis/meter_tests.py)"],
    ["3", "Find which weather inputs drive use, and in what form", "Correlation, simple and multiple linear regression"],
    ["4", "Test the weekend assumption in the simulated data", "Paired t-test with a confidence interval"],
    ["5", "Check whether season, time of day, city and state change use", "One-way ANOVA with the F-test (meter and survey data)"],
    ["6", "Check whether power cuts follow textbook random models", "Poisson and exponential distributions, chi-square goodness of fit"],
    ["7", "Turn each result into a change in the prediction layer", "Decision table (Section 6.3)"],
    ["8", "Present the work clearly", "Dashboard, slide deck and this report"]]),
  gap(),
  P("In short, the aim is to use a small number of PAS concepts well, on real data, and to show for each one what it changed in our EDI project."),
];

// ---------- 4 ----------
const s4 = [
  H1("4. Literature Review"),
  H2("4.1 Existing solutions and approaches"),
  P("**Probabilistic load forecasting.** Hong and Fan [5] review methods that forecast a range of possible loads rather than one value, and argue that quantiles are more useful for planning than a single mean. Hyndman and Fan [6] model electricity demand as a function of temperature, calendar effects and lagged demand, and produce density forecasts. Koenker and Bassett [7] introduced quantile regression, the basis of P10, P50 and P90 forecasts like ours."),
  P("**Temperature and demand.** Valor, Meneu and Caselles [8] showed that daily electricity load responds to temperature in a non-linear way, with a comfort zone where load is flat and rising demand on either side. This is the idea behind degree days, which we test with a threshold of 24 °C."),
  P("**Indian household data.** CEEW's smart-meter study in Mathura and Bareilly [9] is one of the few public sources of high-resolution Indian household data. The India Residential Energy Survey 2020 [10], [11] covers 21 states and gives bills, appliance ownership and supply hours."),
  P("**Reliability models.** In power-system reliability, failures are often modelled as a Poisson process, with exponential times between and during events [4]. We test whether this textbook model fits the power cuts seen at the household meter."),
  P("**Statistical methods.** The tests we use (t-tests, ANOVA, chi-square tests, correlation and regression) follow the standard treatment in Montgomery and Runger [1], Walpole et al. [2] and Ross [3]."),
  H2("4.2 Limitations of current methods"),
  tcap("Limitations of existing approaches and how this project responds"),
  table([3300, 5726], [["Existing approach", "Limitation addressed by this project"],
    ["Simulated data (our own EDI datagen.py)", "Assumptions such as the 22% weekend boost were never checked. We test each one against real meter data."],
    ["Foreign load datasets (for example London smart meters)", "Different climate, appliances and supply reliability. We use only Indian data."],
    ["Linear temperature models", "Miss the comfort zone below which use does not change. We test a threshold model."],
    ["Constant-rate outage models", "Assume power cuts are random and memoryless. We test this with goodness-of-fit tests."],
    ["Reporting p-values only", "With huge samples everything is significant. We report effect sizes (R², η², mean differences) alongside."]]),
];

// ---------- 5 ----------
const s5 = [
  H1("5. Methodology"),
  H2("5.1 System design / approach"),
  H3("5.1.1 Overall methodology"),
  P("The work runs as a simple pipeline. Raw data is downloaded, cleaned and sorted by date, then aggregated to daily and hourly tables. The tests run on these tables and save their results as JSON files. The dashboard, slides and this report are all built from those same JSON files, so every number in them comes from one place."),
  img("fig1_pipeline.png", 6.3), fcap("The project pipeline"),
  H3("5.1.2 Data set"),
  tcap("Data sets used"),
  table([2000, 2600, 1700, 2726], [["Data set", "Source", "Size", "Used for"],
    ["Smart meters", "CEEW, Harvard Dataverse, doi:10.7910/DVN/GOCHJH", `${M.meta.meters} homes, ${f(M.meta.readings / 1e6, 1)} M readings, ${M.meta.full_days.toLocaleString("en-IN")} complete days`, "Daily and hourly use, power cuts, voltage"],
    ["IRES 2020 survey", "CEEW and ISEP, doi:10.7910/DVN/U8NYUP", "14,851 households, 21 states, 9 metro areas", "State and city differences in bills and appliances"],
    ["Weather", "Open-Meteo historical archive", "43,920 hourly rows, 2 cities", "Temperature, humidity, irradiance"]]),
  gap(),
  P("Cleaning removed duplicates and impossible values, kept only complete days, marked a power cut wherever voltage fell to 50 V or below, treated \"don't know\" income answers (812 rows) and zero bills (299 rows) as missing, parsed the survey's mixed date formats and sorted every table by date. The full cleaning log is in data/clean/CLEANING_LOG.md in the repository."),
  H3("5.1.3 Modules description"),
  tcap("Modules of the project"),
  table([2300, 2900, 3826], [["Module", "Files", "What it does"],
    ["1. Fetch", "scripts/fetch_data.py", "Downloads the meter files, the survey and the weather archive."],
    ["2. Aggregate", "scripts/build_processed.py, scripts/extract_ires.py", "Turns 3-minute readings into daily and hourly tables and outage lists; extracts survey fields."],
    ["3. Clean", "scripts/clean_data.py", "Removes bad rows, adds flags and dates, sorts by date, writes the cleaning log."],
    ["4. Tests", "analysis/meter_tests.py, analysis/ires_tests.py", "Runs every test and writes results/*.json."],
    ["5. Dashboard", "dashboard/template.html, build_dashboard.py", "Builds the results web page."],
    ["6. Slides and report", "presentation/build_ppt.js, report/", "Builds the slide deck, figures and this report."]]),
  H3("5.1.4 The 12 factors"),
  P("We chose 12 factors that are either inputs to the forecaster or assumptions in the simulated data. Table 6 lists them with the test that settled each one."),
  tcap("The 12 factors tested"),
  table([500, 2600, 1300, 4626], [["#", "Factor", "Source", "Concept used to test it"],
    ["1", "Daily consumption", "Meter", "Descriptive statistics"], ["2", "Hour of day", "Meter", "One-way ANOVA"], ["3", "Weekday or weekend", "Meter", "Paired t-test, regression"],
    ["4", "Temperature", "Weather", "Correlation and regression"], ["5", "Humidity", "Weather", "Multiple regression"], ["6", "Solar irradiance", "Weather", "Multiple regression"],
    ["7", "Season", "Derived", "One-way ANOVA"], ["8", "Power-cut frequency", "Meter", "Poisson, chi-square goodness of fit"], ["9", "Power-cut duration", "Meter", "Exponential, chi-square goodness of fit"],
    ["10", "City", "Meter", "One-way ANOVA, regression"], ["11", "State", "Survey", "One-way ANOVA on log bills"], ["12", "Lockdown period", "Meter", "Paired t-test, regression"]]),

  H2("5.2 PAS concepts used"),
  P("Our guide asked us to include only the concepts that were turning points in the project. We therefore kept five. Each one either confirmed a design choice we would otherwise have dropped, or forced a change."),
  tcap("The five PAS concepts used and why"),
  table([2700, 700, 5626], [["Concept", "Unit", "Why it was needed"],
    ["Descriptive statistics", "I", "To see the shape of daily use before choosing any model."],
    ["Correlation and regression", "IV", "To find which inputs drive use, and in what form."],
    ["Paired t-test", "IV", "To compare each home with itself on weekdays and weekends."],
    ["One-way ANOVA", "IV", "To compare more than two groups at once: seasons, times of day, cities, states."],
    ["Poisson and exponential distributions with the chi-square goodness-of-fit test", "II, IV", "To check whether power cuts behave like the random events the textbook models assume."]], { boldFirst: true }),
  H3("5.2.1 Descriptive statistics"),
  P("We computed the mean, median, standard deviation, quartiles, interquartile range (IQR) and Pearson's coefficient of skewness, Sk = 3(mean − median) / SD, on every complete household-day, and drew a histogram. Outliers were counted with the 1.5 × IQR rule."),
  H3("5.2.2 Correlation and regression"),
  P("Pearson's r measures the strength of a straight-line relationship, and Spearman's ρ does the same on ranks, so it also catches curved but steady relationships. We then fitted a simple regression of daily use on temperature, and a second one on **cooling degrees**, CDD = max(0, T − 24 °C). Finally, a multiple regression combined all inputs: y = β0 + β1·CDD + β2·HDD + β3·humidity + β4·irradiance + β5·weekend + β6·lockdown + β7·city. Each coefficient was tested with t = β / SE(β)."),
  H3("5.2.3 Paired t-test"),
  P("Homes differ a lot from each other, so comparing all weekday readings with all weekend readings would mix that difference in. Instead, for each home we took d = (mean weekday use) − (mean weekend use) and tested H0: μd = 0 with t = d̄ / (sd / √n), with n − 1 degrees of freedom. A 95% confidence interval for μd was reported alongside."),
  H3("5.2.4 One-way ANOVA"),
  P("ANOVA tests H0: all group means are equal, using F = MSB / MSW, the ratio of the variance between groups to the variance within groups. The effect size is η² = SSB / SST, the share of total variation explained by the grouping. Survey bills are heavily skewed, so ANOVA across states was run on the logarithm of the bill."),
  H3("5.2.5 Poisson and exponential distributions with chi-square goodness of fit"),
  P("If power cuts happened at random at a steady rate, the number per day would follow a Poisson distribution, P(X = k) = e^(−λ) λ^k / k!, with mean equal to variance. The length of each cut would follow an exponential distribution, which is **memoryless**: P(X > s + t | X > s) = P(X > t). We fitted both models using the sample mean and compared observed and expected counts with χ² = Σ (O − E)² / E."),

  H2("5.3 Tests implemented"),
  tcap("Hypotheses and decision rules"),
  table([2300, 3200, 1700, 1826], [["Test", "Null hypothesis H0", "Statistic", "Reject H0 if"],
    ["Pearson correlation", "ρ = 0 (no linear relation between use and temperature)", "t = r√(n−2)/√(1−r²)", "p < 0.05"],
    ["Regression coefficient", "βj = 0 (input has no effect)", "t = βj / SE", "p < 0.05"],
    ["Paired t-test", "Mean weekday − weekend difference = 0", "t, df = n − 1", "p < 0.05"],
    ["One-way ANOVA", "All group means are equal", "F = MSB / MSW", "p < 0.05"],
    ["χ² goodness of fit", "Data follow the Poisson (or exponential) model", "χ² = Σ(O−E)²/E", "p < 0.05"]]),

  H2("5.4 Implementation details"),
  tcap("Implementation details"),
  table([2600, 6426], [["Item", "Detail"],
    ["Language and libraries", "Python 3 with pandas, NumPy and SciPy for the tests; JavaScript for the dashboard and slides; matplotlib for the report figures."],
    ["Aggregation", "3-minute readings summed to hourly and daily totals per home; complete days need 440 of 480 readings."],
    ["Outages", "A cut starts when voltage falls to 50 V or below and ends when it returns. 1,67,846 cuts were found."],
    ["Seasons", "Winter (Dec to Feb), summer (Mar to May), monsoon (Jun to Sep), post-monsoon (Oct to Nov)."],
    ["Reproducibility", "Every result is written to results/meter_results.json and results/ires_results.json, and all outputs are built from those files."],
    ["Repository", REPO]]),

  H2("5.5 Significance level and effect size"),
  P("All tests use α = 0.05. Because the samples are very large, a p-value below 0.05 tells us only that an effect is real, not that it is large. We therefore judged each result by its effect size as well: R² for regression, η² for ANOVA, and the size of the mean difference in kWh for the t-tests. A factor was added to or kept in the forecaster only if its effect was both significant and big enough to matter."),
];

// ---------- 6 ----------
const s6 = [
  H1("6. Results and Tests"),
  H2("6.1 Results and output"),
  H3("6.1.1 Daily use is skewed (descriptive statistics)"),
  P(`Across ${dd.n.toLocaleString("en-IN")} complete household-days, the mean is ${f(dd.mean)} kWh but the median is only ${f(dd.median)} kWh. The standard deviation (${f(dd.sd)} kWh) is almost as large as the mean, Pearson's skewness is ${f(dd.pearson_skew)}, and ${f(dd.outliers_iqr * 100, 1)}% of days are outliers by the IQR rule. Most days are small, and a few very heavy days pull the mean up.`),
  img("fig3_histogram.png", 5.6), fcap("Household-days by daily consumption"),
  P("**Effect on the prediction layer.** A forecast of the form \"mean ± SD\" would sit too high on ordinary days and still miss the heavy ones. This confirmed that the forecaster should keep its quantile output (P10, P50, P90) instead of switching to a single average."),

  H3("6.1.2 Heat above 24 °C drives use (correlation and regression)"),
  P(`The average home's daily use and the daily mean temperature are strongly related: r = ${f(ct.pearson, 3)} and ρ = ${f(ct.spearman, 3)} over ${ct.n} city-days. A straight line on raw temperature gives R² = ${f(ct.r2, 2)}. Figure 3 shows why it is not better: below about 24 °C use hardly changes, and above it use climbs steadily. A regression on cooling degrees fits much better: kWh = ${f(ct.cdd_intercept)} + ${f(ct.cdd_slope)} × (°C above 24), R² = ${f(ct.cdd_r2, 2)}. Each degree above 24 °C adds about 1 kWh a day per home.`),
  img("fig4_temperature.png", 5.8), fcap("Daily use per home against daily mean temperature, with the fitted threshold line"),
  tcap("Multiple regression of daily use per home"),
  table([3600, 1400, 1400, 1300, 1326], [["Input", "β", "SE", "t", "p-value"],
    ...["Intercept", "Degrees above 24 °C", "Degrees below 18 °C", "Humidity (%)", "Solar irradiance (kWh/m²)", "Weekend", "Lockdown", "Bareilly (vs Mathura)"].map((n, i) => [n, f(ml.beta[i], 3), f(ml.se[i], 3), f(ml.t[i], 2), pf(ml.p[i])])], { right: [1, 2, 3, 4] }),
  gap(),
  P(`The model explains R² = ${f(ml.r2, 3)} of the variation, with a typical error of ${f(ml.rmse, 2)} kWh a day (n = ${ml.n}). Every input is significant except **weekend** (p = ${f(ml.p[5], 2)}). Humidity adds use even after temperature is allowed for, and lockdown days were ${f(-ml.beta[6], 2)} kWh lower.`),
  P("**Effect on the prediction layer.** Temperature now enters the forecaster as degrees above 24 °C, not as raw temperature. Humidity is added as a new input. Weekend is dropped as an input."),

  H3("6.1.3 Weekends look like weekdays (paired t-test)"),
  P(`For each of the ${tw.n} homes we compared its own average weekday use with its own average weekend use. The mean difference was ${f(tw.mean_diff, 3)} kWh a day: t(${tw.n - 1}) = ${f(tw.t, 2)}, p = ${f(tw.p, 2)}, and the 95% confidence interval (${f(tw.ci[0], 2)} to ${f(tw.ci[1], 2)} kWh) contains zero. We cannot reject H0. The same test on May 2020 (lockdown) against May 2019 does find a drop of ${f(-tl.mean_diff, 2)} kWh a day (t = ${f(tl.t, 2)}, p ${pf(tl.p)}), but May 2020 was also ${f(tl.temp["2019"] - tl.temp["2020"], 1)} °C cooler, so part of that drop is weather.`),
  img("fig6_paired.png", 5.0), fcap("Average daily use per home: weekdays against weekends, and May 2019 against May 2020"),
  P("**Effect on the prediction layer.** The simulated data in datagen.py adds 22% more activity on weekends. Real homes show no such effect, so we removed it. This was the clearest single change the project produced."),

  H3("6.1.4 Season, time of day and state matter; city does not (one-way ANOVA)"),
  P(`**Season.** Average daily use per home is ${f(as.means.Winter, 1)} kWh in winter, ${f(as.means.Summer, 1)} in summer, ${f(as.means.Monsoon, 1)} in the monsoon and ${f(as.means["Post-monsoon"], 1)} after it. F(${as.dfb}, ${as.dfw}) = ${f(as.F, 1)}, p ${pf(as.p)}, η² = ${f(as.eta2, 2)}.`),
  P(`**Time of day.** Across five parts of the day, F = ${f(ab.F, 0)}, p ${pf(ab.p)}. Use is lowest in the morning and highest in the evening and night, after solar output has stopped (Figure 6).`),
  P(`**City.** Mathura and Bareilly homes do not differ: F = ${f(ac.F, 3)}, p = ${f(ac.p, 2)}.`),
  img("fig5_anova.png", 6.0), fcap("Average use by season and by time of day (the evening band is shown in red)"),
  img("fig2_hourly.png", 5.6), fcap("The average home, hour by hour; the shaded band marks the hours of strongest solar output"),
  P(`**State.** In the survey, ANOVA on log monthly bills across 21 states gives F(${asb.dfb}, ${asb.dfw}) = ${f(asb.F, 0)}, p ${pf(asb.p)}, η² = ${f(asb.eta2, 2)}: the state alone explains ${f(asb.eta2 * 100, 0)}% of the variation in bills. Median bills range from ₹${f(st[st.length - 1].bill_median, 0)} in ${st[st.length - 1].s_name} to ₹${f(st[0].bill_median, 0)} in ${st[0].s_name}. Across 9 metro areas, F = ${f(amb.F, 1)}, p ${pf(amb.p)}.`),
  img("fig9_states.png", 5.4), fcap("Median monthly electricity bill by state"),
  P("**Effect on the prediction layer.** The forecaster keeps its season and hour-of-day terms. Battery use and bidding are planned around 6 PM to 11 PM, when demand is highest and solar output is zero. One model serves both cities. For homes in a new state, the forecaster starts from state-level values for tariff, supply hours and appliance mix."),

  H3("6.1.5 Power cuts are not random (Poisson, exponential, chi-square)"),
  P(`**How many cuts a day.** The mean is ${f(po.lam, 2)} cuts a day, but the variance is ${f(po.var, 2)}, ${f(po.dispersion, 1)} times the mean. For a Poisson distribution they would be equal. There are far more days with no cuts (${f(po.p0 * 100, 0)}% against ${f(po.p0_pois * 100, 0)}% expected) and far more very bad days than the model predicts. χ² = ${f(po.chi2, 0)} with ${po.dof} degrees of freedom, p ${pf(po.p)}: the Poisson model is rejected.`),
  img("fig7_poisson.png", 5.6), fcap("Days by number of power cuts: observed against the Poisson model"),
  P(`**How long a cut lasts.** The mean length is ${f(ex.mean, 0)} minutes. An exponential model with that mean predicts a median of ${f(ex.median_exp, 0)} minutes, but the real median is ${f(ex.median, 0)} minutes. The memoryless property also fails: under the exponential model P(cut lasts over 2 h, given it has lasted 1 h) = ${f(ex.p_gt60_exp, 2)}, but in the data it is ${f(ex.p_gt120_given60_emp, 2)}. Cut lengths also cluster at exactly 60 and 90 minutes, which looks like scheduled load-shedding. χ² = ${f(ex.chi2 / 1e6, 2)} million, p ${pf(ex.p)}: the exponential model is rejected.`),
  img("fig8_exponential.png", 5.6), fcap("Power cuts by length: observed against the exponential model"),
  P(`**Effect on the prediction layer.** Outage days get their own flag in the forecaster, with a wider forecast band on those days. Battery backup is sized for long cuts (${f(ex.p_gt60_emp * 100, 0)}% last over an hour), not for the average cut.`),

  H2("6.2 Summary of all tests"),
  tcap("All tests at α = 0.05"),
  table([2700, 2200, 1500, 1100, 1526], [["Test", "Null hypothesis", "Statistic", "p-value", "Decision"],
    ["Correlation: use vs temperature", "ρ = 0", `r = ${f(ct.pearson, 3)}`, pf(ct.p), "Reject"],
    ["Regression: degrees above 24 °C", "β = 0", `t = ${f(ml.t[1], 1)}`, pf(ml.p[1]), "Reject"],
    ["Regression: humidity", "β = 0", `t = ${f(ml.t[3], 1)}`, pf(ml.p[3]), "Reject"],
    ["Regression: weekend", "β = 0", `t = ${f(ml.t[5], 2)}`, f(ml.p[5], 2), "Do not reject"],
    ["Paired t: weekday vs weekend", "μd = 0", `t = ${f(tw.t, 2)}`, f(tw.p, 2), "Do not reject"],
    ["Paired t: lockdown vs normal", "μd = 0", `t = ${f(tl.t, 2)}`, pf(tl.p), "Reject"],
    ["ANOVA: 4 seasons", "Equal means", `F = ${f(as.F, 1)}`, pf(as.p), "Reject"],
    ["ANOVA: 5 times of day", "Equal means", `F = ${f(ab.F, 0)}`, pf(ab.p), "Reject"],
    ["ANOVA: Mathura vs Bareilly", "Equal means", `F = ${f(ac.F, 3)}`, f(ac.p, 2), "Do not reject"],
    ["ANOVA: 21 states (log bill)", "Equal means", `F = ${f(asb.F, 0)}`, pf(asb.p), "Reject"],
    ["χ²: cuts per day are Poisson", "Poisson fits", `χ² = ${f(po.chi2, 0)}`, pf(po.p), "Reject"],
    ["χ²: cut length is exponential", "Exponential fits", `χ² = ${f(ex.chi2 / 1e6, 2)} M`, pf(ex.p), "Reject"]], { right: [3] }),

  H2("6.3 Effect on the EDI prediction layer"),
  tcap("What each concept changed in the prediction layer"),
  table([2300, 3200, 3526], [["Concept", "Before (simulated data)", "After (real data)"],
    ["Descriptive statistics", "Quantile output kept only by habit", "Quantile output (P10, P50, P90) kept on evidence: daily use is strongly skewed"],
    ["Correlation and regression", "Raw temperature as an input; no humidity", "Degrees above 24 °C as the main input; humidity added"],
    ["Paired t-test", "Weekend use 22% higher", "Weekend boost removed"],
    ["One-way ANOVA", "One national profile; no focus on time of trading", "Season and hour terms kept; storage and bids aimed at 6 PM to 11 PM; state-level starting values; one model for both cities"],
    ["Poisson, exponential, χ²", "Power cuts random and short", "Outage-day flag with a wider band; battery sized for long cuts"]], { boldFirst: true }),

  H2("6.4 Dashboard and presentation"),
  P("All results are shown on a results dashboard that explains, for each finding, the concept used, how it was used and what it changed. A 14-slide deck for the course presentation is built from the same results. Both, along with the data and code, are in the project repository."),
  img("fig10_dashboard.png", 6.0), fcap("The results dashboard"),
  new Paragraph({ spacing: { after: 60 }, children: [new TextRun({ text: "Dashboard: ", bold: true }), new TextRun("dashboard/index.html in the repository (open it in any browser)")] }),
  new Paragraph({ spacing: { after: 60 }, children: [new TextRun({ text: "Repository: ", bold: true }), link(REPO)] }),
];

// ---------- 7 ----------
const s7 = [
  H1("7. Conclusion and Future Scope"),
  H2("7.1 Applications"),
  B("**P2P solar trading:** better forecasts of who will have spare power and who will need it, and when."),
  B("**Battery planning:** sizing storage for the evening peak and for long power cuts."),
  B("**Distribution companies:** a simple, tested model of how heat and season drive household demand in north India."),
  B("**Teaching:** a worked example of the full testing process (hypothesis, statistic, p-value, effect size, decision) on public Indian data."),
  H2("7.2 Limitations"),
  B("**Coverage.** The meter data covers two cities in one state. Other states are represented only through survey bills."),
  B("**Solar output is estimated.** Neither dataset has rooftop solar meters, so generation is estimated from irradiance."),
  B("**Lockdown and weather overlap.** May 2020 was both a lockdown month and a cooler month. The regression separates the two only partly."),
  B("**Large samples.** Most tests are significant simply because the samples are large, so the conclusions rest on effect sizes, which involve judgement."),
  H2("7.3 Summary of work done"),
  P(`We collected and cleaned ${f(M.meta.readings / 1e6, 1)} million smart-meter readings from ${M.meta.meters} homes, a 14,851-household survey from 21 states, and hourly weather for two cities. We tested 12 factors behind the EDI prediction layer using five PAS concepts, and turned every result into a decision. Weather explains most of the day-to-day change in use, mainly through heat above 24 °C. Two assumptions in our simulated data turned out to be wrong for India: the weekend boost, and random, short power cuts. Demand peaks after sunset, so the real shortage in a P2P market is in the evening, not at midday.`),
  H2("7.4 Learning outcomes"),
  B("Looking at the shape of the data first: the skew in daily use decided the form of the forecast before any test was run."),
  B("Choosing the right comparison: a paired test removed the large differences between homes and gave a clean answer on weekends."),
  B("Testing a model, not just a mean: goodness-of-fit tests showed that a familiar distribution can be badly wrong for real data."),
  B("Reading p-values together with effect sizes when the sample is large."),
  B("Cleaning real data carefully: missing readings, \"don't know\" answers and mixed date formats all had to be handled before any test was valid."),
  H2("7.5 Future scope"),
  B("Repeat the meter tests on data from other states as it becomes public, to check that the 24 °C threshold holds outside Uttar Pradesh."),
  B("Add measured rooftop solar generation from the EDI pilot homes to test the solar side of the forecaster directly."),
  B("Fit a better outage model, for example a negative binomial for counts and a mixture of scheduled and random cuts for lengths."),
  B("Use quantile regression to fit the P10, P50 and P90 forecasts directly from these inputs, and compare them with the current forecaster."),
  H2("7.6 Project repository"),
  P("The complete project, including the download and cleaning scripts, the cleaned data sorted by date, the test code, the results, the dashboard, the slide deck and this report, is available at:"),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 120, after: 120 }, children: [link(REPO)] }),
];

// ---------- 8 ----------
const ref = (t) => new Paragraph({ alignment: AlignmentType.LEFT, spacing: { after: 100, line: 276 }, indent: { left: 567, hanging: 567 }, children: runs(t) });
const s8 = [
  H1("8. References"),
  H2("Books"),
  ref("[1] D. C. Montgomery and G. C. Runger, Applied Statistics and Probability for Engineers, 7th ed., Wiley, 2018."),
  ref("[2] R. E. Walpole, R. H. Myers, S. L. Myers and K. Ye, Probability and Statistics for Engineers and Scientists, 9th ed., Pearson, 2012."),
  ref("[3] S. M. Ross, Introduction to Probability and Statistics for Engineers and Scientists, 6th ed., Academic Press, 2021."),
  ref("[4] R. Billinton and R. N. Allan, Reliability Evaluation of Power Systems, 2nd ed., Plenum Press, 1996."),
  H2("Research papers"),
  ref("[5] T. Hong and S. Fan, \"Probabilistic electric load forecasting: A tutorial review,\" International Journal of Forecasting, vol. 32, no. 3, pp. 914-938, 2016."),
  ref("[6] R. J. Hyndman and S. Fan, \"Density forecasting for long-term peak electricity demand,\" IEEE Transactions on Power Systems, vol. 25, no. 2, pp. 1142-1153, 2010."),
  ref("[7] R. Koenker and G. Bassett, \"Regression quantiles,\" Econometrica, vol. 46, no. 1, pp. 33-50, 1978."),
  ref("[8] E. Valor, V. Meneu and V. Caselles, \"Daily air temperature and electricity load in Spain,\" Journal of Applied Meteorology, vol. 40, no. 8, pp. 1413-1421, 2001."),
  H2("Data sets, websites and documents"),
  ref("[9] Council on Energy, Environment and Water (CEEW), \"Smart meter data for residential consumers in Mathura and Bareilly, Uttar Pradesh,\" Harvard Dataverse, doi:10.7910/DVN/GOCHJH."),
  ref("[10] CEEW and Initiative for Sustainable Energy Policy (ISEP), \"India Residential Energy Survey (IRES) 2020,\" Harvard Dataverse, doi:10.7910/DVN/U8NYUP."),
  ref("[11] S. Agrawal, S. Mani, A. Jain and K. Ganesan, State of Electricity Access in India: Insights from the India Residential Energy Survey (IRES) 2020, CEEW, New Delhi, 2020."),
  ref("[12] Open-Meteo, Historical Weather API, https://open-meteo.com/ (accessed December 2026)."),
  ref(`[13] Project repository, PAS-FINALFINAL-P2P, ${REPO}.`),
];

// ---------- document ----------
const doc = new Document({
  creator: "Aarush Sangle, Pashmee Salunkhe, Rohan Rangapure, Sanchali Patil", title: TITLE, description: "PAS course project report",
  styles: {
    default: { document: { run: { font: FONT, size: 24 } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: FONT, size: 32, bold: true }, paragraph: { spacing: { before: 240, after: 200 }, keepNext: true, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: FONT, size: 28, bold: true }, paragraph: { spacing: { before: 240, after: 120 }, keepNext: true, outlineLevel: 1 } },
      { id: "Heading3", name: "Heading 3", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: FONT, size: 24, bold: true }, paragraph: { spacing: { before: 200, after: 100 }, keepNext: true, outlineLevel: 2 } }],
    characterStyles: [{ id: "Hyperlink", name: "Hyperlink", run: { color: "1F5FBF", underline: { type: "single" } } }],
  },
  numbering: { config: [
    { reference: "bul", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 567, hanging: 283 } } } }] },
    { reference: "num", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 567, hanging: 283 } } } }] }] },
  sections: [
    { properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1440, right: 1440, bottom: 1440, left: 1440, header: 720, footer: 720 } } }, children: cover },
    { properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1440, right: 1440, bottom: 1440, left: 1440, header: 720, footer: 720 }, pageNumbers: { start: 2 } } },
      headers: { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: `${TITLE}  |  PAS Course Project  |  VIT, Pune`, italics: true, size: 18 })] })] }) },
      footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT], size: 20 })] })] }) },
      children: [...ack.map((p, i) => (i === 0 ? H1nb("Acknowledgment") : p)), ...abs, ...toc, ...s1, ...s2, ...s3, ...s4, ...s5, ...s6, ...s7, ...s8] }],
});
const out = path.join(__dirname, "PAS_CP_Report_Consumer_Energy.docx");
Packer.toBuffer(doc).then(b => { fs.writeFileSync(out, b); console.log("wrote", out); });
