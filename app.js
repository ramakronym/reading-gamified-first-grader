(()=>{
"use strict";
const books=window.BOOKS, app=document.querySelector("#app");
const KEY="story-quest-v2", OLD="story-quest-v1", REWARD=10, LIMIT=2000, CHAPTERS=10, DAYS=10, TOTAL=books.length*CHAPTERS, QUIZ=10;
const icons=["🌷","🪁","🏮","🐚","🌟","📚","🌉","🦋","🧁","🚂","🛠️","🐦","🎨","🌧️","🧺","🚀","🦕","🏕️","🎭","❄️"];
const oldTitles={garden:"The Secret Garden Key",kite:"The Runaway Kite",forest:"The Forest Lantern",sea:"The Shell with a Secret",stars:"The Midnight Star Club"};
const defaultState=()=>({books:{},ledger:[],legacy:[],font:25});
let state=defaultState(),storageOK=true;
try{const raw=localStorage.getItem(KEY);if(raw){const p=JSON.parse(raw);if(p&&p.books&&Array.isArray(p.ledger))state={...defaultState(),...p}}else{const old=JSON.parse(localStorage.getItem(OLD)||"null");if(old){state.legacy=(old.ledger||[]).filter(e=>typeof e.month==="string"&&Number.isFinite(e.cents)).map(e=>({...e,title:oldTitles[e.bookId]||"Original story reward"}));state.font=old.font||25;localStorage.setItem(KEY,JSON.stringify(state))}}}catch(e){storageOK=false}
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));storageOK=true}catch(e){storageOK=false}}
const data=b=>state.books[b.id]??{read:[],mastered:false,attempts:0,best:0};
const ensure=b=>state.books[b.id]??={read:[],mastered:false,attempts:0,best:0};
const readCount=b=>data(b).read.length;
const mastered=b=>!!data(b).mastered;
const unlocked=i=>i===0||mastered(books[i-1]);
const totalRead=()=>books.reduce((n,b)=>n+readCount(b),0);
const totalMastered=()=>books.filter(mastered).length;
const nextBook=()=>books.findIndex(b=>!mastered(b));
const currentMonth=()=>{let d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")};
const humanMonth=m=>{let [y,n]=m.split("-").map(Number);return new Date(y,n-1,1).toLocaleDateString("en-US",{month:"long",year:"numeric"})};
const allEntries=()=>[...state.legacy,...state.ledger];
const balance=m=>Math.min(LIMIT,allEntries().filter(e=>e.month===m).reduce((s,e)=>s+e.cents,0));
const money=n=>"$"+(n/100).toFixed(2);
const pct=(n,d)=>Math.max(0,Math.min(100,Math.round(n/d*100)));
const dayBooks=d=>books.slice((d-1)*2,d*2);
const dayChapters=d=>dayBooks(d).reduce((n,b)=>n+readCount(b),0);
const dayMastered=d=>dayBooks(d).filter(mastered).length;
const finishedDay=d=>dayMastered(d)===2;
const daysDone=()=>Array.from({length:DAYS},(_,i)=>i+1).filter(finishedDay).length;
const todayMission=()=>Array.from({length:DAYS},(_,i)=>i+1).find(d=>!finishedDay(d))??DAYS;
const bookEarned=(b,m)=>state.ledger.filter(e=>e.bookId===b.id&&(!m||e.month===m)).reduce((n,e)=>n+e.cents,0);
const shuffle=a=>{const v=[...a];for(let i=v.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[v[i],v[j]]=[v[j],v[i]]}return v};
let view="home",bi=0,ci=0,selectedDay=todayMission(),attempt=null,result=null,selectedMonth=currentMonth(),speaking=false,notice="";
function escape(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}
function progress(n){return '<div class="progress" role="progressbar" aria-valuenow="'+n+'" aria-valuemin="0" aria-valuemax="100"><i style="width:'+n+'%"></i></div>'}
function art(n,cls=""){return '<div class="quest-art '+cls+'" style="background-position:'+(n%5*25)+'% '+(Math.floor(n/5)*100/3)+'%" role="img" aria-label="Storybook illustration"></div>'}
function stopSpeech(){if("speechSynthesis" in window)window.speechSynthesis.cancel();speaking=false}
function say(text,element){if(!("speechSynthesis" in window)){alert("Read-aloud is not supported in this browser. Try Safari on your iPad.");return}if(speaking){stopSpeech();if(element)element.textContent="🔊 Listen";return}const u=new SpeechSynthesisUtterance(text);u.lang="en-US";u.rate=.86;const voices=window.speechSynthesis.getVoices();const voice=voices.find(v=>v.lang==="en-US"&&/Samantha|Ava|Joanna|Siri|Google US English/i.test(v.name))||voices.find(v=>v.lang==="en-US");if(voice)u.voice=voice;speaking=true;if(element)element.textContent="⏹ Stop listening";const ended=()=>{speaking=false;if(element&&element.isConnected)element.textContent="🔊 Listen"};u.onend=ended;u.onerror=ended;window.speechSynthesis.speak(u)}
function nav(v){stopSpeech();view=v;render();window.scrollTo(0,0)}
function openBook(i){if(!unlocked(i))return;bi=i;selectedDay=Math.floor(i/2)+1;notice="";const b=books[i];const unread=b.chapters.findIndex((_,n)=>!data(b).read.includes(n));if(unread===-1&&!mastered(b)){startQuiz(i);return}ci=unread===-1?0:unread;nav("reader")}
function goChapter(c){if(c<0||c>=CHAPTERS)return;const firstUnread=books[bi].chapters.findIndex((_,n)=>!data(books[bi]).read.includes(n));if(firstUnread!==-1&&c>firstUnread)return;ci=c;nav("reader")}
function completeChapter(){
  const b=books[bi],d=ensure(b);const fresh=!d.read.includes(ci);
  if(fresh){
    d.read.push(ci);d.read.sort((a,b)=>a-b);
    if(!state.ledger.some(e=>e.bookId===b.id&&e.chapter===ci)){
      const month=currentMonth(),earned=Math.min(REWARD,Math.max(0,LIMIT-balance(month)));
      state.ledger.push({bookId:b.id,chapter:ci,cents:earned,month,date:new Date().toISOString()});
      notice=earned>0?"✨ Chapter complete! +"+earned+"¢ in your toy bank.":"✨ Chapter complete! Your monthly toy bank is already full.";
    }save()
  }else notice="";
  stopSpeech();
  if(ci===CHAPTERS-1){startQuiz(bi);return}
  goChapter(ci+1)
}
function startQuiz(i){if(!unlocked(i)||readCount(books[i])!==CHAPTERS)return;bi=i;const b=books[i];attempt={questions:shuffle(b.questions).map(q=>({...q,options:shuffle([q.a,...q.o])})),answers:{},index:0};nav("quiz")}
function selectAnswer(n){attempt.answers[attempt.index]=attempt.questions[attempt.index].options[n];render()}
function nextQuestion(){if(!attempt.answers[attempt.index])return;if(attempt.index<attempt.questions.length-1){attempt.index++;notice="";nav("quiz");return}submitQuiz()}
function submitQuiz(){
  if(!attempt||Object.keys(attempt.answers).length!==attempt.questions.length)return;
  const b=books[bi],d=ensure(b);let score=0;
  const details=attempt.questions.map((q,i)=>{const correct=attempt.answers[i]===q.a;if(correct)score++;return {q:q.q,correct,hint:q.hint,answer:attempt.answers[i]}});
  d.attempts=(d.attempts||0)+1;d.best=Math.max(d.best||0,score);
  const pass=score===attempt.questions.length,firstMastery=pass&&!d.mastered;
  if(firstMastery){d.mastered=true;d.completedAt=new Date().toISOString()}
  save();result={details,score,pass,firstMastery,total:attempt.questions.length};attempt=null;notice="";nav("result")
}
function bookCard(b,i){
 const lock=!unlocked(i),done=mastered(b),count=readCount(b),status=done?"✓ Mastered":lock?"🔒 Locked":count?"In progress":"Ready to play";
 const button=done?"Read again":lock?"Master previous book":count===CHAPTERS?"Take the 10-question quiz":count?"Continue reading":"Start adventure";
 return '<article class="book-card '+(lock?"locked":"")+'"><div class="cover" style="background:'+b.color+'">'+art(b.art)+'<span class="book-state '+(lock?"locked":done?"done":"")+'">'+status+'</span></div><div class="book-content"><div class="book-meta"><span>Book '+(i%2+1)+' · '+escape(b.tag)+'</span><span>🪙 '+(count?money(bookEarned(b))+" earned":"Up to $1.00")+'</span></div><h3>'+escape(b.title)+'</h3><p>'+escape(b.subtitle)+'</p><div class="book-detail">'+b.chapters.length+' chapters · '+b.questions.length+' questions · '+b.words.toLocaleString()+' words</div>'+progress(pct(count,CHAPTERS))+'<div class="book-meta"><span>'+count+'/'+CHAPTERS+' chapters</span><span>'+(done?"10/10 quiz":"Level "+(i+1))+'</span></div><button class="'+(lock?"locked-btn":done?"secondary":"primary")+'" '+(lock?"disabled":'data-action="book" data-i="'+i+'"')+'>'+button+'</button></div></article>'
}
function top(){
 const next=nextBook();let heading=view==="home"?"Hello, explorer! ✨":view==="rewards"?"Your treasure chest":"Parent corner";
 let sub=view==="home"?"Two adventures. One magical reading mission.":view==="rewards"?"Every completed chapter counts.": "Reading progress and monthly reward history.";
 return '<div class="mobile-brand"><span class="logo">📖</span> Story Quest</div><header class="top"><div class="greeting"><h1>'+heading+'</h1><p>'+sub+'</p></div><div class="top-stats"><div class="stat-pill">⭐ Level '+(next<0?books.length:next+1)+'</div><button class="stat-pill money" data-action="nav" data-v="rewards">🎁 '+money(balance(currentMonth()))+'</button></div></header>'
}
function home(){
 const idx=nextBook(),b=idx<0?books.at(-1):books[idx],done=idx<0,day=todayMission();
 const dayNodes=Array.from({length:DAYS},(_,i)=>{const n=i+1,d=finishedDay(n);return '<button class="day-node '+(d?"done":n===day&&!done?"current":"")+' '+(n===selectedDay?"selected-day":"")+'" data-action="day" data-i="'+n+'" aria-pressed="'+(n===selectedDay)+'"><span class="day-circle">'+(d?"✓":n===day&&!done?"★":n)+'</span>Day '+n+'</button>'}).join("");
 return top()+'<section class="hero"><div class="hero-copy"><div class="eyebrow">✦ '+(done?"Quest complete!":"Your adventure · Day "+day+" of 10")+'</div><h2>'+(done?"You are a Story Champion!":"A new story awaits…")+'</h2><p>'+(done?"You mastered all twenty stories. Keep exploring your favorite worlds!":escape(b.title)+" · Book "+(idx%2+1)+" of today's mission. Two stories, two challenges!")+'</p><button class="primary" data-action="'+(done?"nav":"book")+'" '+(done?'data-v="rewards"':'data-i="'+idx+'"')+'>'+(done?"🎁 See my treasure":"📖 "+(readCount(b)===CHAPTERS?"Take the story quiz":readCount(b)>0?"Keep reading":"Begin my quest"))+'</button></div><div class="hero-art">'+art(b.art)+'</div></section><div class="mission-bar"><div class="metric"><span class="mi">📚</span><div><b>'+totalMastered()+'/20</b><small>Books mastered</small></div></div><div class="metric"><span class="mi">✨</span><div><b>'+totalRead()+'/'+TOTAL+'</b><small>Chapters read</small></div></div><div class="metric"><span class="mi">🏆</span><div><b>'+daysDone()+'/10</b><small>Quest days</small></div></div></div><div class="section-title"><h2>Your 10-day trail</h2><span>Tap a day to explore</span></div><div class="day-track">'+dayNodes+'</div><div class="section-title"><h2 id="mission-title">Day '+selectedDay+' · Story worlds</h2><span>'+dayMastered(selectedDay)+'/2 books · '+dayChapters(selectedDay)+'/20 chapters</span></div><div class="daily-note"><span>📖 2 books + 2 quizzes</span><span>⏱ About 30 min</span><span>🪙 Up to $2.00</span></div><div class="books-grid day-grid">'+dayBooks(selectedDay).map((b,i)=>bookCard(b,(selectedDay-1)*2+i)).join("")+'</div>'+(!storageOK?'<p class="notice">Progress can’t be saved on this browser right now. Ask a grown-up to allow website storage.</p>':"")
}
function reader(){
 const b=books[bi],d=data(b),chapter=b.chapters[ci],firstUnread=b.chapters.findIndex((_,n)=>!d.read.includes(n)),last=ci===CHAPTERS-1,fresh=!d.read.includes(ci);
 return '<div class="reader-main"><div class="crumb"><button class="secondary" data-action="nav" data-v="home">‹ Story worlds</button><span style="font-weight:750;color:var(--muted)">Day '+(Math.floor(bi/2)+1)+' · Book '+(bi%2+1)+'</span></div><div class="reader-progress"><strong>Chapter '+(ci+1)+' of '+CHAPTERS+'</strong><span>'+readCount(b)+' complete · '+money(bookEarned(b))+' earned</span></div>'+progress(pct(readCount(b),CHAPTERS))+'<div class="chapter-menu expanded">'+b.chapters.map((c,i)=>'<button class="chapter-step '+(i===ci?"active":d.read.includes(i)?"done":"")+'" data-action="chapter" data-i="'+i+'" '+(firstUnread!==-1&&i>firstUnread?"disabled":"")+' aria-label="Chapter '+(i+1)+': '+escape(c.title)+'">'+(d.read.includes(i)&&i!==ci?"✓ ":"")+(i+1)+'</button>').join("")+'</div>'+(notice?'<div class="chapter-notice" role="status">'+escape(notice)+'</div>':'')+'<article class="reader"><header class="reader-header">'+art(b.art,"mini-cover")+'<div><p>'+escape(b.title)+' · Chapter '+(ci+1)+' of '+CHAPTERS+'</p><h1>'+escape(chapter.title)+'</h1></div></header><div class="reader-tools"><button class="tool-btn" data-action="listen">🔊 Listen</button><div class="tool-group"><button class="tool-btn" data-action="font" data-n="-2" aria-label="Decrease text size">A−</button><button class="tool-btn" data-action="font" data-n="2" aria-label="Increase text size">A+</button></div></div><div class="reading-area" id="reading-text" style="font-size:'+Math.max(20,Math.min(34,state.font||25))+'px">'+chapter.text.split("\n\n").map(p=>'<p>'+escape(p)+'</p>').join("")+'</div><footer class="reader-footer">'+(ci>0?'<button class="secondary" data-action="chapter" data-i="'+(ci-1)+'">‹ Previous</button>':'<small>Read at your own pace.</small>')+'<button class="primary" data-action="complete">'+(last?"Finish chapter & take quiz":fresh?(balance(currentMonth())<LIMIT?"Finish chapter · +10¢":"Finish chapter ✓"):"Next chapter")+'</button></footer></article><p class="notice">Read carefully and remember new clues. Listen is available if you need help.</p></div>'
}
function quiz(){
 const b=books[bi],q=attempt.questions[attempt.index],n=attempt.index+1;
 return '<div class="quiz"><div class="crumb"><button class="secondary" data-action="nav" data-v="home">‹ Story worlds</button><span class="quiz-count">✨ Story challenge</span></div>'+(notice?'<div class="chapter-notice" role="status">'+escape(notice)+'</div>':'')+'<section class="panel"><div class="quiz-head"><h1>'+escape(b.title)+'</h1><span class="quiz-count">'+n+'/'+attempt.questions.length+'</span></div>'+progress(pct(n-1,attempt.questions.length))+'<div style="display:flex;gap:10px;align-items:center;justify-content:space-between;margin-top:14px"><span style="color:var(--muted);font-size:15px;font-weight:650">Choose the best answer.</span><button class="tool-btn" data-action="quizlisten">🔊 Listen</button></div><h2 class="question">'+escape(q.q)+'</h2><div class="answers">'+q.options.map((o,i)=>'<button class="answer '+(attempt.answers[attempt.index]===o?"selected":"")+'" data-action="answer" data-i="'+i+'" aria-pressed="'+(attempt.answers[attempt.index]===o)+'"><span class="alpha">'+String.fromCharCode(65+i)+'</span><span>'+escape(o)+'</span></button>').join("")+'</div><div class="quiz-controls">'+(attempt.index>0?'<button class="secondary" data-action="quizprev">‹ Back</button>':'<button class="secondary" data-action="reviewbook">Review story</button>')+'<button class="primary" data-action="quiznext" '+(!attempt.answers[attempt.index]?"disabled":"")+'>'+(n===attempt.questions.length?"Check my answers":"Next question")+'</button></div></section></div>'
}
function results(){
 const b=books[bi],r=result,day=Math.floor(bi/2)+1,dayDone=finishedDay(day),last=bi===books.length-1;
 const message=r.pass?(r.firstMastery?"You mastered "+escape(b.title)+"! You've earned "+money(bookEarned(b))+" for its chapters.": "You mastered this story again. Chapter rewards are already saved."):(r.score>0?"You remembered so much. Use the hints, revisit the story, and try again. No limit on tries.":"Every try helps you learn. Revisit the story and try again.");
 return '<div class="quiz"><section class="panel result"><div class="result-icon celebrate">'+(r.pass?"🏆":"🌷")+'</div><h1>'+(r.pass?(dayDone?"Day "+day+" complete!":"You did it, explorer!"):"Keep going, explorer!")+'</h1><h2 style="font-size:30px;margin-bottom:10px;color:var(--berry)">'+r.score+'/'+r.total+' correct!</h2><p>'+message+'</p>'+(r.pass?'<div class="reward-card" style="margin:20px auto;max-width:500px;padding:18px"><div style="font-size:32px">'+icons[bi]+'</div><strong>'+escape(b.level)+' badge unlocked</strong><div class="big" style="font-size:38px">'+money(balance(currentMonth()))+'</div><p>In your monthly toy bank</p></div>'+(dayDone?'<p><strong>Both books and both quizzes are mastered for Day '+day+'!</strong> '+(last?"You finished your whole 10-day quest.":"Great work today. Take a break or start the next mission when you're ready.")+'</p>':'<p>One more story to complete today’s mission.</p>'):'<div class="review">'+r.details.map(t=>'<article><span class="'+(t.correct?"good":"retry")+'">'+(t.correct?"✓ You got it!":"Try this clue")+'</span><b>'+escape(t.q)+'</b><p>'+escape(t.correct?t.answer:t.hint)+'</p></article>').join("")+'</div>')+'<div class="result-actions">'+(r.pass?'<button class="primary" data-action="'+(last?"nav":"book")+'" '+(last?'data-v="rewards"':'data-i="'+(bi+1)+'"')+'>'+(last?"See my treasure":dayDone?"Explore next mission":"Unlock today's second book")+'</button><button class="secondary" data-action="missionhome">'+(dayDone?"Finish for today":"Go to story worlds")+'</button>':'<button class="primary" data-action="retry">Try the quiz again</button><button class="secondary" data-action="reviewbook">Read the story again</button>')+'</div></section></div>'
}
function rewards(){
 const current=currentMonth(),earned=balance(current);
 return top()+'<section class="reward-card"><div style="font-size:52px">🎁</div><div class="eyebrow" style="display:block;margin:8px 0 0">'+humanMonth(current)+' toy bank</div><div class="big">'+money(earned)+'</div><p>of your '+money(LIMIT)+' toy goal</p>'+progress(pct(earned,LIMIT))+'<p>'+(earned===LIMIT?"Your treasure chest is full! Choose a toy with your grown-up at month-end.":money(LIMIT-earned)+" more to fill your treasure chest!")+'</p><p style="margin-top:12px;font-size:14px">10¢ per new chapter · up to $1 per book · maximum $20/month</p></section><div class="section-title"><h2>Your reading badges</h2><span>'+totalMastered()+' of 20</span></div><div class="badge-grid">'+books.map((b,i)=>'<div class="badge-card '+(mastered(b)?"":"locked")+'"><span>'+icons[i]+'</span><strong>'+escape(b.level)+'</strong><small>'+(mastered(b)?"Earned!":"🔒 10 chapters + quiz")+'</small></div>').join("")+'</div><div class="section-title"><h2>Story rewards</h2><span>Earn each chapter once</span></div><div class="panel">'+books.map(b=>'<div class="reward-row"><div>'+art(b.art)+'<div><strong>'+escape(b.title)+'</strong><small>'+readCount(b)+'/10 chapters · '+(mastered(b)?"Quiz mastered":"10/10 quiz to unlock next book")+'</small></div></div><span class="reward-amount '+(readCount(b)?"":"pending")+'">'+money(bookEarned(b))+' / $1</span></div>').join("")+'</div>'
}
function parent(){
 const months=[...new Set([currentMonth(),...allEntries().map(e=>e.month)])].sort().reverse(),legacy=state.legacy.filter(e=>e.month===selectedMonth).reduce((s,e)=>s+e.cents,0),mEntries=state.ledger.filter(e=>e.month===selectedMonth);
 const groups=books.filter(b=>mEntries.some(e=>e.bookId===b.id));
 return top()+'<section class="panel parent-box"><h2>Monthly toy budget</h2><p>10¢ per newly completed chapter, up to $1 per book and a hard $20 calendar-month cap. Each chapter earns only once. Achieve 10/10 on each book quiz to unlock the next book. No extra money is awarded for quizzes or re-reading.</p><label for="month" style="font-weight:800;display:block;margin-top:18px">Month</label><select id="month" style="width:100%;border:1px solid var(--line);border-radius:12px;background:#fff5fa;color:var(--ink);padding:14px;margin:8px 0;font:inherit">'+months.map(m=>'<option value="'+m+'" '+(m===selectedMonth?"selected":"")+'>'+humanMonth(m)+'</option>').join("")+'</select><div class="parent-summary"><div><b>'+money(balance(selectedMonth))+'</b><span>Earned in '+humanMonth(selectedMonth)+'</span></div><div><b>'+money(LIMIT-balance(selectedMonth))+'</b><span>Remaining to cap</span></div></div><div style="margin-top:12px">'+progress(pct(balance(selectedMonth),LIMIT))+'</div>'+(legacy?'<div class="reward-row"><strong>Original Story Quest rewards (carried over)</strong><span class="reward-amount">+'+money(legacy)+'</span></div>':'')+(groups.length?groups.map(b=>'<div class="reward-row"><div><strong>'+escape(b.title)+'</strong><small>'+mEntries.filter(e=>e.bookId===b.id).length+' newly completed chapters</small></div><span class="reward-amount">+'+money(bookEarned(b,selectedMonth))+'</span></div>').join(""):legacy?"":'<p class="empty">No rewards earned in this month yet.</p>')+'</section><div class="section-title"><h2>Reading report</h2><span>'+totalRead()+' of '+TOTAL+' chapters</span></div><div class="panel">'+books.map((b,i)=>'<div class="reward-row"><div>'+art(b.art)+'<div><strong>'+escape(b.title)+'</strong><small>Day '+(Math.floor(i/2)+1)+' · '+readCount(b)+'/10 chapters · '+(data(b).attempts||0)+' quiz '+((data(b).attempts||0)===1?"try":"tries")+'</small></div></div><span class="reward-amount '+(mastered(b)?"":"pending")+'">'+(mastered(b)?"✓ Mastered":(data(b).best||0)+"/10 best")+'</span></div>').join("")+'</div><div class="panel parent-box" style="margin-top:20px"><h2>Make reading a habit</h2><ul><li><strong>Daily mission:</strong> two books, 20 chapters, two 10-question quizzes. Roughly 2,800 story words per day; at 110–120 words per minute plus quizzes, allow about 30 minutes. Actual time varies; pause or continue as needed.</li><li><strong>Comprehension:</strong> questions include inference, connecting earlier clues, sequencing, and character motivation. Retakes are unlimited, with hints. Chapters remain available for review.</li><li><strong>Month-end:</strong> choose a toy up to the monthly bank amount. Old rewards carry into the month’s cap; future months begin at $0. Chapters cannot pay twice.</li></ul><div class="notice">This expanded quest is new content. Prior toy rewards on this device are preserved; earlier short-book reading milestones aren’t counted as completed new chapters. Progress is saved only in this browser, not shared across devices. Avoid private browsing or clearing site data.</div></div>'
}
function render(){
 const next=nextBook(),active=view==="rewards"?"rewards":view==="parent"?"parent":"home";
 const body=view==="home"?home():view==="reader"?reader():view==="quiz"?quiz():view==="result"?results():view==="rewards"?rewards():parent();
 app.innerHTML='<div class="shell"><aside class="sidebar"><div class="brand"><span class="logo">📖</span><div><strong>Story Quest</strong><small>Read. Dream. Discover.</small></div></div><nav class="nav" aria-label="Main navigation">'+[["home","📚","Story worlds"],["rewards","🎁","My treasure"],["parent","👩‍👧","Parent corner"]].map(([id,emoji,label])=>'<button data-action="nav" data-v="'+id+'" class="'+(active===id?"active":"")+'" '+(active===id?'aria-current="page"':"")+'><span class="nav-icon">'+emoji+'</span>'+label+'</button>').join("")+'</nav><div class="sidebar-bottom"><div class="little-card"><b>🌟 '+(next===-1?"Story Champion":escape(books[next].level))+'</b><p>'+totalMastered()+' of '+books.length+' story worlds mastered</p>'+progress(pct(totalMastered(),books.length))+'</div></div></aside><main class="main">'+body+'</main></div>'
}
app.addEventListener("click",e=>{
 const el=e.target.closest("button[data-action]");if(!el||el.disabled)return;const a=el.dataset.action,i=Number(el.dataset.i);
 if(a!=="listen"&&a!=="quizlisten")stopSpeech();
 switch(a){
 case"nav":notice="";if(el.dataset.v==="home")selectedDay=todayMission();nav(el.dataset.v);break;
 case"missionhome":notice="";selectedDay=todayMission();nav("home");break;
 case"day":selectedDay=i;view="home";render();document.querySelector("#mission-title")?.scrollIntoView({behavior:"smooth",block:"start"});break;
 case"book":openBook(i);break;
 case"chapter":notice="";goChapter(i);break;
 case"complete":completeChapter();break;
 case"listen":say(books[bi].chapters[ci].text,el);break;
 case"quizlisten":{const q=attempt.questions[attempt.index];say(q.q+" "+q.options.map((o,k)=>String.fromCharCode(65+k)+". "+o).join(". "),el);break}
 case"font":state.font=Math.max(20,Math.min(34,(state.font||25)+Number(el.dataset.n)));save();document.querySelector("#reading-text").style.fontSize=state.font+"px";break;
 case"answer":selectAnswer(i);break;
 case"quizprev":if(attempt.index>0){attempt.index--;notice="";nav("quiz")}break;
 case"quiznext":nextQuestion();break;
 case"retry":startQuiz(bi);break;
 case"reviewbook":ci=0;notice="";nav("reader");break;
 }});
 app.addEventListener("change",e=>{if(e.target.id==="month"){selectedMonth=e.target.value;render()}});
 document.addEventListener("visibilitychange",()=>{if(document.hidden)stopSpeech()});
 render();
})();
