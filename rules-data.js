/* PK XD PORTAL: the ONE place for the official chat rules text (RU + EN).
   Used by official-rules.js (parent page: copy/reset/bootstrap) and by
   rules-update.js (inside studio-engine.html: cards and defaults).
   To change the rules, edit only this file and bump REVISION. */
(() => {
  "use strict";
  const REVISION = "2026-11-28-rules-4-50";
  const COPY = {
    ru: {
      penalties: {
        footer: "Правила действуют только в наших чатах",
        sections: [
          {
            color: "#ffe36a",
            name: "Мут",
            duration: "1 час",
            items: [
              "Спам: 4 одинаковых сообщения или 50+ эмодзи",
              "Флуд стикерами, GIF, голосовыми, кружками или аудио"
            ],
            note: "Сообщения удаляются, участник временно не может писать."
          },
          {
            color: "#ffb657",
            name: "Варн",
            duration: "3 варна = бан",
            items: [
              "Провокации и конфликты",
              "Пиар / реклама",
              "Запрещённые ссылки",
              "Политика, религиозные споры, расизм"
            ],
            note: "Третий активный варн приводит к бану."
          },
          {
            color: "#ff557d",
            name: "Бан",
            duration: "Без срока",
            items: [
              "Слив личных данных",
              "Скам / обман",
              "Серьёзные угрозы / пожелания смерти",
              "18+ медиа и ссылки",
              "Вредоносные ссылки / рейды",
              "Обход наказания"
            ],
            note: "Если мы узнаем, что забаненный участник зашёл в Портал с другого аккаунта, новый аккаунт тоже получит бан."
          }
        ]
      },
      filters: {
        navTitle: "Что скрывать",
        title: "Что скрывать",
        subtitle: "Ты сам выбираешь, какие сообщения не хочешь получать лично.",
        intro: "Мат, обычные оскорбления, шипперство и ЛГБТ-темы не запрещены для всего чата.",
        botPath: "Мои настройки → Что скрывать → включи нужные",
        steps: [
          {title:"Выбери, что скрывать",text:"Включи только те темы, которые не хочешь получать лично."},
          {title:"Первое нарушение",text:"Сообщение удаляется."},
          {title:"Повтор за 24 часа",text:"Нарушитель получает мут или варн."}
        ],
        footer:"Настройки защищают тебя, но не запрещают тему всему чату"
      },
      important: {
        scope:"Правила действуют только в чатах PK XD PORTAL.",
        outside:"Обычно за действия вне Портала мы не наказываем. Но за серьёзные нарушения из категории «Бан навсегда» против владельца Портала, при наличии доказательств, человек тоже может получить бан.",
        important:[
          "Незнание правил не освобождает от ответственности",
          "Администрация учитывает контекст"
        ],
        appealLink:"t.me/pkxdportal/10204"
      }
    },
    en: {
      penalties: {
        footer:"Rules apply only in our chats",
        sections:[
          {
            color:"#ffe36a",
            name:"Mute",
            duration:"1 hour",
            items:[
              "Spam: 4 identical messages or 50+ emojis",
              "Flooding with stickers, GIFs, voice messages, video messages or audio"
            ],
            note:"The messages are deleted, and the member temporarily cannot send messages."
          },
          {
            color:"#ffb657",
            name:"Warn",
            duration:"3 warns = ban",
            items:[
              "Provocations and conflicts",
              "Self-promotion / advertising",
              "Prohibited links",
              "Politics, religious disputes, racism"
            ],
            note:"A third active warning leads to a ban."
          },
          {
            color:"#ff557d",
            name:"Ban",
            duration:"No expiration",
            items:[
              "Leaking personal data",
              "Scams / fraud",
              "Serious threats / wishing someone dead",
              "18+ media and links",
              "Malicious links / raids",
              "Evading punishment"
            ],
            note:"If we learn that a banned member has entered the Portal using another account, the new account will also be banned."
          }
        ]
      },
      filters: {
        navTitle:"What to hide",
        title:"What to hide",
        subtitle:"You decide which messages you do not want to receive personally.",
        intro:"Swearing, ordinary insults, shipping and LGBT topics are not banned for the whole chat.",
        botPath:"My Settings → What to hide → enable the options you need",
        steps:[
          {title:"Choose what to hide",text:"Enable only the topics you personally do not want to receive."},
          {title:"First violation",text:"The message is deleted."},
          {title:"Repeat within 24 hours",text:"The offender receives a mute or a warning."}
        ],
        footer:"These settings protect you without banning topics for the entire chat"
      },
      important:{
        scope:"The rules apply only in PK XD PORTAL chats.",
        outside:"We normally do not punish actions outside the Portal. However, serious violations from the 'Permanent ban' category against a Portal owner can also result in a ban if there is evidence.",
        important:[
          "Not knowing the rules does not exempt you from responsibility",
          "The administration considers the context"
        ],
        appealLink:"t.me/pkxdportal/10204"
      }
    }
  };
  function patchState(target, locale) {
    if (!target || !Array.isArray(target.pages) || target.pages.length !== 3) return false;
    if (target.pages[0]?.id !== "penalties" || target.pages[1]?.id !== "filters" || target.pages[2]?.id !== "important") return false;
    const copy=COPY[locale];
    const penalties=target.pages[0],filters=target.pages[1],important=target.pages[2];
    if (!Array.isArray(penalties.sections) || penalties.sections.length<3) return false;
    penalties.footer=copy.penalties.footer;
    copy.penalties.sections.forEach((source,index)=>{
      const destination=penalties.sections[index];
      if (!destination) return;
      destination.color=source.color;
      destination.name=source.name;
      destination.duration=source.duration;
      destination.items=[...source.items];
      destination.note=source.note;
    });
    filters.navTitle=copy.filters.navTitle;
    filters.title=copy.filters.title;
    filters.subtitle=copy.filters.subtitle;
    filters.intro=copy.filters.intro;
    filters.bot="@pkxdportal_zornik_bot";
    filters.botPath=copy.filters.botPath;
    filters.steps=copy.filters.steps.map((item,index)=>({...filters.steps?.[index],...item}));
    filters.footer=copy.filters.footer;
    important.scope=copy.important.scope;
    important.outside=copy.important.outside;
    important.important=[...copy.important.important];
    important.appealLink=copy.important.appealLink;
    return true;
  }

  function formatText(state, language){
    const lang=language==="en"?"en":"ru";
    const p=state.pages[0],f=state.pages[1],i=state.pages[2];
    const en=lang==="en";
    const lines=[
      en?"🖥 PK XD PORTAL chat rules":"🖥 Правила чатов PK XD PORTAL",
      "",
      en?"Rules apply only in our chats.":"Правила действуют только в наших чатах.",
      "",
      en?"💛 Mute: 1 hour":"💛 Мут 1 час",
      "",
      ...p.sections[0].items.map(item=>"➤ "+item),
      "",
      en?"🧡 Warning (3 warnings = ban)":"🧡 Варн (3 варна = бан)",
      "",
      ...p.sections[1].items.map(item=>"➤ "+item),
      "",
      en?"🔴 Permanent ban":"🔴 Бан навсегда",
      "",
      ...p.sections[2].items.slice(0,-1).map(item=>"➤ "+item),
      "➤ "+p.sections[2].items[p.sections[2].items.length-1]+". "+p.sections[2].note,
      "",
      en?"🛡 What to hide":"🛡 Что скрывать",
      "",
      f.intro,
      en?"Don't want to receive this personally?":"Не хочешь получать это лично:",
      f.bot+" → "+f.botPath+".",
      (en?"First violation: ":"Первое нарушение: ")+f.steps[1].text,
      (en?"Repeat within 24 hours: ":"Повтор за 24 часа: ")+f.steps[2].text,
      "",
      en?"❤ Important":"❤ Важно",
      "",
      (en?"⚠️ ":"⚠️ ")+i.outside,
      "",
      ...i.important.map(item=>"➤ "+item),
      en?"➤ Appeal certain punishments: https://"+i.appealLink:"➤ Снять некоторые наказания: https://"+i.appealLink
    ];
    return lines.join("\n");
  }
  window.PKXDRulesData = Object.freeze({ revision: REVISION, copy: COPY, apply: patchState, formatText });
})();
