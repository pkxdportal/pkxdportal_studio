(function(){
"use strict";
// Official PK XD PORTAL chat rules, updated 19 November 2026.
// Keep both language versions separate. Preserve customized visual styles.
const REVISION="rules-2026-11-19";
const KEY="pkxd-portal-rules-studio-v2";
const DEFAULTS={ru:{
      version: 2,
      activePage: 0,
      theme: "portal",
      backgroundImage: "",
      backgroundOpacity: 28,
      pages: [
        {
          id: "penalties",
          navTitle: "Наказания",
          navMeta: "мут, варн, бан",
          kicker: "Правила чатов",
          title: "Наказания",
          subtitle: "Три уровня. Решение зависит от нарушения и контекста.",
          footer: "Правила действуют только в наших чатах",
          sections: [
            {
              number: "01",
              tag: "Нарушение",
              name: "Мут",
              duration: "1 час",
              color: "#56dcff",
              items: [
                "Спам: 3 одинаковых сообщения или 20+ эмодзи",
                "Флуд стикерами, GIF, голосовыми, кружками или аудио"
              ],
              note: "Сообщения удаляются, участник временно не может писать."
            },
            {
              number: "02",
              tag: "Предупреждение",
              name: "Варн",
              duration: "3 варна = бан",
              color: "#ffbf55",
              items: [
                "Провокации и конфликты",
                "Пиар / реклама",
                "Запрещённые ссылки",
                "Политика, религиозные споры, расизм"
              ],
              note: "Третий активный варн приводит к бану."
            },
            {
              number: "03",
              tag: "Навсегда",
              name: "Бан",
              duration: "Без срока",
              color: "#ff557d",
              items: [
                "Слив личных данных",
                "Скам / обман",
                "Серьёзные угрозы / пожелания смерти",
                "18+ медиа и ссылки",
                "Вредоносные ссылки / рейды",
                "Обход наказания"
              ],
              note: "Если забаненный участник вернётся с твинка или другого аккаунта, новый аккаунт тоже получит бан."
            }
          ]
        },
        {
          id: "filters",
          navTitle: "Личные фильтры",
          navMeta: "твои границы",
          kicker: "Настрой чат под себя",
          title: "Личные фильтры",
          subtitle: "Ты сам выбираешь, что не хочешь получать в свой адрес.",
          intro: "Мат, обычные оскорбления, шипперство и ЛГБТ-темы не запрещены для всего чата.",
          chips: ["Мат", "Оскорбления", "Шипперство", "ЛГБТ-темы"],
          botLabel: "Открой бота",
          bot: "@pkxdportal_zornik_bot",
          botPath: "Личные фильтры → включи нужные",
          steps: [
            { number: "01", title: "Выбери фильтры", text: "Включи только те темы, которые не хочешь получать лично." },
            { number: "02", title: "Первое нарушение", text: "Сообщение удаляется." },
            { number: "03", title: "Повтор за 24 часа", text: "Нарушитель получает мут или варн." }
          ],
          footer: "Фильтры защищают тебя, но не запрещают тему всему чату"
        },
        {
          id: "important",
          navTitle: "Важно",
          navMeta: "контекст и обжалование",
          kicker: "Перед отправкой сообщения",
          title: "Что важно знать",
          subtitle: "Короткие условия, которые дополняют основные наказания.",
          scopeIcon: { type: "text", value: "Где" },
          scope: "Правила действуют только в чатах PK XD PORTAL.",
          outsideLabel: "Действия вне Портала",
          outside: "Обычно за действия вне Портала мы не наказываем. Но за серьёзные нарушения из категории «Бан навсегда» против владельца Портала, при наличии доказательств, человек тоже может получить бан.",
          important: [
            "Незнание правил не освобождает от ответственности",
            "Администрация учитывает контекст"
          ],
          importantIcons: [
            { type: "text", value: "!" },
            { type: "text", value: "✓" }
          ],
          appealLabel: "Нужно снять наказание?",
          appealText: "Некоторые наказания можно снять по ссылке",
          appealLink: "t.me/pkxdportal/57",
          footer: "Сохрани карточки, чтобы правила всегда были под рукой"
        }
      ]
    },en:{
      "version": 2,
      "activePage": 0,
      "theme": "portal",
      "backgroundImage": "",
      "backgroundOpacity": 28,
      "pages": [
            {
                  "id": "penalties",
                  "navTitle": "Penalties",
                  "navMeta": "mute, warn, ban",
                  "kicker": "Chat rules",
                  "title": "Penalties",
                  "subtitle": "Three levels. The decision depends on the violation and context.",
                  "footer": "Rules apply only in our chats",
                  "sections": [
                        {
                              "number": "01",
                              "tag": "Violation",
                              "name": "Mute",
                              "duration": "1 hour",
                              "color": "#56dcff",
                              "items": [
                                    "Spam: 3 identical messages or 20+ emojis",
                                    "Flooding with stickers, GIFs, voice messages, video messages, or audio"
                              ],
                              "note": "Messages are deleted and the member temporarily cannot send messages."
                        },
                        {
                              "number": "02",
                              "tag": "Warning",
                              "name": "Warn",
                              "duration": "3 warns = ban",
                              "color": "#ffbf55",
                              "items": [
                                    "Provocations and conflicts",
                                    "Self-promotion / advertising",
                                    "Prohibited links",
                                    "Politics, religious disputes, racism"
                              ],
                              "note": "A third active warn results in a ban."
                        },
                        {
                              "number": "03",
                              "tag": "Permanent",
                              "name": "Ban",
                              "duration": "No expiration",
                              "color": "#ff557d",
                              "items": [
                                    "Leaking personal data",
                                    "Scam / fraud",
                                    "Serious threats / death wishes",
                                    "18+ media and links",
                                    "Malicious links / raids",
                                    "Evading punishment"
                              ],
                              "note": "If a banned member returns with an alt or another account, the new account will also be banned."
                        }
                  ]
            },
            {
                  "id": "filters",
                  "navTitle": "Personal filters",
                  "navMeta": "your boundaries",
                  "kicker": "Customize your chat",
                  "title": "Personal filters",
                  "subtitle": "You choose what you do not want directed at you.",
                  "intro": "Swearing, ordinary insults, shipping, and LGBT topics are not banned for the whole chat.",
                  "chips": [
                        "Swearing",
                        "Insults",
                        "Shipping",
                        "LGBT topics"
                  ],
                  "botLabel": "Open the bot",
                  "bot": "@pkxdportal_zornik_bot",
                  "botPath": "Personal filters → enable what you need",
                  "steps": [
                        {
                              "number": "01",
                              "title": "Choose filters",
                              "text": "Enable only the topics you personally do not want to receive."
                        },
                        {
                              "number": "02",
                              "title": "First violation",
                              "text": "The message is deleted."
                        },
                        {
                              "number": "03",
                              "title": "Repeat within 24 hours",
                              "text": "The violator receives a mute or warn."
                        }
                  ],
                  "footer": "Filters protect you, but do not ban a topic for the whole chat"
            },
            {
                  "id": "important",
                  "navTitle": "Important",
                  "navMeta": "context and appeals",
                  "kicker": "Before sending a message",
                  "title": "What you need to know",
                  "subtitle": "Short conditions that supplement the main penalties.",
                  "scopeIcon": {
                        "type": "text",
                        "value": "Where"
                  },
                  "scope": "Rules apply only in PK XD PORTAL chats.",
                  "outsideLabel": "Actions outside the Portal",
                  "outside": "Usually we do not punish actions outside the Portal. But for serious violations from the “Permanent ban” category against a Portal owner, if there is evidence, the person may also be banned.",
                  "important": [
                        "Not knowing the rules does not exempt you from responsibility",
                        "Administration considers the context"
                  ],
                  "importantIcons": [
                        {
                              "type": "text",
                              "value": "!"
                        },
                        {
                              "type": "text",
                              "value": "✓"
                        }
                  ],
                  "appealLabel": "Need to remove a punishment?",
                  "appealText": "Some punishments can be removed using the link",
                  "appealLink": "t.me/pkxdportal/57",
                  "footer": "Save the cards so the rules are always at hand"
            }
      ]
}};
function clone(x){return JSON.parse(JSON.stringify(x));}
function valid(x){return !!(x && x.version===2 && Array.isArray(x.pages) && x.pages.length===3 && x.pages[0]?.id==="penalties" && x.pages[1]?.id==="filters" && x.pages[2]?.id==="important");}
function applyOfficialText(state,lang){
 const en=lang==="en";
 const punishment=state.pages[0].sections;
 const mute=punishment[0],warn=punishment[1],ban=punishment[2];
 mute.name=en?"Mute":"Мут";
 mute.duration=en?"1 hour":"1 час";
 mute.color="#ffd45a";
 mute.items=en
   ?["Spam: 3 identical messages or 20+ emojis","Flooding with stickers, GIFs, voice messages, video messages, or audio"]
   :["Спам: 3 одинаковых сообщения или 20+ эмодзи","Флуд стикерами, GIF, голосовыми, кружками или аудио"];
 warn.name=en?"Warn":"Варн";
 warn.duration=en?"3 warns = ban":"3 варна = бан";
 warn.color="#ffa956";
 warn.items=en
   ?["Provocations and conflicts","Self-promotion / advertising","Prohibited links","Politics, religious disputes, racism"]
   :["Провокации и конфликты","Пиар / реклама","Запрещённые ссылки","Политика, религиозные споры, расизм"];
 ban.name=en?"Ban":"Бан";
 ban.duration=en?"Permanent":"Навсегда";
 ban.color="#ff557d";
 ban.items=en
   ?["Leaking personal data","Scam / fraud","Serious threats / death wishes","18+ media and links","Malicious links / raids","Evading punishment"]
   :["Слив личных данных","Скам / обман","Серьёзные угрозы / пожелания смерти","18+ медиа и ссылки","Вредоносные ссылки / рейды","Обход наказания"];
 ban.note=en
   ?"If we find out that a banned member joined the Portal with an alt or another account, the new account will also receive a ban."
   :"Если мы узнаем, что забаненный участник зашёл в Портал с твинка или другого аккаунта, новый аккаунт тоже получит бан.";
 const filters=state.pages[1];
 filters.navTitle=en?"What to Hide":"Что скрывать";
 filters.title=en?"What to Hide":"Что скрывать";
 filters.botPath=en?"My Settings → What to Hide → enable the ones you need":"Мои настройки → Что скрывать → включи нужные";
 filters.intro=en
   ?"Swearing, ordinary insults, shipping and LGBT topics are not prohibited for the whole chat."
   :"Мат, обычные оскорбления, шипперство и ЛГБТ-темы не запрещены для всего чата.";
 filters.steps=en
   ?[
     {number:"01",title:"Choose what to hide",text:"Enable the topics you personally do not want to receive."},
     {number:"02",title:"First violation",text:"The message is deleted."},
     {number:"03",title:"Repeat within 24 hours",text:"The member receives a mute or warn."}
   ]
   :[
     {number:"01",title:"Выбери, что скрывать",text:"Включи только те темы, которые не хочешь получать лично."},
     {number:"02",title:"Первое нарушение",text:"Сообщение удаляется."},
     {number:"03",title:"Повтор за 24 часа",text:"Нарушитель получает мут или варн."}
   ];
 const important=state.pages[2];
 important.outside=en
   ?"Usually we do not punish actions outside the Portal. However, if there is evidence of a serious violation from the “Permanent ban” category against a Portal owner, the offender may also be banned."
   :"Обычно за действия вне Портала мы не наказываем. Но за серьёзные нарушения из категории «Бан навсегда» против владельца Портала, при наличии доказательств, человек тоже может получить бан.";
 important.important=en
   ?["Not knowing the rules does not exempt you from responsibility","Administration considers the context"]
   :["Незнание правил не освобождает от ответственности","Администрация учитывает контекст"];
 important.appealLink="t.me/pkxdportal/10204";
 state.officialRulesRevision=REVISION;
 return state;
}
function keyFor(lang){return lang==="en"?KEY+"-en":KEY;}
function bootstrap(lang,force=false){
 const key=keyFor(lang);
 try{
   let state=JSON.parse(localStorage.getItem(key)||"null");
   if(!valid(state))state=clone(DEFAULTS[lang]);
   if(force||state.officialRulesRevision!==REVISION){
     applyOfficialText(state,lang);
     localStorage.setItem(key,JSON.stringify(state));
   }
   return state;
 }catch(e){console.warn("Official rules update:",e);return applyOfficialText(clone(DEFAULTS[lang]),lang);}
}
function reset(lang){
 const state=applyOfficialText(clone(DEFAULTS[lang==="en"?"en":"ru"]),lang);
 localStorage.setItem(keyFor(lang),JSON.stringify(state));
 return state;
}
function formatText(lang){
 const en=lang==="en",state=bootstrap(en?"en":"ru"),penalties=state.pages[0].sections;
 const filters=state.pages[1],important=state.pages[2];
 const titles=en?["💛 Mute 1 hour","🧡 Warn (3 warns = ban)","🔴 Permanent ban"]
                :["💛 Мут 1 час","🧡 Варн ( 3 варна = бан )","🔴 Бан навсегда"];
 const lines=[en?"🖥 PK XD PORTAL chat rules":"🖥 Правила чатов PK XD PORTAL","",en?"Rules apply only in our chats.":"Правила действуют только в наших чатах.",""];
 penalties.forEach((section,index)=>{
   lines.push(titles[index],"");
   section.items.forEach((item,n)=>{
     const lastBan=index===2&&n===section.items.length-1;
     lines.push("➤ "+item+(lastBan?". "+section.note:""));
   });
   lines.push("");
 });
 lines.push(
   en?"🛡 What to Hide":"🛡 Что скрывать","",
   filters.intro,
   (en?"Don't want to receive these messages personally: ":"Не хочешь получать это лично: ")+filters.bot+" → "+filters.botPath+".",
   en?"First violation: the message is deleted. A repeat within 24 hours leads to a mute or warn.":"Первое нарушение — удаление сообщения. Повтор за 24 часа — мут или варн.",
   "",en?"❤ Important":"❤ Важно","",
   "⚠️ "+important.outside,"",
   ...important.important.map(item=>"➤ "+item),
   en?"➤ Appeal certain punishments: https://"+important.appealLink
     :"➤ Снять некоторые наказания: https://"+important.appealLink
 );
 return lines.join("\n");
}
// Bootstrap BEFORE the giant editor iframe starts so both RU and EN load
// the correct official text on the very first render.
bootstrap("ru");
bootstrap("en");
window.PKXDOfficialRules=Object.freeze({revision:REVISION,bootstrap,reset,formatText});
})();