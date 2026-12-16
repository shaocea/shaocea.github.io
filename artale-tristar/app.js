const $=id=>document.getElementById(id)
const paths={
 history:'M3 12a9 9 0 1 0 2-6L3 8M3 3v5h5M12 7v5l4 2',
 book:'M12 6Q6 2 2 5v15q5-3 10 0 5-3 10 0V5q-5-3-10 1v14',
 save:'M7 19a5 5 0 0 1-1-9 7 7 0 0 1 13 0 5 5 0 0 1-1 9M9 14l2 2 5-5',
 settings:'M3 6h4m4 0h10M3 12h11m4 0h3M3 18h4m4 0h10M7 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0M14 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0M7 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
 bag:'M4 8h16l1 13H3L4 8ZM8 10V6a4 4 0 1 1 8 0v4',
 reset:'M3 10a9 9 0 1 1 2 8M3 4v6h6',
 layers:'M2 7l10-5 10 5-10 5L2 7Zm0 5 10 5 10-5M2 17l10 5 10-5',
 pen:'M4 16 17 3q1-1 2 0l2 2q1 1 0 2L8 20l-5 1 1-5Zm10-10 4 4',
 check:'M4 12l5 5L20 6',x:'M6 6l12 12M18 6 6 18',undo:'M9 5 3 11l6 6M3 11h11q7 0 7 8',
 trophy:'M6 3h12v6a6 6 0 1 1-12 0ZM6 5H2q0 7 5 7m11-7h4q0 7-5 7M12 15v5M7 21h10'
}
const svg=id=>'<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[id]+'"/></svg>'
document.querySelectorAll('[data-i]').forEach(e=>e.innerHTML=svg(e.dataset.i))
const colors=['red','blue','green'],names=['攻擊','防禦','生命'],gems=['緋紅','湛藍','翠綠']
const label=i=>'<span class="label"><img alt="" src="'+colors[i]+'.svg">'+names[i]+'</span>'
const init={inv:[300,300,300],goal:[0,10,10],price:[110000,70000,5000],lv:[0,0,0],p:0,n:30,wait:0,mode:'balanced',resets:0,log:[]}
const key='tristar_v5',clone=x=>JSON.parse(JSON.stringify(x))
let state=clone(init),back=[],id=0,timer,choice=-5
function migrate(old){
 const {unit=1,...s}=old
 s.price=s.price.map(x=>Math.max(1,Math.round(x*unit*10000)))
 s.log=s.log.map(x=>({...x,text:x.text.replace(/([\d,.]+) 萬/g,(_,num)=>Math.round(Number(num.replaceAll(',',''))*10000).toLocaleString('zh-TW')+' 楓幣')}))
 return s
}
function upgrade(old){
 const {buy,...s}=old
 const previous=[1100000,700000,50000]
 s.price=s.price.map((x,i)=>x===previous[i]?init.price[i]:x)
 s.mode='balanced'
 return s
}
function currentRecord(record){
 const {cost,...s}=record
 s.mode=s.mode==='stock'?'stock':'balanced'
 s.log=(s.log||[]).map(row=>({...row,text:row.text.split(' · 購入')[0]}))
 return s
}
try{
 const saved=JSON.parse(localStorage.getItem(key))||JSON.parse(localStorage.getItem('tristar_v4'))
 const prev=saved||JSON.parse(localStorage.getItem('tristar_v3'))
 const old=prev||JSON.parse(localStorage.getItem('tristar_v2'))
 if(old){
  const convert=x=>currentRecord(saved?x:upgrade(prev?x:migrate(x)))
  state=convert(old.state)
  back=(old.back||[]).map(convert)
  save()
 }
}catch{}
let engine,working=false
function newEngine(){
 engine=new Worker('engine.js?v=7')
 engine.onerror=()=>{$('error').textContent='計算引擎無法啟動，請重新載入。';pending()}
 engine.onmessage=onResult
}
const num=n=>n>1e14?n.toExponential(2):Math.round(n).toLocaleString('zh-TW')
const money=n=>num(n)+' 楓幣'
const pct=x=>x<=0?'0%':x<.0001?'<0.01%':x>.99995?'>99.99%':(x*100).toFixed(2)+'%'
const total=a=>a.reduce((x,y)=>x+y,0)
const presets=[...$('presets').children],modes=[...$('modes').children]
for(let i=0;i<3;i++){
 $('fields').insertAdjacentHTML('beforeend',label(i)+'<div class="step"><button aria-label="降低'+names[i]+'目標">−</button><input id="goal'+i+'" aria-label="'+names[i]+'目標" type="number" min="0" max="10" inputmode="numeric"><button aria-label="提高'+names[i]+'目標">+</button></div><input id="inv'+i+'" aria-label="'+gems[i]+'庫存" type="number" min="0" max="9999" inputmode="numeric">')
 $('prices').insertAdjacentHTML('beforeend','<label style="--c:var(--'+colors[i]+')">'+gems[i]+'<input type="number" min="1" step="1" max="10000000000" id="price'+i+'" inputmode="numeric"></label>')
 const el=$('goal'+i)
 el.previousElementSibling.onclick=()=>{el.value=Math.max(0,+el.value-1);editFields()}
 el.nextElementSibling.onclick=()=>{el.value=Math.min(10,+el.value+1);editFields()}
 for(const k of ['goal','inv','price'])$(k+i).oninput=editFields
}
function save(){
 try{localStorage.setItem(key,JSON.stringify({state,back:back.slice(-12)}))}catch{$('saved').textContent='目前僅保留本頁進度'}
}
function update(patch,description){
 back.push(clone(state));if(back.length>35)back.shift()
 Object.assign(state,patch)
 if(description)state.log=[{text:description,lv:state.lv.join(' / '),n:state.n},...state.log].slice(0,80)
 save();render()
}
function editFields(){
 clearTimeout(timer);id++
 const patch={price:state.price}
 for(const k of (state.mode==='stock'?['goal','inv']:['goal','inv','price'])){
  const vals=colors.map((c,i)=>$(k+i).valueAsNumber)
  if(vals.some((v,i)=>!Number.isFinite(v)||!$(k+i).validity.valid)){
   $('error').textContent={goal:'目標需為 0 至 10 的整數。',inv:'庫存需為 0 至 9,999 的整數。',price:'每顆市價請填入 1 至 10,000,000,000 的整數楓幣。'}[k]
   pending();return
  }
  patch[k]=vals
 }
 if(!total(patch.goal)){$('error').textContent='請至少設定一項非零目標。';pending();return}
 $('error').textContent=''
 if(JSON.stringify([state.goal,state.inv,state.price])===JSON.stringify([patch.goal,patch.inv,patch.price])){render();return}
 update(patch)
}
presets.forEach(el=>el.onclick=()=>update({goal:el.textContent.split('/').map(Number)}))
modes.forEach(el=>el.onclick=()=>update({mode:el.dataset.mode}))
$('defaultPrice').onclick=()=>update({price:init.price.slice()})
$('wait').onchange=e=>update({wait:+e.target.value})

function pending(){
 choice=-5;$('yes').disabled=$('no').disabled=true
 $('advice').textContent=$('error').textContent?'請檢查設定':'計算中'
 $('sub').textContent=$('error').textContent||'正在比較強化與重置'
 $('raw').textContent=$('overall').textContent='—';$('estimate').hidden=true
 $('reset').classList.remove('recommended')
}
function render(){
 clearTimeout(timer);id++
 const s=state
 $('error').textContent=''
 for(const k of ['goal','inv','price'])s[k].forEach((v,i)=>{if($(k+i).valueAsNumber!==v)$(k+i).value=v})
 $('wait').value=s.wait
 presets.forEach(b=>{b.classList.toggle('active',s.goal.join(' / ')===b.textContent);b.setAttribute('aria-pressed',b.classList.contains('active'))})
 modes.forEach(b=>{
  const active=s.mode===b.dataset.mode
  b.classList.toggle('active',active)
  b.setAttribute('aria-pressed',active)
 })
 $('market').hidden=s.mode==='stock'
 $('worth').textContent=s.mode==='stock'?'':'庫存總值　'+money(total(s.inv.map((v,i)=>v*s.price[i])))
 $('p').textContent=(s.p+3)*10+'%'
 $('n').innerHTML=s.n+' <small>/ 30</small>'
 $('overallLabel').textContent='庫存達標率'
 $('meters').innerHTML=names.map((name,i)=>'<div class="meter" style="--c:var(--'+colors[i]+')">'+label(i)+'<div class="track">'+Array.from({length:10},(_,k)=>'<span class="'+(k<s.lv[i]?'on':k>=s.goal[i]?'skip':'')+'"></span>').join('')+'</div><div class="score"><b>'+s.lv[i]+'</b> / '+s.goal[i]+'</div></div>').join('')
 $('summary').textContent='重置 '+s.resets+' 次 · '+money(100000*s.resets)
 $('reset').disabled=s.n===30||s.lv.every((n,i)=>n>=s.goal[i])
 $('undo').disabled=!back.length
 pending()
 timer=setTimeout(()=>{
  if(working){engine.terminate();engine=null}
  if(!engine)newEngine()
  working=true
  // The stock-only calculation does not even receive the price vector.
  const {price,...stockState}=s
  engine.postMessage({id,s:s.mode==='stock'?stockState:s})
 },260)
}
function onResult(e){
 working=false
 const t=e.data,s=state
 if(t.id!==id)return
 if(t.error){$('error').textContent='無法計算，請確認數值後重試。';pending();return}
 choice=t.a
 const a=t.a,need=total(s.goal.map((x,i)=>Math.max(0,x-s.lv[i]))),w=s.n-need
 $('yes').disabled=$('no').disabled=a<0
 $('hero').hidden=a<0;$('emblem').hidden=a>=0
 $('raw').textContent=need?pct(t.raw):'100%'
 $('overall').textContent=!need?'100%':t.sim?(t.z?'≈'+pct(t.z):'未命中'):pct(t.z)
 $('overallLabel').textContent=t.sim?'庫存達標率（估）':'庫存達標率'
 let extra=''
 if(a>=0){
  $('hero').src=colors[a]+'.svg'
  $('hero').parentNode.style.setProperty('--c','var(--'+colors[a]+')')
  $('advice').textContent='強化'+names[a]
  $('sub').textContent=(s.inv[a]?'使用':'需先補充')+gems[a]+'強化石 × 1　·　還可失敗 '+w+' 次'
 }else{
  $('emblem').innerHTML=svg(a===-2?'trophy':a===-1?'reset':'bag')
  $('advice').textContent=a===-2?'已達成目標':a===-1?'建議全部重置':'等待補給'
  const missing=s.goal.map((v,i)=>Math.max(0,v-(w<0?0:s.lv[i])-s.inv[i]))
  $('sub').textContent=a===-2?(s.n?'保留成果，剩餘 '+s.n+' 次可自由分配':'本輪已完成，請保留成果'):a===-1?(w<0?'剩餘次數不足以達標':'依目前策略，重開一輪更有利'):(w<0?'新局':'本輪')+'至少還需 '+missing.map((x,i)=>x?gems[i]+' '+x+' 顆':'').filter(Boolean).join('、')
  $('reset').classList.toggle('recommended',a===-1)
 }
 if(t.sim)extra=s.mode==='stock'?'以 6,000 次模擬估算，依各色庫存與目標分配，不計市價。未命中仍有可能達成。':'以 6,000 次模擬估算，依各色餘量、單價和成功率選石。未命中仍有可能達成。'
 if(s.mode==='stock'&&a>=0){
  const tied=[2,1,0].filter(i=>s.lv[i]<s.goal[i]&&s.inv[i]===s.inv[a])
  if(tied.length>1){
   const reason=tied.map(i=>gems[i]).join('、')+'各有 '+num(s.inv[a])+' 顆，先用'+gems[a]+'。'
   extra=reason+(extra?' '+extra:'')
  }
 }
 if(t.missing){
  const items=t.missing.map((v,i)=>v?gems[i]+' '+num(v)+' 顆':'').filter(Boolean).join('、')
  extra=(w<0?'新局':'本輪')+'至少還需 '+items+'。配點建議以能補足石頭為前提，庫存達標率只計現有數量。'
  if(a>=0&&!s.inv[a])extra+=' 若已取得並使用這顆石頭，可直接記錄結果。'
 }
 if(t.raw>0&&t.raw<.0001)extra+=' 本輪達標率極低，請留意消耗。'
 $('estimate').hidden=!extra;$('estimate').innerHTML=extra
}
function record(hit){
 if(choice<0)return
 const i=choice,s=state,inv=s.inv.slice(),lv=s.lv.slice()
 if(inv[i]>0)inv[i]--
 else if(s.mode==='stock')return
 if(hit)lv[i]++
 update({inv,lv,n:s.n-1,p:s.p===4?0:s.p+Number(!hit)},gems[i]+(hit?'成功':'失敗'))
}
$('yes').onclick=()=>record(true);$('no').onclick=()=>record(false)
$('undo').onclick=()=>{if(back.length){state=back.pop();save();render()}}
function plain(x){const z=document.createElement('span');z.textContent=x;return z.innerHTML}
function modal(title,html){
 $('title').textContent=title;$('content').innerHTML=html
 $('modal').showModal()
}
$('close').onclick=()=>$('modal').close()
$('reset').onclick=()=>{
 if($('reset').disabled)return
 update({lv:[0,0,0],n:30,p:0,resets:state.resets+1},'重置 · 100,000 楓幣')
}
$('histBtn').onclick=()=>{
 modal('操作紀錄','<p>重置 '+state.resets+' 次，共 '+money(state.resets*100000)+'</p>'+(state.log.length?state.log.map(x=>'<div class="log"><span>'+plain(x.text)+'</span><span>'+plain(x.lv)+'　餘 '+plain(x.n)+'</span></div>').join(''):'<p>尚無強化紀錄。</p>')+'<button id="fresh" class="confirm">開始新紀錄</button>')
 $('fresh').onclick=()=>{$('modal').close();update({lv:[0,0,0],p:0,n:30,log:[],resets:0})}
}
$('editBtn').onclick=()=>{
 modal('校正進度','<p>依遊戲畫面填入目前階段，不會扣除庫存。</p><form id="edit">'+[...names,'剩餘次數'].map((n,i)=>'<label>'+n+'<input id="lv'+i+'" type="number" required min="0" max="'+(i===3?30:10)+'" value="'+(i===3?state.n:state.lv[i])+'"></label>').join('')+'<label>目前成功率<select id="cur">'+[30,40,50,60,70].map((n,i)=>'<option value="'+i+'">'+n+'%</option>').join('')+'</select></label><div class="err" id="msg"></div><button class="confirm">套用進度</button></form>')
 $('cur').value=state.p
 $('edit').onsubmit=e=>{
  e.preventDefault()
  const lv=names.map((_,i)=>+$('lv'+i).value),n=+$('lv3').value,p=+$('cur').value
  const losses=30-n-total(lv)
  let ok=false
  for(let h=0;h<=total(lv);h++)if(losses-p-4*h>=0&&(losses-p-4*h)%5===0)ok=true
  if(!ok){$('msg').textContent='階段、剩餘次數與成功率不相符，請核對。';return}
  $('modal').close();update({lv,n,p},'校正進度')
 }

}
$('helpBtn').onclick=()=>modal('使用說明','<p><b>設定目標</b>　紅、藍、綠依序代表攻擊、防禦、生命。各欄可設 0 至 10 級，全部達到或超過目標即停止。改目標不清除進度。</p><p><b>記錄結果</b>　在遊戲中使用建議的石頭，回來按成功或失敗。誤按可復原。若實際點了其他顏色，請手動調整庫存和進度。操作只記在這台裝置，不會連動遊戲。</p><p><b>不看市價</b>　只用現有庫存。尚未達標的顏色數量相同時，先用翠綠，再用湛藍，最後用緋紅。缺石時會提示等待補給。</p><p><b>參考市價</b>　先按現有庫存計算。雙色達標率接近時，30% 至 50% 優先用便宜的石頭，60% 至 70% 優先用較貴的石頭。若現有數量已不足以達標，會列出最低缺額，並假設可以持續補石，按市價和重置費建議下一步。工具不會購買石頭，也不記錄購石金額。</p><p><b>庫存達標率</b>　只計手上的石頭，不含後續補給。兩種模式都跳過目標為 0 的顏色。三色或雙色庫存組合超過 16 萬時，以 6,000 次模擬估算。</p><p><b>全部重置</b>　點擊後立即將三項階段歸零，恢復 30 次挑戰和 30% 成功率。用過的石頭不退回，每次計入 100,000 楓幣重置費。誤按可點「復原」還原工具紀錄。</p><p><b>本輪達標率</b>　假設石頭足夠且不中途重置。成功保留原機率，失敗提高 10 個百分點，70% 時不論成敗都回到 30%。已無法達標時可立即重置。</p><p>每顆預設市價為緋紅 110,000、湛藍 70,000、翠綠 5,000 楓幣，可自行輸入最新價格。</p>')
render()
