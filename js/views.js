import { h, raw, today, addDays, sundayOf, parse, iso, md, mdw, sd, full, weekNo, daysBetween, reEsc } from './util.js';
import * as V from './vault.js';
import * as M from './model.js';
import * as K from './keywords.js';
import * as D from './fmt.js';
import * as R from './rt.js';
import * as B from './bible.js';
const { ui } = M;

const P = {
  people: '<circle cx="9" cy="8" r="3.2"/><path d="M3 19c.6-3.3 3-5 6-5s5.400 1.700 6 5"/><path d="M15.500 5.200a3 3 0 0 1 0 5.600M17.500 14.300c1.900.7 3.100 2.200 3.500 4.700"/>',
  cal: '<rect x="4" y="5.500" width="16" height="14.500" rx="3"/><path d="M4 10.500h16M8.500 3.500v4M15.500 3.500v4"/>',
  pray: '<path d="M12 20.500S4 16 4 9.800A4.300 4.300 0 0 1 12 7.500a4.300 4.300 0 0 1 8 2.300c0 6.200-8 10.700-8 10.700z"/>',
  book: '<path d="M12 6.500C10 5 7 4.500 4 5v13.500c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V5c-3-.5-6 0-8 1.500zM12 6.500V20"/>',
  bible: '<path d="M6.500 4H19v16H7a2 2 0 0 1-2-2V5.500A1.500 1.500 0 0 1 6.500 4z"/><path d="M5 18a2 2 0 0 1 2-2h12M12 6.500v6.500M9.700 8.700h4.600"/>',
  train: '<path d="M2.500 9.500 12 5l9.500 4.500L12 14z"/><path d="M6.500 11.700V16c1.500 1.500 3.300 2.200 5.500 2.200s4-.7 5.500-2.200v-4.300"/>',
  gear: '<path d="M4 7.500h9M17 7.500h3M4 16.500h3M11 16.500h9"/><circle cx="15" cy="7.500" r="2"/><circle cx="9" cy="16.500" r="2"/>',
  lock: '<rect x="5.500" y="10.500" width="13" height="9.500" rx="2.500"/><path d="M8.500 10.500V8a3.500 3.500 0 0 1 7 0v2.500"/>',
  left: '<path d="m14.500 5.500-6.500 6.500 6.500 6.500"/>', right: '<path d="m9.500 5.500 6.500 6.500-6.500 6.500"/>',
  down: '<path d="m5.500 9.500 6.500 6.500 6.500-6.500"/>', plus: '<path d="M12 5v14M5 12h14"/>', phone: '<path d="M6 4h3.500l1.500 4.500-2 1.500a11 11 0 0 0 5 5l1.500-2L20 14.500V18a2 2 0 0 1-2 2A14 14 0 0 1 4 6a2 2 0 0 1 2-2z"/>',
  msg: '<path d="M4 6.500A2.500 2.500 0 0 1 6.500 4h11A2.500 2.500 0 0 1 20 6.500v7a2.500 2.500 0 0 1-2.500 2.500H11l-5 4v-4a2 2 0 0 1-2-2z"/>',
  edit: '<path d="M5 19h3.500L19 8.500 15.500 5 5 15.500z"/>', check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', search: '<circle cx="11" cy="11" r="6"/><path d="m15.500 15.500 4 4"/>',
  copy: '<rect x="8.500" y="8.500" width="11" height="11" rx="2.500"/><path d="M15.500 8.500v-2A2 2 0 0 0 13.500 4.500h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/>',
};
export const icon = (n) => raw(`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`);

export const TABS = [['', '사랑방', 'people'], ['cal', '캘린더', 'cal'], ['pray', '기도', 'pray'], ['sermon', '설교', 'book'], ['bible', '성경', 'bible'], ['train', '훈련', 'train']];
export const SYNC = { local: '이 기기에만 저장', syncing: '동기화 중', synced: '동기화됨', offline: '오프라인 · 기기에 저장', auth: '연결 코드 필요', error: '동기화 오류' };

const empty = (t, sub, btn) => h`<div class="empty"><strong>${t}</strong>${sub && h`<p>${sub}</p>`}${btn}</div>`;
const avatar = (m) => h`<span class="avatar" aria-hidden="true">${[...m.name].slice(-2).join('')}</span>`;

// '@설교 제목' 을 누를 수 있는 링크로 바꾼다
export function rich(text, links = []) {
  const ls = (links || []).filter((l) => text?.includes('@' + l.label)).sort((a, b) => b.label.length - a.label.length);
  if (!ls.length) return h`${text}`;
  return text.split(new RegExp('(@(?:' + ls.map((l) => reEsc(l.label)).join('|') + '))')).map((s) => {
    const l = s[0] === '@' && ls.find((x) => '@' + x.label === s);
    return l && V.get(l.id) ? h`<a class="ref" href="#/${l.t === 'member' ? 'm' : 'n'}/${l.id}">${s}</a>` : h`${s}`;
  });
}
// 설교, 묵상 글: 꾸민 모양까지 그린다
export const deco = (text, links) => {
  const go = (l) => l.map((x) => x.t != null ? rich(x.t, links) : x.k === 'b' ? h`<b>${go(x.l)}</b>` : x.k === 'u' ? h`<u>${go(x.l)}</u>` : h`<span class="c-${D.COLORS[x.v]}">${go(x.l)}</span>`);
  return (text || '').split('\n').map((l, i) => h`${i ? '\n' : ''}${go(D.parts(l))}`);
};
const fmtBar = () => h`<div class="fmt" role="toolbar" aria-label="글 꾸미기"><button type="button" data-act="fmt" data-k="b" aria-label="굵게"><b>가</b></button><button type="button" data-act="fmt" data-k="u" aria-label="밑줄"><u>가</u></button>${Object.entries(D.COLORS).map(([n, c]) => h`<button type="button" data-act="fmt" data-k="c" data-v="${n}" aria-label="${n} 글자"><span class="c-${c}">가</span></button>`)}<button type="button" data-act="fmt" data-k="x" class="wide-b" aria-label="꾸밈 지우기">지우기</button></div>`;

const seg = (date, m, field, label) => {
  const v = M.week(date, m.id)?.[field];
  return h`<div class="att"><span class="att-l">${label}</span><div class="seg" role="group" aria-label="${m.name} ${label}">
    <button data-act="att" data-mid="${m.id}" data-f="${field}" data-v="y" aria-pressed="${String(v === 'y')}" class="yes">출석</button>
    <button data-act="att" data-mid="${m.id}" data-f="${field}" data-v="n" aria-pressed="${String(v === 'n')}" class="no">결석</button></div></div>`;
};
const weekNav = () => {
  const n = daysBetween(sundayOf(today()), ui.week) / 7;
  return h`<div class="weeknav"><button class="ib" data-act="week" data-d="-7" aria-label="이전 주">${icon('left')}</button>
  <button class="wkbtn" data-act="weekPick" aria-label="${full(ui.week)} 주일, 다른 주일 고르기"><strong>${md(ui.week)} 주일</strong><small>${n === 0 ? '이번 주' : n > 0 ? `${n}주 뒤` : `${-n}주 전`}${icon('down')}</small></button>
  <button class="ib" data-act="week" data-d="7" aria-label="다음 주">${icon('right')}</button></div>`;
};

// ---------- 사랑방 ----------
const nextText = (x) => x.next ? `다음 연락 ${sd(x.next)}${x.next < today() ? ' (지남)' : x.next === today() ? ' (오늘)' : ''}` : '';
const careBtn = (mid, label = '연락 기록') => h`<button class="btn tiny" data-act="careForm" data-mid="${mid}">${label}</button>`;
const names = (ms, week) => h`<div class="chips">${ms.map((m) => h`<a class="chip" href="#/m/${m.id}" ${week ? raw(`data-act="goWeek" data-d="${week}"`) : ''}>${m.name}</a>`)}</div>`;
const choreRow = (x) => h`<button class="chore" data-act="chore" data-id="${x.id}" data-t="${x.t}" aria-pressed="${String(x.ok)}"><i>${x.ok ? '✓' : ''}</i><span class="grow">${x.t}<small>${sd(x.date)} 모임</small></span></button>`;
export function todoCard(open) {
  const t = M.todo(); if (!t.n) return '';
  const when = (d) => d === t.from ? '오늘' : mdw(d);
  return h`<section class="card todo"><button class="fold" data-act="todoFold" aria-expanded="${String(open)}"><h2>이번 주 할 일 <b>${t.n}</b><small>${sd(t.from)} ~ ${sd(t.to)}</small></h2>${icon('right')}</button>${open ? h`
    ${t.nolog && h`<button class="lrow" data-act="prepGo" data-d="${t.nolog}" data-tab="log"><span class="grow"><strong>${md(t.nolog)} 모임 기록 적기</strong><small>나눈 이야기를 잊기 전에 남겨 보세요.</small></span>${icon('right')}</button>`}
    ${t.jobs.length ? h`<div class="group"><strong>모임에서 챙기기로 한 일</strong>${t.jobs.map(choreRow)}</div>` : ''}
    ${t.calls.map(({ m, log }) => h`<div class="care-row"><a href="#/m/${m.id}"><strong>${m.name} 님에게 연락</strong><small class="${log.next < t.from ? 'late' : ''}">${nextText(log)}</small>${log.text && h`<small class="clip">${log.text}</small>`}</a><span class="acts">${m.phone && h`<a class="ib" href="tel:${m.phone}" aria-label="${m.name}에게 전화">${icon('phone')}</a>`}${careBtn(m.id)}</span></div>`)}
    ${t.fresh.length ? h`<div class="group"><strong>아직 연락 기록이 없는 관리 대상</strong>${names(t.fresh.map((x) => x.m))}</div>` : ''}
    ${t.late.map((e) => h`<button class="ev t-one" data-act="eventForm" data-id="${e.id}"><span class="bar"></span><span class="grow"><strong>${e.title || `${V.get(e.mid)?.name || ''} 원투원`}</strong><small>${mdw(e.date)} · 지난 약속입니다. 나눈 이야기를 적고 ‘완료함’을 눌러 주세요.</small></span></button>`)}
    ${t.plans.map((e) => h`<${raw(e.auto ? 'a' : 'button')} class="ev t-${e.type}" ${e.auto ? h`href="#/m/${e.mid}"` : h`data-act="eventForm" data-id="${e.id}"`}><span class="bar"></span><span class="grow"><strong>${e.title}</strong><small>${[when(e.date), e.time].filter(Boolean).join(' · ')}</small></span></${raw(e.auto ? 'a' : 'button')}>`)}
    ${t.pray.length ? h`<div class="group"><strong>이번 주 기도제목을 아직 안 적은 사람</strong>${names(t.pray, t.week)}</div>` : ''}` : ''}</section>`;
}
// 공지와 준비 글에서 @로 부른 설교, 사람
export const prepRefs = (r) => { const t = M.prepText(r), l = (r?.links || []).filter((x) => t.includes('@' + x.label) && V.get(x.id)); return l.length ? h`<div class="chips">${l.map((x) => h`<a class="chip" href="#/${x.t === 'member' ? 'm' : 'n'}/${x.id}">${x.label}</a>`)}</div>` : ''; };
// 그 주일에 전할 리더모임 글. 길면 앞부분만 보이고 눌러서 펼친다
const leadCards = (l) => l.map((n) => {
  const t = (n.body || '').trim(), long = t.length > 260 || t.split('\n').length > 7, all = !long || ui.leadAll[n.id], p = M.pics(n.id).length;
  return h`<div class="leadn"><div class="sub in"><small><span class="tag k-sermon">${M.kindOf(n)}</span>${mdw(n.date)}</small><a class="link" href="#/n/${n.id}">글 열기</a></div><strong>${M.noteName(n)}</strong>
    <div class="body ${all ? '' : 'cut'}">${t ? deco(t, n.links) : h`<span class="mut">정리한 내용이 없습니다.</span>`}</div>${p ? h`<small class="mut">사진 ${p}장은 글을 열면 보입니다.</small>` : ''}${long && h`<button class="link" data-act="leadAll" data-id="${n.id}" aria-expanded="${String(!!all)}">${all ? '접기' : '모두 보기'}</button>`}</div>`; });
export const leadHint = (n) => M.isLead(n) && n.date ? `${md(M.leadSun(n.date))} 사랑방 준비의 ‘리더모임 공지’에서도 보입니다.` : '';
// fold: 휴대폰에서는 목록 사이에 접히는 카드로, 컴퓨터에서는 오른쪽에 펼쳐서
function prepCard(fold) {
  const { date, both } = M.prepDate(), r = M.prep(date) || {}, sc = `prep|${M.prepId(date)}|${date}`, n = daysBetween(today(), date);
  const past = date <= today(), log = past && (ui.prepTab.d === date ? ui.prepTab.v === 'log' : n < 0), came = log ? M.came(date) : [];
  const ls = M.leads(date), has = !!M.prepText(r).trim() || ls.length > 0, open = !fold || (ui.prepOpen ?? has), when = n === 0 ? '오늘' : n === 1 ? '내일' : n > 0 ? `${n}일 뒤` : '';
  const title = h`<h2>${md(date)} 사랑방 ${log ? '모임' : '준비'} <small>${when}</small></h2>`;
  return h`<section class="card prep">${fold ? h`<button class="fold" data-act="prepFold" aria-expanded="${String(open)}">${title}${icon('right')}</button>` : h`<div class="sub in">${title}<small class="saved" id="saved"></small></div>`}
    ${!open ? h`<p class="mut clip">${(log ? [r.talk, r.grace, r.next] : []).concat(r.notice, ls[0] && `${M.kindOf(ls[0])} · ${M.noteName(ls[0])}`, r.plan).map((x) => x?.trim().split('\n')[0]).find(Boolean) || '리더모임 공지와 준비할 내용을 적어 두세요.'}</p>` : h`
    ${both && h`<div class="seg" role="group" aria-label="주일 고르기">${both.map((d, i) => h`<button data-act="prepWeek" data-v="${i}" aria-pressed="${String(d === date)}">${i ? '다가오는 주일' : '지난 주일'} ${sd(d)}</button>`)}</div>`}
    ${past && h`<div class="seg" role="group" aria-label="준비와 기록">${[['plan', '준비'], ['log', '모임 기록']].map(([k, l]) => h`<button data-act="prepTab" data-d="${date}" data-v="${k}" aria-pressed="${String(log === (k === 'log'))}">${l}</button>`)}</div>`}
    ${log ? h`<p class="mut came">${came.length ? `참석 ${came.length}명 · ${came.join(', ')}` : '출석에서 사랑방을 체크하면 참석한 사람이 나옵니다.'}</p>
    <h3>나눈 이야기</h3>${area(sc, 'talk', r.talk, '오늘 나눈 이야기, 기억할 말')}
    <h3>은혜받은 점</h3>${area(sc, 'grace', r.grace, '은혜받은 점, 감사한 일')}
    <h3>다음 주에 챙길 일 <small>한 줄에 하나씩</small></h3>${area(sc, 'next', r.next, '예: 새로 온 친구에게 연락하기')}
    <div id="preprefs">${prepRefs(r)}</div><p class="mut">챙길 일은 ‘이번 주 할 일’에 나옵니다. @ 뒤에 이름을 적으면 그 사람 화면에도 이어집니다.</p>` : h`<h3>리더모임 공지</h3>${leadCards(ls)}${area(sc, 'notice', r.notice, ls.length ? '더 적을 공지' : '리더모임에서 나눈 내용과 사랑방에 전할 공지')}
    <h3>사랑방 준비</h3>${area(sc, 'plan', r.plan, '주제, 본문, 나눌 질문, 준비물')}
    <div id="preprefs">${prepRefs(r)}</div><p class="mut">@시편 23:1-6처럼 적으면 말씀이, @ 뒤에 제목을 적으면 설교가 들어갑니다.</p>`}<a class="link" href="#/meet">지난 모임 모아보기</a>`}</section>`;
}
const careRow = (c) => h`<div class="care-row"><a href="#/m/${c.m.id}"><strong>${c.m.name}</strong>${c.why && h` <span class="tag">${M.WHY[c.why]}</span>`}<small>${c.n}주 연속 결석 · ${c.last ? `마지막 출석 ${sd(c.last)}` : '출석 기록 없음'}</small>
  <small class="${c.log ? '' : 'late'}">${c.log ? [`${sd(c.log.date)} ${M.HOW[c.log.how]}`, nextText(c.log)].filter(Boolean).join(' · ') : '아직 연락 기록이 없습니다'}</small></a>
  <span class="acts">${c.m.phone && h`<a class="ib" href="tel:${c.m.phone}" aria-label="${c.m.name}에게 전화">${icon('phone')}</a>`}${careBtn(c.m.id)}<button class="btn tiny" data-act="eventForm" data-type="one" data-mid="${c.m.id}">원투원 잡기</button></span></div>`;
const watchRow = (c) => h`<div class="care-row"><a href="#/m/${c.m.id}"><strong>${c.m.name}</strong><small>${c.why.join(' · ')}</small>${c.worship && h`<small>예배는 나오고 있습니다</small>`}</a>
  <span class="acts">${c.m.phone && h`<a class="ib" href="tel:${c.m.phone}" aria-label="${c.m.name}에게 전화">${icon('phone')}</a>`}${careBtn(c.m.id)}<button class="btn tiny" data-act="eventForm" data-type="one" data-mid="${c.m.id}">원투원 잡기</button></span></div>`;
// 지난 모임 모아보기
export function meet() {
  const l = M.meets(), part = (t, x, links) => x?.trim() && h`<h3>${t}</h3><p class="pre">${rich(x.trim(), links)}</p>`;
  return h`<div class="narrow"><div class="bar2"><a class="btn soft" href="#/">${icon('left')}사랑방</a></div><div class="head"><div><h1>지난 모임</h1><small class="mut">주일마다 나눈 이야기가 여기에 쌓입니다.</small></div></div><div class="stack">${l.length ? l.map((r) => { const c = M.came(r.date), js = M.chores(r), ls = M.leads(r.date), plan = ls.length || [r.notice, r.plan].some((x) => x?.trim());
    return h`<section class="card meet"><div class="sub in"><h2>${md(r.date)} <small>${c.length ? `참석 ${c.length}명` : '참석 기록 없음'}</small></h2><button class="btn tiny" data-act="prepGo" data-d="${r.date}" data-tab="log">${M.hasLog(r) ? '고치기' : '기록 적기'}</button></div>${c.length ? h`<p class="mut">${c.join(', ')}</p>` : ''}
      ${part('나눈 이야기', r.talk, r.links)}${part('은혜받은 점', r.grace, r.links)}${js.length ? h`<h3>챙길 일</h3>${js.map(choreRow)}` : ''}
      ${plan ? h`<details><summary>준비한 내용</summary>${ls.length ? h`<h3>리더모임 글</h3>${ls.map((n) => h`<a class="lrow" href="#/n/${n.id}"><span class="grow"><strong>${M.noteName(n)}</strong><small>${M.kindOf(n)} · ${sd(n.date)}</small></span>${icon('right')}</a>`)}` : ''}${part('리더모임 공지', r.notice, r.links)}${part('사랑방 준비', r.plan, r.links)}</details>` : ''}</section>`; }) : empty('아직 모임 기록이 없습니다', '모임을 마친 뒤 사랑방 화면의 모임 기록에 적어 보세요.')}</div></div>`;
}
export function home(mid, wide) {
  const ms = M.members(), care = M.careList(), watch = M.watchList(), ws = ms.map((m) => M.week(ui.week, m.id));
  const cnt = (f, v) => ws.filter((w) => w?.[f] === v).length;
  const left = ws.filter((w) => !w?.worship).length;
  const m = mid && V.get(mid);
  return h`<div class="split ${m ? 'has-detail' : ''}"><div class="col-list">
    <div class="head">${weekNav()}<div class="hbtn">${ms.length ? h`<button class="btn soft" data-act="importForm" aria-label="메모나 파일로 추가">가져오기</button>` : ''}<button class="btn soft" data-act="memberForm">${icon('plus')}인원 추가</button></div></div>
    ${!ms.length ? empty('아직 사랑방원이 없습니다', '이름만 적어도 바로 시작할 수 있어요.', h`<button class="btn pri" data-act="memberForm">첫 사랑방원 추가</button><button class="btn soft" data-act="importForm">메모·파일 가져오기</button>`) : h`
    <div class="stats"><div><small>사랑방원</small><b>${ms.length}</b></div><div><small>예배 출석</small><b>${cnt('worship', 'y')}</b></div><div><small>사랑방 출석</small><b>${cnt('group', 'y')}</b></div><div class="${care.length ? 'warn' : ''}"><small>관리 대상</small><b>${care.length}</b></div></div>
    ${M.backup().due ? h`<section class="card note1"><p><strong>백업할 때가 됐어요</strong><small>${M.backup().at ? `마지막 백업이 ${M.backup().days}일 전입니다.` : '아직 백업한 적이 없습니다.'} 기기를 잃어버리거나 기록이 잘못됐을 때 필요합니다.</small></p><div class="btns"><button class="btn tiny" data-act="backupLater">일주일 뒤에</button><button class="btn pri" data-act="backup">백업 파일 저장</button></div></section>` : ''}
    ${wide ? '' : prepCard(true)}
    ${ui.week === sundayOf(today()) ? todoCard(ui.todoOpen) : ''}
    ${care.length ? h`<section class="card care"><h2>관리 대상 <small>예배 ${M.CARE_WEEKS}주 이상 연속 결석</small></h2>${care.map(careRow)}</section>` : ''}
    ${watch.length ? h`<section class="card care watch"><h2>살펴볼 사람 <small>사랑방 결석이 잦거나 상태가 내려간 사람</small></h2>${watch.map(watchRow)}<p class="mut">연락 기록을 남기거나 원투원을 마치면 목록에서 빠집니다.</p></section>` : ''}
    <div class="sub"><h2>출석 ${left ? h`<small>예배 미체크 ${left}명</small>` : h`<small>모두 체크함</small>`}</h2>${left ? h`<button class="btn tiny" data-act="allIn">남은 인원 모두 출석</button>` : ''}</div>
    <div class="list">${ms.map((x) => { const w = M.week(ui.week, x.id); return h`<article class="card row ${x.id === mid ? 'on' : ''}"><a class="who" href="#/m/${x.id}">${avatar(x)}<span><strong>${x.name}</strong><small class="clip">${w?.prayer ? w.prayer : x.job?.split('\n')[0] || '기록 보기'}</small></span>${icon('right')}</a>
      <div class="atts">${seg(ui.week, x, 'worship', '예배')}${seg(ui.week, x, 'group', '사랑방')}</div></article>`; })}</div>`}
  </div><div class="col-detail">${m ? member(m) : ms.length && wide ? h`${prepCard(false)}<p class="mut hintline">이름을 누르면 출석 흐름, 기도제목, 심적·영적 상태가 여기에 나옵니다.</p>` : ''}</div></div>`;
}

// 기도 응답 표시. quiet: 응답된 것만 보인다
const ansLine = (r, quiet) => r.ans && M.canAns(r) ? h`<button class="ans on" data-act="ansForm" data-id="${r.id}"><b>✓ 응답 ${sd(r.ans)}</b>${r.ansT && h`<span>${r.ansT}</span>`}</button>` : quiet || !M.canAns(r) ? '' : h`<button class="ans" data-act="ansForm" data-id="${r.id}">응답 표시</button>`;
const level = (w, f, names) => h`<div class="levels" role="group">${names.map((n, i) => h`<button data-act="level" data-f="${f}" data-v="${i + 1}" aria-pressed="${String(w?.[f] === i + 1)}">${n}</button>`)}</div>`;
// 사진 칸. extra: 아직 저장하지 않은 사진
export const picGrid = (l) => l.length ? h`<div class="pics">${l.map((p) => h`<button type="button" class="pic" data-act="picOpen" data-id="${p.id}" aria-label="사진 크게 보기"><img data-pic="${p.id}" alt="사진" width="${p.w}" height="${p.h}"></button>`)}</div>` : '';
export const picBox = (of, l = M.pics(of)) => h`<div class="picbox"><div class="sub in"><h3>사진 <small>${l.length ? `${l.length}장` : ''}</small></h3><label class="btn tiny">사진 넣기<input type="file" accept="image/*" multiple class="sr" data-change="picAdd"></label></div><div id="pics" data-of="${of}">${picGrid(l)}</div><p class="mut" id="picwait"></p></div>`;
// 설교, 묵상 글은 꾸민 모양이 바로 보이는 글칸(.rt), 나머지는 보통 글칸
const area = (scope, f, v, ph, cls = '') => scope.startsWith('note|') ? h`<div class="rt ${cls} ${v ? '' : 'blank'}" contenteditable="true" role="textbox" aria-multiline="true" data-scope="${scope}" data-f="${f}" data-mention data-ph="${ph}" aria-label="${ph}">${R.html(v)}</div>` : h`<textarea class="${cls}" data-scope="${scope}" data-f="${f}" data-mention rows="2" placeholder="${ph}" aria-label="${ph}">${v || ''}</textarea>`;
const stateLine = (w, f = 'all') => h`${/all|faith/.test(f) && (w.heart || w.heartT) && h`<p><span class="k">심적</span><span>${w.heart && h`<b class="lv">${M.HEART[w.heart - 1]}</b> `}${rich(w.heartT, w.links)}</span></p>`}${/all|faith/.test(f) && (w.spirit || w.spiritT) && h`<p><span class="k">영적</span><span>${w.spirit && h`<b class="lv">${M.SPIRIT[w.spirit - 1]}</b> `}${rich(w.spiritT, w.links)}</span></p>`}${/all|pray/.test(f) && w.prayer && h`<p><span class="k">기도</span><span>${rich(w.prayer, w.links)}</span></p>${ansLine(w, f !== 'pray')}`}${/all|etc/.test(f) && M.bothOut(w) && (w.why || w.whyT) && h`<p><span class="k">결석</span><span>${w.why && h`<b class="lv">${M.WHY[w.why]}</b> `}${rich(w.whyT, w.links)}</span></p>`}${/all|etc/.test(f) && w.memo && h`<p><span class="k">특이</span><span>${rich(w.memo, w.links)}</span></p>`}`;

// 월이 바뀔 때마다 제목을 넣는다
function byMonth(list, row) {
  let mon = '';
  return list.map((x) => { const k = x.date.slice(0, 7), hd = k !== mon ? h`<h3 class="mhd">${+k.slice(0, 4)}년 ${+k.slice(5)}월</h3>` : ''; mon = k; return h`${hd}${row(x)}`; });
}
const memoRow = (x) => h`<div class="past"><div class="sub in"><small>${mdw(x.date)}<span class="tag">${M.MEMO[x.k] || '메모'}</span></small><button class="ib sm" data-act="memoForm" data-id="${x.id}" aria-label="메모 고치기">${icon('edit')}</button></div><p class="pre one">${x.text}</p>${x.k === 'pray' ? ansLine(x) : ''}</div>`;

function member(m) {
  const w = M.week(ui.week, m.id) || {}, ws = M.weeksOf(m.id), ab = M.absence(m.id), scope = `week|${ui.week}|${m.id}`;
  const cur = sundayOf(today()), dots = Array.from({ length: 12 }, (_, i) => addDays(cur, (i - 11) * 7));
  const marked = ws.filter((x) => x.worship && x.date >= dots[0]), came = marked.filter((x) => x.worship === 'y').length;
  const gm = ws.filter((x) => x.group && x.date >= dots[0]), gc = gm.filter((x) => x.group === 'y').length;
  const recent = (f) => ws.find((x) => x[f]);
  const rh = recent('heart'), rs = recent('spirit'), rp = recent('prayer');
  const lf = ui.logF, has = { all: M.hasText, pray: (x) => x.prayer, faith: (x) => x.heart || x.heartT || x.spirit || x.spiritT, etc: (x) => x.memo || (M.bothOut(x) && (x.why || x.whyT)) }[lf];
  const logs = [...ws.filter((x) => x.date !== ui.week && has(x)), ...M.memosOf(m.id).filter((x) => lf === 'all' || x.k === lf)].sort((a, b) => b.date.localeCompare(a.date)), shown = ui.moreWeeks ? logs : logs.slice(0, 6);
  const evs = V.all('event').filter((e) => e.mid === m.id).sort((a, b) => b.date.localeCompare(a.date));
  const wa = m.archived ? null : M.watchOf(m), ts = M.trainings(), men = M.mentions(m.id), cs = M.cares(m.id);
  const birth = m.bm && m.bd ? `${m.by ? m.by + '년 ' : ''}${m.bm}월 ${m.bd}일` : '';
  const info = [['생일', birth], ['연락처', m.phone], ['하는 일', m.job], ['사는 곳', m.home], ['사랑방 등록', m.joined && full(m.joined)], ['신앙 배경', m.faith], ['예배·출석', m.attend], ['관심사', m.interest], ['특징', m.trait]].filter((x) => x[1]);
  return h`<div class="detail"><div class="card mhead"><a class="ib back" href="#/" aria-label="목록으로" title="사랑방 준비로 돌아가기">${icon('left')}</a>${avatar(m)}<div class="grow"><h1>${m.name}</h1><small>${[m.archived && '보관됨', m.job?.split('\n')[0], birth && `생일 ${m.bm}/${m.bd}`].filter(Boolean).join(' · ')}</small></div>
    ${m.phone && h`<a class="ib" href="tel:${m.phone}" aria-label="전화">${icon('phone')}</a><a class="ib" href="sms:${m.phone}" aria-label="문자">${icon('msg')}</a>`}<button class="ib" data-act="memberForm" data-id="${m.id}" aria-label="인적사항 수정">${icon('edit')}</button></div>
  <section class="card"><h2>한눈에 보기</h2>
    ${ab.n >= M.CARE_WEEKS ? h`<p class="alert">예배 ${ab.n}주 연속 결석 · ${ab.last ? `마지막 출석 ${md(ab.last)}` : '출석 기록 없음'}</p>` : ''}
    ${wa ? h`<p class="alert soft">${wa.why.join(' · ')}</p>` : ''}
    <div class="dots" role="img" aria-label="최근 12주 예배 출석 ${came}회, 사랑방 출석 ${gc}회">${[['예배', 'worship', `${came}/${marked.length}`], ['사랑방', 'group', `${gc}/${gm.length}`]].map(([l, f, t]) => h`<div><small>${l}</small><span>${dots.map((d) => h`<i class="${M.week(d, m.id)?.[f] || ''}" title="${sd(d)}"></i>`)}</span><b>${t}</b></div>`)}</div>
    <small class="mut">최근 12주 · 출석 체크한 주 기준</small>
    <div class="sum">${[['심적 상태', rh && M.HEART[rh.heart - 1], rh], ['영적 상태', rs && M.SPIRIT[rs.spirit - 1], rs]].map(([l, v, x]) => h`<div><small>${l}</small><strong>${v || '기록 없음'}</strong>${x && h`<small>${sd(x.date)}</small>`}</div>`)}</div>
    <div class="lastp"><small>최근 기도제목 ${rp && sd(rp.date)} <button class="link" data-act="prayWho" data-mid="${m.id}">모아보기</button></small><p>${rp ? rich(rp.prayer, rp.links) : '아직 없습니다.'}</p>${rp ? ansLine(rp) : ''}</div></section>
  <section class="card"><div class="sub in"><h2>주간 기록</h2><small class="saved" id="saved"></small></div>${weekNav()}
    <div class="atts wide">${seg(ui.week, m, 'worship', '예배')}${seg(ui.week, m, 'group', '사랑방')}</div>
    <h3>기도제목</h3>${area(scope, 'prayer', w.prayer, '이번 주 기도제목')}
    <h3>심적 상태</h3>${level(w, 'heart', M.HEART)}${area(scope, 'heartT', w.heartT, '마음 상태, 요즘 고민')}
    <h3>영적 상태</h3>${level(w, 'spirit', M.SPIRIT)}${area(scope, 'spiritT', w.spiritT, '말씀·기도 생활, 은혜 나눔')}
    ${M.bothOut(w) ? h`<div class="whybox"><h3>결석 사유 <small>예배와 사랑방 모두 결석</small></h3><div class="chips">${Object.entries(M.WHY).map(([k, l]) => h`<button data-act="why" data-v="${k}" aria-pressed="${String(w.why === k)}">${l}</button>`)}</div>${area(scope, 'whyT', w.whyT, '결석 사유를 자세히 (선택)')}</div>` : ''}
    <h3>특별 사항</h3>${area(scope, 'memo', w.memo, '시험, 취업, 건강, 기타 사정')}</section>
  <section class="card"><div class="sub in"><h2>쌓인 기록</h2><button class="btn tiny" data-act="memoForm" data-mid="${m.id}" data-k="${lf === 'all' ? 'etc' : lf}">${icon('plus')}메모</button></div>
    <div class="chips">${[['all', '전체'], ...Object.entries(M.MEMO)].map(([k, l]) => h`<button data-act="logF" data-v="${k}" aria-pressed="${String(lf === k)}">${l}</button>`)}</div>
    ${logs.length ? byMonth(shown, (x) => x.c === 'memo' ? memoRow(x) : h`<div class="past"><button class="link" data-act="goWeek" data-d="${x.date}">${weekNo(x.date)} · ${sd(x.date)}</button>${stateLine(x, lf)}</div>`) : h`<p class="mut">매주 적은 내용과 메모가 여기에 날짜별로 쌓입니다.</p>`}
    ${logs.length > shown.length ? h`<button class="btn soft full" data-act="moreWeeks">이전 기록 ${logs.length - shown.length}개 더 보기</button>` : ''}</section>
  <section class="card"><div class="sub in"><h2>연락 기록</h2><button class="btn tiny" data-act="careForm" data-mid="${m.id}">${icon('plus')}추가</button></div>
    ${cs.length ? cs.map((x, i) => h`<div class="past"><div class="sub in"><small>${mdw(x.date)}<span class="tag">${M.HOW[x.how]}</span>${x.why && h`<span class="tag">${M.WHY[x.why]}</span>`}</small><button class="ib sm" data-act="careForm" data-id="${x.id}" aria-label="연락 기록 고치기">${icon('edit')}</button></div>${x.text && h`<p class="pre one">${x.text}</p>`}${!i && x.next && h`<small class="${x.next < today() ? 'late' : ''}">${nextText(x)}</small>`}</div>`) : h`<p class="mut">결석했을 때 연락한 내용과 다음에 연락할 날을 남겨 보세요.</p>`}</section>
  <section class="card"><div class="sub in"><h2>원투원 · 일정</h2><button class="btn tiny" data-act="eventForm" data-type="one" data-mid="${m.id}">${icon('plus')}추가</button></div>
    ${evs.length ? evs.map((e) => evRow({ ...e, title: e.title || M.EVENT[e.type] }, true)) : h`<p class="mut">원투원 약속과 나눈 이야기를 남겨 보세요.</p>`}</section>
  <section class="card"><h2>훈련</h2>${ts.length ? h`<div class="tchips">${ts.map((t) => { const p = M.prog(t.id, m.id); return h`<button class="tchip ${p?.s || ''}" data-act="progForm" data-tid="${t.id}" data-mid="${m.id}">${t.name}<small>${M.progText(t, p) || '미수강'}</small></button>`; })}</div>` : h`<p class="mut">훈련 탭에서 훈련 목록을 먼저 만들어 주세요.</p>`}</section>
  ${men.length ? h`<section class="card"><h2>이 사람을 언급한 글</h2>${men.map(backRow)}</section>` : ''}
  <section class="card"><div class="sub in"><h2>인적사항</h2><button class="btn tiny" data-act="importForm" data-who="${m.name}">메모·파일로 채우기</button></div>${info.length ? h`<dl>${info.map(([k, v]) => h`<dt>${k}</dt><dd>${v}</dd>`)}</dl>` : h`<p class="mut">적어 둔 메모를 붙여 넣으면 칸에 나눠 담습니다.</p>`}${m.raw ? h`<details><summary>날짜 없이 보관된 메모</summary><p class="pre">${m.raw}</p></details>` : ''}</section></div>`;
}
const backRow = (r) => r.c === 'note'
  ? h`<a class="lrow" href="#/n/${r.id}"><span class="grow"><strong>${M.noteName(r)}</strong><small>${M.kindOf(r)} · ${md(r.date)}</small></span>${icon('right')}</a>`
  : r.c === 'prep' ? h`<button class="lrow" data-act="prepGo" data-d="${r.date}"><span class="grow"><strong>${md(r.date)} 사랑방 모임</strong><small>준비와 기록</small></span>${icon('right')}</button>`
  : h`<a class="lrow" href="#/m/${r.mid}" data-act="goWeek" data-d="${r.date}"><span class="grow"><strong>${V.get(r.mid)?.name || '삭제된 인원'} 주간 기록</strong><small>${md(r.date)}</small></span>${icon('right')}</a>`;

// ---------- 캘린더 ----------
const evRow = (e, withDate) => {
  const inner = h`<span class="bar"></span><span class="grow"><strong>${e.title}</strong><small>${[withDate && mdw(e.date) + (e.end > e.date ? ` ~ ${md(e.end)}` : ''), e.time, e.who, M.EVENT[e.type], e.done && '완료', !e.auto && M.pics(e.id).length && `사진 ${M.pics(e.id).length}장`].filter(Boolean).join(' · ')}</small>${e.memo && h`<small class="pre">${e.memo}</small>`}</span>`;
  return e.auto ? h`<a class="ev t-${e.type}" href="#/m/${e.mid}">${inner}</a>` : h`<button class="ev t-${e.type}" data-act="eventForm" data-id="${e.id}">${inner}</button>`;
};
export function cal() {
  const [y, mo] = ui.month.split('-').map(Number), first = iso(new Date(y, mo - 1, 1)), last = iso(new Date(y, mo, 0));
  const from = sundayOf(first), n = Math.ceil((daysBetween(from, last) + 1) / 7) * 7, t = today();
  const ok = (e) => !ui.evFilter || e.type === ui.evFilter;
  const evs = M.agenda(from, addDays(from, n - 1)).filter(ok), by = {};
  evs.forEach((e) => (by[e.date] ||= []).push(e));
  const soon = M.agenda(t, addDays(t, 30)).filter(ok).filter((e, i, l) => !e.id || l.findIndex((x) => x.id === e.id) === i), sel = by[ui.day] || M.agenda(ui.day, ui.day).filter(ok);
  return h`<div class="calwrap"><section class="card calcard"><div class="sub in"><div class="weeknav"><button class="ib" data-act="month" data-d="-1" aria-label="이전 달">${icon('left')}</button><div><strong>${y}년 ${mo}월</strong></div><button class="ib" data-act="month" data-d="1" aria-label="다음 달">${icon('right')}</button></div><button class="btn tiny" data-act="thisMonth">오늘</button></div>
    <div class="chips">${[['', '전체'], ...Object.entries(M.EVENT)].map(([k, l]) => h`<button data-act="evFilter" data-v="${k}" class="t-${k || 'all'}" aria-pressed="${String(ui.evFilter === k)}">${l}</button>`)}</div>
    <div class="grid7 wd" aria-hidden="true">${[...'일월화수목금토'].map((d) => h`<span>${d}</span>`)}</div>
    <div class="grid7">${Array.from({ length: n }, (_, i) => { const d = addDays(from, i), es = by[d] || []; return h`<button class="day ${d.slice(0, 7) !== ui.month ? 'out' : ''} ${d === t ? 'today' : ''}" data-act="day" data-d="${d}" aria-pressed="${String(d === ui.day)}" aria-label="${mdw(d)} 일정 ${es.length}개"><b>${parse(d).getDate()}</b>${es.slice(0, 3).map((e) => h`<span class="pill t-${e.type}">${e.title}</span>`)}${es.length > 3 ? h`<small>+${es.length - 3}</small>` : ''}</button>`; })}</div></section>
  <div class="side"><section class="card"><div class="sub in"><h2>${mdw(ui.day)}</h2><button class="btn tiny" data-act="eventForm" data-date="${ui.day}">${icon('plus')}일정 추가</button></div>${sel.length ? sel.map((e) => evRow(e)) : h`<p class="mut">일정이 없습니다.</p>`}</section>
  <section class="card"><h2>다가오는 30일</h2>${soon.length ? soon.map((e) => evRow(e, true)) : h`<p class="mut">생일은 인적사항에 적으면 자동으로 표시됩니다.</p>`}</section></div></div>`;
}

// ---------- 기도 ----------
export const PCAT = [['all', '전체'], ['member', '사랑방원 기도제목'], ['pulpit', '강단기도'], ['medit', '개인 묵상'], ['thought', '기도 중 생각'], ['ans', '응답된 기도']];
const noteCard = (n) => h`<a class="card ncard" href="#/n/${n.id}"><small><span class="tag k-${n.type}">${M.kindOf(n)}</span>${n.ans && M.canAns(n) && h`<span class="tag k-ans">응답</span>`}${mdw(n.date)}${n.ref && ` · ${n.ref}`}${M.pics(n.id).length ? ` · 사진 ${M.pics(n.id).length}` : ''}</small><strong>${M.noteName(n)}</strong>${(n.who || n.church) && h`<small>${[n.who, n.church].filter(Boolean).join(' · ')}</small>`}${n.body && h`<p>${D.strip(n.body)}</p>`}${n.tags && h`<small class="hash">${M.tagsOf(n).map((t) => `#${t}`).join(' ')}</small>`}</a>`;
const prayRow = (x) => x.k === 'memo' ? memoRow(x.r) : x.k === 'note'
  ? h`<div class="past"><small>${mdw(x.date)}<span class="tag k-${x.r.type}">${M.NOTE[x.r.type].name}</span></small><a class="lrow" href="#/n/${x.r.id}"><span class="grow"><strong>${M.noteName(x.r)}</strong>${x.r.body && h`<small class="clip2">${D.strip(x.r.body)}</small>`}</span>${icon('right')}</a></div>`
  : h`<div class="past"><a class="link" href="#/m/${x.r.mid}" data-act="goWeek" data-d="${x.date}">${weekNo(x.date)} · ${sd(x.date)}</a><p class="pre one">${rich(x.r.prayer, x.r.links)}</p>${ansLine(x.r)}</div>`;
const weekCard = (date, l, ms) => h`<section class="card wk"><div class="sub in"><small><span class="tag k-member">사랑방원 기도제목</span>${weekNo(date)} · ${md(date)} 주일</small><button class="btn tiny" data-act="copyPray" data-d="${date}">${icon('copy')}복사</button></div>${l.sort((a, b) => ms[a.mid].name.localeCompare(ms[b.mid].name, 'ko')).map((w) => h`<div class="prow"><a href="#/m/${w.mid}" data-act="goWeek" data-d="${date}">${ms[w.mid].name}</a><div><p>${rich(w.prayer, w.links)}</p>${ansLine(w, ui.prayCat === 'all')}</div></div>`)}</section>`;

// 이번 주(또는 고른 주)에 모두의 기도제목
function prayWeek() {
  const ms = M.members(), got = [], none = [];
  for (const m of ms) { const l = M.prayedIn(m.id, ui.week); (l.length ? got : none).push({ m, l }); }
  return h`<section class="card wk"><div class="sub in"><strong>${weekNo(ui.week)}</strong>${got.length ? h`<button class="btn tiny" data-act="copyPray" data-d="${ui.week}">${icon('copy')}복사</button>` : ''}</div>
    ${got.map(({ m, l }) => h`<div class="prow"><a href="#/m/${m.id}" data-act="goWeek" data-d="${ui.week}">${m.name}</a><div>${l.map((x) => x.k === 'week' ? h`<p>${rich(x.r.prayer, x.r.links)}</p>${ansLine(x.r)}` : h`<p><span class="tag">${sd(x.date)} 메모</span>${x.r.text}</p>${ansLine(x.r)}`)}</div></div>`)}
    ${none.length ? h`<p class="mut">아직 적지 않은 사람</p><div class="chips">${none.map(({ m }) => h`<a class="chip" href="#/m/${m.id}" data-act="goWeek" data-d="${ui.week}">${m.name}</a>`)}</div>` : ''}
    ${!ms.length ? h`<p class="mut">사랑방 탭에서 사람을 먼저 추가해 주세요.</p>` : ''}</section>`;
}
// 한 사람의 기도제목을 달마다
function prayWho() {
  const ms = M.members(), m = ms.find((x) => x.id === ui.prayMid);
  const pick = h`<div class="chips big">${ms.map((x) => h`<button data-act="prayMid" data-v="${x.id}" aria-pressed="${String(x.id === m?.id)}">${x.name}</button>`)}</div>`;
  if (!m) return h`${pick}${empty(ms.length ? '이름을 골라 주세요' : '아직 사랑방원이 없습니다', '그 사람의 기도제목이 달마다 이어서 보입니다.')}`;
  const l = M.prayers(m.id); if (ui.prayNew) l.reverse();
  return h`${pick}<section class="card"><div class="sub in"><h2>${m.name} <small class="mut">기도 기록 ${l.length}개</small></h2><button class="btn tiny" data-act="memoForm" data-mid="${m.id}" data-k="pray">${icon('plus')}기도 메모</button></div>
    ${l.length > 1 ? h`<button class="link" data-act="prayOrder">${ui.prayNew ? '최근부터 보는 중 · 처음부터 보기' : '처음부터 보는 중 · 최근부터 보기'}</button>` : ''}
    ${l.length ? byMonth(l, prayRow) : h`<p class="mut">아직 없습니다. 주간 기록에 기도제목을 적거나 기도 메모를 추가하면 여기에 쌓입니다.</p>`}</section>`;
}
// 응답된 기도 모아보기: 응답된 날 순서로
function prayAns(hit) {
  const nm = (r) => r.c === 'note' ? M.noteName(r) : V.get(r.mid).name, tx = (r) => r.c === 'week' ? r.prayer : r.c === 'memo' ? r.text : D.strip(r.body);
  const all = M.answered(), l = all.filter((r) => hit(nm(r), tx(r), r.ansT));
  if (!l.length) return all.length ? empty('찾는 글이 없습니다', '다른 낱말로 검색해 보세요.') : empty('아직 응답된 기도가 없습니다', '기도제목 아래의 ‘응답 표시’를 누르면 여기에 모입니다.');
  return byMonth(l.map((r) => ({ date: r.ans, r })), ({ r }) => { const d = daysBetween(r.date, r.ans);
    return h`<section class="card acard"><div class="sub in"><a class="link" href="#/${r.c === 'note' ? 'n' : 'm'}/${r.c === 'note' ? r.id : r.mid}">${nm(r)}</a><small>${sd(r.date)}에 적음 · ${d < 7 ? '일주일 안에 응답' : `${Math.floor(d / 7)}주 만에 응답`}</small></div><p class="pre">${tx(r)}</p>${ansLine(r)}</section>`; });
}
export function prayList() {
  const q = ui.q.trim().toLowerCase(), hit = (...s) => !q || s.some((x) => x?.toLowerCase().includes(q)), c = ui.prayCat, items = [];
  if (c === 'ans') return prayAns(hit);
  if (c === 'member' && !q) return ui.prayView === 'who' ? prayWho() : prayWeek();
  if (c === 'all' || c === 'member') {
    const ms = Object.fromEntries(M.members().map((m) => [m.id, m])), g = {};
    for (const w of V.all('week')) if (w.prayer && ms[w.mid] && hit(w.prayer, ms[w.mid].name)) (g[w.date] ||= []).push(w);
    for (const [date, l] of Object.entries(g)) items.push({ date, html: weekCard(date, l, ms) });
    for (const x of V.all('memo')) if (x.k === 'pray' && ms[x.mid] && hit(x.text, ms[x.mid].name)) items.push({ date: x.date, html: h`<section class="card wk"><a class="link" href="#/m/${x.mid}">${ms[x.mid].name}</a>${memoRow(x)}</section>` });
  }
  const types = c === 'all' ? ['pulpit', 'medit', 'thought'] : c === 'member' ? [] : [c];
  for (const n of M.notes(types)) if (hit(n.title, D.strip(n.body), n.ref)) items.push({ date: n.date, html: noteCard(n) });
  items.sort((a, b) => b.date.localeCompare(a.date));
  if (!items.length) return q ? empty('찾는 글이 없습니다', '다른 낱말로 검색해 보세요.') : empty('아직 기록이 없습니다', '위의 새 글 버튼으로 첫 글을 남겨 보세요.');
  let mon = '';
  return items.map((x) => { const k = x.date.slice(0, 7), hd = k !== mon ? h`<h2 class="mon">${+k.slice(0, 4)}년 ${+k.slice(5)}월</h2>` : ''; mon = k; return h`${hd}${x.html}`; });
}
export function pray() {
  const c = ui.prayCat, types = c === 'all' || c === 'member' ? ['pulpit', 'medit', 'thought'] : c === 'ans' ? [] : [c];
  return h`<div class="narrow"><div class="chips big">${PCAT.map(([k, l]) => h`<button data-act="prayCat" data-v="${k}" aria-pressed="${String(c === k)}">${l}</button>`)}</div>
  <div class="tools"><label class="search">${icon('search')}<input type="search" data-live="q" value="${ui.q}" placeholder="기도 · 묵상 검색" aria-label="기도와 묵상 검색"></label></div>
  ${c === 'member' ? h`<div class="pview"><div class="seg" role="group" aria-label="보는 방법">${[['week', '주차별'], ['who', '사람별']].map(([k, l]) => h`<button data-act="prayView" data-v="${k}" aria-pressed="${String(ui.prayView === k)}">${l}</button>`)}</div>${ui.prayView === 'week' ? weekNav() : ''}</div>` : c === 'ans' ? '' : h`<div class="news">${types.map((t) => h`<a class="btn soft" href="#/new/${t}">${icon('plus')}${M.NOTE[t].name}</a>`)}</div>`}
  <div id="list" class="stack">${prayList()}</div></div>`;
}

// ---------- 설교 ----------
export function sermonList() {
  const q = ui.qs.trim().toLowerCase(), hit = (...s) => !q || s.some((x) => x?.toLowerCase().includes(q)), kinds = M.used('kind').filter((k) => M.notes(['sermon']).some((n) => n.kind?.trim() === k));
  const all = M.notes(['sermon']).filter((n) => !kinds.includes(ui.sKind) || n.kind?.trim() === ui.sKind), part = M.PARTS[ui.sView];
  const chips = kinds.length > 1 ? h`<div class="chips">${['', ...kinds].map((k) => h`<button data-act="sKind" data-v="${k}" aria-pressed="${String((kinds.includes(ui.sKind) ? ui.sKind : '') === k)}">${k || '전체'}</button>`)}</div>` : '';
  if (ui.sView === 'tags') {
    const cs = M.tagCount(all), cur = cs.some(([t]) => t === ui.sTag) ? ui.sTag : '', none = M.notes(['sermon']).filter((n) => !M.tagsOf(n).length).length;
    const ask = none ? h`<section class="card note1"><p><strong>키워드가 없는 설교 ${none}개</strong><small>Claude에 한 번에 부탁해 채울 수 있습니다.</small></p><button class="btn soft" data-act="kwAi">키워드 뽑기</button></section>` : '';
    const btn = ([t, c]) => h`<button data-act="tagGo" data-v="${t}" aria-pressed="${String(t === cur)}">${t}<small>${c}</small></button>`;
    if (!cur) { const l = cs.filter(([t]) => hit(t)); return h`${chips}${l.length ? h`<section class="card"><div class="chips cloud">${l.map(btn)}</div></section>` : q ? empty('찾는 키워드가 없습니다', '다른 낱말로 검색해 보세요.') : empty('아직 키워드가 없습니다', '설교를 정리할 때 키워드를 고르면 여기에 모입니다.')}${ask}`; }
    const got = all.filter((n) => M.tagsOf(n).includes(cur)), near = M.tagCount(got).filter(([t]) => t !== cur).slice(0, 12);
    return h`${chips}<section class="card"><div class="sub in"><h2>${cur} <small>설교 ${got.length}개</small></h2><button class="btn tiny" data-act="tagGo" data-v="">모든 키워드</button></div>${near.length ? h`<p class="mut">함께 나온 키워드</p><div class="chips cloud">${near.map(btn)}</div>` : ''}</section>${got.filter((n) => hit(n.title, n.ref, n.who, n.church, ...M.noteTexts(n))).map(noteCard)}`;
  }
  if (part) {
    const got = all.map((n) => ({ n, l: M.pieces(n, ui.sView).map((t, i) => ({ t, i })).filter(({ t }) => hit(D.strip(t), n.title, n.who, n.church, n.ref, n.kind, n.tags)) })).filter((x) => x.l.length);
    return h`${chips}${got.length ? got.map(({ n, l }) => h`<section class="card gather"><a class="lrow" href="#/n/${n.id}"><span class="grow"><strong>${M.noteName(n)}</strong><small>${[sd(n.date), n.who, n.church, n.ref].filter(Boolean).join(' · ')}</small></span>${icon('right')}</a>${l.map(({ t, i }) => h`<div class="qline"><p class="pre">${deco(t, n.links)}</p><button class="ib sm" data-act="copyLine" data-id="${n.id}" data-f="${ui.sView}" data-i="${i}" aria-label="복사">${icon('copy')}</button></div>`)}</section>`) : q ? empty('찾는 내용이 없습니다', '다른 낱말로 검색해 보세요.') : empty(`모아 둔 ${part.name} 칸이 비어 있습니다`, `설교를 정리할 때 ‘${part.name}’ 칸에 적으면 여기에 모입니다.`)}`;
  }
  const l = all.filter((n) => hit(n.title, n.ref, n.who, n.church, n.kind, n.tags, ...M.noteTexts(n)));
  return l.length ? h`${chips}${l.map(noteCard)}` : q ? h`${chips}${empty('찾는 설교가 없습니다', '제목, 본문, 설교자, 교회와 적은 내용으로 검색할 수 있어요.')}` : empty('아직 정리한 설교가 없습니다', '설교를 정리해 두면 묵상과 기도제목에서 @로 불러올 수 있어요.');
}
export const sermon = () => h`<div class="narrow"><div class="tools"><label class="search">${icon('search')}<input type="search" data-live="qs" value="${ui.qs}" placeholder="제목 · 본문 · 설교자 · 교회 검색" aria-label="설교 검색"></label><a class="btn pri" href="#/new/sermon">${icon('plus')}설교 정리</a></div><div class="seg sview" role="group" aria-label="보는 방법">${[['list', '설교'], ['tags', '키워드'], ['quote', '나눌 생각'], ['ask', '질문'], ['easy', '비유']].map(([k, l]) => h`<button data-act="sView" data-v="${k}" aria-pressed="${String(ui.sView === k)}">${l}</button>`)}</div><div id="list" class="stack">${sermonList()}</div></div>`;

// ---------- 성경 ----------
const inVs = (vs, x) => vs.some(([a, z]) => x.a <= z && x.z >= a);
// 겹치거나 이어진 절은 하나로: [1,7] [1,2] → [1,7]
const joinVs = (vs) => [...vs].sort((x, y) => x[0] - y[0]).reduce((l, [a, z]) => { const p = l.at(-1); if (p && a <= p[1] + 1) p[1] = Math.max(p[1], z); else l.push([a, z]); return l; }, []);
const bibNote = ({ r, vs }) => { const at = [...new Set(joinVs(vs).map(([a, z]) => z > 200 ? (a > 1 ? `${a}절부터` : '') : z > a ? `${a}-${z}절` : `${a}절`))].filter(Boolean).join(', ');
  return r.c === 'prep' ? h`<button class="lrow" data-act="prepGo" data-d="${r.date}"><span class="grow"><strong>${md(r.date)} 사랑방 모임</strong><small>${at}</small></span>${icon('right')}</button>`
    : h`<a class="lrow" href="#/n/${r.id}"><span class="grow"><strong>${M.noteName(r)}</strong><small>${[M.kindOf(r), sd(r.date), at].filter(Boolean).join(' · ')}</small></span>${icon('right')}</a>`; };
function bibChapter(b, c) {
  const bk = B.peek(b), prev = c > 1 ? [b, c - 1] : b ? [b - 1, B.COUNT[b - 1]] : null, next = c < B.COUNT[b] ? [b, c + 1] : b < 65 ? [b + 1, 1] : null;
  const ar = (x, n, l) => x ? h`<a class="ib" href="#/bible/${x[0] + 1}/${x[1]}" aria-label="${l}, ${B.chapter(...x)}">${icon(n)}</a>` : h`<span class="ib"></span>`;
  const on = M.notesOn(b, c), vs = on.flatMap((x) => x.vs), sel = ui.bs.l;
  return h`<div class="bibcols"><section class="card bibtext">${ui.qbBack && h`<button class="link" data-act="bibBack">‘${ui.qbBack}’ 찾은 결과로 돌아가기</button>`}
    <div class="bibnav">${ar(prev, 'left', '이전 장')}<button class="wkbtn" data-act="bibPick" aria-label="${B.chapter(b, c)}, 다른 곳 고르기"><strong>${B.chapter(b, c)}</strong><small>책과 장 고르기${icon('down')}</small></button>${ar(next, 'right', '다음 장')}</div>
    ${bk ? h`<div class="bvs">${B.rows(bk[c - 1]).map((x) => h`<button class="bv" data-act="bv" data-v="${x.a}" aria-pressed="${String(sel.includes(x.a))}"><span class="bn ${inVs(vs, x) ? 'has' : ''}">${x.z > x.a ? `${x.a}-${x.z}` : x.a}</span><span>${x.t}</span></button>`)}</div>
      <div class="bibnav foot">${ar(prev, 'left', '이전 장')}<small>성경전서 개역한글판 (대한성서공회)</small>${ar(next, 'right', '다음 장')}</div>`
    : ui.boff === `${b}/${c}` ? empty('본문을 불러오지 못했습니다', '인터넷에 연결되어 있는지 확인해 주세요. 한 번 연 책은 인터넷 없이도 나옵니다.', h`<button class="btn soft" data-act="bibRetry">다시 불러오기</button>`) : h`<p class="mut bibwait">불러오는 중…</p>`}</section>
  <aside class="stack"><section class="card"><h2>이 장을 다룬 내 글 ${on.length ? h`<small>${on.length}개</small>` : ''}</h2>${on.length ? h`${on.slice(0, 12).map(bibNote)}<p class="mut">다룬 절은 번호에 색이 있습니다.</p>` : h`<p class="mut">설교나 묵상에 ‘${B.chapter(b, c)}’을 적으면 여기에 모입니다.</p>`}</section></aside></div>
  ${sel.length ? h`<div class="bbar" role="group" aria-label="고른 절"><strong>${sel.length}절 고름</strong><span class="grow"></span><button class="btn tiny" data-act="bvClear">취소</button><button class="btn tiny" data-act="bvCopy">복사</button><button class="btn pri" data-act="bvPut">넣기</button></div>` : ''}`;
}
const mark = (t, ws) => t.split(new RegExp(`(${ws.map(reEsc).join('|')})`)).map((s, i) => i % 2 ? h`<mark>${s}</mark>` : h`${s}`);
function bibFound() {
  const q = ui.qb.trim(), r = B.parse(q), f = ui.bf, go = r && r.c <= B.COUNT[r.b] ? h`<button class="card lrow" data-act="bibGo" data-b="${r.b}" data-c="${r.c}" data-v="${r.v || ''}"><span class="grow"><strong>${B.label(r)} 열기</strong></span>${icon('right')}</button>` : '';
  if (r && !go) return empty(`${B.chapter(r.b, r.c)}이 없습니다`, `${B.BOOKS[r.b]}에는 ${B.chapter(r.b, B.COUNT[r.b]).split(' ')[1]}까지 있습니다.`);
  if (go || q.length < 2) return go || h`<p class="mut bibwait">두 글자 이상 적어 주세요.</p>`;
  if (f?.q !== q || f.state === 'load') return h`<p class="mut bibwait" id="bwait">${f?.q === q && f.n ? `성경을 불러오는 중 ${f.n}/66` : '찾는 중…'}</p>`;
  if (f.state === 'off') return empty('성경을 모두 불러오지 못했습니다', '처음 찾을 때는 인터넷 연결이 필요합니다.', h`<button class="btn soft" data-act="bibRetry">다시 찾기</button>`);
  const old = f.l.filter((x) => x.b < B.OLD).length, l = f.l.filter((x) => ui.bibPart === 'all' || (x.b < B.OLD) === (ui.bibPart === 'old')), show = l.slice(0, ui.bibMore * 50), ws = q.split(/\s+/);
  if (!f.l.length) return empty('찾는 말씀이 없습니다', '개역한글의 옛 표현으로 적혀 있을 수 있어요. 낱말을 짧게 줄여 보세요.');
  return h`<div class="seg" role="group" aria-label="찾을 곳">${[['all', '전체', f.l.length], ['old', '구약', old], ['new', '신약', f.l.length - old]].map(([k, n, c]) => h`<button data-act="bibPart" data-v="${k}" aria-pressed="${String(ui.bibPart === k)}">${n} ${c}</button>`)}</div>
  <section class="card">${show.map((x) => h`<button class="lrow bfound" data-act="bibGo" data-b="${x.b}" data-c="${x.c}" data-v="${x.a}"><span class="grow"><small>${B.BOOKS[x.b]} ${x.c}:${x.z > x.a ? `${x.a}-${x.z}` : x.a}</small><span>${mark(x.t, ws)}</span></span></button>`)}${!l.length ? h`<p class="mut">여기에는 없습니다.</p>` : ''}</section>${l.length > show.length ? h`<button class="btn soft full" data-act="bibMore">더 보기 (${l.length - show.length}개 남음)</button>` : ''}`;
}
export const bibMain = (b, c) => ui.qb.trim() ? h`<div class="stack">${bibFound()}</div>` : bibChapter(b, c);
export const bible = (b, c) => h`<div class="bib ${ui.bs.l.length && !ui.qb.trim() ? 'has-sel' : ''}"><div class="tools"><label class="search">${icon('search')}<input type="search" data-live="qb" value="${ui.qb}" placeholder="낱말이나 장절 찾기 (예: 위로, 시편 23:1)" aria-label="성경에서 찾기"></label></div><div id="bmain">${bibMain(b, c)}</div></div>`;
export const bibBooks = (cur) => h`${[['구약', 0, B.OLD], ['신약', B.OLD, 66]].map(([n, a, z]) => h`<h3>${n}</h3><div class="bgrid">${B.BOOKS.slice(a, z).map((x, i) => h`<button type="button" data-act="bibPick" data-b="${a + i}" aria-pressed="${String(a + i === cur)}">${x}</button>`)}</div>`)}`;
export const bibChaps = (b, cur) => h`<button type="button" class="btn tiny" data-act="bibPick">${icon('left')}책 고르기</button><div class="bgrid num">${Array.from({ length: B.COUNT[b] }, (_, i) => h`<button type="button" data-act="bibGo" data-b="${b}" data-c="${i + 1}" aria-pressed="${String(i + 1 === cur)}">${i + 1}</button>`)}</div>`;

// ---------- 글 ----------
const home4 = (t) => t === 'sermon' ? 'sermon' : 'pray';
export function note(n) {
  const T = M.NOTE[n.type], back = M.mentions(n.id);
  const srefs = (n.links || []).filter((l) => l.t === 'sermon' && M.noteTexts(n).some((x) => x?.includes('@' + l.label))).map((l) => V.get(l.id)).filter((x, i, a) => x && a.indexOf(x) === i), rel = n.type === 'sermon' ? M.related(n) : [];
  return h`<div class="narrow"><div class="bar2"><a class="btn soft" href="#/${home4(n.type)}">${icon('left')}목록</a><span class="grow"></span><button class="btn danger" data-act="delNote" data-id="${n.id}">삭제</button><a class="btn pri" href="#/n/${n.id}/edit">수정</a></div>
  <article class="card read"><small><span class="tag k-${n.type}">${M.kindOf(n)}</span>${full(n.date)}</small><h1>${M.noteName(n)}</h1>${(n.ref || n.who || n.church) && h`<p class="mut">${[n.ref, n.who, n.church].filter(Boolean).join(' · ')}${B.refs(n.ref).slice(0, 1).map((r) => h` <a class="link inl" href="#/bible/${r.b + 1}/${r.c}${r.v ? `/${r.v}` : ''}">성경에서 읽기</a>`)}</p>`}${n.type === 'sermon' && n.tags && h`<div class="chips tags">${M.tagsOf(n).map((t) => h`<button data-act="tagGo" data-v="${t}">#${t}</button>`)}</div>`}
  <div class="body">${n.body ? deco(n.body, n.links) : h`<span class="mut">내용이 없습니다.</span>`}</div>${ansLine(n)}${picGrid(M.pics(n.id))}${n.type === 'sermon' ? Object.entries(M.PARTS).map(([k, p]) => n[k]?.trim() && h`<h2>${p.name}</h2>${p.lines ? h`<ul class="plines k-${k}">${M.lines(n[k]).map((t) => h`<li>${deco(t, n.links)}</li>`)}</ul>` : h`<div class="body">${deco(n[k], n.links)}</div>`}`) : ''}</article>
  ${srefs.map((s) => h`<details class="card sref"><summary><span><small>불러온 설교 · ${md(s.date)}</small><strong>${M.noteName(s)}</strong></span></summary>${s.ref && h`<p class="mut">${s.ref}</p>`}<div class="body">${s.body ? deco(s.body, s.links) : '정리한 내용이 없습니다.'}</div><a class="link" href="#/n/${s.id}">설교 열기</a></details>`)}
  ${rel.length ? h`<section class="card"><h2>관련 설교</h2>${rel.map((r) => h`<a class="lrow" href="#/n/${r.n.id}"><span class="grow"><strong>${M.noteName(r.n)}</strong><small>${[sd(r.n.date), r.same && '같은 본문', r.both.map((t) => `#${t}`).join(' ')].filter(Boolean).join(' · ')}</small></span>${icon('right')}</a>`)}</section>` : ''}
  ${back.length ? h`<section class="card"><h2>${n.type === 'sermon' ? '이 설교를' : '이 글을'} 불러온 글</h2>${back.map(backRow)}</section>` : ''}</div>`;
}
// 키워드 고르기: 고른 것과 후보만 다시 그린다
export function keyBox(n) {
  const has = M.tagsOf(n), known = M.tagCount().map(([t]) => t), sug = has.length < K.MAX ? K.suggest(n, known) : [];
  return h`${has.length ? h`<div class="chips tags">${has.map((t) => h`<button type="button" data-act="kwDel" data-v="${t}" aria-label="${t} 빼기">#${t} ✕</button>`)}</div>` : ''}
    ${sug.length ? h`<small class="mut">후보 · 누르면 들어갑니다</small><div class="chips sug">${sug.map((t) => h`<button type="button" data-act="kwAdd" data-v="${t}">+ ${t}</button>`)}</div>` : has.length ? '' : h`<small class="mut">말씀을 정리하면 자주 나온 낱말이 후보로 나옵니다.</small>`}`;
}
export function noteEdit(n) {
  const T = M.NOTE[n.type], sc = `note|${n.id}`, f = (k, ph, type = 'text') => h`<input type="${type}" data-scope="${sc}" data-f="${k}" value="${n[k] || ''}" placeholder="${ph}" aria-label="${ph}">`;
  const pickF = (k, ph) => h`${raw(`<input type="text" list="dl-${k}" autocomplete="off"`)} data-scope="${sc}" data-f="${k}" value="${n[k] || ''}" placeholder="${ph}" aria-label="${ph}"><datalist id="dl-${k}">${M.used(k, n.id).map((x) => h`<option value="${x}"></option>`)}</datalist>`;
  const part = (k) => { const p = M.PARTS[k], box = area(sc, k, n[k], p.ph); return p.open ? h`<h3>${p.name}</h3>${box}` : h`<details class="part" data-part="${k}" ${n[k] || ui.parts[n.id + k] ? raw('open') : ''}><summary>${p.name}</summary>${box}</details>`; };
  return h`<div class="narrow"><div class="bar2"><a class="btn soft" href="#/${home4(n.type)}">${icon('left')}목록</a><small class="saved" id="saved"></small><span class="grow"></span><button class="btn pri" data-act="doneNote" data-id="${n.id}" data-type="${n.type}">완료</button></div>
  <div class="card write"><div class="two">${n.type === 'sermon' ? h`<div>${pickF('kind', '설교 종류')}</div>` : h`<span class="tag k-${n.type}">${T.name}</span>`}${f('date', '날짜', 'date')}</div>${n.type === 'sermon' ? h`<small class="mut" id="lead">${leadHint(n)}</small>` : ''}
  <div class="ttl">${f('title', T.title)}</div>
  ${n.type === 'sermon' ? h`${f('ref', '본문 말씀 (예: 요한복음 15:1-8)')}<div class="two"><div>${pickF('who', '설교자')}</div><div>${pickF('church', '교회')}</div></div>` : f('ref', '말씀 구절 (선택)')}
  <div class="sub in"><h3>${T.body}</h3><button class="btn tiny" data-act="atBtn">@ 설교 불러오기</button></div>${fmtBar()}${area(sc, 'body', n.body, T.body, 'tall')}${picBox(n.id)}
  ${n.type === 'sermon' ? h`<div class="kwbox"><div class="sub in"><h3>키워드 <small>${K.MAX}개까지</small></h3><button type="button" class="btn tiny" data-act="kwAi" data-id="${n.id}">Claude로 뽑기</button></div><div id="kw" data-id="${n.id}">${keyBox(n)}</div><form data-form="kw" class="kwadd"><input name="kw" list="dl-kw" autocomplete="off" maxlength="60" placeholder="직접 적기" aria-label="키워드 직접 적기"><datalist id="dl-kw">${M.tagCount().map(([t]) => h`<option value="${t}"></option>`)}</datalist><button class="btn soft">추가</button></form></div>` : ''}
  ${n.type === 'sermon' ? Object.keys(M.PARTS).filter((k) => !M.PARTS[k].old || D.strip(n[k]).trim()).map(part) : ''}<small class="mut">@시편 23:1-6처럼 적으면 말씀이, @ 뒤에 제목이나 이름을 적으면 설교나 사랑방원이 들어갑니다. 글을 고르고 ‘가’ 단추를 누르면 바로 꾸며집니다. 글은 자동으로 저장됩니다.</small></div></div>`;
}

// ---------- 훈련 ----------
export function train() {
  const ts = M.trainings(), ms = M.members();
  return h`<div class="wide"><div class="head"><div><h1>훈련 현황</h1><small class="mut">칸을 누르면 수강 상태를 바꿀 수 있어요.</small></div><button class="btn pri" data-act="trainForm">${icon('plus')}훈련 추가</button></div>
  ${!ts.length ? empty('등록된 훈련이 없습니다', '교회에서 받는 훈련을 순서대로 추가하세요. 예시 목록은 나중에 이름을 바꾸거나 지울 수 있습니다.', h`<button class="btn soft" data-act="trainSeed">예시 목록으로 시작</button>`) : h`
  <div class="card tblwrap"><table><thead><tr><th scope="col">이름</th>${ts.map((t) => h`<th scope="col"><button data-act="trainForm" data-id="${t.id}" title="훈련 수정">${t.name}<small>${ms.filter((m) => M.prog(t.id, m.id)?.s === 'done').length}/${ms.length} 수료</small></button></th>`)}</tr></thead>
  <tbody>${ms.map((m) => h`<tr><th scope="row"><a href="#/m/${m.id}">${m.name}</a></th>${ts.map((t) => { const p = M.prog(t.id, m.id); return h`<td><button class="cell ${p?.s || ''}" data-act="progForm" data-tid="${t.id}" data-mid="${m.id}" aria-label="${m.name} ${t.name} ${M.progText(t, p) || '미수강'}">${M.progText(t, p) || '–'}</button></td>`; })}</tr>`)}</tbody></table></div>${ms.length ? '' : h`<p class="mut">사랑방 탭에서 인원을 추가하면 표에 나타납니다.</p>`}`}</div>`;
}

// ---------- 설정 ----------
export function settings(pref) {
  const ar = M.archived(), st = V.getStatus(), bk = M.backup(), bin = M.trash();
  const opt = (name, list, cur) => h`<div class="seg" role="group">${list.map(([v, l]) => h`<button data-act="pref" data-k="${name}" data-v="${v}" aria-pressed="${String(String(cur) === String(v))}">${l}</button>`)}</div>`;
  return h`<div class="narrow stack"><h1>설정</h1>
  <section class="card"><h2>기기 간 동기화</h2><p>${SYNC[st]}</p>${!V.cloudOn() ? h`<p class="mut">아직 동기화가 설정되지 않아 다른 기기에서는 이 기록이 보이지 않습니다.</p>` : st === 'auth' ? h`<p class="mut">다른 기기에서 연결 코드가 바뀌었거나, 다른 기기에서 먼저 만든 사랑방이 있습니다. 그 기기의 연결 코드를 넣어 주세요.</p><button class="btn soft" data-act="joinForm">연결 코드 입력</button>` : h`${st === 'error' ? h`<p class="mut">기록은 이 기기에 저장되어 있습니다. 계속되면 Firebase 규칙과 js/config.js 값을 확인해 주세요.</p>` : ''}<button class="btn soft" data-act="sync">지금 동기화</button>`}</section>
  <section class="card"><h2>화면</h2>${opt('theme', [['', '시스템'], ['light', '밝게'], ['dark', '어둡게']], pref.theme)}</section>
  <section class="card"><h2>자동 잠금</h2><p class="mut">쓰지 않고 이 시간이 지나면 잠깁니다.</p>${opt('lockMin', [[5, '5분'], [10, '10분'], [30, '30분'], [60, '1시간']], pref.lockMin)}</section>
  <section class="card"><h2>비밀번호</h2><div class="btns"><button class="btn soft" data-act="pinForm">비밀번호 변경</button><button class="btn soft" data-act="lock">지금 잠그기</button></div></section>
  <section class="card"><h2>연결 코드</h2><p class="mut">새 기기를 처음 연결하거나 비밀번호를 잊었을 때 씁니다.</p><div class="btns"><button class="btn soft" data-act="codeShow">연결 코드 보기</button><button class="btn soft" data-act="codeNew">새로 만들기</button></div></section>
  <section class="card"><h2>백업</h2><p>${bk.at ? `마지막 백업 ${full(bk.at)} · ${bk.days ? bk.days + '일 전' : '오늘'}` : '아직 백업한 적이 없습니다.'}</p><p class="mut">백업 파일도 암호화되어 있어, 열 때 연결 코드가 필요합니다.</p><div class="btns"><button class="btn soft" data-act="backup">백업 파일 저장</button><label class="btn soft">백업 불러오기<input type="file" accept=".json,application/json" data-change="restore" class="sr"></label></div></section>
  <section class="card"><h2>보관한 인원</h2>${ar.length ? ar.map((m) => h`<div class="lrow"><a class="grow" href="#/m/${m.id}"><strong>${m.name}</strong></a><button class="btn tiny" data-act="unarchive" data-id="${m.id}">사랑방으로 복귀</button></div>`) : h`<p class="mut">졸업하거나 다른 사랑방으로 간 사람을 기록과 함께 보관할 수 있어요.</p>`}</section>
  <section class="card"><div class="sub in"><h2>휴지통</h2>${bin.length ? h`<button class="btn tiny" data-act="binAsk">비우기</button>` : ''}</div><p class="mut">지운 기록을 ${V.KEEP_DAYS}일 동안 보관한 뒤 완전히 지웁니다.</p>${bin.length ? bin.map((t) => h`<div class="lrow"><span class="grow"><strong class="clip2">${t.name || t.kind}</strong><small>${t.kind}${t.n > 1 ? ` · 기록 ${t.n}개` : ''} · ${t.left}일 뒤 완전히 삭제</small></span><button class="btn tiny" data-act="binBack" data-at="${t.at}">되돌리기</button><button class="btn tiny" data-act="binAsk" data-at="${t.at}" aria-label="${t.name || t.kind} 완전히 지우기">지우기</button></div>`) : h`<p>비어 있습니다.</p>`}</section><p class="mut">말씀 본문: 성경전서 개역한글판 (대한성서공회)</p></div>`;
}
