
const cases=[
["Evaluation","評估","模型與助教標註的整體一致率是多少？類別不平衡嗎？不同文類的效能如何？除了整體分數，也需要觀察清靜、荒寂與情緒三類的混淆。"],
["Verification","查證","核對所引用的真實古籍原文、書目及版本；重新執行資料查詢與計數。注意重複引文、OCR 錯字以及一詞多次出現。"],
["Validation","效度檢驗","『負面情緒』是否適當操作化了古典漢語的寂寞？模型也許把環境荒寂誤判為人物情緒。應建立由專家共同討論的語意標註方案，檢驗其跨文類與跨時代適切性。"],
["Grounding","實據奠基","定位每個詞例的完整上下文、作品、版本與時間。辨別描述場所、修行狀態或情感主體，不要僅以孤立詞形作判斷。"],
["Justification","證成","即使標註結果正確，詞義比例差異仍可能來自文類分布、文本留存、佛典翻譯或語料選取。需要分層分析、競爭假說及反例來支持語意變遷的主張。"],
["Provenance","溯源","保留版本、書目、文本定位、篩選條件、提示、模型與標註者記錄，讓同儕知道結果如何形成。版本不明的材料須標記。"]
];
const tabs=document.getElementById("caseTabs"),result=document.getElementById("caseResult");
function showCase(i){[...tabs.children].forEach((b,j)=>b.setAttribute("aria-pressed",j===i?"true":"false"));result.replaceChildren();const title=document.createElement("strong");title.textContent=cases[i][0]+"｜"+cases[i][1];const p=document.createElement("p");p.textContent=cases[i][2];result.append(title,p)}
cases.forEach((c,i)=>{const b=document.createElement("button");b.type="button";b.textContent=c[0];b.setAttribute("aria-pressed","false");b.addEventListener("click",()=>showCase(i));tabs.append(b)});showCase(0);
const E=id=>document.getElementById(id);
function audit(){const g=+E("gen").value,k=+E("capacity").value,d=+E("days").value,t=g*d,c=Math.min(g,k)*d,b=t-c,p=100*c/t;E("genV").value=g;E("capV").value=k;E("dayV").value=d;E("total").textContent=t.toLocaleString();E("checked").textContent=c.toLocaleString();E("backlog").textContent=b.toLocaleString();E("auditBar").children[0].style.width=p+"%";E("auditBar").children[1].style.width=(100-p)+"%";E("auditBar").setAttribute("aria-label",p.toFixed(0)+"% 完成查核，"+(100-p).toFixed(0)+"% 待查核")}
["gen","capacity","days"].forEach(id=>E(id).addEventListener("input",audit));audit();
const fields={cl:"claim",ev:"evidence_and_counterevidence",me:"method_and_validity",ju:"justification",pr:"provenance",un:"uncertainty",st:"status"};
E("download").addEventListener("click",()=>{if(!E("cl").value.trim()){E("ledgerMsg").textContent="請先填寫研究主張。";E("cl").focus();return}const obj={schema:"chai-claim-ledger-v0.1",recorded_at:new Date().toISOString()};for(const [id,key] of Object.entries(fields))obj[key]=E(id).value;const url=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:"application/json;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="claim-ledger.json";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);E("ledgerMsg").textContent="已啟動 JSON 檔案下載。"});
E("reset").addEventListener("click",()=>{if(Object.keys(fields).some(id=>id!=="st"&&E(id).value.trim())&&!window.confirm("確定清空尚未下載的表單內容？"))return;for(const id of Object.keys(fields)){if(id==="st")E(id).selectedIndex=0;else E(id).value=""}E("ledgerMsg").textContent="表單已清空。"});
