import re,glob
N='node_modules/'
def ic(n,s=24,w='regular'):
    f=N+f'@phosphor-icons/core/assets/{w}/{n}{"" if w=="regular" else "-"+w}.svg'
    return open(f).read().replace('<svg ',f'<svg width="{s}" height="{s}" ',1)
def face(fam,pkg,ws):
    o=''
    for w in ws:
        for sub,r in (('hebrew','U+0307-0308,U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F'),('latin','U+0000-00FF,U+2000-206F')):
            o+=f"@font-face{{font-family:'{fam}';font-weight:{w};src:url({N}@fontsource/{pkg}/files/{pkg}-{sub}-{w}-normal.woff2);unicode-range:{r}}}"
    return o
fred=''.join(f"@font-face{{font-family:Fredoka;font-weight:300 700;src:url({N}@fontsource-variable/fredoka/files/fredoka-{s}-wght-normal.woff2);unicode-range:{r}}}" for s,r in (('hebrew','U+0590-05FF,U+20AA,U+200C-2010,U+FB1D-FB4F'),('latin','U+0000-00FF,U+2000-206F')))
base='''*{box-sizing:border-box;margin:0}body{display:flex;gap:28px;padding:28px;background:#d9dcdf;direction:rtl;width:864px}
.p{width:390px;height:844px;border-radius:46px;overflow:hidden;position:relative;display:flex;flex-direction:column}
.st{height:50px;padding:17px 32px 0;display:flex;justify-content:space-between;font-size:15px;font-weight:600;direction:ltr;flex:none}
.g{flex:1}svg{fill:currentColor;display:block;flex:none}'''
st='<div class="st"><span>9:41</span><span></span></div>'
# --- A
A=face('Plex','ibm-plex-sans-hebrew',[400,500,600,700])+base+'''
.p{font-family:Plex;background:#fff;color:#14231d;font-size:17px}
.top{display:flex;align-items:center;padding:6px 20px 0;color:#0b6b4f}
h1{font-size:32px;font-weight:700;letter-spacing:-.4px;padding:10px 20px 14px}
h2{font-size:15px;font-weight:600;color:#51635b;padding:20px 20px 4px}
.r{display:flex;align-items:center;padding-right:20px;min-height:72px}
.d{width:52px;font-size:30px;font-weight:500;letter-spacing:-1px;color:#0b6b4f;font-variant-numeric:tabular-nums;line-height:1}
.late .d{color:#a63a12}.late small{color:#a63a12}
.b{flex:1;border-bottom:1px solid #dfe6e2;align-self:stretch;display:flex;flex-direction:column;justify-content:center;gap:2px}
.b b{font-weight:500}small{font-size:14.5px;color:#51635b}.last .b{border:0}
.tab{display:flex;border-top:1px solid #dfe6e2;padding:9px 0 30px;color:#51635b;font-size:12px;font-weight:500}
.tab div{flex:1;display:flex;flex-direction:column;align-items:center;gap:3px}.on{color:#0b6b4f}
.nav{display:flex;align-items:center;gap:2px;padding:6px 14px;color:#0b6b4f}
.hero{background:#e6f0eb;margin:12px 0 0;padding:20px}
.hero p{font-size:15px;color:#36564a}.hero strong{display:block;font-size:44px;font-weight:600;letter-spacing:-1.5px;line-height:1.15;color:#0b4a37}
.kv{display:flex;justify-content:space-between;padding:15px 0;margin:0 20px;border-bottom:1px solid #dfe6e2}.kv span:last-child{color:#51635b}
.h{display:flex;gap:12px;padding:9px 20px;align-items:center}.h svg{color:#0b6b4f}.h small{margin-right:auto}
.cta{margin:0 20px 36px;background:#0b6b4f;color:#fff;border-radius:14px;height:54px;display:grid;place-items:center;font-weight:600}
'''
def ra(d,t,s,c=''):return f'<div class="r {c}"><div class="d">{d}</div><div class="b"><b>{t}</b><small>{s}</small></div></div>'
a=f'''<div class="p">{st}<div class="top"><div class="g"></div>{ic('plus',26)}</div><h1>טיפול בבית</h1>
<h2 style="padding-top:4px">באיחור</h2>{ra(24,'לבדוק את הגז','יום חמישי, כבר יומיים','late last')}
<h2>השבוע</h2>{ra(28,'להחליף מסנן במזגן','סלון, כל 3 חודשים')}{ra(30,'טכנאי למכונת הכביסה','בין 10:00 ל־12:00','last')}
<h2>ינואר</h2>{ra(4,'לדשן את העציצים','מרפסת, כל חודש')}{ra(14,'לחדש ביטוח דירה','הפוליסה נגמרת ב־15 בינואר','last')}
<div class="g"></div><div class="tab"><div class="on">{ic('house',25,'fill')}הבית</div><div>{ic('bell',25)}תזכורות</div><div>{ic('gear',25)}הגדרות</div></div></div>
<div class="p">{st}<div class="nav">{ic('caret-right',22)}טיפול בבית</div><h1 style="padding-bottom:4px">להחליף מסנן במזגן</h1>
<div class="hero"><p>יום שני, 28 בדצמבר</p><strong>בעוד יומיים</strong></div>
<div style="height:8px"></div><div class="kv"><span>איפה</span><span>סלון</span></div><div class="kv"><span>חוזר</span><span>כל 3 חודשים</span></div><div class="kv" style="border:0"><span>תזכורת</span><span>יום לפני, ב־18:00</span></div>
<h2>פעמים קודמות</h2><div class="h">{ic('check',20,'bold')}הוחלף<small>28 בספטמבר</small></div><div class="h">{ic('check',20,'bold')}הוחלף<small>30 ביוני</small></div><div class="h">{ic('check',20,'bold')}הוחלף<small>27 במרץ</small></div>
<div class="g"></div><div class="cta">סימון שהוחלף</div></div>'''
# --- B
B=face('Kar','karantina',[400,700])+face('Asi','assistant',[400,600,700])+base+'''
.p{font-family:Asi;background:#f6b9cf;color:#4d0b22;font-size:17px}
h1{font-family:Kar;font-weight:700;font-size:112px;line-height:.78;padding:18px 22px 22px}
.sheet{background:#fff;flex:1;display:flex;flex-direction:column;padding:6px 22px 0}
.r{display:flex;align-items:baseline;gap:12px;padding:13px 0 11px;border-bottom:2px solid #4d0b22}
.r b{font-family:Kar;font-weight:700;font-size:40px;line-height:.9;flex:1}.r span{font-weight:600;font-size:16px}
.r.x{border:0}.now{background:#4d0b22;color:#f6b9cf;margin:-6px -22px 0;padding:18px 22px 15px}
.bar{display:flex;align-items:center;gap:22px;padding:14px 22px 34px;background:#fff;font-weight:700}
.bar .n{margin-right:auto;background:#4d0b22;color:#fff;padding:13px 22px;font-size:17px}.on{border-bottom:3px solid}
.nav{padding:8px 18px;display:flex;align-items:center;gap:4px;font-weight:700}
.big{font-family:Kar;font-weight:700;font-size:250px;line-height:.7;padding:26px 22px 20px;display:flex;align-items:flex-end;gap:14px}
.big i{font-style:normal;font-size:60px;line-height:.85}
.kv{display:flex;justify-content:space-between;padding:14px 0;font-weight:600}.kv span:first-child{font-weight:400}
.cta{background:#4d0b22;color:#f6b9cf;font-family:Kar;font-weight:700;font-size:42px;height:96px;display:flex;align-items:center;justify-content:space-between;padding:0 22px 16px}
'''
def rb(t,s,c=''):return f'<div class="r {c}"><b>{t}</b><span>{s}</span></div>'
b=f'''<div class="p">{st}<h1>שלושה<br>דברים<br>השבוע</h1><div class="sheet"><div class="now">{rb('לבדוק את הגז','באיחור','x').replace('padding','padding')}</div>
{rb('להחליף מסנן במזגן','יום שני')}{rb('טכנאי למכונת כביסה','יום רביעי')}{rb('לדשן את העציצים','4 בינואר')}{rb('לחדש ביטוח דירה','14 בינואר','x')}</div>
<div class="bar"><span class="on">הבית</span><span>הגדרות</span><span class="n">משימה חדשה</span></div></div>
<div class="p">{st}<div class="nav">{ic('caret-right',22,'bold')}חזרה</div><h1 style="font-size:78px;padding-bottom:0">להחליף<br>מסנן במזגן</h1>
<div class="big">2<i>ימים<br>נשארו</i></div><div class="sheet" style="padding-top:12px"><div class="kv"><span>מתי</span><span>יום שני, 28 בדצמבר</span></div><div class="kv"><span>איפה</span><span>סלון</span></div><div class="kv"><span>חוזר</span><span>כל 3 חודשים</span></div><div class="kv"><span>הוחלף לאחרונה</span><span>28 בספטמבר</span></div></div>
<div class="cta">הוחלף{ic('check',40,'bold')}</div></div>'''
# --- C
C=fred+base+'''
.p{font-family:Fredoka;background:#cfe5f2;color:#0d3547;font-size:17px;font-weight:400}
h1{font-size:30px;font-weight:600;padding:8px 22px 0}.sub{padding:2px 22px 16px;font-size:17px}
.next{margin:0 14px;background:#ffc53d;border-radius:34px;padding:22px;height:252px;position:relative;overflow:hidden}
.next b{font-size:33px;font-weight:600;line-height:1.08;display:block;width:200px}.next p{margin-top:8px}
.next .i{position:absolute;left:-34px;bottom:-40px;color:#0d3547}
.do{position:absolute;right:22px;bottom:22px;background:#0d3547;color:#fff;border-radius:99px;padding:13px 22px;font-weight:500}
.r{display:flex;align-items:center;gap:14px;padding:11px 22px}.r .o{width:54px;height:54px;border-radius:50%;display:grid;place-items:center;background:#fff}
.r b{font-weight:500;font-size:18px;display:block}.r span{font-size:15.5px;color:#2d5568}
.late .o{background:#d8432b;color:#fff}.late span{color:#a32a15;font-weight:500}
.tab{margin:0 auto 30px;background:#0d3547;color:#cfe5f2;border-radius:99px;display:flex;align-items:center;gap:30px;padding:9px 26px}
.tab .a{background:#ffc53d;color:#0d3547;width:50px;height:50px;border-radius:50%;display:grid;place-items:center}
.nav{padding:4px 16px;display:flex}
.pic{height:270px;position:relative}.pic svg{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%)}
.body{background:#fff;border-radius:38px 38px 0 0;flex:1;padding:26px 24px 36px;display:flex;flex-direction:column}
.kv{display:flex;gap:14px;align-items:center;padding:10px 0}.kv svg{color:#22708f}
.cta{background:#0d3547;color:#fff;border-radius:99px;height:58px;display:grid;place-items:center;font-size:19px;font-weight:500}
'''
def rc(i,t,s,c=''):return f'<div class="r {c}"><div class="o">{ic(i,29,"fill" if c else "duotone")}</div><div><b>{t}</b><span>{s}</span></div></div>'
c=f'''<div class="p">{st}<h1>הבית כמעט מסודר</h1><div class="sub">דבר אחד מחכה כבר יומיים</div>
<div class="next"><b>להחליף מסנן במזגן</b><p>יום שני, בסלון</p><div class="i">{ic('fan',210,'fill')}</div><div class="do">כבר החלפתי</div></div><div style="height:12px"></div>
{rc('fire','לבדוק את הגז','באיחור של יומיים','late')}{rc('washing-machine','טכנאי למכונת הכביסה','יום רביעי ב־10:00')}{rc('plant','לדשן את העציצים','4 בינואר')}{rc('shield-check','לחדש ביטוח דירה','14 בינואר')}
<div class="g"></div><div class="tab">{ic('house',28,'fill')}<div class="a">{ic('plus',26,'bold')}</div>{ic('gear',28)}</div></div>
<div class="p" style="background:#ffc53d">{st}<div class="nav">{ic('caret-right',28,'bold')}</div><div class="pic">{ic('fan',250,'fill')}</div>
<div class="body"><h1 style="padding:0;line-height:1.1">להחליף מסנן במזגן</h1><div style="margin:4px 0 14px">נשארו יומיים</div>
<div class="kv">{ic('calendar-blank',26,'duotone')}יום שני, 28 בדצמבר</div><div class="kv">{ic('armchair',26,'duotone')}סלון</div><div class="kv">{ic('repeat',26,'duotone')}כל 3 חודשים</div><div class="kv">{ic('clock-counter-clockwise',26,'duotone')}הוחלף לאחרונה ב־28 בספטמבר</div>
<div class="g"></div><div class="cta">כבר החלפתי</div></div></div>'''
for n,s,h in (('a',A,a),('b',B,b),('c',C,c)):
    open(n+'.html','w').write(f'<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><style>{s}</style><body>{h}</body></html>')
