import pandas as pd, numpy as np, json
from scipy import stats
import pathlib
ROOT=pathlib.Path(__file__).resolve().parents[1]
D=str(ROOT/'data'/'clean')+'/'
OUT=str(ROOT/'results')+'/'
md=pd.read_csv(D+'meter_day.csv'); ch=pd.read_csv(D+'city_hour.csv'); pr=pd.read_csv(D+'profile.csv'); od=pd.read_csv(D+'outage_dur.csv')
wd=pd.read_csv(D+'weather_daily.csv'); wh=pd.read_csv(D+'weather_hourly.csv')
md['city']=np.where(md.meter.str.startswith('M'),'Mathura','Bareilly'); md['date']=pd.to_datetime(md.date)
wd['city']=wd.city.replace({0:'Mathura',1:'Bareilly'}); wd['date']=pd.to_datetime(wd.date)
md=md.merge(wd,on=['city','date'],how='left')
md['wk']=md.date.dt.dayofweek>=5; md['month']=md.date.dt.month
md['season']=md.month.map(lambda m:'Winter' if m in(12,1,2) else 'Summer' if m in(3,4,5,6) else 'Monsoon' if m in(7,8,9) else 'Post-monsoon')
md['lock']=(md.date>='2020-03-25')&(md.date<='2020-05-31')
full=md[(md.n>=440)&(md.kwh>0.05)].copy()       # >= 22h of 3-min readings
R={'meta':dict(meters=int(md.meter.nunique()),meters_city=md.groupby('city').meter.nunique().to_dict(),meter_days=int(len(md)),full_days=int(len(full)),
  readings=int(md.n.sum()),start=str(md.date.min().date()),end=str(md.date.max().date()))}
# 1 descriptive
k=full.kwh; q1,q3=k.quantile([.25,.75])
R['daily_desc']=dict(n=len(k),mean=k.mean(),median=k.median(),sd=k.std(),cv=k.std()/k.mean(),q1=q1,q3=q3,iqr=q3-q1,skew=stats.skew(k),kurt=stats.kurtosis(k),
  pearson_skew=3*(k.mean()-k.median())/k.std(),p5=k.quantile(.05),p95=k.quantile(.95),hist_edges=np.arange(0,31,1).tolist(),hist=np.histogram(k.clip(upper=30),bins=np.arange(0,31,1))[0].tolist(),
  outliers_iqr=float(((k<q1-1.5*(q3-q1))|(k>q3+1.5*(q3-q1))).mean()))
R['daily_box']={c:dict(zip(['min','q1','med','q3','max','mean'],[x.quantile(.0),x.quantile(.25),x.median(),x.quantile(.75),x.quantile(1),x.mean()])) for c,x in full.groupby('city').kwh}
R['season_box']={c:dict(zip(['p5','q1','med','q3','p95','mean','n'],[x.quantile(.05),x.quantile(.25),x.median(),x.quantile(.75),x.quantile(.95),x.mean(),len(x)])) for c,x in full.groupby('season').kwh}
# CI per city
R['ci_daily']={c:dict(mean=x.mean(),lo=stats.t.interval(.95,len(x)-1,x.mean(),stats.sem(x))[0],hi=stats.t.interval(.95,len(x)-1,x.mean(),stats.sem(x))[1],n=len(x),
  z_lo=x.mean()-1.96*x.std()/np.sqrt(len(x)),z_hi=x.mean()+1.96*x.std()/np.sqrt(len(x))) for c,x in full.groupby('city').kwh}
# per-meter means (independent units) CI
pm=full.groupby('meter').kwh.mean(); R['ci_meter_means']=dict(n=len(pm),mean=pm.mean(),sd=pm.std(),ci=stats.t.interval(.95,len(pm)-1,pm.mean(),stats.sem(pm)))
# 2 hourly profile
ch['city']=ch.city.replace({'M':'Mathura','B':'Bareilly'}); ch['per']=ch.kwh/ch.nm
wh['city']=wh.city.replace({0:'Mathura',1:'Bareilly'}); ch=ch.merge(wh.rename(columns={'i':'hi'}),on=['city','hi'],how='left')
t0=pd.Timestamp('2019-05-01'); ch['ts']=t0+pd.to_timedelta(ch.hi,unit='h'); ch['hour']=ch.ts.dt.hour
ch=ch[ch.nm>=10]
prof=ch.groupby(['city','hour']).per.mean().unstack(0); R['hour_profile']={c:prof[c].round(4).tolist() for c in prof}
band=lambda h:'Night 0-6' if h<6 else 'Morning 6-10' if h<10 else 'Midday 10-16' if h<16 else 'Late afternoon 16-18' if h<18 else 'Evening 18-23' if h<23 else 'Night 0-6'
ch['band']=ch.hour.map(band); grp=[x.per.values for _,x in ch.groupby('band')]
F,p=stats.f_oneway(*grp); N=sum(len(x) for x in grp); gm=np.concatenate(grp).mean()
ssb=sum(len(x)*(x.mean()-gm)**2 for x in grp); ssw=sum(((x-x.mean())**2).sum() for x in grp)
R['anova_band']=dict(F=F,p=p,k=len(grp),N=N,ssb=ssb,ssw=ssw,eta2=ssb/(ssb+ssw),means=ch.groupby('band').per.mean().to_dict(),sd=ch.groupby('band').per.std().to_dict())
# hourly temp correlation (summer afternoons vs all)
c=ch.dropna(subset=['temp']); R['corr_hourly_temp']=dict(r=stats.pearsonr(c.temp,c.per)[0],rho=stats.spearmanr(c.temp,c.per)[0],n=len(c))
# 3 weekday vs weekend paired (per meter)
w=full.groupby(['meter','wk']).kwh.mean().unstack().dropna(); dif=w[False]-w[True]; t,pt=stats.ttest_1samp(dif,0)
R['t_weekend']=dict(n=len(dif),weekday=w[False].mean(),weekend=w[True].mean(),mean_diff=dif.mean(),sd=dif.std(),t=t,p=pt,ci=stats.t.interval(.95,len(dif)-1,dif.mean(),stats.sem(dif)))
# 4 temperature: city-day mean
cd=full.groupby(['city','date']).agg(kwh=('kwh','mean'),tmean=('tmean','first'),tmax=('tmax','first'),rh=('rh','first'),cloud=('cloud','first'),ghi=('ghi_kwh_m2','first'),wk=('wk','first'),lock=('lock','first'),n=('kwh','size')).reset_index()
cd=cd[cd.n>=10].dropna()
R['scatter_temp']=cd[['city','tmean','kwh']].round(3).values.tolist()
pr_=stats.pearsonr(cd.tmean,cd.kwh); sp=stats.spearmanr(cd.tmean,cd.kwh)
sl=stats.linregress(cd.tmean,cd.kwh)
cd['cdd']=(cd.tmean-24).clip(lower=0); cd['hdd']=(18-cd.tmean).clip(lower=0)
sl2=stats.linregress(cd.cdd,cd.kwh)
R['corr_temp']=dict(n=len(cd),pearson=pr_[0],p=pr_[1],spearman=sp[0],slope=sl.slope,intercept=sl.intercept,r2=sl.rvalue**2,
   cdd_slope=sl2.slope,cdd_intercept=sl2.intercept,cdd_r2=sl2.rvalue**2,cdd_p=sl2.pvalue,
   corr_matrix={a:{b:cd[a].corr(cd[b]) for b in ['kwh','tmean','tmax','rh','cloud','ghi']} for a in ['kwh','tmean','tmax','rh','cloud','ghi']})
# 5 multiple regression
X=np.column_stack([np.ones(len(cd)),cd.cdd,cd.hdd,cd.rh,cd.ghi,cd.wk.astype(float),cd.lock.astype(float),(cd.city=='Bareilly').astype(float)])
y=cd.kwh.values; b=np.linalg.lstsq(X,y,rcond=None)[0]; yh=X@b; res=y-yh; r2=1-(res**2).sum()/((y-y.mean())**2).sum()
s=np.sqrt((res**2).sum()/(len(y)-X.shape[1])); se=s*np.sqrt(np.diag(np.linalg.inv(X.T@X)))
R['mlr_daily']=dict(names=['intercept','CDD (°C above 24)','HDD (°C below 18)','humidity %','solar GHI kWh/m²','weekend','lockdown','Bareilly'],beta=b.tolist(),se=se.tolist(),t=(b/se).tolist(),
  p=(2*stats.t.sf(np.abs(b/se),len(y)-X.shape[1])).tolist(),r2=r2,adj_r2=1-(1-r2)*(len(y)-1)/(len(y)-X.shape[1]),n=len(y),rmse=s)
R['ts_daily']=cd.groupby('date').agg(kwh=('kwh','mean'),t=('tmean','mean')).reset_index().assign(date=lambda x:x.date.dt.strftime('%Y-%m-%d')).round(3).values.tolist()
# 6 season ANOVA on per-meter season means
sm=full.groupby(['meter','season']).kwh.mean().reset_index(); gs=[x.kwh.values for _,x in sm.groupby('season')]
F,p=stats.f_oneway(*gs); N=sum(len(x) for x in gs); gm=np.concatenate(gs).mean(); ssb=sum(len(x)*(x.mean()-gm)**2 for x in gs); ssw=sum(((x-x.mean())**2).sum() for x in gs)
R['anova_season']=dict(F=F,p=p,k=len(gs),N=N,dfb=len(gs)-1,dfw=N-len(gs),ssb=ssb,ssw=ssw,msb=ssb/(len(gs)-1),msw=ssw/(N-len(gs)),eta2=ssb/(ssb+ssw),means=sm.groupby('season').kwh.mean().to_dict(),ns=sm.groupby('season').size().to_dict())
# city ANOVA (2 groups) per meter means
gc=[x.values for _,x in full.groupby(['city','meter']).kwh.mean().groupby('city')]; F,p=stats.f_oneway(*gc)
R['anova_city']=dict(F=F,p=p,means=full.groupby(['city','meter']).kwh.mean().groupby('city').mean().to_dict())
# 7 Poisson: outage events per meter-day
oc=md[md.n>=440].oute.clip(upper=30); lam=oc.mean(); var=oc.var()
obs=oc.value_counts().sort_index(); K=8
o=[(oc==i).sum() for i in range(K)]+[(oc>=K).sum()]; e=[len(oc)*stats.poisson.pmf(i,lam) for i in range(K)]+[len(oc)*stats.poisson.sf(K-1,lam)]
chi=sum((a-b_)**2/b_ for a,b_ in zip(o,e)); dof=len(o)-1-1
R['poisson_outages']=dict(n=len(oc),lam=lam,var=var,dispersion=var/lam,obs=o,exp=e,chi2=chi,dof=dof,p=stats.chi2.sf(chi,dof),p0=float((oc==0).mean()),p0_pois=float(np.exp(-lam)))
# Poisson on outage-days among summer? also by city
R['outage_by_city']=md[md.n>=440].groupby('city').oute.agg(['mean','var']).to_dict()
# 8 exponential durations
od=od[od.dur>0]; dur=np.repeat(od.dur.values,od.cnt.values); dur=dur[dur<=24*60]
mu=dur.mean(); lamd=1/mu; edges=[0,6,15,30,60,120,240,480,1440]
o=[((dur>edges[i])&(dur<=edges[i+1])).sum() for i in range(len(edges)-1)]
e=[len(dur)*(np.exp(-lamd*edges[i])-np.exp(-lamd*edges[i+1])) for i in range(len(edges)-1)]
chi=sum((a-b_)**2/b_ for a,b_ in zip(o,e)); dof=len(o)-2
R['exp_durations']=dict(n=len(dur),mean=mu,median=float(np.median(dur)),sd=dur.std(),lam=lamd,edges=edges,obs=o,exp=e,chi2=chi,dof=dof,p=stats.chi2.sf(chi,dof),
  p_gt60_emp=float((dur>60).mean()),p_gt60_exp=float(np.exp(-60*lamd)),
  p_gt120_given60_emp=float((dur>120).sum()/(dur>60).sum()),p_gt60_exp_memoryless=float(np.exp(-60*lamd)),median_exp=np.log(2)/lamd)
# 9 voltage z-test vs 230
v=md[md.von>0]; vm=(v.vsum/v.von); meanv=np.average(vm,weights=v.von)
z=(vm.mean()-230)/(vm.std()/np.sqrt(len(vm)))
R['z_voltage']=dict(n_days=len(vm),mean=vm.mean(),sd=vm.std(),z=z,p=2*stats.norm.sf(abs(z)),mu0=230,
  share_low=float(v.vlow.sum()/v.von.sum()),share_high=float(v.vhigh.sum()/v.von.sum()),by_city=v.assign(vm=vm).groupby('city').vm.mean().to_dict(),
  hist=np.histogram(vm,bins=np.arange(180,281,5))[0].tolist())
# binomial: day with >=10% readings over-voltage
p_hi=float(((v.vhigh/v.von)>0.1).mean()); n=30
R['binom_overvolt']=dict(p=p_hi,n=n,pmf=[stats.binom.pmf(x,n,p_hi) for x in range(n+1)],mean=n*p_hi,sd=np.sqrt(n*p_hi*(1-p_hi)))
# 10 z-score anomalies
full['z']=full.groupby('meter').kwh.transform(lambda x:(x-x.mean())/x.std())
R['zscore']=dict(share_gt2=float((full.z.abs()>2).mean()),share_gt3=float((full.z.abs()>3).mean()),normal_gt2=2*stats.norm.sf(2),normal_gt3=2*stats.norm.sf(3),
  zhist=np.histogram(full.z.clip(-5,5),bins=np.arange(-5,5.01,0.5))[0].tolist())
lk=np.log(k); R['lognormal']=dict(skew_log=stats.skew(lk),mean_log=lk.mean(),sd_log=lk.std())
# 11 lockdown: Apr 25 - May 31 2020 vs same window 2019 (May only since data starts May 1)
a=full[(full.date>='2019-05-01')&(full.date<='2019-05-31')].groupby('meter').kwh.mean(); bq=full[(full.date>='2020-05-01')&(full.date<='2020-05-31')].groupby('meter').kwh.mean()
pp=pd.concat([a,bq],axis=1,keys=['y19','y20']).dropna(); d_=pp.y20-pp.y19; t,pt=stats.ttest_1samp(d_,0)
tw=wd[wd.date.dt.month==5].groupby(wd.date.dt.year).tmean.mean().to_dict()
R['t_lockdown']=dict(n=len(d_),may19=pp.y19.mean(),may20=pp.y20.mean(),mean_diff=d_.mean(),sd=d_.std(),t=t,p=pt,ci=stats.t.interval(.95,len(d_)-1,d_.mean(),stats.sem(d_)),temp=tw)
# 12 time-of-day shares + chi-square independence season x peak band (energy-weighted shares on sample)
full['eve_share']=full.eve/full.kwh; full['solar_share']=full.solar/full.kwh; full['night_share']=full.night/full.kwh
R['shares']=full.groupby('season')[['eve_share','solar_share','night_share']].mean().to_dict()
# probability: P(evening share > 30%)
R['p_eve_gt30']=float((full.eve_share>0.3).mean())
# 13 solar surplus probability for 1 kWp rooftop (PR 0.78): P(daily PV > daily load)
full['pv1']=full.ghi_kwh_m2*0.78; full['pv2']=full.ghi_kwh_m2*0.78*2
R['solar_surplus']={s:dict(p_pv1_gt_load=float((x.pv1>x.kwh).mean()),p_pv2_gt_load=float((x.pv2>x.kwh).mean()),p_pv1_gt_midday=float((x.pv1>x.solar).mean()),mean_ghi=x.ghi_kwh_m2.mean(),mean_load=x.kwh.mean()) for s,x in full.groupby('season')}
pb=float((full.pv1>full.solar).mean()); R['binom_surplus_society']=dict(p=pb,n=20,pmf=[stats.binom.pmf(x,20,pb) for x in range(21)],p_ge10=float(stats.binom.sf(9,20,pb)))
# hour of day profile per meter -> peak hour distribution
pr['h']=pr.h.astype(int); ph=pr.loc[pr.groupby('meter').kwh.idxmax()].h.value_counts().reindex(range(24),fill_value=0)
R['peak_hour_dist']=ph.tolist(); chi,pc=stats.chisquare(ph.values); R['peak_hour_uniform']=dict(chi2=chi,p=pc,dof=23,n=int(ph.sum()))
json.dump(R,open(OUT+'meter_results.json','w'),default=lambda o: o.tolist() if hasattr(o,'tolist') else (float(o) if isinstance(o,(np.floating,np.integer,np.bool_)) else str(o)),indent=0)
for kk in R:
  if kk not in('scatter_temp','ts_daily','binom_overvolt','binom_surplus_society'): print(kk, json.dumps(R[kk],default=lambda o: o.tolist() if hasattr(o,'tolist') else float(o))[:400])
