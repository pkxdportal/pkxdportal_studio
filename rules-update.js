/* PK XD PORTAL rules revision.
   Runs as a classic script INSIDE studio-engine.html, after its original script.
   Updates defaults and saved browser projects with the text from rules-data.js. */
(() => {
  "use strict";
  const REVISION = "2026-11-19-rules-4-50";
  const PREFIX = "pkxd-portal-rules-studio-v2";
  const MIGRATION_KEY = "pkxd-portal-rules-policy-version";
  const CURRENT_LANGUAGE_KEY = "pkxd-portal-language-v1";
  if (window.__pkxdRulesRevision === REVISION) return;
  window.__pkxdRulesRevision = REVISION;

  // Rules text lives in rules-data.js (loaded by studio-app.html, the parent page).
  const RULES = window.PKXDRulesData || (window.parent !== window ? window.parent.PKXDRulesData : null);
  if (!RULES) { console.error("rules-data.js is not loaded: rules were not updated."); return; }
  const patchState = (target, locale) => RULES.apply(target, locale);
  // Change the source templates, otherwise Reset would restore obsolete rules.
  patchState(DEFAULT_STATE_RU,"ru");
  patchState(DEFAULT_STATE_EN,"en");
  let migrated=false;
  try{
    if(localStorage.getItem(MIGRATION_KEY)!==REVISION){
      for(const locale of ["ru","en"]){
        const key=locale==="ru"?PREFIX:PREFIX+"-en";
        try{
          const saved=JSON.parse(localStorage.getItem(key));
          if(patchState(saved,locale))localStorage.setItem(key,JSON.stringify(saved));
        }catch(e){console.warn("Rules update: saved project",locale,e);}
      }
      localStorage.setItem(MIGRATION_KEY,REVISION);
      migrated=true;
    }
  }catch(e){console.warn("Rules update migration",e);}
  // Patch the open state once, then leave the owner's later edits intact.
  const openStateKey=currentLanguage==="en"?PREFIX+"-en":PREFIX;
  if(migrated || !localStorage.getItem(openStateKey)){
    patchState(state,currentLanguage);
    persist(true);
  }

  // Keep the global bilingual UI dictionary consistent with both versions.
  const newWords={
    "Что скрывать":"What to hide",
    "Выбери, что скрывать":"Choose what to hide",
    "Мои настройки → Что скрывать → включи нужные":"My Settings → What to hide → enable the options you need",
    "Спам: 4 одинаковых сообщения или 50+ эмодзи":"Spam: 4 identical messages or 50+ emojis",
    "Если мы узнаем, что забаненный участник зашёл в Портал с другого аккаунта, новый аккаунт тоже получит бан.":"If we learn that a banned member has entered the Portal using another account, the new account will also be banned."
  };
  Object.assign(MAIN_UI_RU_EN,newWords);
  Object.entries(newWords).forEach(([ru,en])=>{MAIN_UI_EN_RU[en]=ru;});

  // Copy exactly the same policies as shown on the RU/EN cards.
  window.rulesAsText=function(){ return RULES.formatText(state, currentLanguage); };

  render();

  const exportAllBtn=document.getElementById("exportAllBtn");
  if(!exportAllBtn)return;
  const container=document.createElement("div");
  container.id="rulesBilingualExports";
  container.style.cssText="display:grid;grid-template-columns:minmax(0,1fr);gap:9px;margin-top:10px";
  const buttons=[];
  for(const locale of ["ru","en"]){
    const button=document.createElement("button");
    button.type="button";
    button.className="ghost-btn";
    button.dataset.rulesDownload=locale;
    button.textContent=locale==="ru"?"🇷🇺 Скачать русские правила":"🇬🇧 Скачать английские правила";
    button.style.cssText="min-height:48px;padding:10px 12px;white-space:normal;font-size:12px;line-height:1.35;border-color:rgba(157,149,255,.42)";
    button.setAttribute("aria-label",locale==="ru"?"Скачать русские правила: 3 PNG":"Скачать английские правила: 3 PNG");
    button.addEventListener("click",()=>downloadLocale(locale));
    container.appendChild(button);
    buttons.push(button);
  }
  exportAllBtn.closest(".button-row")?.insertAdjacentElement("afterend",container);
  // Use localized labels even when the language changes later.
  function updateLabels(){
    const en=currentLanguage==="en";
    buttons[0].textContent=en?"🇷🇺 Download Russian rules":"🇷🇺 Скачать русские правила";
    buttons[1].textContent=en?"🇬🇧 Download English rules":"🇬🇧 Скачать английские правила";
  }
  // The original language switcher is not overridden; a capture listener only
  // updates our custom button labels after the old handler has run.
  document.getElementById("languageSwitcher")?.addEventListener("click",()=>setTimeout(updateLabels,0));
  updateLabels();

  async function frames(){
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  }
  async function downloadLocale(locale){
    if(exporting || buttons.some(button=>button.disabled))return;
    const previousLanguage=currentLanguage;
    let result="";
    let targetActivePage=state.activePage;
    buttons.forEach(button=>button.disabled=true);
    try{
      if(currentLanguage!==locale)setPortalLanguage(locale);
      targetActivePage=state.activePage;
      exporting=true;
      setExportButtons(true);
      const files=[];
      await frames();
      for(let index=0; index<state.pages.length; index++){
        state.activePage=index;
        render();
        await frames();
        try{
          const watermark=poster.querySelector(".pkxd-watermark-overlay");
          if(watermark && !watermark.complete) await watermark.decode();
        }catch(error){console.warn("Watermark decode",error);}
        const canvas=await makeCanvas();
        const blob=await canvasBlob(canvas);
        files.push(makePngFile(blob,"pkxd-portal-rules-"+locale+"-"+(index+1)+"-"+state.pages[index].id+".png"));
      }
      result=await deliverPngFiles(files,locale==="en"?"PK XD PORTAL English rules":"Правила PK XD PORTAL");
      if(result==="downloaded")showToast(locale==="en"?"English rules downloaded":"Русские правила скачаны");
      else if(result==="shared")showToast(locale==="en"?"English rules shared":"Русские правила отправлены");
    }catch(error){
      console.error("Rules download failed",error);
      showToast(error?.message||"Не удалось сохранить карточки");
    }finally{
      if(state?.pages?.length===3){
        state.activePage=targetActivePage;
        persist(true);
        render();
      }
      exporting=false;
      setExportButtons(false);
      buttons.forEach(button=>button.disabled=false);
      if(result!=="dialog" && currentLanguage!==previousLanguage){
        setPortalLanguage(previousLanguage);
      }else if(result==="dialog"){
        showToast(currentLanguage==="en"?"Choose images to save":"Выбери изображения для сохранения");
      }
      updateLabels();
    }
  }
})();