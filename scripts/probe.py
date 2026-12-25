import csv,requests,sys
sys.path.insert(0,"scripts")
import fundamentals as F, yfinance as yf
UA={"User-Agent":"Mozilla/5.0 (stock-daily)"}
def show(n,f):
    try: print("PROBE",n,str(f())[:3000])
    except Exception as e: print("PROBE",n,"ERR",repr(e)[:300])
j=requests.get("https://www.twse.com.tw/rwd/zh/afterTrading/MI_INDEX",params={"date":"20261224","type":"ALLBUT0999","response":"json"},headers=UA,timeout=60).json()
show("tables",lambda:[(t.get("title"),t.get("fields"),t["data"][:6]) for t in j["tables"] if "漲跌證券數" in str(t.get("title"))])
def co():
    r=requests.get("https://openapi.twse.com.tw/v1/opendata/t187ap03_L",headers=UA,timeout=60).json(); print("PROBE keys",len(r),list(r[0].items())[:22])
    k=[x for x in r[0] if "已發行" in x][0]; t=[t for t in j["tables"] if "收盤價" in (t.get("fields") or [])][0]; f=t["fields"]; px={x[0]:x[f.index("收盤價")].replace(",","") for x in t["data"]}
    z=sorted(((float(px[x["公司代號"]])*float(x[k]),x["公司代號"],x["公司簡稱"],x["產業別"]) for x in r if px.get(x["公司代號"],"--")!="--"),reverse=True)
    return [(b,c,d,round(a/1e8)) for a,b,c,d in z[:60]]
show("co",co)
s=[r[0] for r in csv.reader(open("scripts/sp500.csv"))]; q=F.quotes(s)
z=sorted(q.values(),key=lambda x:-(x.get("marketCap") or 0))
print("PROBE n",len(q),{k:z[0].get(k) for k in("symbol","marketCap","regularMarketTime","regularMarketChangePercent","sharesOutstanding")})
print("PROBE us",[(x["symbol"],round((x.get("marketCap") or 0)/1e9)) for x in z[:75]])
print("PROBE updown",sum(x.get("regularMarketChangePercent",0)>0 for x in z),sum(x.get("regularMarketChangePercent",0)<0 for x in z))
