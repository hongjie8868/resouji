'use strict';

const $ = (selector, node = document) => node.querySelector(selector);
const names = {douyin:'抖音', weibo:'微博', bilibili:'B 站', zhihu:'知乎', kuaishou:'快手', x:'X'};
const ids = Object.keys(names);
const headings = {douyin:'抖音热搜', weibo:'微博热搜', bilibili:'B 站热搜', zhihu:'知乎热榜', kuaishou:'快手热榜', x:'X 热门趋势'};
const sources = {direct:'平台公开榜单', daily:'FeedMCP 每日快照', solar:'Solarhell 热搜归档', trends24:'Trends24 全球趋势', index:'GitHub 当日收录词条'};
const icons = {
  search:'<circle cx="10.8" cy="10.8" r="7.4"/><path d="m16.5 16.5 4.3 4.3"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-14 5h.5m4.2 0h.5"/>',
  moon:'<path d="M20.7 14.5A9 9 0 0 1 9.5 3.3a9 9 0 1 0 11.2 11.2Z"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.2"/>',
  bookmark:'<path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4.7L5 21V4a1 1 0 0 1 1-1z"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="1.7"/><rect x="14" y="3" width="7" height="7" rx="1.7"/><rect x="3" y="14" width="7" height="7" rx="1.7"/><rect x="14" y="14" width="7" height="7" rx="1.7"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  refresh:'<path d="M20 10a8 8 0 0 0-13.5-4L4 9m0-5v5h5m-5 5a8 8 0 0 0 13.5 4l2.5-3m0 5v-5h-5"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  right:'<path d="m9 6 6 6-6 6"/>',
  left:'<path d="m15 6-6 6 6 6"/>',
  back:'<path d="m11 5-7 7 7 7m-7-7h16"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  trend:'<path d="m3 17 6-6 4 4 8-9m-6 0h6v6"/>',
  clock:'<path d="M3 11a9 9 0 1 1 2.6 7.5M3 5v6h6m3-4v5l3 2"/>',
  arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>'
};
const icon = (id, size=18) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${icons[id]}</svg>`;
const logo = (id, size=20) => `<img class="logo logo-${id}" width="${size}" height="${size}" src="./icons/${id}.${id==='x'?'svg':'png'}" alt="">`;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const route = (mode, fields={}) => '#' + mode + (Object.keys(fields).length ? '?' + new URLSearchParams(fields) : '');
const content = $('#content');
const modal = $('#dialog');
const dayString = (ms=Date.now()) => new Date(ms + 8*3600000).toISOString().slice(0,10);
const dayMinus = n => dayString(Date.now() - n*86400000);
const fmtNum = n => n == null ? '—' : n >= 1e8 ? (n/1e8).toFixed(1)+'亿' : n >= 1e4 ? (n/1e4).toFixed(1)+'万' : n.toLocaleString('zh-CN');
const dateLabel = day => day.slice(5).replace('-', '月') + '日';
const storage = {
  read(key, fallback) { try {return JSON.parse(localStorage.getItem('rsj-'+key)) ?? fallback;} catch {return fallback;} },
  write(key, value) { try {localStorage.setItem('rsj-'+key, JSON.stringify(value));return true;} catch {return false;} }
};
let latest = {}, historyData = null, historyPending = null, revision = 0;
let saved = storage.read('saved', []);
let display = [], current = {}, toastTimer, resultLimit = 60;
const savedKey = row => row.id + ':' + row.title;
const savedSet = new Set(saved.map(savedKey));

function params() {
  const [part, query] = location.hash.slice(1).split('?');
  const mode = ['live', 'history', 'saved'].includes(part) ? part : 'live';
  const args = new URLSearchParams(query);
  const b = args.get('board');
  const day = args.get('day') || '';
  return {mode, board:ids.includes(b)?b:'', day:/^\d{4}-\d\d-\d\d$/.test(day)?day:'',
    q:(args.get('q')||'').trim().slice(0,80), days:[7,30].includes(+args.get('days'))?+args.get('days'):90};
}
function go(hash) {
  if (hash===location.hash) render(true);
  else location.hash=hash;
}
function tell(message) {
  clearTimeout(toastTimer);
  $('#toast').textContent = message;
  $('#toast').classList.add('shown');
  toastTimer = setTimeout(()=>$('#toast').classList.remove('shown'),2600);
}
function applyTheme(dark) {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const button = $('#theme');
  button.innerHTML = icon(dark?'sun':'moon',20);
  button.title = dark?'切换浅色模式':'切换深色模式';
  button.setAttribute('aria-label',button.title);
}
function init() {
  applyTheme(storage.read('dark',false));
  $('#theme').onclick = () => {
    const dark = document.documentElement.dataset.theme !== 'dark';
    applyTheme(dark);
    storage.write('dark',dark);
  };
  $('#mag').innerHTML=icon('search',21);
  $('#info').innerHTML=icon('info',20);
  $('#info').onclick=showInfo;
  $('#date').onclick=()=>go('#history');
  $('#platform').innerHTML='<option value="">全部平台</option>'+ids.map(id=>`<option value="${id}">${names[id]}</option>`).join('');
  $('#examples').innerHTML='试试搜'+['AI','小米','新能源','世界杯','瑞幸'].map(q=>`<button type="button" data-action="try" data-q="${q}">${q}</button>`).join('');
  $('#search').onsubmit = e=>{
    e.preventDefault();
    const q=$('#keyword').value.trim();
    if (!q) return $('#keyword').focus();
    go(route('history',{q,board:$('#platform').value,days:$('#period').value}));
  };
  window.addEventListener('hashchange', ()=>{modal.close(); resultLimit=60; render(true);});
  document.addEventListener('click',handleClick);
  document.addEventListener('keydown',e=>{
    if (e.key==='Escape') closeExport();
    if(e.key==='/' && !modal.open && !e.metaKey && !e.ctrlKey && !/INPUT|SELECT/.test(e.target.tagName) && !$('#hero').hidden) {
      e.preventDefault();
      $('#keyword').focus();
    }
  });
  modal.onclick=e=>{if(e.target===modal) modal.close();};
  load();
  setInterval(()=>{if(!document.hidden && current.mode==='live' && !modal.open && !$('#export-menu:not([hidden])')) load(false,true);},300000);
}
async function request(path, refresh=false) {
  const res=await fetch(path+(refresh?'?t='+Date.now():''),{cache:refresh?'no-cache':'default'});
  if(!res.ok) throw Error('unavailable');
  return res.json();
}
async function load(manual=false, silent=false) {
  const btn=$('[data-action="refresh"]');
  if(btn) btn.classList.add('spinning');
  try {
    const old=JSON.stringify(latest);
    const pendingInput=$('#keyword').value;
    const data=await request('./api/latest.json',manual);
    if(!Object.keys(data).length) throw Error('empty');
    latest=data;
    if(old!==JSON.stringify(data) || manual) historyData=null;
    if(!silent || old!==JSON.stringify(data)) await render(false, silent||manual||pendingInput!==$('#keyword').value);
    if(manual) tell(old===JSON.stringify(data)?'已获取最新可用快照':'已更新热榜');
  } catch {
    if(Object.keys(latest).length) tell('刷新失败，已保留上次榜单');
    else content.innerHTML=empty('暂时无法加载热榜','请检查网络连接后重试','<button class="outline" data-action="refresh">重新加载</button>');
  } finally {btn?.classList.remove('spinning');}
}
async function archives() {
  if(!historyData) {
    historyPending ||= request('./api/history.json').finally(()=>historyPending=null);
    historyData=await historyPending;
  }
  return historyData;
}
function flatten(b) {
  return b.items.map(([rank,title,heat,label,question])=>({id:b.id, at:b.at, source:b.source, rank,title,heat,label,question}));
}
function external(row) {
  const q=encodeURIComponent(row.title);
  return ({douyin:'https://www.douyin.com/search/'+q,
    weibo:'https://s.weibo.com/weibo?q='+q,
    bilibili:'https://search.bilibili.com/all?keyword='+q,
    zhihu:/^\d{5,24}$/.test(row.question)?'https://www.zhihu.com/question/'+row.question:'https://www.zhihu.com/search?type=content&q='+q,
    kuaishou:'https://www.kuaishou.com/search/video?searchKey='+q, x:'https://x.com/search?q='+q})[row.id];
}
function mark(text, q) {
  if (!q) return esc(text);
  const start=text.toLowerCase().indexOf(q.toLowerCase());
  return start<0 ? esc(text) : esc(text.slice(0,start))+'<mark>'+esc(text.slice(start,start+q.length))+'</mark>'+esc(text.slice(start+q.length));
}
function empty(title, copy='', action='') {
  return `<div class="empty">${icon(current.mode==='saved'?'bookmark':'search',29)}<h2>${esc(title)}</h2><p>${esc(copy)}</p>${action}</div>`;
}
function barActions(refresh=false) {
  return `<div class="actions">${refresh?`<button class="outline refresh" aria-label="刷新榜单" title="刷新榜单" data-action="refresh">${icon('refresh',17)}</button>`:''}
    <div class="export"><button class="outline" aria-label="导出榜单" title="导出榜单" aria-expanded="false" data-action="export" ${display.length?'':'disabled'}>${icon('download',17)}导出${icon('down',14)}</button>
    <div id="export-menu" hidden><small>共 ${display.length} 条记录</small><button data-action="csv">导出 CSV</button><button data-action="json">导出 JSON</button></div></div></div>`;
}
function filters() {
  const {board,mode,day,q,days}=current;
  const href=b=>route(mode,{...(b?{board:b}:{}),...(day?{day}:{}),...(q?{q,days}:{})});
  return `<div class="filters" aria-label="按平台筛选">${['',...ids].map(id=>`<a href="${esc(href(id))}" class="filter ${id===board?'active':''}" ${id===board?'aria-current="true"':''}>${id?logo(id,18):icon('grid',16)}${names[id]||'全部'}</a>`).join('')}</div>`;
}
function bookmark(row,idx) {
  const on=savedSet.has(savedKey(row));
  const text=on?'取消收藏':'收藏';
  return `<button class="save ${on?'marked':''}" aria-label="${text} ${esc(row.title)}" title="${text}" aria-pressed="${on}" data-action="save" data-index="${idx}">${icon('bookmark',16)}</button>`;
}
function titleLink(row,q) {
  return `<a class="topic" href="${esc(external(row))}" target="_blank" rel="noopener noreferrer" title="${esc(row.title)}">${mark(row.title,q)}</a>`;
}
function rankBox(rank) {
  return `<span class="rank r${rank||0}">${rank||'—'}</span>`;
}
function rowHTML(row, idx, compact=false) {
  const label = row.label ? `<span class="label ${row.label==='新'?'new':''}">${esc(row.label)}</span>` : '';
  return `<li class="item">${rankBox(row.rank)}<div class="text">${titleLink(row)}${label}</div>
    <span class="heat" title="${row.heat??'暂无热度'}">${row.heat==null && compact?'':fmtNum(row.heat)}</span>${bookmark(row,idx)}</li>`;
}
function freshness(b, historical=false) {
  const old = !historical && Date.now()-Date.parse(b.at)>3600000;
  const exact = b.at.length>10 ? b.at.slice(11,16) : '';
  const stamp = b.at.startsWith(dayString())?'':b.at.slice(5,10)+' ';
  const text = b.source==='index' ? '仅收录词条' : (historical?'':stamp)+exact+(historical?' 快照':old?' 快照':' 更新');
  return `<span class="stamp ${old?'stale':''}" title="${esc(b.at.slice(0,16).replace('T',' '))} · ${sources[b.source]}">${text}</span>`;
}
function card(b, offset, historical) {
  const id=b.id;
  const link=route(historical?'history':'live',{board:id,...(historical?{day:b.at.slice(0,10)}:{})});
  return `<article class="card">
    <div class="card-head"><a href="${link}">${logo(id,28)}<h2>${headings[id]}</h2></a>${freshness(b,historical)}</div>
    <ol>${display.slice(offset,offset+Math.min(10,b.items.length)).map((row,i)=>rowHTML(row,offset+i,true)).join('')}</ol>
    <a class="more" href="${link}">查看完整榜单<span>${b.items.length} 条</span>${icon('right',15)}</a></article>`;
}
function dayOptions(board) {
  return Object.keys(historyData||{}).filter(d=>d>=dayMinus(89) && (!board || historyData[d][board])).sort().reverse();
}
function daySelector(day,board) {
  const days=dayOptions(board);
  if (!days.includes(day)) {days.push(day);days.sort().reverse();}
  const index=days.indexOf(day);
  return `<div class="day-picker">
   <button class="icon-btn" data-action="day" data-day="${days[index+1]||''}" aria-label="上一期" ${!days[index+1]?'disabled':''}>${icon('left')}</button>
   <label class="picker">${icon('calendar',17)}<select id="archive-day" aria-label="存档日期">${days.map(d=>`<option ${d===day?'selected':''} value="${d}">${d}</option>`).join('')}</select></label>
   <button class="icon-btn" data-action="day" data-day="${days[index-1]||''}" aria-label="下一期" ${!days[index-1]?'disabled':''}>${icon('right')}</button></div>`;
}
function boardView(boards, historical) {
  const {board, day}=current;
  const selection=ids.filter(k=>boards[k] && (!board||k===board));
  display=selection.flatMap(k=>flatten(boards[k]));
  const bar=`<div class="toolbar">${filters()}${barActions(!historical)}</div>`;
  const n=selection.length;
  const datebar=historical?`<div class="subhead"><h2>每日存档</h2>${daySelector(day,board)}<span class="muted">${board?dayOptions(board).length+' 天可查':n+' 个平台有记录'}</span><a class="plain-link" href="#live">返回实时热榜</a></div>`:'';
  if(!n) return datebar+bar+empty('该日暂无存档','请切换日期或选择其他平台。','<a href="#history" class="outline">查看最近存档</a>');
  if(board) {
    const b=boards[board];
    return datebar+bar+`<article class="card detail">
      <div class="card-head"><div class="group">${logo(board,28)}<h2>${headings[board]}</h2><span class="muted">${display.length} 条</span>${freshness(b,historical)}</div>
      ${historical?`<a class="plain-link" href="#live?board=${board}">查看实时榜 ${icon('right',15)}</a>`:`<a class="plain-link" href="#history?board=${board}">${icon('clock',16)} 历史存档</a>`}</div>
      <ol>${display.map((r,i)=>rowHTML(r,i)).join('')}</ol>
      <div class="origin">${sources[b.source]}${b.source==='index'?' · 原始存档没有提供排名和热度':''}</div></article>`;
  }
  let offset=0;
  return datebar+bar+`<div class="grid">${selection.map(k=>{const html=card(boards[k],offset,historical);offset+=boards[k].items.length;return html;}).join('')}</div>`;
}

function resultsTable(q) {
  const visible=display.slice(0,resultLimit);
  return `<section class="card records">
    <div class="record cols"><span>日期</span><span>平台</span><span>排名</span><span>热搜词条</span><span>热度</span><span></span></div>
    ${visible.map((row,i)=>`<div class="record">
      <a class="day-link" href="${route('history',{board:row.id,day:row.at.slice(0,10)})}" title="打开当日榜单">${row.at.slice(0,10)}</a>
      <span class="platform">${logo(row.id)}${names[row.id]}</span>${rankBox(row.rank)}
      ${titleLink(row,q)}<span class="heat">${fmtNum(row.heat)}</span>${bookmark(row,i)}
      </div>`).join('')}
    ${visible.length<display.length?`<button data-action="more" class="more">加载更多（${visible.length}/${display.length}）${icon('down',15)}</button>`:''}
    </section>`;
}
function trend(mode) {
  const heat=mode==='heat';
  const values=new Map();
  if(heat) {
    for(const r of display) {
      const day=r.at.slice(0,10);
      if(r.heat!==null) values.set(day,Math.max(r.heat,values.get(day)||0));
    }
  }
  const bars=[...document.querySelectorAll('.bar')];
  const numbers=bars.map(b=>heat?values.get(b.dataset.day):Number(b.dataset.count));
  const max=Math.max(1,...numbers.map(n=>n||0));
  bars.forEach((bar,i)=>{
    const n=numbers[i];
    const missing=bar.disabled || n==null;
    bar.classList.toggle('gap',missing);
    bar.title=bar.dataset.day+' · '+(bar.disabled?'无存档':missing?'暂无热度':heat?fmtNum(n):n+' 条');
    bar.firstChild.style.height=(n?Math.max(6,n/max*100):3)+'%';
  });
  document.querySelectorAll('[data-metric]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.metric===mode)));
  $('#bar-hint').textContent=heat?'各平台热度口径不同':'点选日期查榜';
}
function historyResults() {
  const {board,q,days}=current;
  const match=q.toLowerCase();
  const counts=new Map();
  display=[];
  let coverage=0;
  for(let i=0;i<days;i++) {
    const date=dayMinus(i);
    const rows=historyData[date] || {};
    const available=ids.filter(id=>rows[id] && (!board||board===id));
    const hits=available.flatMap(id=>flatten(rows[id])).filter(r=>r.title.toLowerCase().includes(match))
      .sort((a,b)=>(a.rank||Infinity)-(b.rank||Infinity));
    if(available.length) coverage++;
    counts.set(date,available.length?hits.length:null);
    display.push(...hits);
  }
  const info=`<p class="coverage">${dayMinus(days-1)} 至 ${dayString()} · ${coverage} 天有存档。各平台覆盖日期不同，缺档不代表未上榜。未提供排名或热度的记录以「—」显示。</p>`;
  const top=`<div class="toolbar">${filters()}${barActions()}</div><div class="subhead query"><h2>“${esc(q)}” 的上榜记录</h2>
  <a class="plain-link" href="#history">${icon('calendar',16)} 按日期查榜</a></div>`;
  if(!display.length) return top+empty('没有匹配的上榜记录','可以缩短关键词，切换平台或扩大时间范围。','<button class="outline" data-action="retry">重新搜索</button>')+info;
  const dates=Array.from(counts).reverse();
  const max=Math.max(...counts.values());
  const daysHit=dates.filter(([,n])=>n);
  const best=display.reduce((v,r)=>r.rank && (!v||r.rank<v)?r.rank:v,null);
  const most=display.reduce((v,r)=>r.heat!==null && (v==null||r.heat>v)?r.heat:v,null);
  const summary=[['命中词条',display.length+' 条'],['上榜天数',daysHit.length+' 天'],['最高排名',best?'第 '+best+' 名':'—'],['最高热度',fmtNum(most)],['最早上榜',dateLabel(daysHit[0][0])],['最近上榜',dateLabel(daysHit.at(-1)[0])]];
  return top+`<section class="card summary">
      <div class="metrics">${summary.map(([k,v])=>`<div><small>${k}</small><b>${v}</b></div>`).join('')}</div>
      <div class="trend-label"><div class="metric-switch"><button data-action="trend" data-metric="count" aria-pressed="true">每日词条</button><button data-action="trend" data-metric="heat" aria-pressed="false">最高热度</button></div><span id="bar-hint">点选日期查榜</span></div>
      <div class="chart">${dates.map(([d,n])=>`<button class="bar ${n===null?'gap':''}" data-action="day" data-count="${n??0}" data-day="${d}" title="${d} · ${n===null?'无存档':n+' 条'}" ${n===null?'disabled':''}><span style="height:${n?Math.max(6,n/max*100):3}%"></span></button>`).join('')}</div>
      <div class="axis"><span>${dates[0][0]}</span><span>${dates.at(-1)[0]}</span></div>
    </section>`+info+resultsTable(q);
}
function favorites() {
  const {board}=current;
  display=saved.filter(row=>!board||row.id===board);
  return `<div class="subhead"><h1>我的收藏</h1><span class="muted">${display.length} 条 · 仅保存在当前浏览器</span></div><div class="toolbar">${filters()}${barActions()}</div>`+
    (display.length?resultsTable(''):empty('还没有收藏的热搜','点击热搜旁的书签图标，留住感兴趣的选题。','<a class="outline" href="#live">浏览实时热榜</a>'));
}
function statusText() {
  const today=dayString();
  const weekday='日一二三四五六'[new Date(today).getUTCDay()];
  $('#date').innerHTML=icon('calendar',17)+`${Number(today.slice(5,7))}月${Number(today.slice(8))}日 周${weekday}`;
  const stamp=current.board?latest[current.board]?.at:Object.values(latest).map(v=>v.at).sort().at(-1);
  const old=stamp && Date.now()-Date.parse(stamp)>3600000;
  $('#status').className=old?'offline':'';
  $('#status').textContent=current.mode==='history'?'近 90 天存档':!stamp?'':old?'最近快照 '+stamp.slice(5,16).replace('T',' '):'更新于 '+stamp.slice(11,16);
}
async function render(scroll=false,preserveForm=false) {
  const key=++revision;
  current=params();
  const {mode,board,q,days}=current;
  const title={live:'全网热搜榜',history:'历史热搜查询',saved:'我的收藏'}[mode];
  document.title=(board?headings[board]+' · ':'')+title+' · 热搜集';
  document.querySelectorAll('nav a').forEach(a=>{
    if(a.dataset.section===mode) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  });
  $('#hero').hidden=mode==='saved';
  $('#hero h1').textContent=title;
  statusText();
  if(!preserveForm) {
    $('#keyword').value=q;
    $('#platform').value=board;
    $('#period').value=String(days);
  }
  if(scroll) window.scrollTo({top:0,behavior:'instant'});
  if(mode==='history') {
    if(!historyData) content.innerHTML='<div class="placeholder">正在读取历史存档…</div>';
    try {
      await archives();
    } catch {
      if(key===revision) content.innerHTML=empty('暂时无法读取历史记录','请稍后重试','<button class="outline" data-action="refresh">重新加载</button>');
      return;
    }
    if(key!==revision) return;
    if(q) content.innerHTML=historyResults();
    else {
      current.day ||= dayOptions(board)[0] || dayString();
      content.innerHTML=boardView(historyData[current.day]||{},true);
    }
  } else content.innerHTML=mode==='saved'?favorites():boardView(latest,false);
  const picker=$('#archive-day');
  if(picker) picker.onchange=()=>toArchive(picker.value);
  const active=$('.filters .active');
  if(active && active.offsetLeft>active.parentNode.clientWidth-70) active.parentNode.scrollLeft=active.offsetLeft-35;
  const chart=$('.chart');
  if(chart) {
    chart.onmouseover=chart.onfocusin=e=>{const el=e.target.closest('.bar'); if(el) $('#bar-hint').textContent=el.title;};
  }
}
function toArchive(day) {
  const board=current.board;
  go(route('history',{day,...(board?{board}:{})}));
}
function toggleSave(btn) {
  const row=display[+btn.dataset.index];
  if(!row)return;
  const key=savedKey(row);
  const remove=savedSet.has(key);
  const updated=remove?saved.filter(r=>savedKey(r)!==key):[row,...saved];
  if(!storage.write('saved',updated))return tell('浏览器存储不可用或已满');
  saved=updated;
  if(remove)savedSet.delete(key);
  else savedSet.add(key);
  if(current.mode==='saved') render(false,true);
  else document.querySelectorAll('.save').forEach(el=>{
    const i=+el.dataset.index;
    if(savedKey(display[i])===key) el.outerHTML=bookmark(display[i],i);
  });
  tell(remove?'已取消收藏':'已加入我的收藏');
}
function csvCell(value) {
  const raw=String(value??'');
  const safe=typeof value==='string' && /^[\s\uFEFF]*[=+@\-]/.test(raw) ? "'"+raw : raw;
  return '"'+safe.replaceAll('"','""')+'"';
}
function download(type) {
  const data=display.map(r=>({date:r.at.slice(0,10),platform:names[r.id],rank:r.rank,keyword:r.title,heat:r.heat,label:r.label,url:external(r),observed_at:r.at,source:sources[r.source]}));
  if(!data.length)return;
  const csv=type==='csv';
  const text=csv?'\uFEFF日期,平台,排名,关键词,热度,标签,链接,采集时间,来源\r\n'+data.map(r=>Object.values(r).map(csvCell).join(',')).join('\r\n'):JSON.stringify(data,null,2);
  const url=URL.createObjectURL(new Blob([text],{type:csv?'text/csv;charset=utf-8':'application/json;charset=utf-8'}));
  const a=document.createElement('a');
  a.href=url;
  a.download=`热搜集-${names[current.board]||'全部平台'}-${current.mode==='saved'?'收藏-':current.q?'查询-':''}${current.day||dayString()}.${type}`;
  document.body.append(a);
  a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
  tell(`已导出 ${data.length} 条记录`);
}
function closeExport() {
  const menu=$('#export-menu');
  if(menu) {menu.hidden=true;$('[data-action="export"]').setAttribute('aria-expanded','false');}
}
function handleClick(e) {
  const btn=e.target.closest('[data-action]');
  if(btn?.dataset.action!=='export')closeExport();
  if(!btn)return;
  switch(btn.dataset.action) {
    case 'try': $('#keyword').value=btn.dataset.q; $('#search').requestSubmit();break;
    case 'save': toggleSave(btn);break;
    case 'trend': trend(btn.dataset.metric);break;
    case 'day': toArchive(btn.dataset.day);break;
    case 'export': {
      const menu=$('#export-menu');
      menu.hidden=!menu.hidden;btn.setAttribute('aria-expanded',String(!menu.hidden));break;
    }
    case 'json': case 'csv': download(btn.dataset.action);break;
    case 'refresh': load(true);break;
    case 'retry': $('#keyword').focus();$('#keyword').select();break;
    case 'more': resultLimit+=60;render(false,true);break;
    case 'info': showInfo();break;
    case 'close': modal.close();break;
  }
}
async function showInfo() {
  modal.innerHTML=`<div class="dialog-body">
    <div class="card-head"><h2 id="modal-heading">数据来源与说明</h2><button class="icon-btn" aria-label="关闭" data-action="close">${icon('close',21)}</button></div>
    <p>计划每 15 分钟采集一次，定时任务及缓存可能延迟，时间均为北京时间。平台异常时保留最近可用的快照。X 展示全球趋势，热度为可用的发帖数，各平台的热度口径不同。</p>
    <div id="coverage">读取存档中…</div>
    <p>每天选取最接近 12:00 的快照，滚动保留 90 天。上榜天数按日期去重，排名取已收录快照中的最佳名次。部分早期存档只有标题，缺失字段不参与最高值统计。</p>
    <p>关键词在浏览器内匹配，收藏仅保存在本机。导出包含当前筛选下的所有记录。点击词条可前往原平台。</p>
    <p class="credits">采集参考 <a href="https://github.com/newsnext/newsnow">NewsNow</a>，数据来自各平台公开榜单、<a href="https://trends24.in/">Trends24</a>、<a href="https://github.com/solarhell/hot-search-crawler">Solarhell</a>、<a href="https://github.com/iiecho1/hot_searches_for_apps">热搜归档</a> 与 <a href="https://feedmcp.com/zh/tools/hot-search/">FeedMCP 公开快照</a>。<a href="./credits.txt">开源许可</a></p>
  </div>`;
  modal.querySelectorAll('a').forEach(a=>{a.target='_blank';a.rel='noopener noreferrer';});
  modal.showModal();
  try{
    await archives();
    $('#coverage').innerHTML=ids.map(id=>`<div class="source-row">${logo(id,18)}<strong>${names[id]}</strong><span>${sources[latest[id]?.source]||'暂无快照'}</span><span>${dayOptions(id).length} 天存档</span></div>`).join('');
  }catch {$('#coverage').textContent='暂无存档统计';}
}
init();
