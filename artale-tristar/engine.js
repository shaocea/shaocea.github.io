// Prefer the less costly stone at 30–50% and reserve the higher-priced one
// for 60–70%, only where the two continuation probabilities are close.
// Store actual probabilities, never the price-adjusted comparison scores.
function preference(u,v){
 const gap=(v-u)/Math.max(u,v)
 return [1,1,1,-1,-1].map(sign=>1-0.0001*gap*sign)
}
// Indices are red, blue, green. At equal counts spend the later eligible
// color first. Apply the same rule inside future rounds and the current one.
function table(nb,ng,wait,A,C,factors,stockOnly){
 const width=ng+1, starts=new Float64Array((nb+1)*width)
 const states=[],ix=new Int32Array(19000)
 const ind=(b,g,w,p)=>((b*11+g)*11+w)*5+p
 for(let b=0;b<=A;b++)for(let g=0;g<=C;g++)for(let w=0;w<=30-A-C;w++)for(let p=0;p<5;p++){
  let d=30-A-C-w-p;if(d<0||[1,2,3,6,7,11].includes(d))continue
  if(!b&&!g)continue
  const s=p===4?0:p,h=p===4?0:p+1
  ix[ind(b,g,w,p)]=states.length+2
  const bs=b?ix[ind(b-1,g,w,s)]:-1,gs=g?ix[ind(b,g-1,w,s)]:-1
  states.push([bs,gs,w?ix[ind(b,g,w-1,h)]:1,b,g,(p+3)/10,b+g+w<=30-wait,factors[p]])
 }
 const size=states.length+2
 const L=states.map((x,i)=>i+2).filter(i=>states[i-2][6])
 const subset=Int32Array.from(L),arr=Array.from({length:6},(_,i)=>Float64Array.from(states,x=>x[i]))
 const [sb,sg,fail,mb,mg,ps]=arr, factor=Float64Array.from(states,x=>x[7])
 let row=new Float64Array(size*width),temp=new Float64Array(size)
 for(let i=0;i<=nb;i++){
  for(let j=0;j<=ng;j++){
   const here=j*size,prev=here-size
   const small=i<10||j<10, tied=stockOnly&&i===j
   const off=i*width+j
   for(let k=0;k<size-2;k++){
    const a=sb[k],d=sg[k],f=fail[k],p=ps[k],q=1-p
    if(small&&(i<mb[k]||j<mg[k])){temp[k+2]=0;continue}
    const blue=a<0?0:p*row[here+a]+q*row[here+f]
    const green=d<0?0:p*row[prev+d]+q*row[prev+f]
    temp[k+2]=tied&&d>=0?green:(blue>=green*factor[k]?blue:green)
   }
   const z=temp[size-1]
   temp[0]=1
   temp[1]=starts[off]=z
   if(z>0)for(let k=0;k<subset.length;k++){
    const m=subset[k]
    if(temp[m]<z)temp[m]=z
   }
   row.set(temp,here)
  }
 }
 return (i,j)=>starts[i*width+j]
}
function advise(start,wait,I,J,b0,g0,w0,p0,factors,stockOnly){
 const memo=new Map()
 function f(i,j,b,g,w,p){
  if(!b&&!g)return 1
  if(i<b||j<g)return 0
  if(w<0)return start(i,j)
  const key=(((((I-i)*31+J-j)*11+b)*11+g)*11+w)*5+p
  if(memo.has(key))return memo.get(key)
  const s=p===4?0:p,h=p===4?0:p+1,t=(p+3)/10
  const blue=b?t*f(i-1,j,b-1,g,w,s)+(1-t)*f(i-1,j,b,g,w-1,h):-1
  const green=g?t*f(i,j-1,b,g-1,w,s)+(1-t)*f(i,j-1,b,g,w-1,h):-1
  const reset=b+g+w<=30-wait&&b+g+w<30?start(i,j):-1
  const preferSecond=stockOnly&&i===j&&g>0
  const pickA=!preferSecond&&(blue===green&&factors[p]===1?i-b>=j-g:blue>=green*factors[p])
  const selected=pickA?blue:green
  const z=Math.max(selected,reset)
  if(i===I&&j===J)return {blue,green,reset,z,a:reset>selected?'X':pickA?'B':'G'}
  memo.set(key,z)
  return z
 }
 return f(I,J,b0,g0,w0,p0)
}
const sum=a=>a.reduce((x,y)=>x+y,0), zero=()=>[0,0,0]
const rates=[.3,.4,.5,.6,.7]
const success=p=>p===4?0:p, fail=p=>(p+1)%5
const chances=[]
function chance(n,k,p){
 if(k<=0)return 1
 if(k>n)return 0
 const key=(n*31+k)*5+p
 return chances[key]??=rates[p]*chance(n-1,k-1,success(p))+(1-rates[p])*chance(n-1,k,fail(p))
}
// Renewal DP: maximize avoided restart cost minus stone value.
// The terminal value is the expected full cost of a new campaign plus a reset.
function market(goal,price,need,n,p,wait){
 let V=(30*Math.max(...price)+100000)/chance(30,sum(goal),0),walk,base
 const mix=(a,b,t)=>t*a+(1-t)*b
 for(let j=0;j<40;j++){
  const memo=new Map(),stop={v:0,q:0,c:zero(),a:-1},done={v:V,q:1,c:zero(),a:-2}
  walk=function f(rem,x,h){
   const k=sum(x)
   if(!k)return done
   if(k>rem)return stop
   const id=(((rem*11+x[0])*11+x[1])*11+x[2])*5+h
   if(memo.has(id))return memo.get(id)
   let best=rem<=30-wait?0:-Infinity,a=-1,y
   const miss=f(rem-1,x,fail(h)),t=rates[h]
   for(let i=0;i<3;i++)if(x[i]){
    const nx=x.slice();nx[i]--
    const yes=f(rem-1,nx,success(h))
    const value=mix(yes.v,miss.v,t)-price[i]
    if(value>best){best=value;y=yes;a=i}
   }
   const ans=a<0?stop:{v:best,q:mix(y.q,miss.q,t),a,c:y.c.map((z,i)=>mix(z,miss.c[i],t)+(a===i?1:0))}
   memo.set(id,ans)
   return ans
  }
  base=walk(30,goal,0)
  const next=(100000+sum(base.c.map((x,i)=>x*price[i])))/base.q
  if(Math.abs(V-next)<1e-10*next)break
  V=next
 }
 const cur=walk(n,need,p)
 const avg=cur.c.map((x,i)=>x+(1-cur.q)*base.c[i]/base.q)
 return {a:cur.a,avg,resets:(1-cur.q)/base.q}
}
// Three targets or exceptionally large inventories: pooled attempts guide stopping.
// Weight the relative surplus by market value and the current success tier.
function pooled(s,need){
 const K=sum(s.goal),W=30-K,N=sum(s.inv.map((x,i)=>s.goal[i]?x:0)),stride=31*31*5
 const idx=(n,k,p)=>(n*31+k)*5+p
 const roots=new Float64Array(N+1),rules=new Uint8Array((Math.min(N,3000)+1)*stride)
 let row=new Float64Array(stride),prev=row.slice()
 for(let m=1;m<=Math.min(N,3000);m++){
  for(let k=1;k<=K;k++)for(let n=k;n<=k+W;n++)for(let p=0;p<5;p++){
   const win=k===1?1:prev[idx(n-1,k-1,success(p))]
   const lose=n===k?roots[m-1]:prev[idx(n-1,k,fail(p))]
   row[idx(n,k,p)]=rates[p]*win+(1-rates[p])*lose
  }
  const fresh=roots[m]=row[idx(30,K,0)]
  for(let k=1;k<=K;k++)for(let n=k;n<=k+W&&n<30&&n<=30-s.wait;n++)for(let p=0;p<5;p++){
   const i=idx(n,k,p)
   if(row[i]<fresh){row[i]=fresh;rules[m*stride+i]=1}
  }
  const temp=prev;prev=row;row=temp
 }
 const weights=s.mode==='stock'?[1,1,1]:s.price.map(value=>Math.sqrt(value))
 function pick(inv,x,n,p,m){
  const k=sum(x)
  if(k===0)return -2
  if(n<k)return -1
  if(inv[0]<x[0]||inv[1]<x[1]||inv[2]<x[2])return -3
  if(n<30&&n<=30-s.wait&&n<=k+W&&rules[Math.min(m,3000)*stride+idx(n,k,p)]&&inv.every((z,i)=>z>=s.goal[i]))return -1
  let best=-1,a=-1
  for(let i=0;i<3;i++)if(x[i]){
   let score=(inv[i]-x[i]+1)/s.goal[i]*(p<3?1/weights[i]:weights[i])
   if(score>best){best=score;a=i}
  }
  // A third color still competes by its usual reserve score. Break equal
  // inventory counts within the winning group, excluding completed targets.
  if(s.mode==='stock'){
   for(let i=2;i>a;i--)if(x[i]&&inv[i]===inv[a])return i
  }
  return a
 }
 let seed=3571,win=0
 const trials=6000
 for(let j=0;j<trials;j++){
  let inv=s.inv.slice(),x=need.slice(),n=s.n,p=s.p,m=N
  while(true){
   const a=pick(inv,x,n,p,m)
   if(a===-2){win++;break}
   if(a===-3)break
   if(a===-1){x=s.goal.slice();p=0;n=30;continue}
   inv[a]--;n--;m--
   seed=(Math.imul(1664525,seed)+1013904223)>>>0
   if(seed/4294967296<rates[p]){x[a]--;p=success(p)}else p=fail(p)
  }
 }
 return {a:pick(s.inv,need,s.n,s.p,N),z:win/trials,sim:true}
}
let cache
function run(s){
 const need=s.goal.map((x,i)=>Math.max(0,x-s.lv[i]))
 const k=sum(need),raw=chance(s.n,k,s.p),w=s.n-k
 if(!k)return {a:-2,z:1,raw}
 // If the current attempt is impossible, compute shortages for a fresh round.
 const missing=need.map((x,i)=>Math.max(0,(w<0?s.goal[i]:x)-s.inv[i]))
 if(missing.some(Boolean)){
  if(s.mode==='stock')return {a:-3,z:0,raw}
  // Only the optional replenishment advice assumes more stones can be obtained.
  const plan=market(s.goal,s.price,need,s.n,s.p,s.wait)
  return {a:plan.a,z:0,raw,missing}
 }
 const colors=[0,1,2].filter(i=>s.goal[i])
 if(colors.length===3||colors.length===2&&(s.inv[colors[0]]+1)*(s.inv[colors[1]]+1)>160000)return {...pooled(s,need),raw}
 let [a,b]=colors;if(b===undefined)b=[0,1,2].find(i=>i!==a)
 const I=s.inv[a],J=colors.length===1?0:s.inv[b],A=s.goal[a],C=s.goal[b]
 const stockOnly=s.mode==='stock'
 const factors=stockOnly?[1,1,1,1,1]:preference(s.price[a],s.price[b])
 const key=[A,C,s.wait,stockOnly,...factors].join()
 if(!cache||cache.key!==key||cache.I<I||cache.J<J)cache={I,J,key,start:table(I,J,s.wait,A,C,factors,stockOnly)}
 if(w<0)return {a:-1,z:cache.start(I,J),raw}
 const t=advise(cache.start,s.wait,I,J,need[a],need[b],w,s.p,factors,stockOnly)
 return {a:t.a==='X'?-1:t.a==='B'?a:b,z:t.z,raw}
}
if(typeof module!=='undefined')module.exports={run,chance}
else self.onmessage=e=>{const {id,s}=e.data;try{self.postMessage({id,...run(s)})}catch(err){self.postMessage({id,error:String(err)})}}
