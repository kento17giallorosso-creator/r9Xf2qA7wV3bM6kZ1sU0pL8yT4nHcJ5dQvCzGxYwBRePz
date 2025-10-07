/* =========================================================
   LOTO7 – 3-tab app with compact paired input grids (Tab 2)
   ========================================================= */

/* ---------- Helpers ---------- */
const $ = (id)=>document.getElementById(id);
const byClass = (sel)=>Array.from(document.querySelectorAll(sel));
const mean = a => a.reduce((x,y)=>x+y,0)/(a.length||1);
const roundBy = (x,m)=> m==='floor'?Math.floor(x):m==='ceil'?Math.ceil(x):Math.round(x);
const clamp37 = n => Math.max(1, Math.min(37, n));
const lastOf = (arr)=> arr && arr.length ? arr[arr.length-1] : undefined;
const arraysEqual = (a,b)=> a && b && a.length===b.length && a.every((v,i)=>v===b[i]);

function toast(msg){
  const t=$('toast'); if(!t) return;
  t.textContent=msg; t.classList.add('show'); setTimeout(()=>t.classList.remove('show'),1600);
}

/* ---------- Storage ---------- */
const K_HIST='loto7.history', K_SET='loto7.settings';
function loadHist(){ try{ return JSON.parse(localStorage.getItem(K_HIST)||'[]'); }catch{ return []; } }
function saveHist(){ try{ localStorage.setItem(K_HIST, JSON.stringify(state.history)); }catch{} }
function loadSettings(){ try{ return JSON.parse(localStorage.getItem(K_SET)||'null'); }catch{ return null; } }
function saveSettings(){ try{ localStorage.setItem(K_SET, JSON.stringify(state.settings)); }catch{} }

/* ---------- State ---------- */
const state = {
  settings: loadSettings() || { minValue:1, maxValue:37, bucketSize:7 },
  history: loadHist(),
  tempChoice: [],
  rounding: 'nearest',
  lastAvg: null,
  lastAvgAbs: null
};

/* ---------- Math / domain ---------- */
function parse7(s){
  const t = String(s||'').trim().split(/[\s,]+/).filter(Boolean);
  if(t.length!==7) throw Error('7個必要です');
  const nums = t.map(Number);
  nums.forEach(v=>{ if(!Number.isInteger(v)) throw Error('整数のみ'); if(v<1||v>37) throw Error('1〜37'); });
  if(new Set(nums).size!==7) throw Error('重複不可');
  return nums;
}
function compute(choice,result){
  const diff = result.map((r,i)=>r-choice[i]);
  const abs = diff.map(Math.abs);
  const avg = mean(diff), avgAbs = mean(abs);
  state.lastAvg=avg; state.lastAvgAbs=avgAbs;
  return {diff,abs,avg,avgAbs};
}
function dedupeKeep7(arr){
  const used=new Set(), out=Array(7).fill(null);
  for(let i=0;i<7;i++){
    let v=arr[i];
    if(!used.has(v)){ used.add(v); out[i]=v; continue; }
    let d=1, placed=false;
    while(!placed && (v-d>=1 || v+d<=37)){
      if(v-d>=1 && !used.has(v-d)){ v=v-d; placed=true; break; }
      if(v+d<=37 && !used.has(v+d)){ v=v+d; placed=true; break; }
      d++;
    }
    used.add(v); out[i]=v;
  }
  return out;
}
function applyAvg(choice,avg,mode='nearest'){
  const tmp=choice.map(n=>clamp37(roundBy(n+avg,mode)));
  return dedupeKeep7(tmp);
}
function bucketSeq(nums,{minValue,maxValue,bucketSize}){
  const maxB=Math.floor((maxValue-minValue)/bucketSize);
  return nums.map(n=>{
    const idx=Math.floor((n-minValue)/bucketSize);
    return Math.max(0,Math.min(maxB,idx));
  });
}
function top4FromHistory(){
  const freq=new Map(), last=new Map();
  state.history.forEach((s,i)=>{
    const key=JSON.stringify(bucketSeq(s.result,state.settings));
    freq.set(key,(freq.get(key)||0)+1);
    last.set(key,Date.now()+i);
  });
  return [...freq.entries()]
    .sort((a,b)=> b[1]-a[1] || (last.get(b[0]) - last.get(a[0])) )
    .slice(0,4)
    .map(([k,c])=>({seq:JSON.parse(k),count:c}));
}

/* ---------- Tab switching (with re-render) ---------- */
function onTabActivated(tabId){
  switch (tabId) {
    case 'tab-choice': {
      if (state.tempChoice.length === 7 && state.history.length) {
        const latest = state.history[state.history.length - 1];
        const { diff, abs, avg, avgAbs } = compute(state.tempChoice, latest.result);
        renderCalc(diff, abs, avg, avgAbs);
        renderGenerated();
      }
      renderTopAndBadges();
      break;
    }
    case 'tab-input': {
      // ensure at least a few paired rows exist
      if (!document.querySelector('#choiceRows .boxline')) {
        addRowPair(); addRowPair(); addRowPair(); addRowPair(); addRowPair();
      }
      break;
    }
    case 'tab-lists': {
      renderHist();
      break;
    }
  }
}
byClass('.tab').forEach(btn=>{
  btn.addEventListener('click',()=>{
    byClass('.tab').forEach(x=>x.classList.remove('active'));
    byClass('.tabpane').forEach(x=>x.classList.remove('active'));
    btn.classList.add('active');
    const pane = $('#'+btn.dataset.tab);
    if (pane){ pane.classList.add('active'); onTabActivated(btn.dataset.tab); }
  });
});

/* ---------- Picker (Tab 1) ---------- */
const mask=$('pickerMask'), picker=$('picker'), grid=$('pickerGrid');
function openPicker(){ mask?.classList.remove('hidden'); picker?.classList.remove('hidden'); renderPicker(); }
function closePicker(){ mask?.classList.add('hidden'); picker?.classList.add('hidden'); }
function renderPicker(){
  if(!grid) return;
  grid.innerHTML='';
  for(let n=1;n<=37;n++){
    const bt=document.createElement('button');
    bt.textContent=n;
    if(state.tempChoice.includes(n)) bt.classList.add('on');
    bt.addEventListener('click',()=>{
      const i=state.tempChoice.indexOf(n);
      if(i>=0) state.tempChoice.splice(i,1);
      else if(state.tempChoice.length<7) state.tempChoice.push(n);
      bt.classList.toggle('on');
      updatePickerFooter();
    });
    grid.appendChild(bt);
  }
  updatePickerFooter();
}
function updatePickerFooter(){
  if($('pickerSel')) $('pickerSel').textContent = state.tempChoice.join(' ');
  if($('pickerOk')) $('pickerOk').disabled = state.tempChoice.length!==7;
}
$('btnChoicePicker')?.addEventListener('click', ()=>{ state.tempChoice=[]; openPicker(); });
$('pickerClose')?.addEventListener('click', closePicker);
$('pickerClear')?.addEventListener('click', ()=>{ state.tempChoice=[]; renderPicker(); });
$('pickerOk')?.addEventListener('click', ()=>{
  closePicker();
  $('btnSaveChoice') && ($('btnSaveChoice').disabled=false);
  toast('選択: '+state.tempChoice.join(' '));
  const latest = lastOf(state.history);
  if(latest){
    const { diff, abs, avg, avgAbs } = compute(state.tempChoice, latest.result);
    renderCalc(diff, abs, avg, avgAbs);
  } else if ($('calcOut')) {
    $('calcOut').textContent='※ まだ Result データがありません（Data Input から登録してください）';
  }
  renderGenerated();
  renderTopAndBadges();
});
$('btnSaveChoice')?.addEventListener('click', ()=>{
  if(state.tempChoice.length!==7){ toast('Choice 未選択'); return; }
  const latest = lastOf(state.history);
  const result = latest ? latest.result : state.tempChoice; // placeholder if none yet
  state.history.push(buildSession(state.tempChoice, result));
  saveHist(); renderHist(); toast('Choice を保存しました');
});

/* ---------- Tab 1 renderers ---------- */
function renderCalc(diff,abs,avg,avgAbs){
  if(!$('calcOut')) return;
  $('calcOut').textContent =
    `diff      : ${diff.join(' ')}\n`+
    `|diff|    : ${abs.join(' ')}\n`+
    `avg       : ${avg.toFixed(2)}\n`+
    `avgAbs    : ${avgAbs.toFixed(2)}`;
}
function renderGenerated(){
  if(state.tempChoice.length!==7 || state.lastAvg===null) return;
  const pA=applyAvg(state.tempChoice,+state.lastAvgAbs,state.rounding);
  const mA=applyAvg(state.tempChoice,-state.lastAvgAbs,state.rounding);
  const p =applyAvg(state.tempChoice,+state.lastAvg,state.rounding);
  const m =applyAvg(state.tempChoice,-state.lastAvg,state.rounding);
  $('gen_plusAbs') && ($('gen_plusAbs').textContent=pA.join(' '));
  $('gen_minusAbs') && ($('gen_minusAbs').textContent=mA.join(' '));
  $('gen_plus') && ($('gen_plus').textContent=p.join(' '));
  $('gen_minus') && ($('gen_minus').textContent=m.join(' '));
}
function renderTopAndBadges(){
  const top4=top4FromHistory();
  $('top4Out') && ( $('top4Out').innerHTML = top4.length
    ? top4.map((t,i)=>`#${i+1}: ${t.seq.join(' ')}（freq:${t.count}）`).join('\n')
    : 'データ不足'
  );
  const seen = state.history.some(s=> arraysEqual(state.tempChoice,s.result));
  const badgeSeen = $('badgeSeen'); if(badgeSeen){ badgeSeen.innerHTML=''; badgeSeen.appendChild(makeBadge(seen?'Seen Before in Results':'Not Seen', seen?'ok':'warn')); }
  const b2=$('badgeChoice'); if(b2){ b2.innerHTML=''; b2.appendChild(makeBadge('Your Choice : ✔','ok')); if(state.lastAvgAbs!=null) b2.appendChild(makeBadge('Calculated Choice avgAbs : ✔','ok')); }
}
function makeBadge(txt,kind){ const s=document.createElement('span'); s.className='badge '+(kind||''); s.textContent=txt; return s; }

/* ---------- Tab 2 – paired grids ---------- */
function inputsToString(rowEl){
  return Array.from(rowEl.querySelectorAll('input')).map(i=>i.value.trim()).join(' ');
}
/* create one pair of rows: left (choice) and right (result) */
function addRowPair(choiceValues='', resultValues=''){
  const makeLine = (values) => {
    const line = document.createElement('div');
    line.className = 'boxline';
    for (let i=0;i<7;i++){
      const inp = document.createElement('input');
      inp.inputMode = 'numeric';
      inp.placeholder = String(i+1);
      line.appendChild(inp);
    }
    if (values){
      const nums = values.trim().split(/[\s,]+/);
      line.querySelectorAll('input').forEach((n,i)=> n.value = nums[i] || '');
    }
    return line;
  };
  const cLine = makeLine(choiceValues);
  const rLine = makeLine(resultValues);
  $('choiceRows')?.appendChild(cLine);
  $('resultRows')?.appendChild(rLine);
}
$('btnAddRow')?.addEventListener('click', ()=> addRowPair());

$('btnSaveRows')?.addEventListener('click', ()=>{
  const choiceLines  = Array.from(document.querySelectorAll('#choiceRows .boxline'));
  const resultLines  = Array.from(document.querySelectorAll('#resultRows .boxline'));
  const n = Math.max(choiceLines.length, resultLines.length);
  let added = 0;

  for (let i=0; i<n; i++){
    const cLine = choiceLines[i], rLine = resultLines[i];
    if (!cLine) continue;                       // require a left row
    const cStr = inputsToString(cLine);
    const rStr = rLine ? inputsToString(rLine) : '';
    if (!cStr.trim()) continue;

    try{
      const choice = parse7(cStr);
      const result = rStr.trim() ? parse7(rStr) : choice; // default if right blank
      state.history.push(buildSession(choice, result));
      added++;
    }catch(e){ /* skip invalid line */ }
  }

  if (added){ saveHist(); renderHist(); toast(`${added} 行保存しました`); }
  else { toast('保存対象がありません'); }
});

/* CSV import/export (unchanged columns) */
$('btnExportCsv')?.addEventListener('click', ()=>{
  const head=['ts','choice','result','diff','absDiff','avg','avgAbs','resultBucketSeq'];
  const rows=state.history.map(s=>[
    s.ts, s.choice.join(' '), s.result.join(' '),
    s.diff.join(' '), s.absDiff.join(' '),
    s.avg.toFixed(3), s.avgAbs.toFixed(3),
    s.resultBucketSeq.join(' ')
  ].map(v=>`"${String(v).replace(/"/g,'""')}"`).join(','));
  const csv=[head.join(','),...rows].join('\n');
  const blob=new Blob([csv],{type:'text/csv;charset=utf-8;'}); const url=URL.createObjectURL(blob);
  const a=document.createElement('a'); a.href=url; a.download='loto7.csv'; a.click(); URL.revokeObjectURL(url);
});
$('btnImportCsv')?.addEventListener('click', ()=>{
  const f=$('csvFile')?.files?.[0]; if(!f) return toast('CSVファイルを選択');
  const fr=new FileReader();
  fr.onload=e=>{
    const text=e.target.result; const lines=text.split(/\r?\n/).filter(Boolean);
    if(!lines.length) return;
    const head=lines.shift().split(','); let cnt=0;
    lines.forEach(line=>{
      const cols=parseCsv(line); const obj={}; head.forEach((h,j)=>obj[h]=cols[j]||'');
      try{
        const choice=parse7(obj.choice||obj.Choice||'');
        const result=parse7(obj.result||obj.Result||'');
        state.history.push(buildSession(choice,result)); cnt++;
      }catch{}
    });
    if(cnt){ saveHist(); renderHist(); toast(`${cnt} 行インポート`); }
  };
  fr.readAsText(f,'utf-8');
});
function parseCsv(line){
  const out=[]; let cur=''; let q=false;
  for(let i=0;i<line.length;i++){
    const c=line[i];
    if(q){ if(c==='"'&&line[i+1]==='"'){cur+='"';i++;} else if(c==='"'){q=false;} else cur+=c; }
    else { if(c===','){out.push(cur);cur='';} else if(c==='"'){q=true;} else cur+=c; }
  }
  out.push(cur); return out;
}

/* ---------- Tab 3 – history list ---------- */
function uuid(){ return Math.random().toString(36).slice(2)+Date.now().toString(36); }
function buildSession(choice,result){
  const {diff,abs,avg,avgAbs}=compute(choice,result);
  return {
    id: uuid(), ts: new Date().toISOString(),
    choice:[...choice], result:[...result],
    diff, absDiff:abs, avg, avgAbs,
    resultBucketSeq: bucketSeq(result, state.settings),
    seen: state.history.some(s=> arraysEqual(choice, s.result))
  };
}
function recomputeRow(s){
  const {diff,abs,avg,avgAbs}=compute(s.choice,s.result);
  s.diff=diff; s.absDiff=abs; s.avg=avg; s.avgAbs=avgAbs;
  s.resultBucketSeq=bucketSeq(s.result,state.settings);
  s.seen=state.history.some(x=> arraysEqual(s.choice,x.result));
}
function renderHist(){
  const tb=$('histBody'); if(!tb) return; tb.innerHTML='';
  state.history.forEach(row=>{
    const tr=document.createElement('tr');
    tr.innerHTML=`
      <td>${new Date(row.ts).toLocaleString()}</td>
      <td class="mono">${row.choice.join(' ')}</td>
      <td class="mono">${row.result.join(' ')}</td>
      <td>${row.avg.toFixed(2)}</td>
      <td>${row.avgAbs.toFixed(2)}</td>
      <td class="mono">${row.resultBucketSeq.join(' ')}</td>
      <td>${row.seen?'Yes':'No'}</td>
      <td>
        <button class="pill" data-act="edit" data-id="${row.id}">編集</button>
        <button class="pill" data-act="recalc" data-id="${row.id}">再計算</button>
        <button class="pill danger" data-act="del" data-id="${row.id}">削除</button>
      </td>`;
    tb.appendChild(tr);
  });
}
document.addEventListener('click',(e)=>{
  const t=e.target;
  if(t.classList?.contains('copy')){
    const text = $(t.dataset.target)?.textContent?.trim()||'';
    navigator.clipboard?.writeText(text); toast('コピーしました');
  }
  const act=t.dataset?.act; if(!act) return;
  const s=state.history.find(x=>x.id===t.dataset.id);
  if(act==='del' && s){ if(confirm('削除しますか？')){ state.history=state.history.filter(x=>x.id!==s.id); saveHist(); renderHist(); toast('削除しました'); } }
  if(act==='recalc' && s){ recomputeRow(s); saveHist(); renderHist(); toast('再計算しました'); }
  if(act==='edit' && s){
    const c=prompt('Choice（7個 空白区切り）', s.choice.join(' ')); if(c===null) return;
    const r=prompt('Result（7個 空白区切り）', s.result.join(' ')); if(r===null) return;
    try{ s.choice=parse7(c); s.result=parse7(r); recomputeRow(s); saveHist(); renderHist(); toast('更新しました'); }catch(err){ toast(err.message); }
  }
});

/* ---------- Boot ---------- */
function init(){
  // activate first tab and draw default content
  onTabActivated('tab-choice');
  renderHist();
  toast('✅ App ready');
}
init();

/* ====== Tabs (with re-render on activation) ====== */
function onTabActivated(tabId){
  switch (tabId) {
    case 'tab-choice':
      // Re-draw calculations & badges if a choice was picked before
      if (state.tempChoice.length === 7 && state.history.length) {
        const latest = state.history[state.history.length - 1];
        const { diff, abs, avg, avgAbs } = compute(state.tempChoice, latest.result);
        renderCalc(diff, abs, avg, avgAbs);
        renderGenerated();
      }
      renderTopAndBadges();
      break;

    case 'tab-input':
      // Make sure the manual rows area exists (no-op if already there)
      if (!document.querySelector('#choiceRows .boxline')) {
        addChoiceRow(); addChoiceRow(); addChoiceRow();
      }
      break;

    case 'tab-lists':
      // Always refresh the table view when entering this tab
      renderHist();
      break;
  }
}

document.querySelectorAll('.tab').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(x => x.classList.remove('active'));
    document.querySelectorAll('.tabpane').forEach(x => x.classList.remove('active'));
    btn.classList.add('active');
    const pane = document.getElementById(btn.dataset.tab);
    if (pane) {
      pane.classList.add('active');
      onTabActivated(btn.dataset.tab);
    }
  });
});

// also call once on boot so the first tab paints
onTabActivated('tab-choice');
