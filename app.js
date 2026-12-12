/* DELF A2 Study Room — 365-day static course app. */
(() => {
  'use strict';
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const STORE = 'delfA2ProgressV2';
  const app = $('#app');
  const audio = $('#lessonAudio');
  const toastBox = $('#toast');
  let course = null;
  let view = 'home';
  let selectedDay = 1;
  let currentClip = null;
  let currentClipEnd = 0;
  let currentTimer = null;
  let timerInterval = null;
  let mediaRecorder = null;
  let mediaStream = null;
  let recordingChunks = [];
  let recordingUrl = null;
  let reviewCard = null;
  let reviewRevealed = false;
  let toastTimeout;

  const blankProgress = () => ({
    completedDays: [], quizScores: {}, drafts: {}, reviewCards: {}, studyDates: [],
    currentDay: 1, audioRate: 1, lastView: 'home'
  });
  let progress = loadProgress();
  function loadProgress(){
    try { return {...blankProgress(), ...JSON.parse(localStorage.getItem(STORE) || '{}')}; }
    catch { return blankProgress(); }
  }
  function saveProgress(){
    try { localStorage.setItem(STORE, JSON.stringify(progress)); }
    catch { showToast('瀏覽器儲存空間不足，請先匯出學習紀錄。'); }
  }
  function escapeHtml(value=''){
    return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }
  function todayKey(date=new Date()){
    const d = new Date(date.getFullYear(),date.getMonth(),date.getDate());
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  }
  function addDays(dateString, days){
    const d = new Date(`${dateString}T12:00:00`); d.setDate(d.getDate()+days); return todayKey(d);
  }
  function showToast(message){
    toastBox.textContent=message; toastBox.classList.add('show'); clearTimeout(toastTimeout);
    toastTimeout=setTimeout(()=>toastBox.classList.remove('show'),2600);
  }
  function setView(next){
    view=next; progress.lastView=next; saveProgress();
    $$('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.view===next));
    $('#pageName').textContent=({home:'學習總覽',lesson:'每日課程',review:'生字重溫',exam:'DELF A2 模擬',progress:'學習進度',settings:'設定與備份'})[next]||'DELF A2';
    $('#sidebar').classList.remove('open'); render(); window.scrollTo({top:0,behavior:'smooth'});
  }
  function lesson(day=selectedDay){ return course.lessons[Math.max(0,Math.min(364,day-1))]; }
  function completed(day){return progress.completedDays.includes(day);}
  function percent(){return Math.round(progress.completedDays.length/365*100);}
  function playClip(day,key){
    const l=lesson(day); const seg=l.audio?.segments?.find(x=>x.key===key);
    if(!seg){showToast('這段音檔未能找到，請重新整理課程資料。');return;}
    const src=l.audio.src;
    const clipId=`${day}:${key}`;
    if(currentClip===clipId && !audio.paused){audio.pause();currentClip=null;refreshPlayButtons();return;}
    currentClip=clipId; currentClipEnd=seg.end;
    const startPlayback=()=>{
      audio.playbackRate=Number(progress.audioRate)||1;
      try{audio.currentTime=seg.start;}catch{}
      const p=audio.play(); if(p&&p.catch)p.catch(()=>showToast('音檔未能播放，請再按一次。'));
      refreshPlayButtons();
    };
    if(audio.dataset.src!==src){audio.pause();audio.dataset.src=src;audio.src=src;audio.load();audio.addEventListener('loadedmetadata',startPlayback,{once:true});}
    else if(audio.readyState>=1)startPlayback();
    else audio.addEventListener('loadedmetadata',startPlayback,{once:true});
  }
  function refreshPlayButtons(){
    $$('[data-play]').forEach(b=>{
      const on=currentClip===`${b.dataset.day}:${b.dataset.play}` && !audio.paused;
      b.classList.toggle('playing',on); b.innerHTML=on?'Ⅱ 暫停':'▶ 聆聽';
    });
  }
  audio.addEventListener('timeupdate',()=>{
    if(currentClip && audio.currentTime>=currentClipEnd){audio.pause();currentClip=null;refreshPlayButtons();}
  });
  audio.addEventListener('pause',refreshPlayButtons);
  audio.addEventListener('ended',()=>{currentClip=null;refreshPlayButtons();});
  function audioButton(day,key,label='聆聽'){
    return `<button class="audio-btn" data-play="${escapeHtml(key)}" data-day="${day}" type="button">▶ ${escapeHtml(label)}</button>`;
  }
  function renderQuizQuestions(l){
    const keys=new Set((l.audio?.segments||[]).map(x=>x.key));
    return l.quiz.map((q,i)=>{
      const qkey=`quizq${i}`;
      const questionAudio=keys.has(qkey)?audioButton(l.day,qkey,'聽題目'):'';
      const options=q[1].map((op,j)=>{
        const key=`quiz${i}o${j}`;
        return `<div class="quiz-option-row"><label class="quiz-choice"><input type="radio" name="q${i}" value="${j}"><span>${escapeHtml(op)}</span></label>${keys.has(key)?audioButton(l.day,key,'聽選項'):''}</div>`;
      }).join('');
      return `<div class="quiz-question"><div class="quiz-prompt-row"><strong>${i+1}. ${escapeHtml(q[0])}</strong>${questionAudio}</div><div class="quiz-options">${options}</div></div>`;
    }).join('');
  }
  function phaseOf(day){
    if(day<=90)return 'A1 基礎建立';
    if(day<=180)return 'A1 完成／A2 起步';
    if(day<=270)return 'A2 溝通能力';
    if(day<=364)return 'A2 考試強化';
    return '年度總模擬';
  }
  function roadmap(){
    const names=['A1 起步與基本句型','日常生活與個人資料','生活服務與城市交通','食物、購物與健康','家庭、休閒與社交','過去經歷與未來計劃','旅行、住宿與文化','工作、學習與行政','意見、比較與互動','A2 四技能整合','模擬題與弱點修正','考試衝刺與總模擬'];
    const starts=[1,31,61,91,121,151,181,211,241,271,301,331];
    const ends=[30,60,90,120,150,180,210,240,270,300,330,365];
    return names.map((name,i)=>{
      const done=progress.completedDays.filter(d=>d>=starts[i]&&d<=ends[i]).length;
      const total=ends[i]-starts[i]+1;
      return {name,start:starts[i],end:ends[i],done,total,pct:Math.round(done/total*100)};
    });
  }
  function renderHome(){
    const done=progress.completedDays.length;
    const next=Array.from({length:365},(_,i)=>i+1).find(d=>!completed(d))||365;
    const recent=[next,...Array.from({length:5},(_,i)=>Math.min(365,next+i+1))].filter((x,i,a)=>a.indexOf(x)===i);
    const road=roadmap();
    return `
      <section class="hero">
        <div>
          <div class="eyebrow">365 日完整法國法語課程</div>
          <h1>Bonjour ! 每日 30 分鐘，<br>一步一步準備 DELF A2。</h1>
          <p>由零開始建立日常溝通能力，逐步訓練聆聽、閱讀、寫作及口語。每一課都配有固定法國法語合成音檔。</p>
          <div class="button-row"><button class="btn btn-primary" data-action="open-day" data-day="${next}">開始第 ${next} 日課程 →</button><button class="btn btn-light" data-view="exam">查看考試訓練</button></div>
        </div>
        <div class="hero-side"><div class="progress-ring" style="--p:${percent()}"><div class="ring-copy"><strong>${percent()}%</strong><small>全年完成度</small></div></div></div>
      </section>
      <div class="stats-grid">
        <div class="stat-card"><div class="stat-icon">✓</div><strong>${done}<small style="font-size:13px;color:#89968f"> / 365</small></strong><span>已完成課堂</span></div>
        <div class="stat-card"><div class="stat-icon">◷</div><strong>${progress.studyDates.length}</strong><span>有學習紀錄的日子</span></div>
        <div class="stat-card"><div class="stat-icon">✎</div><strong>${Object.keys(progress.drafts).length}</strong><span>已儲存寫作草稿</span></div>
        <div class="stat-card"><div class="stat-icon">★</div><strong>${Object.keys(progress.quizScores).length}</strong><span>已完成小測驗</span></div>
      </div>
      <div class="section-head"><div><h2>今日學習路線</h2><p>每日約 30 分鐘，按照課堂步驟完成。</p></div><button class="link-button" data-view="lesson">打開課程總表 →</button></div>
      <div class="two-col">
        <section class="panel"><div class="panel-title"><h3>接下來的課堂</h3><span class="progress-pill">${done}/365 已完成</span></div><div class="day-list">${recent.map(d=>{const l=lesson(d);return `<button class="day-row" data-action="open-day" data-day="${d}"><span class="day-no">${String(d).padStart(2,'0')}</span><span class="day-row-copy"><strong>${escapeHtml(l.title)}</strong><small>第 ${l.week} 週 · ${escapeHtml(l.focus)} · ${l.minutes} 分鐘</small></span><span class="day-check">${completed(d)?'✓':'›'}</span></button>`}).join('')}</div></section>
        <section class="panel"><div class="panel-title"><h3>全年學習路線</h3><button class="link-button" data-view="progress">完整進度 →</button></div><div class="roadmap">${road.slice(0,6).map((r,i)=>`<div class="roadmap-item"><div class="roadmap-no">${i+1}</div><div><strong>${r.name}</strong><small>Day ${r.start}–${r.end}</small><div class="bar"><i style="width:${r.pct}%"></i></div></div><span class="roadmap-count">${r.done}/${r.total}</span></div>`).join('')}</div><div class="tip-card"><strong>學習提示</strong><p>先聽法語，再跟讀；不要急著背晒所有內容。每星期完成週測，並記錄常犯錯誤。</p></div></section>
      </div>
      <div class="section-head"><div><h2>快速跳轉</h2><p>可以直接選擇任何一天，不必按順序解鎖。</p></div></div>
      <section class="panel"><div class="button-row"><input class="text-input" id="daySearch" type="search" placeholder="輸入 Day 編號或主題關鍵字" style="flex:1;min-width:220px"><button class="btn btn-green" data-action="search-day">搜尋課程</button><button class="btn btn-outline" data-view="review">重溫到期生字</button></div><div id="searchResults" class="day-list" style="margin-top:12px"></div></section>
    `;
  }
  function renderLesson(){
    const l=lesson(selectedDay); progress.currentDay=selectedDay; saveProgress();
    const saved=progress.drafts[l.day]||'';
    const quizScore=progress.quizScores[l.day];
    const words=l.words||[];
    const dialogue=l.dialogue||[];
    const minutes=l.minutes||30;
    return `
      <div class="page-title-row"><div><div class="eyebrow">DAILY LEARNING · ${String(l.day).padStart(3,'0')} / 365</div><h1>每日課程</h1><p>每日約 ${minutes} 分鐘 · ${escapeHtml(l.phase||phaseOf(l.day))}</p></div><div class="lesson-toolbar"><select class="select" id="daySelect" aria-label="選擇課堂">${course.lessons.map(x=>`<option value="${x.day}" ${x.day===l.day?'selected':''}>Day ${x.day} · ${escapeHtml(x.title.slice(0,35))}</option>`).join('')}</select><button class="btn btn-outline" data-action="prev-day" ${l.day===1?'disabled':''}>← 上一課</button><button class="btn btn-green" data-action="next-day" ${l.day===365?'disabled':''}>下一課 →</button></div></div>
      <div class="lesson-heading"><div class="lesson-heading-top"><div><span class="chip">Week ${l.week}</span><span class="chip">${escapeHtml(l.focus||'課堂')}</span><span class="chip">${completed(l.day)?'已完成':'未完成'}</span></div><span class="progress-pill">${l.day}/365</span></div><h1>${escapeHtml(l.title)}</h1><p>${escapeHtml(l.goal)}</p></div>
      <div class="lesson-layout">
        <div class="lesson-main">
          <section class="card lesson-section"><div class="section-kicker"><h3>01｜今日學習目標</h3><span>約 3 分鐘</span></div><p class="muted small">${escapeHtml(l.goal)}</p><div class="grammar-box">${escapeHtml(l.method||'先聽每個句子，再跟讀兩次。完成詞彙和對話後，做閱讀、寫作及口語練習。')}</div></section>
          <section class="card lesson-section"><div class="section-kicker"><h3>02｜核心詞彙與句子</h3><span>${words.length} 個練習項目</span></div><div class="word-grid">${words.map((w,i)=>`<div class="word-card"><div class="word-fr">${escapeHtml(w[0])}</div><div class="word-ipa">IPA 參考：${escapeHtml(w[2]||'')}</div><div class="word-zh">${escapeHtml(w[1]||'')}</div>${audioButton(l.day,`word${i}`)}</div>`).join('')}</div></section>
          <section class="card lesson-section"><div class="section-kicker"><h3>03｜文法與句型</h3><span>理解後自己造句</span></div><div class="grammar-box">${escapeHtml(l.grammar||'重溫本課的重點句型，留意動詞變位、冠詞及名詞性數。')}</div><div class="grammar-tools"><span class="muted small">聽一個法語例句：</span>${audioButton(l.day,'word0','播放例句')}</div></section>
          <section class="card lesson-section"><div class="section-kicker"><h3>04｜日常對話</h3><span>每句可獨立播放</span></div><div class="dialogue-list">${dialogue.map((line,i)=>`<div class="dialogue-line"><span class="speaker">${escapeHtml(line[0])}</span><div><div class="dialogue-fr">${escapeHtml(line[1])}</div><div class="dialogue-zh">${escapeHtml(line[2]||'')}</div></div>${audioButton(l.day,`dialogue${i}`)}</div>`).join('')}</div><div class="button-row" style="margin-top:12px"><button class="btn btn-outline" data-action="play-dialogue" data-day="${l.day}">▶ 逐句聆聽對話</button><span class="muted small">先聽整段，再逐句模仿語調。</span></div></section>
          <section class="card lesson-section"><div class="section-kicker"><h3>05｜聆聽理解</h3><span>先聽，後讀文字</span></div><p class="small muted">建議先播放兩次，第一次掌握大意，第二次留意時間、人物、地點及原因。</p><div class="button-row" style="margin-bottom:11px">${audioButton(l.day,'listening','播放聆聽材料')}</div><div class="reading-text">${escapeHtml(l.listening||'請先聽本課對話，留意關鍵資訊。')}</div></section>
          <section class="card lesson-section"><div class="section-kicker"><h3>06｜閱讀理解</h3><span>找出主旨及細節</span></div><div class="button-row" style="margin-bottom:11px">${audioButton(l.day,'reading','朗讀文章')}</div><div class="reading-text">${escapeHtml(l.reading||'')}</div><p class="muted small" style="margin:10px 0 0">閱讀技巧：先看題目，再回到文章尋找人物、時間、地點、原因和結果。</p></section>
          <section class="card lesson-section"><div class="section-kicker"><h3>07｜寫作練習</h3><span>草稿會自動儲存</span></div><div class="task-prompt">${escapeHtml(l.writing||'')}</div><div style="margin-top:12px"><textarea class="practice-area" id="writingDraft" data-day="${l.day}" placeholder="請在此輸入法文答案…">${escapeHtml(saved)}</textarea><div class="word-count" id="wordCount">${countWords(saved)} 個法文字</div></div><div class="button-row" style="margin-top:9px">${audioButton(l.day,'writing','聆聽寫作指示')}<button class="btn btn-outline" data-action="save-draft">儲存草稿</button></div></section>
          <section class="card lesson-section"><div class="section-kicker"><h3>08｜口語練習</h3><span>建議錄音後自我檢查</span></div><div class="task-prompt">${escapeHtml(l.speaking||'')}</div><div class="button-row" style="margin-top:11px">${audioButton(l.day,'speaking','聆聽口語題目')}</div><div class="recording-box"><button class="btn btn-outline" id="recordBtn" data-action="record">● 開始錄音</button><span class="recording-status" id="recordingStatus">錄音只在目前瀏覽器工作階段使用，不會上載伺服器。</span></div><div id="recordingPlayback"></div></section>
          <section class="card lesson-section"><div class="section-kicker"><h3>09｜示範文章／答案</h3><span>先嘗試再揭示</span></div><button class="btn btn-outline" data-action="toggle-model">顯示／隱藏示範內容</button><div id="modelAnswer" class="model-answer hidden">${escapeHtml(l.model||'')}</div><div class="button-row" style="margin-top:10px">${audioButton(l.day,'model','播放示範內容')}</div></section>
          <section class="card lesson-section"><div class="section-kicker"><h3>10｜本課小測驗</h3><span>${l.quiz.length} 題</span></div><form id="quizForm" data-day="${l.day}"><div class="quiz-list">${renderQuizQuestions(l)}</div><div class="button-row" style="margin-top:13px"><button class="btn btn-green" type="submit">批改測驗</button>${quizScore?`<span class="progress-pill">上次成績 ${quizScore.score}/${quizScore.total}</span>`:''}</div></form><div id="quizFeedback"></div></section>
          <div class="lesson-complete"><div><strong>完成今日課堂</strong><p>完成後會記錄進度，並將本課詞彙加入間隔重溫。</p></div><button class="btn ${completed(l.day)?'btn-outline':'btn-green'}" data-action="complete-day" data-day="${l.day}">${completed(l.day)?'✓ 已完成課堂':'標記為已完成 →'}</button></div>
        </div>
        <aside class="lesson-aside">
          <section class="card aside-block"><h3>本課學習流程</h3><div class="schedule-list"><div class="schedule-line"><b>5′</b>重溫舊詞彙</div><div class="schedule-line"><b>8′</b>新詞彙及文法</div><div class="schedule-line"><b>7′</b>聆聽及跟讀</div><div class="schedule-line"><b>5′</b>口語練習</div><div class="schedule-line"><b>5′</b>閱讀／寫作／測驗</div></div></section>
          <section class="card aside-block"><h3>音檔播放設定</h3><label class="small muted" for="speedSelect">語速</label><select class="select" style="width:100%;margin-top:6px" id="speedSelect"><option value="0.75" ${progress.audioRate===.75?'selected':''}>0.75× 慢速</option><option value="0.9" ${progress.audioRate===.9?'selected':''}>0.9× 稍慢</option><option value="1" ${progress.audioRate===1?'selected':''}>1× 正常</option><option value="1.1" ${progress.audioRate===1.1?'selected':''}>1.1× 稍快</option></select><div class="audio-progress">固定音檔：法國法語（fr-FR）</div></section>
          <section class="card aside-block"><h3>課堂進度</h3><div class="bar"><i style="width:${completed(l.day)?100:0}%"></i></div><p class="small muted" style="margin:8px 0 0">${completed(l.day)?'你已完成此課。':'完成練習後，記得標記為已完成。'}</p></section>
          <section class="card aside-block"><h3>考試提醒</h3><p class="small muted">A2 寫作正式考試有兩項短文任務，每篇至少 60 字。初期先建立句子，之後逐步增加到 60–80 字。</p><button class="link-button" data-view="exam">考試格式及計時器 →</button></section>
        </aside>
      </div>
    `;
  }
  function countWords(text){return (String(text).trim().match(/\S+/g)||[]).length;}
  function renderReview(){
    const cards=Object.entries(progress.reviewCards).filter(([id,c])=>c.due<=todayKey());
    if(!cards.length){reviewCard=null;reviewRevealed=false;return `<div class="page-title-row"><div><div class="eyebrow">SPACED REPETITION</div><h1>生字重溫</h1><p>用間隔重溫保持記憶，不必一次過死記所有詞彙。</p></div></div><section class="panel empty-state"><div style="font-size:36px;margin-bottom:12px">✦</div><strong>今日沒有到期的生字</strong><p class="small">完成每日課堂後，系統會把當日詞彙加入重溫清單。</p><button class="btn btn-green" data-view="lesson">返回每日課程</button></section>`;}
    if(!reviewCard||!progress.reviewCards[reviewCard]||progress.reviewCards[reviewCard].due>todayKey()){
      const idx=Math.floor(Math.random()*cards.length); reviewCard=cards[idx][0]; reviewRevealed=false;
    }
    const c=progress.reviewCards[reviewCard];
    return `<div class="page-title-row"><div><div class="eyebrow">SPACED REPETITION</div><h1>生字重溫</h1><p>目前有 ${cards.length} 張到期卡片。先看法文，試著回想意思。</p></div><span class="progress-pill">今日待複習 ${cards.length}</span></div><section class="panel review-card"><div class="eyebrow">DAY ${String(c.day).padStart(3,'0')} · WORD ${c.index+1}</div><div class="flash-fr">${escapeHtml(c.fr)}</div><div class="flash-ipa">${escapeHtml(c.ipa||'')}</div>${reviewRevealed?`<div class="flash-meaning">${escapeHtml(c.zh)}</div><div class="review-actions"><button class="btn btn-danger" data-action="review-rate" data-rate="again">唔記得 · 明日再試</button><button class="btn btn-outline" data-action="review-rate" data-rate="known">記得 · 3 日後</button><button class="btn btn-green" data-action="review-rate" data-rate="easy">好熟 · 7 日後</button></div>`:`<div class="flash-meaning muted">想一想中文意思……</div><button class="btn btn-green" data-action="reveal-review">顯示答案</button>`}<div style="margin-top:23px">${audioButton(c.day,`word${c.index}`,'播放發音')}</div></section>`;
  }
  function renderExam(){
    return `<div class="page-title-row"><div><div class="eyebrow">OFFICIAL EXAM FRAMEWORK</div><h1>DELF A2 模擬與考試準備</h1><p>按四個考試部分計時，並輸入練習分數追蹤弱項。</p></div><span class="progress-pill">訓練目標：80+/100</span></div>
      <div class="exam-grid">
        <section class="card exam-card"><div class="exam-card-top"><div class="exam-icon">♫</div><span class="exam-min">約 25 分鐘</span></div><h3>聆聽理解</h3><p>理解日常對話、公告、留言、廣播及簡短訊息。先掌握主題，再找人物、時間、地點及原因。</p><button class="btn btn-outline" data-action="timer" data-minutes="25">開始 25 分鐘計時</button></section>
        <section class="card exam-card"><div class="exam-card-top"><div class="exam-icon">▤</div><span class="exam-min">約 30 分鐘</span></div><h3>閱讀理解</h3><p>閱讀短訊、電郵、告示、廣告及生活文章。練習定位資訊及理解主旨。</p><button class="btn btn-outline" data-action="timer" data-minutes="30">開始 30 分鐘計時</button></section>
        <section class="card exam-card"><div class="exam-card-top"><div class="exam-icon">✎</div><span class="exam-min">約 45 分鐘</span></div><h3>書面表達</h3><p>完成兩項短文任務，每篇最少 60 字。練習寫訊息、電郵、經歷及邀請。</p><button class="btn btn-outline" data-action="timer" data-minutes="45">開始 45 分鐘計時</button></section>
        <section class="card exam-card"><div class="exam-card-top"><div class="exam-icon">◉</div><span class="exam-min">口試 6–8 分鐘</span></div><h3>口語表達</h3><p>包括引導式面談、短篇獨白及互動情境；另有約 10 分鐘準備時間。</p><div class="button-row"><button class="btn btn-outline" data-action="timer" data-minutes="10">準備 10 分鐘</button><button class="btn btn-outline" data-action="timer" data-minutes="7">口試 7 分鐘</button></div></section>
      </div>
      <div class="section-head"><div><h2>模擬計時器</h2><p>可選擇考試時間，開始、暫停或重設。</p></div></div>
      <section class="panel"><div class="timer-display" id="timerDisplay">25:00</div><div class="timer-controls"><button class="btn btn-outline" data-action="timer" data-minutes="25">25 分鐘</button><button class="btn btn-outline" data-action="timer" data-minutes="30">30 分鐘</button><button class="btn btn-outline" data-action="timer" data-minutes="45">45 分鐘</button><button class="btn btn-outline" data-action="timer" data-minutes="10">10 分鐘</button><button class="btn btn-outline" data-action="timer" data-minutes="7">7 分鐘</button></div><div class="button-row" style="justify-content:center;margin-top:13px"><button class="btn btn-green" data-action="timer-start">開始</button><button class="btn btn-outline" data-action="timer-pause">暫停</button><button class="btn btn-outline" data-action="timer-reset">重設</button></div></section>
      <div class="section-head"><div><h2>四項分數記錄</h2><p>每個部分 25 分，正式合格要求總分至少 50/100，且每部分至少 5/25。高分訓練目標設定為 80+。</p></div></div>
      <section class="panel"><div class="score-row">${[['聆聽','listen'],['閱讀','read'],['寫作','write'],['口語','speak']].map(([n,id])=>`<div class="score-input"><label for="score-${id}">${n} / 25</label><input type="number" min="0" max="25" step="1" id="score-${id}" value="${progress.examScores?.[id]??''}" placeholder="0–25"></div>`).join('')}</div><div class="score-total"><div><strong id="scoreTotal">${Object.values(progress.examScores||{}).reduce((a,b)=>a+(Number(b)||0),0)}/100</strong><div class="small muted" id="scoreMessage">輸入四項成績後自動計算。</div></div><span class="progress-pill">目標 80+</span></div></section>
      <div class="note" style="margin-top:13px">考試格式及時間按 France Éducation international 的 DELF A2 考生資料整理。本網站練習材料為自編教材，並非官方真題或官方模擬考。</div>`;
  }
  function renderProgress(){
    const road=roadmap();
    const scored=Object.values(progress.quizScores);
    const avg=scored.length?Math.round(scored.reduce((a,x)=>a+x.score/x.total*100,0)/scored.length):0;
    const monthRows=road.map((r,i)=>`<tr><td>${i+1}</td><td>${r.name}</td><td>Day ${r.start}–${r.end}</td><td>${r.done}/${r.total}</td><td><div class="bar"><i style="width:${r.pct}%"></i></div></td></tr>`).join('');
    const daily=progress.completedDays.slice().sort((a,b)=>b-a).slice(0,12).map(d=>`<tr><td>Day ${d}</td><td>${escapeHtml(lesson(d).title)}</td><td>${progress.quizScores[d]?`${progress.quizScores[d].score}/${progress.quizScores[d].total}`:'—'}</td></tr>`).join('');
    return `<div class="page-title-row"><div><div class="eyebrow">YOUR LEARNING RECORD</div><h1>學習進度</h1><p>查看全年完成度、每月學習路線及近期測驗成績。</p></div><button class="btn btn-outline" data-view="settings">備份紀錄</button></div>
      <div class="stats-grid"><div class="stat-card"><div class="stat-icon">✓</div><strong>${progress.completedDays.length}/365</strong><span>已完成課堂</span></div><div class="stat-card"><div class="stat-icon">％</div><strong>${percent()}%</strong><span>全年完成率</span></div><div class="stat-card"><div class="stat-icon">★</div><strong>${avg}%</strong><span>小測平均正確率</span></div><div class="stat-card"><div class="stat-icon">↻</div><strong>${Object.keys(progress.reviewCards).length}</strong><span>已加入重溫生字</span></div></div>
      <div class="section-head"><div><h2>12 個月課程路線</h2><p>每個階段逐步增加 A2 溝通任務及考試練習。</p></div></div><section class="panel"><table class="progress-table"><thead><tr><th>月份</th><th>學習主題</th><th>課堂範圍</th><th>完成</th><th>進度</th></tr></thead><tbody>${monthRows}</tbody></table></section>
      <div class="section-head"><div><h2>最近完成的課堂</h2></div></div><section class="panel">${daily?`<table class="progress-table"><thead><tr><th>課堂</th><th>主題</th><th>小測</th></tr></thead><tbody>${daily}</tbody></table>`:'<div class="empty-state">完成課堂後，這裡會顯示紀錄。</div>'}</section>`;
  }
  function renderSettings(){
    return `<div class="page-title-row"><div><div class="eyebrow">PREFERENCES & BACKUP</div><h1>設定與備份</h1><p>調整音檔速度、匯出或匯入個人學習紀錄。</p></div></div>
      <div class="settings-grid">
        <section class="card settings-card"><h3>法語音檔</h3><p>本網站使用已預先生成並隨網站附上的法國法語（fr-FR）合成音檔。所有裝置播放相同音檔。</p><label class="small muted" for="globalSpeed">預設播放速度</label><select class="select" id="globalSpeed" style="width:100%;margin-top:7px"><option value="0.75" ${progress.audioRate===.75?'selected':''}>0.75× 慢速</option><option value="0.9" ${progress.audioRate===.9?'selected':''}>0.9× 稍慢</option><option value="1" ${progress.audioRate===1?'selected':''}>1× 正常</option><option value="1.1" ${progress.audioRate===1.1?'selected':''}>1.1× 稍快</option></select></section>
        <section class="card settings-card"><h3>匯出學習紀錄</h3><p>將已完成課堂、小測成績、寫作草稿及生字重溫資料下載為 JSON 檔。換手機時可匯入。</p><button class="btn btn-green" data-action="export">下載備份檔</button></section>
        <section class="card settings-card"><h3>匯入學習紀錄</h3><p>選擇之前匯出的備份檔。匯入後會合併課堂完成紀錄及草稿。</p><input type="file" id="importFile" accept="application/json" class="text-input" style="width:100%"></section>
        <section class="card settings-card"><h3>重設所有進度</h3><p>清除本瀏覽器的課堂紀錄、測驗成績、生字重溫及草稿。此操作不能復原，建議先匯出備份。</p><button class="btn btn-danger" data-action="reset">清除本機紀錄</button></section>
      </div>
      <div class="note" style="margin-top:14px"><strong>語音說明：</strong>固定語音使用 eSpeak NG 的 fr-FR 法國法語合成聲線。它並非真人錄音、DELF 官方錄音或 France Éducation international 認證聲線；用途是提供穩定一致的跟讀素材。IPA 為機器生成參考，個別音標可能與專業語音詞典的標註方式略有差異。</div>
      <div class="note" style="margin-top:10px">學習紀錄只儲存在目前瀏覽器的 localStorage，網站不會把草稿或錄音上載到伺服器。若清除瀏覽器資料或換裝置，請先使用匯出功能。</div>`;
  }
  function render(){
    if(!course){return;}
    const views={home:renderHome,lesson:renderLesson,review:renderReview,exam:renderExam,progress:renderProgress,settings:renderSettings};
    app.innerHTML=(views[view]||renderHome)();
    if(view==='home')setupHomeSearch();
    if(view==='lesson'){
      $('#writingDraft')?.addEventListener('input',e=>{
        const d=e.target.dataset.day;progress.drafts[d]=e.target.value;saveProgress();
        const c=$('#wordCount');if(c){const n=countWords(e.target.value);c.textContent=`${n} 個法文字`;c.classList.toggle('good',n>=60);}
        registerStudyDate();
      });
      $('#speedSelect')?.addEventListener('change',e=>setAudioRate(e.target.value));
      $('#quizForm')?.addEventListener('submit',submitQuiz);
    }
    if(view==='exam'){
      ['listen','read','write','speak'].forEach(id=>$('#score-'+id)?.addEventListener('input',updateScores));
      updateScores();updateTimerDisplay();
    }
    if(view==='settings'){
      $('#globalSpeed')?.addEventListener('change',e=>setAudioRate(e.target.value));
      $('#importFile')?.addEventListener('change',importProgress);
    }
    refreshPlayButtons();
  }
  function registerStudyDate(){
    const k=todayKey();if(!progress.studyDates.includes(k)){progress.studyDates.push(k);saveProgress();}
  }
  function setAudioRate(rate){progress.audioRate=Number(rate)||1;audio.playbackRate=progress.audioRate;saveProgress();showToast('已更新播放速度。');}
  function openDay(day){selectedDay=Math.max(1,Math.min(365,Number(day)||1));setView('lesson');}
  function setupHomeSearch(){
    $('#daySearch')?.addEventListener('input',searchLessons);
    $('#daySearch')?.addEventListener('keydown',e=>{if(e.key==='Enter')searchLessons();});
  }
  function searchLessons(){
    const q=($('#daySearch')?.value||'').trim().toLowerCase();const target=$('#searchResults');if(!target)return;
    if(!q){target.innerHTML='';return;}
    const matches=course.lessons.filter(l=>String(l.day)===q.replace(/^day\s*/,'')||l.title.toLowerCase().includes(q)||String(l.focus).toLowerCase().includes(q)).slice(0,8);
    target.innerHTML=matches.length?matches.map(l=>`<button class="day-row" data-action="open-day" data-day="${l.day}"><span class="day-no">${l.day}</span><span class="day-row-copy"><strong>${escapeHtml(l.title)}</strong><small>${escapeHtml(l.focus)} · ${escapeHtml(l.phase)}</small></span><span class="day-check">›</span></button>`).join(''):'<p class="muted small">找不到相關課程。</p>';
  }
  function markComplete(day){
    if(!completed(day)){
      progress.completedDays.push(day);progress.completedDays.sort((a,b)=>a-b);
      lesson(day).words.forEach((w,i)=>{
        const id=`${day}-${i}`;
        if(!progress.reviewCards[id])progress.reviewCards[id]={day,index:i,fr:w[0],zh:w[1],ipa:w[2]||'',due:addDays(todayKey(),1),interval:1};
      });
      registerStudyDate();saveProgress();showToast(`Day ${day} 已完成，詞彙已加入重溫清單。`);
    }else showToast('這一課已經標記完成。');
    render();
  }
  function submitQuiz(e){
    e.preventDefault();const form=e.currentTarget;const day=Number(form.dataset.day);const l=lesson(day);let score=0;let answered=0;
    l.quiz.forEach((q,i)=>{const chosen=form.querySelector(`input[name="q${i}"]:checked`);if(chosen){answered++;if(Number(chosen.value)===Number(q[2]))score++;}});
    if(answered<l.quiz.length){showToast(`你只回答了 ${answered}/${l.quiz.length} 題，請完成全部題目。`);return;}
    progress.quizScores[day]={score,total:l.quiz.length,date:todayKey()};registerStudyDate();saveProgress();
    $('#quizFeedback').innerHTML=`<div class="quiz-result">測驗結果：${score} / ${l.quiz.length}（${Math.round(score/l.quiz.length*100)}%）。${score===l.quiz.length?'全部答對，做得好！':score/l.quiz.length>=.66?'不錯，請再留意錯題。':'建議重溫詞彙及文法後再試一次。'}</div>`;
    if(score===l.quiz.length&&!completed(day)){progress.completedDays.push(day);progress.completedDays.sort((a,b)=>a-b);l.words.forEach((w,i)=>{const id=`${day}-${i}`;if(!progress.reviewCards[id])progress.reviewCards[id]={day,index:i,fr:w[0],zh:w[1],ipa:w[2]||'',due:addDays(todayKey(),1),interval:1};});saveProgress();showToast('測驗全對！已自動標記本課完成。');}
  }
  function playDialogue(day){
    const l=lesson(day);let i=0;
    const playNext=()=>{if(i>=l.dialogue.length)return;const key=`dialogue${i++}`;playClip(day,key);const seg=l.audio.segments.find(s=>s.key===key);if(seg){const wait=(seg.end-seg.start+0.25)*1000/(Number(progress.audioRate)||1);currentTimer=setTimeout(playNext,wait);}};
    clearTimeout(currentTimer);playNext();
  }
  function reviewRate(rate){
    if(!reviewCard)return;const c=progress.reviewCards[reviewCard];
    const days=rate==='again'?1:rate==='known'?3:7;
    c.due=addDays(todayKey(),days);c.interval=days;saveProgress();reviewCard=null;reviewRevealed=false;render();
  }
  function exportProgress(){
    const data={app:'DELF A2 Study Room',version:2,exportedAt:new Date().toISOString(),progress};
    const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`delf-a2-progress-${todayKey()}.json`;a.click();URL.revokeObjectURL(url);showToast('學習紀錄備份已下載。');
  }
  function importProgress(e){
    const file=e.target.files?.[0];if(!file)return;const reader=new FileReader();
    reader.onload=()=>{try{const raw=JSON.parse(reader.result);const imported=raw.progress||raw;if(!Array.isArray(imported.completedDays)||typeof imported!=='object')throw new Error('invalid');
      const merged={...blankProgress(),...progress,...imported};merged.completedDays=[...new Set([...(progress.completedDays||[]),...(imported.completedDays||[])])].sort((a,b)=>a-b);merged.drafts={...(progress.drafts||{}),...(imported.drafts||{})};merged.quizScores={...(progress.quizScores||{}),...(imported.quizScores||{})};merged.reviewCards={...(progress.reviewCards||{}),...(imported.reviewCards||{})};progress=merged;saveProgress();showToast('成功匯入學習紀錄。');render();
    }catch{showToast('檔案格式不正確，未能匯入。');}};reader.readAsText(file);
  }
  function updateScores(){
    const ids=['listen','read','write','speak'];const values={};let any=false;
    ids.forEach(id=>{const el=$('#score-'+id);const n=el?.value===''?null:Number(el?.value);if(n!==null&&Number.isFinite(n)){values[id]=Math.max(0,Math.min(25,n));any=true;}});
    progress.examScores=values;saveProgress();const total=Object.values(values).reduce((a,b)=>a+b,0);const totalEl=$('#scoreTotal');if(totalEl)totalEl.textContent=`${total}/100`;
    const msg=$('#scoreMessage');if(msg){if(Object.keys(values).length<4)msg.textContent='請輸入四項成績。';else if(Object.values(values).some(v=>v<5))msg.textContent='至少一部分低於 5/25，未達官方最低分要求。';else if(total>=80)msg.textContent='達到 80+ 高分訓練目標。';else if(total>=50)msg.textContent='達到總分合格線；建議繼續提升至 80+。';else msg.textContent='未達總分合格線，請集中重溫弱項。';}
  }
  function updateTimerDisplay(){const el=$('#timerDisplay');if(!el)return;const t=Math.max(0,Number(timerState.remaining??1500));el.textContent=`${String(Math.floor(t/60)).padStart(2,'0')}:${String(t%60).padStart(2,'0')}`;}
  let timerState={remaining:1500};
  function setTimer(minutes){clearInterval(timerInterval);timerInterval=null;timerState.remaining=minutes*60;updateTimerDisplay();}
  function startTimer(){if(timerInterval)return;timerInterval=setInterval(()=>{timerState.remaining=Math.max(0,timerState.remaining-1);updateTimerDisplay();if(timerState.remaining===0){clearInterval(timerInterval);timerInterval=null;showToast('計時結束！');}},1000);}
  async function toggleRecording(){
    if(mediaRecorder&&mediaRecorder.state==='recording'){mediaRecorder.stop();return;}
    if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){showToast('此瀏覽器不支援錄音，請使用 Chrome 或 Edge。');return;}
    try{
      mediaStream=await navigator.mediaDevices.getUserMedia({audio:true});recordingChunks=[];mediaRecorder=new MediaRecorder(mediaStream);
      mediaRecorder.ondataavailable=e=>{if(e.data.size)recordingChunks.push(e.data);};
      mediaRecorder.onstop=()=>{
        const blob=new Blob(recordingChunks,{type:mediaRecorder.mimeType||'audio/webm'});if(recordingUrl)URL.revokeObjectURL(recordingUrl);recordingUrl=URL.createObjectURL(blob);
        const ext=blob.type.includes('mp4')?'m4a':'webm';
        $('#recordingPlayback').innerHTML=`<audio controls src="${recordingUrl}" style="width:100%;margin-top:10px"></audio><a class="btn btn-outline" style="margin-top:8px" href="${recordingUrl}" download="delf-a2-day-${progress.currentDay}-speaking.${ext}">下載我的錄音</a>`;
        mediaStream?.getTracks().forEach(t=>t.stop());mediaStream=null;
        $('#recordBtn').textContent='● 重新錄音';$('#recordingStatus').textContent='錄音完成，可播放或下載自我檢查。';
      };
      mediaRecorder.start();$('#recordBtn').textContent='■ 停止錄音';$('#recordingStatus').textContent='正在錄音……';
    }catch{showToast('未能取得麥克風權限。請檢查瀏覽器設定。');}
  }
  app.addEventListener('click',async e=>{
    const play=e.target.closest('[data-play]');if(play){e.preventDefault();playClip(Number(play.dataset.day),play.dataset.play);return;}
    const viewButton=e.target.closest('[data-view]');if(viewButton){setView(viewButton.dataset.view);return;}
    const action=e.target.closest('[data-action]');if(!action)return;
    const type=action.dataset.action;
    switch(type){
      case 'open-day':openDay(action.dataset.day);break;
      case 'prev-day':openDay(selectedDay-1);break;
      case 'next-day':openDay(selectedDay+1);break;
      case 'complete-day':markComplete(Number(action.dataset.day));break;
      case 'save-draft':{const d=Number($('#writingDraft')?.dataset.day);if(d){progress.drafts[d]=$('#writingDraft').value;saveProgress();showToast('寫作草稿已儲存。');}break;}
      case 'toggle-model':$('#modelAnswer')?.classList.toggle('hidden');break;
      case 'play-dialogue':playDialogue(Number(action.dataset.day));break;
      case 'reveal-review':reviewRevealed=true;render();break;
      case 'review-rate':reviewRate(action.dataset.rate);break;
      case 'search-day':searchLessons();break;
      case 'export':exportProgress();break;
      case 'reset':if(confirm('確定清除這個瀏覽器內所有學習紀錄、草稿及測驗成績？建議先匯出備份。')){localStorage.removeItem(STORE);progress=blankProgress();selectedDay=1;showToast('本機學習紀錄已清除。');setView('home');}break;
      case 'timer':setTimer(Number(action.dataset.minutes));showToast(`已設定 ${action.dataset.minutes} 分鐘。`);break;
      case 'timer-start':startTimer();break;
      case 'timer-pause':clearInterval(timerInterval);timerInterval=null;break;
      case 'timer-reset':setTimer(25);break;
      case 'record':toggleRecording();break;
    }
  });
  app.addEventListener('change',e=>{
    if(e.target.id==='daySelect'){openDay(e.target.value);}
  });
  $$('.nav-item').forEach(el=>el.addEventListener('click',()=>setView(el.dataset.view)));
  $('.avatar')?.addEventListener('click',()=>setView('settings'));
  $('#menuBtn').addEventListener('click',()=>$('#sidebar').classList.toggle('open'));
  $('#todayDate').textContent=new Intl.DateTimeFormat('zh-Hant',{year:'numeric',month:'short',day:'numeric'}).format(new Date());

  fetch('./course.json').then(r=>{if(!r.ok)throw new Error('course');return r.json();}).then(data=>{
    course=data;
    const savedDay=Number(progress.currentDay)||1;selectedDay=Math.max(1,Math.min(365,savedDay));
    if(!Array.isArray(progress.studyDates))progress.studyDates=[];
    setView(['home','lesson','review','exam','progress','settings'].includes(progress.lastView)?progress.lastView:'home');
    if('serviceWorker' in navigator && location.protocol.startsWith('http'))navigator.serviceWorker.register('./service-worker.js').catch(()=>{});
  }).catch(err=>{
    console.error(err);app.innerHTML='<section class="panel empty-state"><strong>未能載入課程資料</strong><p>請確認 course.json 已放在網站根目錄，並透過 GitHub Pages 或本機網頁伺服器開啟，不要直接用檔案管理器打開 index.html。</p></section>';
  });
})();
