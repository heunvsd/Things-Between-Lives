/* This layer owns participation state; the original workshop data is never edited. */
(()=>{
 const form=document.querySelector('#expectation-form'),input=document.querySelector('#expectation');
 const status=document.querySelector('#visitor-status'),field=document.querySelector('.expectation-field');
 const loading=document.querySelector('#visitor-loading');
 const preview=document.createElement('div'),previewCopy=document.createElement('div');
 preview.className='expectation-preview';preview.setAttribute('aria-hidden','true');preview.append(previewCopy);field.prepend(preview);
 input.addEventListener('scroll',()=>{previewCopy.style.transform=`translateY(${-input.scrollTop}px)`});
 const measure=document.createElement('div');measure.className='expectation-measure';measure.setAttribute('aria-hidden','true');field.append(measure);
 let alignmentQueued=false;
 function alignInput(){
  if(alignmentQueued)return;alignmentQueued=true;
  requestAnimationFrame(()=>{
   alignmentQueued=false;if(!field.clientHeight)return;
   measure.classList.toggle('is-placeholder',!input.value);
   measure.style.width=Math.max(0,field.clientWidth-2)+'px';measure.textContent=(input.value||input.placeholder)+'\u200b';
   // Read the containing field, not the textarea whose padding we are changing.
   const inset=Math.max(3,(field.clientHeight-2-measure.getBoundingClientRect().height)/2);
   field.style.setProperty('--input-inset',inset.toFixed(2)+'px');
  });
 }
 new ResizeObserver(alignInput).observe(field);
 document.fonts.addEventListener('loadingdone',alignInput);
 const states=new Map(),products=window.WORKSHOP_PRODUCTS;
 let hasRecords=false;
 let person=13,view=1,worker=null,request=0,busy=false,timeout,composing=false;
 const state=()=>{if(!states.has(person))states.set(person,{draft:'',result:null,message:''});return states.get(person)};
 const changed=()=>window.dispatchEvent(new Event('visitorchange'));
 function update(){
  const current=state();
  document.querySelector('#sheet').dataset.view=String(view);
  document.querySelector('#sheet').dataset.basis=view===2?'visitor':'workshop';
  document.querySelector('#sheet').dataset.compared=String(Boolean(current.result));
  document.querySelectorAll('[data-view-button]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.viewButton)===view)));
  document.querySelector('#participation').hidden=view!==2||!products[person];
  document.querySelector('#workshop').inert=view===2;
  document.querySelector('#workshop').setAttribute('aria-hidden',String(view===2));
  form.setAttribute('aria-busy',String(busy));
  loading.hidden=!(busy&&view===2&&products[person]);
  status.textContent=current.message;alignInput();
  previewCopy.replaceChildren();const result=current.result;
  preview.hidden=!result;form.dataset.preview=String(Boolean(result));
  if(result){
   const text=current.draft,leading=text.length-text.trimStart().length;let cursor=0;
   result.groups.flatMap(g=>g.queryRanges.map(r=>({...r,start:r.start+leading,end:r.end+leading,color:window.TYPESET_DATA?window.SiteColors.keywordColor(g.id,result.groups.map(group=>group.id)):g.color}))).sort((a,b)=>a.start-b.start).forEach(r=>{
    if(r.start<cursor)return;previewCopy.append(document.createTextNode(text.slice(cursor,r.start)));
    const mark=document.createElement('mark');mark.textContent=text.slice(r.start,r.end);mark.style.setProperty('--connection',r.color);if(window.SiteColors)mark.style.setProperty('--meaning-ink',window.SiteColors.ink(r.color));previewCopy.append(mark);cursor=r.end;
   });previewCopy.append(document.createTextNode(text.slice(cursor)));
   previewCopy.style.transform=`translateY(${-input.scrollTop}px)`;
  }
 }
 function cancel(){
  request++;clearTimeout(timeout);
  if(worker&&busy){worker.terminate();worker=null}
  busy=false;
  loading.hidden=true;form.setAttribute('aria-busy','false');
 }
 function switchView(next){if(next===view)return;view=next;if(view===1)cancel();update();changed()}
 document.querySelectorAll('[data-view-button]').forEach(b=>b.addEventListener('click',()=>switchView(Number(b.dataset.viewButton))));
 input.addEventListener('compositionstart',()=>{composing=true;cancel()});
 input.addEventListener('compositionend',()=>{composing=false});
 input.addEventListener('input',()=>{
  const current=state(),hadResult=Boolean(current.result);cancel();current.draft=input.value;
  current.result=null;current.message='';update();if(hadResult)changed();
 });
 input.addEventListener('keydown',event=>{
  if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing&&!composing){event.preventDefault();compare()}
 });
 form.addEventListener('submit',event=>{event.preventDefault();compare()});
 function compare(){
  const text=input.value.trim();
  if(view!==2||busy||composing||state().result?.text===text)return;
  if(!hasRecords){state().message='아직 비교할 기록이 없습니다. 작성한 기대는 이 화면에 남아 있습니다.';update();return}
  if(text.length<4){state().message='상상한 일상이나 기대를 조금 더 적어 주세요.';update();input.focus();return}
  cancel();view=2;busy=true;const id=++request,current=state();current.draft=input.value;current.result=null;
  current.message='';update();changed();
  try{
   if(!worker)worker=new Worker(new URL(window.TYPESET_DATA?'semantic-worker.mjs?v=10&layout=tiles':'semantic-worker.mjs?v=8',document.baseURI),{type:'module'});
   worker.onmessage=({data})=>{
    if(id!==request)return;
    if(data.type==='progress')return;
    if(data.id!==id||data.person!==person)return;
    clearTimeout(timeout);busy=false;
    if(data.type==='result'){
     current.result=data.result;
     current.message='';
    }else {console.error('Semantic model:',data.message);current.message='의미 비교를 준비하지 못했습니다. 입력은 남아 있으니 잠시 후 다시 시도해 주세요.';}
    update();changed();
   };
   worker.onerror=event=>{console.error('Semantic worker:',event.message);if(id!==request)return;cancel();current.message='의미 비교를 불러오지 못했습니다. 입력을 유지했습니다. 다시 시도해 주세요.';update()};
   worker.postMessage({id,person,text});
   timeout=setTimeout(()=>{if(id!==request)return;cancel();current.message='준비가 오래 걸려 비교를 멈췄습니다. 입력을 유지했습니다. 다시 시도해 주세요.';update()},120000);
  }catch{cancel();current.message='이 화면은 웹 주소에서 열어 주세요. 로컬 파일에서는 의미 비교를 시작할 수 없습니다.';update()}
 }
 const help=document.querySelector('#visitor-help');
 const panels={
  how:{title:'How to',paragraphs:['Step 2의 네모 칸에 떠오르는 장면이나 기대하는 변화를 적고 Enter를 눌러 주세요. Shift+Enter로 줄을 바꿀 수 있습니다.','1에서는 워크숍 참여자의 글과 기존 기록을, 2에서는 나의 기대와 닮은 기록을 읽습니다. 같은 색은 비슷한 지향을 뜻하며, 공통점이 약하면 연결하지 않습니다.','아래의 연결 구절에 마우스를 올리면 같은 의미로 연결된 표현이 빨간 배경과 흰 글자로 함께 표시됩니다. 마우스를 떼면 돌아오며, 밑줄을 누르면 원문을 열 수 있습니다.','2에서는 제출한 내용의 비교가 끝나면 관련 없는 부분에 검정 취소선이 나타납니다. 닮은 구절은 취소선 없이 남으며, 밑줄을 누르면 원문이 새 탭으로 열립니다. 창을 좁히면 같은 글들이 겹치고, 1로 돌아가면 기존 블록 방식으로 읽습니다.']},
  info:{title:'Info',paragraphs:['물건을 통해 어떤 생활과 자신을 상상하는지, 타인의 소비 경험과 함께 읽는 공간입니다. 구매를 권하기보다 나의 기대를 탐색하고 바꿔보는 과정을 보여줍니다.','아래 글은 수집한 원문을 바탕으로 표시합니다. 참여자마다 영문 기록의 약 절반, 일본어 기록의 약 3분의 1을 한국어로 번역하고 나머지는 원래 언어로 남겼습니다. 본문이 확인되지 않은 기록은 제외하고, 언급이 없다는 안내와 생략 표시는 빼고 이어 읽습니다. 전체 맥락은 각 기록의 출처 링크에서 확인할 수 있습니다.','입력은 이 브라우저 안에서만 의미를 비교하며, 외부로 전송하거나 저장하지 않습니다. 새로고침하면 입력과 결과가 사라집니다.','의미 비교는 다국어 문장 모델과 기록에서 검토한 기대·경험을 사용합니다. 모든 뉘앙스를 판단할 수는 없어, 반대 의미이거나 연결이 불확실한 문장은 남겨 둡니다. 결과는 정답이나 상품 추천이 아닙니다.']}
 };
 if(window.TYPESET_DATA){
  panels.how.paragraphs=[
   'Step 1은 워크숍 참여자의 이야기와 다른 사람들의 기록을 함께 읽습니다. 화면을 최대화하면 같은 사람의 세 기록이 한 행에 나란히 놓입니다. 왼쪽은 선택 당시의 상황과 마음, 중앙은 상상한 나의 모습, 오른쪽은 사물과 함께한 경험입니다.',
   '창을 줄이면 왼쪽은 폭에 맞춰 줄바꿈되고, 중앙은 문단 폭을 더 오래 유지하며, 오른쪽은 글의 길이에 따라 달라집니다. 서로 다른 문단 높이로 행의 정렬이 점차 어긋나고, 다시 넓히면 정렬됩니다.',
   '검정 지면 위에서 한 사람의 세 기록을 사물의 색상과 검정 사이의 가로 색면으로 연결합니다. 이 색면은 처음부터 글과 함께 존재합니다. 창을 줄이면 서로 다른 조판의 글과 색면이 함께 잘려 교차합니다. 키워드 박스는 화면 크기와 관계없이 별도의 단색을 유지합니다. 같은 박스 색은 서로 닮은 구체적인 의미를 나타냅니다. 구절에 마우스를 올리면 연결된 표현이 함께 강조되고, 클릭하면 워크숍 글과 해당 기록을 함께 읽을 수 있습니다.',
   '작은 화면에서는 원문 보기를 눌러 모든 글을 끊김 없이 읽을 수 있습니다. 각 작성자명을 누르면 세 항목과 수집한 전체 원문, 출처 링크를 볼 수 있습니다.',
   'Step 2에 떠오르는 장면이나 기대하는 변화를 적고 Enter를 누르세요. Shift+Enter는 줄바꿈입니다. 실제 기록의 닮은 표현을 연결하고, 나머지 실제 기록에는 취소선을 표시합니다. 원문 보기에서는 취소선을 걷어 냅니다.',
   '각 항목은 원문과 맥락 요약의 중복을 덜어낸 한 문단입니다. 실제 기록을 바탕으로 한 문단만 표시하며, 색상 연결과 의미 비교도 실제 기록에 근거합니다.'
  ];
  panels.info.paragraphs=[
   '사물을 선택하게 된 이유와 기대에 주목하고, 같은 사물을 선택한 서로 다른 사람들의 생활을 비교하는 공간입니다. 소비를 통해 어떤 자신과 일상을 상상하는지 탐색합니다.',
   '각 행은 한 사람, 각 열은 상황·상상·경험이라는 하나의 항목입니다. 같은 표에서 출발한 세 조판은 창을 줄일 때 문단 폭과 높이가 다르게 변합니다. 문단의 실제 위치를 따라 지면도 분절되며, 다시 넓히면 세 항목의 행 정렬이 복원됩니다.',
   '선택 당시의 상황과 마음, 사물을 고르며 상상한 나의 모습, 사물과 함께한 경험으로 구분합니다. 각 항목은 제공된 원문 발췌와 맥락 요약에서 중복을 덜어 한 문단으로 재구성했습니다. 문단 전체가 직접 인용은 아니며, 구체적인 상황과 감정, 말투를 가능한 한 유지했습니다. 원문 자료와 전체 한국어 번역은 별도로 보존합니다.',
   '원문에 없는 가상 보완은 공개 화면에서 제외하고 출처 데이터에만 보관합니다. 공통점을 판단하는 근거로 사용하지 않습니다. 실제 본문이 확인되지 않은 15개 기록은 공개하지 않고 데이터에만 보존합니다.',
   '입력은 이 브라우저 안에서 비교하며 외부로 전송하거나 저장하지 않습니다. 새로고침하면 입력과 결과가 사라집니다. 의미가 불확실하면 억지로 연결하지 않으며, 결과는 정답이나 상품 추천이 아닙니다.'
  ];
 }
 for(const key of ['how','info'])document.querySelector('#'+key+'-button').addEventListener('click',()=>{
  const panel=panels[key];help.querySelector('h2').textContent=panel.title;
  const body=help.querySelector('.help-copy');body.replaceChildren(...panel.paragraphs.map(text=>{const p=document.createElement('p');p.textContent=text;return p}));help.showModal();
 });
 help.querySelector('button').addEventListener('click',()=>help.close());
 window.Visitor={
  get view(){return view},get result(){return state().result},
  setPerson(next){
   if(person!==next.id){if(busy)state().message='비교를 멈췄습니다. 작성한 문장은 남아 있습니다.';cancel();person=next.id;input.value=state().draft}
   const product=products[person],section=document.querySelector('#participation'),bar=document.querySelector('#view-nav');
   section.hidden=!product;bar.hidden=!product;
   hasRecords=Object.values(window.ORIGINAL_ACCOUNTS).some(row=>row.owner===next.name&&row.included);
   update();
  }
 };
})();
