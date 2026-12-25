const BANK = DATA.questions;
const CHAPS = DATA.chapters;
const LET = ['a','b','c','d','e','f'];

const S = {
  mode:'practice', shuffleQ:false, shuffleO:false,
  wrong:new Map(), done:new Set(), tally:{}, history:[],
  run:null, timerId:null
};

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shuffle = a => { a=a.slice(); for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; };
const sameSet = (a,b) => a.length===b.length && a.every(x=>b.includes(x));
const chapOf = qid => BANK[qid].chapter;
const chapNum = ci => ci+1;
const chapShort = ci => CHAPS[ci].split(':')[0];
const chapName = ci => CHAPS[ci].split(':')[1]?.trim() || CHAPS[ci];
const isMulti = q => q.answer.length>1;
const correctOf = (qid,picks) => sameSet(picks||[], BANK[qid].answer);
const letters = arr => arr.map(x=>LET[x].toUpperCase()).join(', ');
const fmt = s => String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
const idsOfChap = ci => BANK.map((q,i)=>i).filter(i=>BANK[i].chapter===ci);
const allIds = () => BANK.map((q,i)=>i);

const SAVE_KEY='tthcm-progress-v1';
function saveProgress(){
  try{ localStorage.setItem(SAVE_KEY, JSON.stringify({wrong:[...S.wrong], done:[...S.done], tally:S.tally, history:S.history})); }catch(e){}
}
function loadProgress(){
  try{
    const d=JSON.parse(localStorage.getItem(SAVE_KEY));
    if(!d) return;
    S.wrong=new Map(d.wrong); S.done=new Set(d.done); S.tally=d.tally||{}; S.history=d.history||[];
  }catch(e){}
}
function updateWrongBadge(){ $('#wrongCount').textContent = S.wrong.size; queueMicrotask(saveProgress); }

function recordAnswer(qid, picks){
  S.done.add(qid);
  const ok=correctOf(qid,picks);
  const t=S.tally[qid]||(S.tally[qid]={seen:0,right:0});
  t.seen++; if(ok) t.right++;
  if(ok) S.wrong.delete(qid); else S.wrong.set(qid, picks.slice());
  updateWrongBadge();
}

/* ---------- Trang chủ ---------- */
function renderHome(){
  stopTimer(); S.run=null;
  const attempts=S.history.length;
  const totalDone=S.done.size;
  const byChap = CHAPS.map((name,ci)=>{
    const ids=idsOfChap(ci);
    const wrong=ids.filter(i=>S.wrong.has(i)).length;
    const done=ids.filter(i=>S.done.has(i)).length;
    return {ci,ids,wrong,done};
  });
  $('#app').innerHTML = `
    <section class="card hero-card">
      <h2>Chào bạn, hãy chọn cách ôn tập</h2>
      <p class="muted">Có ${BANK.length} câu trắc nghiệm chia theo ${CHAPS.length} chương. Làm bài luyện tập để biết đáp án ngay, hoặc thi thử để kiểm tra năng lực trước kỳ thi.</p>
      <div class="stats3">
        <div class="stat"><b>${BANK.length}</b><span>Tổng câu hỏi</span></div>
        <div class="stat"><b>${totalDone}</b><span>Đã làm</span></div>
        <div class="stat"><b>${S.wrong.size}</b><span>Câu cần ôn lại</span></div>
        <div class="stat"><b>${attempts}</b><span>Lượt làm bài</span></div>
      </div>
      <div class="toggles">
        <div class="seg">
          <button class="btn ${S.mode==='practice'?'on':''}" data-mode="practice">Luyện tập · đáp án ngay</button>
          <button class="btn ${S.mode==='exam'?'on':''}" data-mode="exam">Thi thử · nộp cuối bài</button>
        </div>
      </div>
      <div class="toggles">
        <label class="check"><input type="checkbox" id="optQ" ${S.shuffleQ?'checked':''}> Xáo trộn thứ tự câu</label>
        <label class="check"><input type="checkbox" id="optO" ${S.shuffleO?'checked':''}> Xáo trộn đáp án (không nên bật với đáp án kiểu "Cả a, b")</label>
      </div>
    </section>

    <section class="mock">
      <div>
        <h2>Thi thử 50 câu · 60 phút</h2>
        <p class="muted" style="margin:6px 0 0">Đề mô phỏng kỳ thi: câu hỏi phân bố theo tỉ lệ các chương, có đồng hồ đếm ngược và tự nộp khi hết giờ.</p>
      </div>
      <button class="btn gold" id="btnMock">Bắt đầu thi thử</button>
    </section>

    <div class="sectionTitle">Các chương</div>
    <div class="chapters">
      ${byChap.map(c=>{
        const pc = c.ids.length ? Math.round(c.done/c.ids.length*100) : 0;
        return `<div class="chap">
          <div class="head"><div class="num">${chapNum(c.ci)}</div><div class="t">${esc(chapName(c.ci))}</div></div>
          <div class="bar"><div style="width:${pc}%"></div></div>
          <div class="chips">
            <span class="chip">${c.ids.length} câu</span>
            <span class="chip ok">đã làm ${c.done}</span>
            <span class="chip bad">sai ${c.wrong}</span>
          </div>
          <div><button class="btn primary sm" data-chap="${c.ci}" ${c.ids.length?'':'disabled'}>Ôn chương này</button></div>
        </div>`;}).join('')}
    </div>

    <div class="sectionTitle">Đề tổng hợp</div>
    <div class="toolbar">
      <button class="btn" id="btnAll">Toàn bộ ${BANK.length} câu</button>
      <button class="btn" id="btnRand">Ngẫu nhiên 40 câu</button>
      <button class="btn" id="btnWrongRun" ${S.wrong.size?'':'disabled'}>Ôn ${S.wrong.size} câu sai</button>
    </div>`;

  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{S.mode=b.dataset.mode;renderHome();});
  $('#optQ').onchange=e=>S.shuffleQ=e.target.checked;
  $('#optO').onchange=e=>S.shuffleO=e.target.checked;
  document.querySelectorAll('[data-chap]').forEach(b=>b.onclick=()=>startRun(idsOfChap(+b.dataset.chap), CHAPS[+b.dataset.chap].replace(/^Chương \d+: /,'Chương '+(+b.dataset.chap+1)+': ')));
  $('#btnMock').onclick=()=>startMock();
  $('#btnAll').onclick=()=>startRun(allIds(),'Toàn bộ câu hỏi');
  $('#btnRand').onclick=()=>startRun(shuffle(allIds()).slice(0,40),'Ngẫu nhiên 40 câu');
  $('#btnWrongRun').onclick=()=>startWrongRun();
  updateWrongBadge();
}

/* ---------- Khởi tạo lượt làm ---------- */
function startRun(ids, title, forceNoShuffle, opts){
  if(!ids.length) return;
  const order = S.shuffleQ ? shuffle(ids) : ids.slice();
  const perm={};
  order.forEach(qid=>{
    const n=BANK[qid].opts.length;
    perm[qid] = (S.shuffleO && !forceNoShuffle) ? shuffle([...Array(n).keys()]) : [...Array(n).keys()];
  });
  const mock=!!(opts&&opts.mock);
  S.run={ids:order,pos:0,perm,picks:{},checked:{},title,finished:false,
         mode: mock?'exam':S.mode, mock, deadline: mock?Date.now()+3600000:null, start:Date.now()};
  if(mock) startTimer();
  renderQuiz();
}
function startWrongRun(){ const ids=[...S.wrong.keys()]; if(ids.length) startRun(ids,'Ôn lại câu sai'); }

function startMock(){
  const N=50, total=BANK.length;
  const pools=CHAPS.map((_,ci)=>shuffle(idsOfChap(ci)));
  const raw=pools.map(p=>N*p.length/total);
  const cnt=raw.map(Math.floor);
  let rem=N-cnt.reduce((a,b)=>a+b,0);
  raw.map((v,i)=>[v-Math.floor(v),i]).sort((a,b)=>b[0]-a[0]).slice(0,rem).forEach(([_,i])=>cnt[i]++);
  let ids=[];
  pools.forEach((p,i)=>{ ids.push(...p.slice(0,Math.min(cnt[i],p.length))); });
  startRun(shuffle(ids),'Thi thử 50 câu · 60 phút',false,{mock:true});
}

/* ---------- Đồng hồ ---------- */
function startTimer(){ stopTimer(); S.timerId=setInterval(tick,1000); tick(); }
function stopTimer(){ if(S.timerId){ clearInterval(S.timerId); S.timerId=null; } }
function tick(){
  const r=S.run;
  if(!r||r.finished||!r.deadline){ stopTimer(); return; }
  const left=Math.max(0,Math.round((r.deadline-Date.now())/1000));
  const el=$('#timer');
  if(el){ el.textContent='⏱ '+fmt(left); el.classList.toggle('low', left<=300); }
  if(left<=0) finishRun(true);
}

/* ---------- Làm bài ---------- */
function pick(oi){
  const r=S.run, qid=r.ids[r.pos], q=BANK[qid];
  if(r.mode==='practice' && r.checked[qid]) return;
  let p=(r.picks[qid]||[]).slice();
  if(isMulti(q)){
    p = p.includes(oi)? p.filter(x=>x!==oi) : [...p,oi];
    r.picks[qid]=p;
  } else {
    r.picks[qid]=[oi];
    if(r.mode==='practice'){ r.checked[qid]=true; recordAnswer(qid,[oi]); }
  }
  renderQuiz();
}
function confirmMulti(){
  const r=S.run, qid=r.ids[r.pos];
  r.checked[qid]=true; recordAnswer(qid, r.picks[qid]||[]); renderQuiz();
}
function statusOf(r,qid){
  const p=r.picks[qid]||[];
  if(!p.length) return 'none';
  if(r.mode==='practice') return correctOf(qid,p)?'ok':'bad';
  return 'ans';
}

function renderQuiz(){
  const r=S.run;
  if(r.finished) return renderResult();
  const qid=r.ids[r.pos], q=BANK[qid];
  const picks=r.picks[qid]||[];
  const practice=r.mode==='practice';
  const checked=!!r.checked[qid];
  const multi=isMulti(q);
  const answered=r.ids.filter(i=>(r.picks[i]||[]).length).length;
  const pct=Math.round(r.pos/r.ids.length*100);

  const optsHtml = r.perm[qid].map(oi=>{
    let cls='opt';
    if(picks.includes(oi)) cls+=' sel';
    if(practice&&checked){
      if(q.answer.includes(oi)) cls+=' ok';
      else if(picks.includes(oi)) cls+=' bad';
    }
    const dis = practice&&checked ? 'disabled' : '';
    return `<button class="${cls}" data-oi="${oi}" ${dis}><span class="lt">${LET[oi].toUpperCase()}</span><span>${esc(q.opts[oi])}</span></button>`;
  }).join('');

  let feedback='';
  if(practice&&checked){
    const ok=correctOf(qid,picks);
    feedback=`<div class="feedback ${ok?'ok':'bad'}">${ok?'✔ Chính xác!':'✘ Chưa đúng.'} Đáp án: <b>${letters(q.answer)}</b></div>`;
  }
  const confirmBtn = (practice&&multi&&!checked)
    ? `<div style="margin-top:14px"><button class="btn primary" id="btnConfirm" ${picks.length?'':'disabled'}>Xác nhận đáp án</button></div>` : '';
  const multiHint = multi ? `<p class="hint">Câu này có nhiều đáp án đúng, chọn tất cả rồi bấm Xác nhận.</p>` : '';

  const dots = r.ids.map((id,i)=>{
    const st=statusOf(r,id);
    const cls = practice ? (st==='ok'?'ok':st==='bad'?'bad':'') : (st==='ans'?'ans':'');
    return `<button class="dot ${cls}${i===r.pos?' cur':''}" data-jump="${i}">${i+1}</button>`;
  }).join('');

  const isLast=r.pos===r.ids.length-1;
  const nav = practice
    ? `<button class="btn" id="btnPrev" ${r.pos===0?'disabled':''}>← Câu trước</button>
       <button class="btn ${isLast?'primary':''}" id="btnNext">${isLast?'Xem kết quả':'Câu tiếp →'}</button>`
    : `<button class="btn" id="btnPrev" ${r.pos===0?'disabled':''}>← Câu trước</button>
       <button class="btn" id="btnNext" ${isLast?'disabled':''}>Câu sau →</button>
       <button class="btn primary" id="btnSubmit">Nộp bài</button>`;

  $('#app').innerHTML = `
    <div class="qbar">
      <div class="muted"><b>${esc(r.title)}</b></div>
      <div class="row" style="gap:8px">
        ${r.deadline?'<span class="timer" id="timer">⏱ --:--</span>':''}
        <button class="btn sm ghost" id="btnExit">Thoát</button>
      </div>
    </div>
    <div class="bar"><div style="width:${pct}%"></div></div>
    <div class="row muted" style="margin:8px 0 14px"><span>Câu ${r.pos+1} / ${r.ids.length}</span><span>Đã trả lời ${answered}/${r.ids.length}</span></div>

    <div class="qcard">
      <div class="qmeta"><span class="chip red">${esc(chapShort(q.chapter))}</span><span class="chip">${esc(chapName(q.chapter))}</span></div>
      <p class="qtext">${esc(q.q)}</p>
      ${multiHint}
      <div class="opts">${optsHtml}</div>
      ${confirmBtn}
      ${feedback}
    </div>

    <div class="row" style="margin-top:16px">${nav}</div>
    <div class="card">
      <div class="muted">Điều hướng nhanh · ${practice?'xanh: đúng · đỏ: sai':'vàng: đã chọn đáp án'}</div>
      <div class="dots">${dots}</div>
    </div>`;

  document.querySelectorAll('.opt').forEach(b=>b.onclick=()=>pick(+b.dataset.oi));
  if($('#btnConfirm')) $('#btnConfirm').onclick=confirmMulti;
  $('#btnPrev').onclick=()=>{ if(r.pos>0){ r.pos--; renderQuiz(); } };
  if($('#btnNext')) $('#btnNext').onclick=()=>{
    if(practice && isLast){ return finishRun(false); }
    if(!isLast){ r.pos++; renderQuiz(); }
  };
  if($('#btnSubmit')) $('#btnSubmit').onclick=()=>finishRun(false);
  document.querySelectorAll('[data-jump]').forEach(b=>b.onclick=()=>{ r.pos=+b.dataset.jump; renderQuiz(); });
  $('#btnExit').onclick=()=>{ stopTimer(); S.run=null; renderHome(); };
  tick();
}

function finishRun(auto){
  const r=S.run;
  if(!r||r.finished) return;
  stopTimer();
  r.ids.forEach(qid=>{
    const p=r.picks[qid]||[];
    if(r.mode==='exam' && p.length){ recordAnswer(qid,p); return; }
    if(r.mode==='practice' && r.checked[qid]) return;
    S.done.add(qid);
    const t=S.tally[qid]||(S.tally[qid]={seen:0,right:0});
    t.seen++;
    S.wrong.set(qid,p.slice());
  });
  updateWrongBadge();
  r.finished=true; r.timeUp=!!auto;
  r.used=Math.round((Date.now()-r.start)/1000);
  S.history.unshift({title:r.title, mock:r.mock, total:r.ids.length,
    correct:r.ids.filter(q=>correctOf(q,r.picks[q])).length,
    used:r.used, timeUp:!!auto, date:new Date().toLocaleString('vi-VN')});
  renderResult();
}

function renderResult(){
  const r=S.run;
  const total=r.ids.length;
  const correct=r.ids.filter(qid=>correctOf(qid,r.picks[qid])).length;
  const unanswered=r.ids.filter(qid=>!(r.picks[qid]||[]).length).length;
  const pct=Math.round(correct/total*100);
  const C=2*Math.PI*60;
  const ring=`<svg class="ring" viewBox="0 0 150 150"><circle cx="75" cy="75" r="60" fill="none" stroke="var(--line)" stroke-width="12"/>
    <circle cx="75" cy="75" r="60" fill="none" stroke="url(#g)" stroke-width="12" stroke-linecap="round"
      stroke-dasharray="${C*pct/100} ${C}" transform="rotate(-90 75 75)"/>
    <defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#d4a017"/><stop offset="1" stop-color="#b3121e"/></linearGradient></defs>
    <text x="75" y="84" text-anchor="middle" font-size="26" font-family="Georgia,serif" fill="var(--text)">${pct}%</text></svg>`;
  const chapRows = CHAPS.map((name,ci)=>{
    const ids=r.ids.filter(i=>BANK[i].chapter===ci); if(!ids.length) return '';
    const c=ids.filter(i=>correctOf(i,r.picks[i])).length; const pc=Math.round(c/ids.length*100);
    return `<tr><td>${esc(chapShort(ci))}. ${esc(chapName(ci))}</td><td>${c}/${ids.length}</td><td><div class="hbar"><div style="width:${pc}%;background:${pc>=70?'var(--ok)':'var(--bad)'}"></div></div></td></tr>`;
  }).join('');
  const rows = r.ids.map((qid,i)=>{
    const q=BANK[qid], p=r.picks[qid]||[], ok=correctOf(qid,p);
    if(ok) return '';
    return `<div class="item">
      <div><span class="chip ${p.length?'bad':''}">${p.length?'Sai':'Chưa làm'}</span> <b>Câu ${i+1}.</b> ${esc(q.q)}</div>
      <div class="ans-line"><span class="yours">Bạn chọn: ${p.length?letters(p):'—'}</span><span class="right">Đáp án đúng: <b>${letters(q.answer)}</b></span></div>
    </div>`;
  }).join('') || '<div class="empty"><div class="ico">★</div>Tuyệt vời, bạn làm đúng tất cả!</div>';

  $('#app').innerHTML = `
    <section class="card hero-card score">
      <div class="muted">${esc(r.title)}</div>
      ${ring}
      <div class="big">${correct} / ${total} câu đúng</div>
      <div class="muted">${unanswered?`Chưa trả lời ${unanswered} câu · `:''}${r.mock?`Thời gian làm: ${fmt(r.used)}${r.timeUp?' (hết giờ, bài được nộp tự động)':''}`:''}</div>
    </section>
    <div class="toolbar">
      <button class="btn primary" id="btnRetry">Làm lại</button>
      <button class="btn" id="btnWrongAfter" ${S.wrong.size?'':'disabled'}>Ôn ${S.wrong.size} câu sai</button>
      <button class="btn" id="btnHome2">Trang chủ</button>
    </div>
    <div class="card"><h3>Thống kê theo chương</h3>
      <table class="st"><tr><th>Chương</th><th>Đúng</th><th>Tỷ lệ</th></tr>${chapRows}</table></div>
    <div class="card"><h3>Các câu sai</h3>${rows}</div>`;
  $('#btnRetry').onclick=()=>startRun(r.ids, r.title, false);
  $('#btnWrongAfter').onclick=()=>startWrongRun();
  $('#btnHome2').onclick=()=>renderHome();
}

/* ---------- Kiểm tra lỗi sai ---------- */
function renderWrong(){
  stopTimer(); S.run=null;
  const ids=[...S.wrong.keys()];
  const items = ids.map(qid=>{
    const q=BANK[qid], p=S.wrong.get(qid)||[];
    return `<div class="item">
      <div class="row" style="align-items:flex-start">
        <div style="flex:1;min-width:220px">
          <div class="qmeta"><span class="chip red">${esc(chapShort(q.chapter))}</span></div>
          <div style="margin-top:8px">${esc(q.q)}</div>
          <div class="ans-line"><span class="yours">Bạn chọn: ${p.length?letters(p):'chưa làm'}</span><span class="right">Đáp án đúng: <b>${letters(q.answer)}</b></span></div>
        </div>
        <button class="btn sm" data-forget="${qid}">Đã hiểu</button>
      </div>
    </div>`;
  }).join('');
  $('#app').innerHTML = `
    <section class="card hero-card">
      <h2>Kiểm tra lỗi sai</h2>
      <p class="muted">Danh sách các câu bạn đã làm sai hoặc bỏ qua. Khi trả lời đúng một câu sau này, câu đó sẽ tự động được gỡ khỏi danh sách.</p>
      <div class="toolbar">
        <button class="btn primary" id="btnRunWrong" ${ids.length?'':'disabled'}>Làm lại các câu sai</button>
        <button class="btn" id="btnExport" ${ids.length?'':'disabled'}>Xuất danh sách (.json)</button>
        <button class="btn" id="btnImport">Nhập danh sách (.json)</button>
        <button class="btn" id="btnClear" ${ids.length?'':'disabled'}>Xóa tất cả</button>
      </div>
    </section>
    ${ids.length ? `<div class="card">${items}</div>` : `<div class="card empty"><div class="ico">★</div>Chưa có câu sai nào. Hãy làm bài, hệ thống sẽ tự ghi lại các câu bạn làm sai.</div>`}`;
  $('#btnRunWrong').onclick=()=>startWrongRun();
  $('#btnExport').onclick=exportWrong;
  $('#btnImport').onclick=()=>$('#importFile').click();
  $('#btnClear').onclick=()=>{ S.wrong.clear(); updateWrongBadge(); renderWrong(); };
  document.querySelectorAll('[data-forget]').forEach(b=>b.onclick=()=>{ S.wrong.delete(+b.dataset.forget); updateWrongBadge(); renderWrong(); });
}
function exportWrong(){
  const data={type:'hcm-wrong-answers',version:1,items:[...S.wrong.keys()].map(qid=>({key:BANK[qid].q.slice(0,120),picks:S.wrong.get(qid)||[]}))};
  const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob); a.download='cau-sai-tu-tuong-hcm.json'; a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
$('#importFile').onchange=e=>{
  const f=e.target.files[0]; if(!f) return;
  const reader=new FileReader();
  reader.onload=()=>{
    try{
      const d=JSON.parse(reader.result);
      if(d.type!=='hcm-wrong-answers') throw new Error('sai định dạng');
      let n=0;
      d.items.forEach(it=>{
        const norm=t=>t.toLowerCase().replace(/tthcm|tư tưởng hồ chí minh|hồ chí minh/g,'hcm');
        const qid=BANK.findIndex(q=>norm(q.q).startsWith(norm(it.key).slice(0,50)));
        if(qid>=0){ S.wrong.set(qid,it.picks||[]); n++; }
      });
      alert(`Đã nạp ${n} câu sai.`);
      updateWrongBadge(); renderWrong();
    }catch(err){ alert('Không đọc được file: '+err.message); }
    e.target.value='';
  };
  reader.readAsText(f);
};

/* ---------- Thống kê ---------- */
function renderStats(){
  stopTimer(); S.run=null;
  const hist=S.history, attempts=hist.length;
  const avg=attempts?Math.round(hist.reduce((a,h)=>a+h.correct/h.total,0)/attempts*100):0;
  const mocks=hist.filter(h=>h.mock).length;
  const chapRows=CHAPS.map((name,ci)=>{
    const ids=idsOfChap(ci);
    let seen=0,right=0;
    ids.forEach(i=>{const t=S.tally[i]; if(t){seen+=t.seen; right+=t.right;}});
    const pc=seen?Math.round(right/seen*100):null;
    return `<tr><td>${esc(chapShort(ci))}. ${esc(chapName(ci))}</td><td>${seen}</td><td>${seen?right+'/'+seen:'—'}</td><td>${pc===null?'<span class="muted">chưa làm</span>':`<div class="hbar"><div style="width:${pc}%;background:${pc>=70?'var(--ok)':'var(--bad)'}"></div></div> ${pc}%`}</td></tr>`;
  }).join('');
  const missed=BANK.map((q,i)=>({i,t:S.tally[i]})).filter(x=>x.t&&x.t.seen-x.t.right>0)
    .sort((a,b)=>(b.t.seen-b.t.right)-(a.t.seen-a.t.right)).slice(0,15);
  const missRows=missed.map(x=>`<div class="item"><span class="chip bad">sai ${x.t.seen-x.t.right}/${x.t.seen}</span> <span class="chip">${esc(chapShort(BANK[x.i].chapter))}</span><div style="margin-top:6px">${esc(BANK[x.i].q)}</div></div>`).join('');
  const histRows=hist.map(h=>`<div class="item"><b>${esc(h.title)}</b> · ${h.correct}/${h.total} (${Math.round(h.correct/h.total*100)}%) · ${fmt(h.used)}${h.timeUp?' · hết giờ':''} <span class="muted">· ${esc(h.date)}</span></div>`).join('');
  $('#app').innerHTML=`
    <section class="card hero-card"><h2>Thống kê học tập</h2>
      <div class="stats3">
        <div class="stat"><b>${attempts}</b><span>Lượt làm bài</span></div>
        <div class="stat"><b>${mocks}</b><span>Lượt thi thử</span></div>
        <div class="stat"><b>${attempts?avg+'%':'—'}</b><span>Điểm trung bình</span></div>
        <div class="stat"><b>${S.wrong.size}</b><span>Câu đang sai</span></div>
      </div></section>
    <div class="card"><h3>Tỷ lệ đúng theo chương (tích lũy)</h3>
      <table class="st"><tr><th>Chương</th><th>Đã trả lời</th><th>Đúng</th><th>Tỷ lệ</th></tr>${chapRows}</table></div>
    <div class="card"><h3>Câu hay sai nhất</h3>${missRows||'<div class="muted">Chưa có dữ liệu.</div>'}</div>
    <div class="card"><h3>Lịch sử làm bài</h3>${histRows||'<div class="muted">Chưa có lượt làm nào.</div>'}</div>`;
}

$('#btnHome').onclick=renderHome;
$('#brand').onclick=renderHome;
$('#btnWrong').onclick=renderWrong;
$('#btnStats').onclick=renderStats;
loadProgress();
$('#wrongCount').textContent=S.wrong.size;
renderHome();
