/* About — withok.kr 작업 상세 페이지와 같은 레이아웃
   ┌ 머리: 분류 / 제목 ………… 연도 [태그][태그]…   (아직 정하지 않은 글은 "..." 으로 둡니다)
   ├ 2×2 격자: 사진 · 사진 / 사진 · 소개 글
   └ 오른쪽 열(참고 사이트의 List 자리)은 일단 비워 둡니다. */
(()=>{
 const button=document.querySelector('#about-button');
 if(!button)return;
 const TEXT='『사물은 이야기를 모으고』는 2026년 홍익대학교 사회문화적디자인(2) 수업에서 김가민·김지은·김효은·박해림·윤지유가 기획 및 진행한 워크숍 《사다 사물 사담: 소비와 정체성》을 토대로 제작되었습니다. 이 워크숍은 개인이 직접 고르고 소비한 사물을 통해 그 안에 담긴 정체성과 이야기를 탐구하고자 마련되었습니다. 참여자들은 지난 1년 이내에 자신만의 기준으로 고르고 구매한 사물을 한 가지씩 가져와 서로의 사물을 살펴보며, 사물을 선택했던 당시의 상황과 마음, 사물을 고르며 상상했던 자신의 모습, 그리고 실제로 사물과 함께한 경험에 관한 이야기를 나누었습니다. 이러한 과정을 통해 하나의 사물에 각자의 취향과 가치관, 자신이 되고 싶은 모습에 대한 기대가 어떻게 담겨 있는지 살펴보았으며, 나아가 소비를 사물을 소유하는 행위를 넘어 자신의 정체성을 상상하고 구체화해 나가는 과정으로 바라보고자 하였습니다. 이 웹사이트에 수록된 글과 사진의 무단 전재 및 복제를 금합니다.';
 const PHOTOS=[
  ['assets/about/about-1.jpg','워크숍 테이블 위에 사다 사물 사담 번호표를 늘어놓는 손'],
  ['assets/about/about-2.jpg','자신이 가져온 사물을 테이블 위에 꺼내 놓는 참여자'],
  ['assets/about/about-3.jpg','번호표를 단 참여자들의 사물이 놓인 테이블']
 ];
 const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};

 const page=make('section');page.id='about-page';page.hidden=true;
 page.setAttribute('role','dialog');page.setAttribute('aria-modal','true');page.setAttribute('aria-label','About');
 const head=make('header','about-head');
 const close=make('button','about-close','Close ×');close.type='button';close.lang='en';
 head.append(close);

 const layout=make('div','about-layout');
 const main=make('article','about-main');
 // 머리: 아직 정하지 않은 글은 "..." (참고 사이트의 분류·제목·연도·태그 자리)
 const kind=make('p','about-kind','...');
 const row=make('div','about-title-row');
 const title=make('h2','about-title','... ...');
 const year=make('span','about-year','...');
 const tags=make('ul','about-tags');tags.setAttribute('aria-label','태그');
 const palette=(window.KeywordColors?.list||[]).slice(0,4).map(k=>k.color);
 (palette.length?palette:['#FFD84D','#365CFF','#F35BAA','#6DDC8B']).forEach(color=>{
  const li=make('li',null,'...');li.style.backgroundColor=color;li.style.color=window.SiteColors?.ink?.(color)||'#000';tags.append(li);
 });
 row.append(title,year,tags);
 // 2×2 격자: 위 두 칸과 왼쪽 아래는 사진, 오른쪽 아래는 소개 글
 const grid=make('div','about-grid');
 PHOTOS.forEach(([src,alt])=>{
  const figure=make('figure');const img=make('img');img.src=src;img.alt=alt;img.loading='lazy';img.decoding='async';figure.append(img);grid.append(figure);
 });
 const copy=make('div','about-text');copy.lang='ko';copy.append(make('p',null,TEXT));grid.append(copy);
 main.append(kind,row,grid);
 const side=make('aside','about-side');side.setAttribute('aria-hidden','true');   // 오른쪽 목록 자리: 일단 비워 둡니다
 layout.append(main,side);
 page.append(head,layout);
 document.body.append(page);

 let background=[],returnFocus=null;
 function open(){
  if(!page.hidden)return;
  returnFocus=document.activeElement;
  background=[...document.body.children].filter(e=>e!==page).map(e=>[e,e.inert]);background.forEach(([e])=>e.inert=true);
  page.hidden=false;page.scrollTop=0;document.documentElement.classList.add('about-open');close.focus();
 }
 function hide(){
  if(page.hidden)return;
  page.hidden=true;document.documentElement.classList.remove('about-open');
  background.forEach(([e,inert])=>e.inert=inert);background=[];
  returnFocus?.focus?.();
 }
 button.addEventListener('click',open);
 close.addEventListener('click',hide);
 page.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();hide()}});
 window.AboutPage={open,hide};
})();
