"""Keep the 54 IRES 2020 columns used in the tests -> data/processed/ires.csv"""
import pathlib, re, pandas as pd
ROOT = pathlib.Path(__file__).resolve().parents[1]
d = pd.read_csv(ROOT/"data"/"raw"/"IRES_2020.csv", low_memory=False)
pat = re.compile(r"^(hhid|interview_date|interview_start_time|s_name|state_abbv|d_name|q103_survey_type|q213_no_members|q216_house_pucca_kachha|q223_house_no_bedrooms|q234_month_exp|"
    r"q236_income_category|q301_grid_yn|q302_grid_hrs_no|q303_grid_hrs_even_no|q306_|q307_|q308_|q310_volt_stab_yn|q315_|avg_monthly_bill|"
    r"q316_invertor_battery_yn|q318_shs_aware_yn|q319_shs_use_yn|q326_satis_electricity|q409_ceiling_fan_yn|q410_ceiling_fan_no|q412_fan_1_hrs|"
    r"q421_air_coolers_yn|q422_air_coolers_no|q424_air_coolers_1_hrs|q427_ac_yn|q428_ac_no|q435_ac_most_days_no_mar_jun|q436_ac_most_hrs_mar_jun|"
    r"q436_1_ac_use_|q437_ac_most_avg_temp|q459_tv_yn|q466_fridge_yn|q472_wash_mach_yn|q477_water_pump_yn|q610_b_billed_units|q610_c_billed_amount|"
    r"q610_d_sanctioned_load|q605_prepaid_meter_aware_yn|q401_bee_star_label_heard_yn|sw_state|asset_decile_2)")
d[[c for c in d.columns if pat.match(c) and not c.endswith("_s")]].to_csv(ROOT/"data"/"processed"/"ires.csv", index=False)
