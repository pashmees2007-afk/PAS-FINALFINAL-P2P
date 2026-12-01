import pandas as pd, numpy as np, json
from scipy import stats
import pathlib
ROOT=pathlib.Path(__file__).resolve().parents[1]
D=str(ROOT/'data'/'processed')+'/'
OUT=str(ROOT/'results')+'/'
d=pd.read_csv(D+'ires.csv')
d['urban']=d.q103_survey_type.eq(2)
g=d[d.q301_grid_yn==1].copy()
g['bill']=g.avg_monthly_bill
R={}
# --- state profile table
st=g.groupby('s_name').agg(n=('bill','size'),bill_mean=('bill','mean'),bill_median=('bill','median'),
  hrs=('q302_grid_hrs_no','mean'),eve_hrs=('q303_grid_hrs_even_no','mean'),ac=('q427_ac_yn','mean'),
  cooler=('q421_air_coolers_yn','mean'),fridge=('q466_fridge_yn','mean'),members=('q213_no_members','mean'),
  urban=('urban','mean'),inverter=('q316_invertor_battery_yn','mean'),shs_aware=('q318_shs_aware_yn','mean'),
  summer=('q315_a_bill_mar_jun','median'),monsoon=('q315_b_bill_jul_oct','median'),winter=('q315_c_bill_nov_feb','median')).round(3)
R['states']=st.reset_index().to_dict('records')
# descriptive of bill
b=g.bill.dropna(); b=b[(b>0)&(b<b.quantile(.995))]
q1,q3=b.quantile([.25,.75])
R['bill_desc']=dict(n=int(len(b)),mean=b.mean(),median=b.median(),mode=float(b.round(-2).mode()[0]),sd=b.std(),cv=b.std()/b.mean(),
  q1=q1,q3=q3,iqr=q3-q1,skew=stats.skew(b),pearson_skew=3*(b.mean()-b.median())/b.std(),min=b.min(),max=b.max(),
  hist=np.histogram(b,bins=np.arange(0,4001,200))[0].tolist())
# log-normality
lb=np.log(b); R['bill_log']=dict(mean=lb.mean(),sd=lb.std(),skew=stats.skew(lb))
# ANOVA bill across states (log bill)
groups=[np.log(x.bill.dropna()[x.bill>0]) for _,x in g.groupby('s_name')]
F,p=stats.f_oneway(*groups); k=len(groups); N=sum(len(x) for x in groups)
gm=np.concatenate(groups).mean(); ssb=sum(len(x)*(x.mean()-gm)**2 for x in groups); ssw=sum(((x-x.mean())**2).sum() for x in groups)
R['anova_state_bill']=dict(F=F,p=p,k=k,N=N,ssb=ssb,ssw=ssw,dfb=k-1,dfw=N-k,msb=ssb/(k-1),msw=ssw/(N-k),eta2=ssb/(ssb+ssw))
# ANOVA seasons (paired-ish, but treat as one-way on log bills) -> use per-hh differences t-test summer vs winter
s=g[['q315_a_bill_mar_jun','q315_c_bill_nov_feb']].dropna(); s=s[(s>0).all(1)]
diff=s.iloc[:,0]-s.iloc[:,1]; t,pt=stats.ttest_1samp(diff,0)
R['t_summer_winter']=dict(n=len(diff),mean_diff=diff.mean(),sd=diff.std(),t=t,p=pt,ci=stats.t.interval(.95,len(diff)-1,diff.mean(),stats.sem(diff)),
  summer_mean=s.iloc[:,0].mean(),winter_mean=s.iloc[:,1].mean())
# chi-square independence: AC ownership x income category
c=g[g.q236_income_category.between(1,5)&g.q427_ac_yn.notna()]
ct=pd.crosstab(c.q236_income_category,c.q427_ac_yn)
chi,pc,dof,exp=stats.chi2_contingency(ct)
R['chi_income_ac']=dict(table=ct.values.tolist(),rows=ct.index.tolist(),expected=exp.round(1).tolist(),chi2=chi,p=pc,dof=dof,
  cramers_v=np.sqrt(chi/(ct.values.sum()*(min(ct.shape)-1))), ac_rate=(ct[1.0]/ct.sum(1)).round(4).tolist())
# chi-square: fridge x urban/rural
ct2=pd.crosstab(g.urban,g.q466_fridge_yn); chi2_,p2,dof2,exp2=stats.chi2_contingency(ct2)
R['chi_urban_fridge']=dict(table=ct2.values.tolist(),expected=exp2.round(1).tolist(),chi2=chi2_,p=p2,dof=dof2)
# Bayes: P(AC | bill > 1500) etc
hb=g.bill>1500; ac=g.q427_ac_yn==1
pA=ac.mean(); pB=hb.mean(); pBA=hb[ac].mean()
R['bayes']=dict(p_ac=pA,p_highbill=pB,p_highbill_given_ac=pBA,p_ac_given_highbill=pBA*pA/pB, check=ac[hb].mean())
# Binomial: society of 50 urban households, p = urban AC share
pu=g[g.urban].q427_ac_yn.mean(); n=50
R['binom_ac_society']=dict(p=pu,n=n,mean=n*pu,sd=np.sqrt(n*pu*(1-pu)),pmf=[stats.binom.pmf(x,n,pu) for x in range(0,16)],
  p_ge5=1-stats.binom.cdf(4,n,pu),normal_approx_ge5=1-stats.norm.cdf(4.5,n*pu,np.sqrt(n*pu*(1-pu))))
# AC time-slot usage: chi-square goodness of fit vs uniform over 8 slots
slots=[c for c in g.columns if c.startswith('q436_1_ac_use_')]
cnt=g[slots].sum().values; R['ac_slots']=dict(labels=['5-8','8-11','11-14','14-17','17-20','20-23','23-2','2-5'],count=cnt.tolist())
chi3,p3=stats.chisquare(cnt); R['ac_slots'].update(chi2=chi3,p=p3,dof=len(cnt)-1)
# Correlation & regression: bill vs household size, & multiple regression
r=g[['bill','q213_no_members','q427_ac_yn','q466_fridge_yn','q421_air_coolers_yn','asset_decile_2','urban','q302_grid_hrs_no']].dropna()
r=r[(r.bill>0)&(r.bill<r.bill.quantile(.995))]
R['corr_members_bill']=dict(pearson=stats.pearsonr(r.q213_no_members,r.bill),spearman=stats.spearmanr(r.q213_no_members,r.bill),n=len(r))
R['corr_asset_bill']=dict(pearson=stats.pearsonr(r.asset_decile_2,r.bill),spearman=stats.spearmanr(r.asset_decile_2,r.bill))
X=np.column_stack([np.ones(len(r)),r.q213_no_members,r.q427_ac_yn,r.q466_fridge_yn,r.q421_air_coolers_yn,r.asset_decile_2,r.urban.astype(float)])
y=r.bill.values; beta,res,_,_=np.linalg.lstsq(X,y,rcond=None); yh=X@beta; r2=1-((y-yh)**2).sum()/((y-y.mean())**2).sum()
sig=np.sqrt(((y-yh)**2).sum()/(len(y)-X.shape[1])); se=sig*np.sqrt(np.diag(np.linalg.inv(X.T@X)))
R['mlr_bill']=dict(names=['intercept','members','AC','fridge','cooler','asset decile','urban'],beta=beta.tolist(),se=se.tolist(),t=(beta/se).tolist(),r2=r2,n=len(y))
# CI for mean bill per state (top metros states)
R['ci_state']={k:list(stats.t.interval(.95,len(x)-1,x.mean(),stats.sem(x)))+[x.mean(),len(x)] for k,x in ((k,v.bill.dropna()) for k,v in g.groupby('s_name'))}
# Supply hours: one-sample t vs 24h? Z-test vs 22 h (govt '24x7' target is 24) 
h=g.q302_grid_hrs_no.dropna(); z=(h.mean()-24)/(h.std()/np.sqrt(len(h)))
R['z_supply_hours']=dict(n=len(h),mean=h.mean(),sd=h.std(),z=z,p=stats.norm.cdf(z),mu0=24)

# --- metro cities (urban samples)
MET={'Mumbai':['MUMBAI','MUMBAI SUBURBAN','THANE'],'Delhi':['WEST','CENTRAL','EAST','SOUTH'],'Bengaluru':['BANGALORE'],'Hyderabad':['RANGAREDDY'],
 'Pune':['PUNE'],'Kolkata (N 24 Parganas)':['NORTH TWENTY FOUR PARGANAS'],'Chennai (Thiruvallur)':['THIRUVALLUR'],'Surat':['SURAT'],'Delhi NCR (Ghaziabad, Noida)':['GHAZIABAD','GAUTAM BUDDHA NAGAR']}
u=g[g.urban].copy(); u['metro']=None
for k,v in MET.items():
    m=u.d_name.isin(v)
    if k=='Delhi': m&=u.s_name.eq('Delhi')
    u.loc[m,'metro']=k
mu=u[u.metro.notna()]
mt=mu.groupby('metro').agg(n=('bill','size'),bill_mean=('bill','mean'),bill_median=('bill','median'),ac=('q427_ac_yn','mean'),cooler=('q421_air_coolers_yn','mean'),
  fridge=('q466_fridge_yn','mean'),hrs=('q302_grid_hrs_no','mean'),members=('q213_no_members','mean'),summer=('q315_a_bill_mar_jun','median'),winter=('q315_c_bill_nov_feb','median')).round(3)
R['metros']=mt.reset_index().to_dict('records')
gr=[np.log(x.bill.dropna()[x.bill>0]) for _,x in mu.groupby('metro')]
F,p=stats.f_oneway(*gr); R['anova_metro_bill']=dict(F=F,p=p,k=len(gr),N=int(sum(len(x) for x in gr)))
ct=pd.crosstab(mu.metro,mu.q427_ac_yn); c2,pp,df_,_=stats.chi2_contingency(ct); R['chi_metro_ac']=dict(chi2=c2,p=pp,dof=df_)
json.dump(R,open(OUT+'ires_results.json','w'),default=lambda o: o.tolist() if hasattr(o,'tolist') else float(o),indent=1)
print(json.dumps({k:(v if k!='states' and k!='ci_state' else '...') for k,v in R.items()},default=lambda o: o.tolist() if hasattr(o,'tolist') else float(o))[:5000])
