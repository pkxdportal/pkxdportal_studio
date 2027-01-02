// Project type "avatar": avatars in the team's own look. The AI chooses the look, the words and the colour,
// Studio cuts the character out and adds the outline, the glow and the portal (creative/js/avatar-look.js).
export const COLORS = { cyan: 0, blue: 35, violet: 85, pink: 130, red: 180, gold: 230, green: 300 }; // turn of the portal colour, the same as in avatar-style.js

const color = { type: "enum", enum: Object.keys(COLORS), default: "cyan", desc: "цвет портала: бирюзовый, синий, фиолетовый, розовый, красный, золотой, зелёный" };
const character = { type: "asset", required: true, desc: "персонаж" };

export const AVATAR = {
  type: "variant", key: "kind", common: {},
  variants: {
    hero: {
      desc: "персонаж выходит из портала, имя идёт по кругу. Подходит для человека, бота или персонажа", fields: {
        character, name: { type: "string", max: 14, desc: "имя, коротко" }, color
      }
    },
    channel: {
      desc: "портал в круглой рамке и крупная надпись. Подходит для канала или чата", fields: {
        text: { type: "text", required: true, max: 24, desc: "одна или две короткие строки через `\\n`, например `PK XD\\nPORTAL`" },
        picture: { type: "asset", desc: "картинка позади портала. Без неё останется зимняя сцена" }
      }
    },
    scene: {
      desc: "картинка пользователя в круглой рамке и надпись внизу", fields: {
        picture: { type: "asset", required: true, desc: "картинка, лучше квадратная, важное в центре" },
        text: { type: "string", max: 12, desc: "одно слово" }
      }
    },
    party: {
      desc: "праздник: большое число и до трёх персонажей", fields: {
        text: { type: "string", max: 18, desc: "строка над числом, например «Вас уже»" },
        number: { type: "string", required: true, max: 5, desc: "число, например `700`" },
        characters: { type: "array", of: { type: "asset" }, min: 1, max: 3, required: true, desc: "id персонажей текстом, главный первый" },
        color
      }
    }
  }
};

export const SCHEMA = {
  title: { type: "string", required: true, max: 60, desc: "название" },
  avatars: { type: "array", of: AVATAR, min: 1, max: 10, required: true, desc: "аватарки" },
  notes: { type: "text", max: 3000, desc: "заметки для редакции" }
};

export const EXAMPLE = {
  format: "pkxdp", formatVersion: 1, type: "avatar", schemaVersion: 1,
  title: "Аватарка: Глитч", generator: "ChatGPT",
  assets: [{ id: "img1", name: "glitch.png", kind: "image", description: "Глитч в полный рост без фона" }],
  project: {
    title: "Аватарка Глитч",
    avatars: [
      { kind: "hero", character: "img1", name: "Глитч", color: "violet" },
      { kind: "party", text: "Вас уже", number: "700", characters: ["img1"], color: "pink" }
    ]
  }
};

export const avatarType = {
  id: "avatar",
  name: "Аватарки",
  icon: "🧑‍🎨",
  version: 1,
  url: "creative.html?tool=avatar",
  instructionsFile: "avatar.instructions.md",
  schema: SCHEMA,
  example: EXAMPLE,
  migrations: {},
  adapter: "../creative/js/bridge-adapter.js",
  ai: {
    title: "аватарки в стиле PK XD PORTAL",
    summary: "Аватарки с персонажем, порталом и надписью.",
    purpose: "Ты придумываешь аватарки для PK XD PORTAL: выбираешь вид, надпись и цвет. Сам портал, обводку и свечение вокруг персонажа нарисует Studio, поэтому от тебя нужен только файл с выбором.",
    ask: "«Пришли картинку персонажа и напиши, для кого аватарка и какое имя на ней нужно».",
    steps: [
      "Пойми, для кого аватарка: человек, бот, канал или праздник.",
      "Выбери вид. Если пользователь не просил конкретный, возьми `hero`, когда есть персонаж, и `scene`, когда прислали готовую сцену.",
      "Подбери цвет портала к персонажу так, чтобы он не сливался с порталом.",
      "Сделай столько аватарок, сколько просят. Просят варианты: сделай 3 с разным видом или цветом."
    ],
    rules: [["Надписи", [
      "Чем короче, тем лучше: аватарку видно размером с ноготь.",
      "Имя и надпись пиши точно как просит пользователь. Не просит надпись: поле не заполняй."
    ]]],
    templateHints: () => [],
    assets: [
      "Персонаж нужен без фона или на одноцветном фоне. Если на картинке обычный фон, всё равно используй её и напиши в `notes`, что фон надо убрать.",
      "Одну картинку можно поставить в несколько аватарок."
    ]
  }
};
