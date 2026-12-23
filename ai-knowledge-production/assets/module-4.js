"use strict";
const E=id=>document.getElementById(id);
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n}
function fmt(x,d=2){return Number(x).toFixed(d)}
function metric(parent,label,value,text,rust=false){const row=el("div","metric");row.append(el("span","",label),el("strong","",text));const track=el("div","metric-track"),bar=el("div","metric-fill"+(rust?" rust":""));bar.style.width=Math.max(0,Math.min(1,value))*100+"%";track.append(bar);row.append(track);parent.append(row)}
function tabs(id,items,select){const p=E(id);items.forEach((item,i)=>{const b=el("button","",item.label);b.type="button";b.setAttribute("aria-pressed",i===0?"true":"false");b.addEventListener("click",()=>{[...p.children].forEach((x,j)=>x.setAttribute("aria-pressed",j===i?"true":"false"));select(i)});p.append(b)})}
const root2=Math.sqrt(2);
const decode=f=>[f[0]+f[2]/root2,f[1]+f[2]/root2];
function mix(){const f=[1,2,3].map(i=>Number(E("f"+i).value));f.forEach((v,i)=>E("f"+(i+1)+"v").value=fmt(v));const h=decode(f),p=E("mixPlot");p.replaceChildren();const scale=3.6;const x=h[0]/scale*100,y=h[1]/scale*100;const line=el("div","mixvector");line.style.width=Math.hypot(x,y)+"%";line.style.transform="rotate("+(-Math.atan2(y,x)*180/Math.PI)+"deg)";const point=el("div","mixpoint");point.style.left=x+"%";point.style.bottom=y+"%";const label=el("div","mixlabel","("+h.map(v=>fmt(v,2)).join(", ")+")");label.style.left=Math.min(93,Math.max(10,x))+"%";label.style.bottom=Math.min(90,y+4)+"%";p.append(line,point,label);p.setAttribute("aria-label","h1="+fmt(h[0],3)+", h2="+fmt(h[1],3));const o=E("mixCoords");o.replaceChildren();metric(o,"激活座標 h₁",h[0]/scale,fmt(h[0],3),true);metric(o,"激活座標 h₂",h[1]/scale,fmt(h[1],3),true);E("mixText").textContent="非零分量："+f.filter(x=>x>0).length+"；L1 範數："+fmt(f.reduce((a,b)=>a+b,0),3)+"。"}
["f1","f2","f3"].forEach(k=>E(k).addEventListener("input",mix));
E("basisA").onclick=()=>{E("f1").value=1;E("f2").value=1;E("f3").value=0;mix()};
E("basisB").onclick=()=>{E("f1").value=0;E("f2").value=0;E("f3").value=1.41;mix()};mix();
function sparseCode(lambda){let best=null;for(let i=0;i<=30;i++)for(let j=0;j<=30;j++)for(let k=0;k<=30;k++){const f=[i*.05,j*.05,k*.05],h=decode(f),err=(h[0]-1)**2+(h[1]-1)**2,l1=f.reduce((a,b)=>a+b,0),loss=err+lambda*l1;if(!best||loss<best.loss-1e-12||Math.abs(loss-best.loss)<1e-12&&err<best.err-1e-12)best={f,h,err,l1,loss,l0:f.filter(x=>x>0).length}}return best}
function renderSAE(){const lambda=Number(E("lambda").value),b=sparseCode(lambda);E("lambdaV").value=fmt(lambda);const p=E("saeCode");p.replaceChildren();b.f.forEach((v,i)=>metric(p,"f"+(i+1),v/1.5,fmt(v,3)));E("saeError").textContent=fmt(b.err,4);E("saeL1").textContent=fmt(b.l1,3);E("saeL0").textContent=b.l0;E("saeResult").textContent="重建 ĥ = ("+b.h.map(x=>fmt(x,3)).join(", ")+")；總損失 = "+fmt(b.loss,4)+"。"}
E("lambda").addEventListener("input",renderSAE);renderSAE();
const causalCases=[{label:"Clean 原始",s:1,e:1,n:1,desc:"原始輸入有反向證據，模型的 s、e、n 都為 1。這是比較基線。"},
{label:"Corrupted 受擾",s:1,e:0,n:1,desc:"移除／擾動反向證據；本玩具中使 e 從 1 降為 0，其餘不變。"},
{label:"Patch e",s:1,e:1,n:1,desc:"以 clean 的 e 值替換 corrupted 的 e，其餘維持 corrupted。"},
{label:"Ablate s",s:0,e:0,n:1,desc:"在 corrupted 基礎上將 s 歸零，檢查孤寂詞線索的影響。"},
{label:"負控制 n",s:1,e:0,n:0,desc:"在 corrupted 基礎上把風格線索 n 歸零。已知 n 的係數是 0，因此不應改變模型輸出。"}];
const mOf=c=>.2-.8*c.s+1.6*c.e+0*c.n;
const sigmoid=m=>1/(1+Math.exp(-m));
function showCausal(i){const c=causalCases[i],m=mOf(c),p=sigmoid(m),base=mOf(causalCases[1]),clean=mOf(causalCases[0]),ratio=(m-base)/(clean-base);E("causalDesc").textContent=c.desc+"｜(s,e,n) = ("+[c.s,c.e,c.n].join(", ")+")";E("causalM").textContent=fmt(m,3);E("restore").textContent=fmt(ratio*100,0)+"%";const ml=E("causalProbs");ml.replaceChildren();metric(ml,"證據不足",p,fmt(p*100,1)+"%");metric(ml,"有寂寞感",1-p,fmt((1-p)*100,1)+"%",true);const concl=i===2?"Patch e 在這個已知模型完整恢復 clean 的 logit 差；支持 e 的因果作用。":i===4?"改變無關風格分量沒有影響，顯示活躍不等於有因果作用。":i===3?"歸零 s 改變了 logit 差，但未恢復所有 clean 效果。":i===1?"反向證據消失，模型偏向「有寂寞感」。": "原始條件下模型較傾向證據不足。";E("causalResult").textContent=concl}
tabs("causalTabs",causalCases,showCausal);showCausal(0);
function download(name,data,type){const u=URL.createObjectURL(new Blob([data],{type}));const a=el("a");a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000)}
const get=id=>E(id).value.trim(),record=ids=>Object.fromEntries(ids.map(id=>[id,get(id)]));
E("exportMI").onclick=()=>{const keys=["miMode","miId","miHyp","miPositive","miNegative","miIntervention","miLimits","miLink"];if(!get("miHyp")&&!get("miId")){E("miStatus").textContent="請至少填寫探索對象或暫定假說。";return}download("feature_investigation.json",JSON.stringify({schema:"chai-mi-investigation-v0.1",created_at:new Date().toISOString(),...record(keys)},null,2),"application/json;charset=utf-8");E("miStatus").textContent="已啟動下載。"};
const reviewCases=[
{label:"甲：高分論文",description:"一篇 AI 協助完成的歷史論文，格式整齊、文筆流暢，附 12 條引用。抽查發現其中兩條引用的文獻確實存在，但原文不支持主張；模型用現代情緒分類器直接標註古典文本。作者保留資料來源，沒有提供分析版本或提示。",guide:"優先處理 verification（引用支持度）、validation（構念及跨時代效度）、justification（語意變遷推論）和 provenance（來源及分析流程）。外觀品質良好不能補償核心缺陷。必要工作：重新查證、重定義測量、交代資料／模型版本，依結果限縮或撤回主張。"},
{label:"乙：負面結果",description:"另一篇文章發現某代理方法沒有優於簡單基線。資料及程式公開，限制清楚，獨立研究者重算後取得一致結果。研究問題有價值，但作者尚未比較新的不同領域資料，論證也未聲稱可外推。",guide:"負面結果與有限結論可具有重要知識貢獻。重現支持計算一致，並不表示跨資料效度已確立；審查焦點是研究設計、公平基線、統計不確定性及主張範圍，而不是有沒有正面結果。"},
{label:"丙：漂亮電路",description:"研究者在一個開權重 LLM 的特定 SAE 中發現一個 feature 對某類悲傷句子高激活；加強該方向後，模型偏向悲傷詞。研究只有四個英文實例，作者進一步宣稱『寂寞是所有文化中相同的負面情緒』，未使用其他文化材料。",guide:"模型內部的介入證據支持局部行為的可操控性，但不能直接證成跨文化主張。需檢查 feature 特異性、負控制、跨輸入與語言的效度、訓練與評測語料，另以人文社會證據驗證文化假說。"}
];
const dims=[["evaluation","Evaluation 評估"],["verification","Verification 查證"],["validation","Validation 效度"],["grounding","Grounding 實據"],["justification","Justification 證成"],["provenance","Provenance 溯源"]];
for(const [key,name] of dims){const d=el("div"),lab=el("label","",name),select=el("select");lab.htmlFor="rev_"+key;select.id="rev_"+key;for(const [v,t] of [["","U 資訊不足／未評"],["0","0 不足"],["1","1 部分支持"],["2","2 充分"]]){const o=el("option","",t);o.value=v;select.append(o)}d.append(lab,select);E("reviewForm").append(d)}
let currentReview=0;const reviews=reviewCases.map(()=>({}));
function captureReview(){const d={decision:get("reviewDecision"),reason:get("reviewReason")};for(const [k] of dims)d[k]=get("rev_"+k);reviews[currentReview]=d}
function showReview(i){captureReview();currentReview=i;const c=reviewCases[i],r=reviews[i];E("reviewCase").textContent=c.description;for(const [k] of dims)E("rev_"+k).value=r[k]||"";E("reviewDecision").value=r.decision||"";E("reviewReason").value=r.reason||"";E("reviewResult").textContent="先閱讀、作答與討論，再顯示討論提示。";E("reviewStatus").textContent=""}
tabs("reviewTabs",reviewCases,showReview);showReview(0);
E("showReview").onclick=()=>{captureReview();E("reviewResult").replaceChildren(el("strong","","可考慮的審查意見（非唯一答案）"),el("p","",reviewCases[currentReview].guide))};
E("exportReview").onclick=()=>{captureReview();const payload=reviewCases.map((c,i)=>({case_id:i+1,title:c.label,...reviews[i]})).filter(c=>c.decision||c.reason||dims.some(([k])=>c[k]));if(!payload.length){E("reviewStatus").textContent="請至少填一案的評閱。";return}download("epistemic_review.json",JSON.stringify({schema:"chai-epistemic-review-v0.1",created_at:new Date().toISOString(),reviews:payload},null,2),"application/json;charset=utf-8");E("reviewStatus").textContent="已啟動下載。"};
E("exportPledge").onclick=()=>{const texts=["pledge1","pledge2","pledge3"].map(get);if(!texts.some(Boolean)){E("pledgeStatus").textContent="請先填入承諾。";return}const t="# 我的 AI 研究公約\n\n"+["委託 AI 的研究環節","保留人類學術判斷","下一個研究專案的知識檢核"].map((v,i)=>"## "+v+"\n"+texts[i]).join("\n\n");download("my_research_pledge.md",t,"text/markdown;charset=utf-8");E("pledgeStatus").textContent="已啟動下載。"};
