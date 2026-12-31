/* Gumla — content. General everyday English for Arabic speakers.
   Everything here is plain data: add a lesson or an episode by adding an object. */

const LESSONS = [
  {
    id: "l1",
    level: "A1",
    title: "أول تعارف",
    blurb: "أول جمل بتقولها لما تقابل حد جديد.",
    free: true,
    sentences: [
      { en: "My name is Sara and I am from Egypt.", ar: "اسمي سارة وأنا من مصر." },
      { en: "I live in a small flat near the market.", ar: "ساكن في شقة صغيرة قريب من السوق." },
      { en: "How are you today?", ar: "إزيك النهاردة؟" },
      { en: "Nice to meet you.", ar: "فرصة سعيدة." },
      { en: "I work in a bank.", ar: "بشتغل في بنك." },
      { en: "See you tomorrow morning.", ar: "أشوفك بكرة الصبح." }
    ]
  },
  {
    id: "l2",
    level: "A1",
    title: "في السوبر ماركت",
    blurb: "تسأل عن حاجة وتدفع من غير ما تتلخبط.",
    free: true,
    sentences: [
      { en: "Where is the milk, please?", ar: "فين اللبن لو سمحت؟" },
      { en: "How much is this bread?", ar: "العيش ده بكام؟" },
      { en: "I need two kilos of rice.", ar: "محتاج كيلوين رز." },
      { en: "Do you have a bag?", ar: "عندك شنطة؟" },
      { en: "The queue is very long.", ar: "الطابور طويل أوي." },
      { en: "I will pay by card.", ar: "هدفع بالكارت." }
    ]
  },
  {
    id: "l3",
    level: "A2",
    title: "في القهوة",
    blurb: "تطلب، وتسأل، وتصلّح غلطة في الحساب.",
    free: false,
    sentences: [
      { en: "Can I have a cup of tea, please?", ar: "ممكن كوباية شاي لو سمحت؟" },
      { en: "Do you want to sit inside or outside?", ar: "عايز تقعد جوه ولا برا؟" },
      { en: "The bill is wrong, we did not order this.", ar: "الحساب غلط، إحنا مطلبناش ده." },
      { en: "I am waiting for a friend.", ar: "مستني صاحب لي." },
      { en: "Let's meet at seven instead.", ar: "خلينا نتقابل الساعة سبعة بدل كده." },
      { en: "Could you speak more slowly, please?", ar: "ممكن تتكلم أبطأ شوية؟" }
    ]
  },
  {
    id: "l4",
    level: "B1",
    title: "مشكلة في الطريق",
    blurb: "تعتذر، وتشرح، وتاخد قرار في اللحظة.",
    free: false,
    sentences: [
      { en: "The bus was late so I missed the meeting.", ar: "الأتوبيس اتأخر فأنا فوّتت الاجتماع." },
      { en: "I have been waiting here for twenty minutes.", ar: "مستني هنا عشرين دقيقة." },
      { en: "If we leave now, we will catch the last train.", ar: "لو مشينا دلوقتي هنلحق آخر قطار." },
      { en: "The traffic is usually worse on Sundays.", ar: "المرور عادة أسوأ يوم الحد." },
      { en: "Let me know when you arrive.", ar: "قوللي لما توصل." },
      { en: "I would rather take a taxi than wait.", ar: "أفضّل آخد تاكسي من إني أستنى." }
    ]
  }
];

const SERIES = [
  {
    slug: "new-neighbour",
    level: "A1–A2",
    title: "الجار الجديد",
    blurb: "سبع حلقات قصيرة عن جار انتقل جنب البيت، وإزاي الاتنين بقوا أصحاب. كل حلقة ٣ جمل و٣ كلمات.",
    free: 1,
    episodes: [
      {
        n: 1,
        title: "شنطة على السلم",
        sentences: [
          { en: "Someone moved into the flat next door.", ar: "حد انتقل للشقة اللي جنبي." },
          { en: "I heard boxes on the stairs all morning.", ar: "سمعت كراتين على السلم طول الصبح." },
          { en: "A man with a small dog said hello to me.", ar: "راجل معاه كلب صغير سلّم عليّا." }
        ],
        words: [
          { en: "neighbour", ar: "جار" },
          { en: "stairs", ar: "سلم" },
          { en: "move in", ar: "ينتقل للسكن" }
        ]
      },
      {
        n: 2,
        title: "الكلب اسمه بسكوت",
        sentences: [
          { en: "The dog's name is Biscuit and it is very friendly.", ar: "اسم الكلب بسكوت وهو ودود جدًا." },
          { en: "It waits by the door every evening.", ar: "بيستنى جنب الباب كل مسا." },
          { en: "I gave it a little bread.", ar: "إديته حتة عيش صغيرة." }
        ],
        words: [
          { en: "friendly", ar: "ودود" },
          { en: "wait", ar: "يستنى" },
          { en: "bread", ar: "عيش" }
        ]
      },
      {
        n: 3,
        title: "صوت بالليل",
        sentences: [
          { en: "Last night I heard music through the wall.", ar: "امبارح بالليل سمعت مزيكا من ورا الحيطة." },
          { en: "It was not loud, so I did not mind.", ar: "مكانتش عالية، فمكانتش تزعجني." },
          { en: "In the morning he said sorry for the noise.", ar: "الصبح اعتذر عن الصوت." }
        ],
        words: [
          { en: "through", ar: "من ورا / خلال" },
          { en: "noise", ar: "صوت مزعج" },
          { en: "mind", ar: "يزعج / يهم" }
        ]
      },
      {
        n: 4,
        title: "قهوة على السطوح",
        sentences: [
          { en: "He invited me for coffee on the roof.", ar: "عزمني على قهوة على السطوح." },
          { en: "We talked about our families and our work.", ar: "اتكلمنا عن عيلاتنا وشغلنا." },
          { en: "The city looked different from up there.", ar: "البلد كانت شكلها مختلف من فوق." }
        ],
        words: [
          { en: "invite", ar: "يعزم" },
          { en: "roof", ar: "سطوح" },
          { en: "different", ar: "مختلف" }
        ]
      },
      {
        n: 5,
        title: "يوم المطر",
        sentences: [
          { en: "The rain started while we were on the roof.", ar: "المطر بدأ وإحنا على السطوح." },
          { en: "We carried the chairs inside quickly.", ar: "شيلنا الكراسي لجوه بسرعة." },
          { en: "My shirt was completely wet.", ar: "قميصي كان مبلول خالص." }
        ],
        words: [
          { en: "rain", ar: "مطر" },
          { en: "carry", ar: "يشيل" },
          { en: "wet", ar: "مبلول" }
        ]
      },
      {
        n: 6,
        title: "عزومة صغيرة",
        sentences: [
          { en: "On Friday he cooked for three of us.", ar: "يوم الجمعة طبخ لتلاتة مننا." },
          { en: "The food was simple but very good.", ar: "الأكل كان بسيط بس حلو جدًا." },
          { en: "We stayed until midnight.", ar: "قعدنا لحد نص الليل." }
        ],
        words: [
          { en: "cook", ar: "يطبخ" },
          { en: "simple", ar: "بسيط" },
          { en: "midnight", ar: "نص الليل" }
        ]
      },
      {
        n: 7,
        title: "الجار بقى صاحب",
        sentences: [
          { en: "His contract ends next month.", ar: "عقده بيخلص الشهر الجاي." },
          { en: "He asked if I knew a flat for him nearby.", ar: "سألني لو أعرف شقة قريبة ليه." },
          { en: "I hope he finds one on the same street.", ar: "أتمنى يلاقي واحدة في نفس الشارع." }
        ],
        words: [
          { en: "contract", ar: "عقد" },
          { en: "nearby", ar: "قريب" },
          { en: "hope", ar: "يتمنى" }
        ]
      }
    ]
  }
];

/* the Apps Script web app that writes to the Google Sheet */
const SHEET_URL = "https://script.google.com/macros/s/AKfycbz5YdTkTLhK38OxYgFBJ91eWBap5bdKkIbU9FqawkdtcVvsYWTygHisYjwgObT8zRhAkA/exec";

const BRAND = {
  name: "جملة",
  latin: "Gumla",
  tagline: "إنجليزي كل يوم، جملة جملة",
  note: "نموذج تعليمي مبني من الصفر — المحتوى والاسم والتصميم كلهم جداد."
};

/* starter word bank — everyday words with Arabic, shown on the words page */
const WORD_SEEDS = [
  { en: "neighbour", ar: "جار", src: "الجار الجديد" },
  { en: "stairs", ar: "سلم", src: "الجار الجديد" },
  { en: "friendly", ar: "ودود", src: "الجار الجديد" },
  { en: "roof", ar: "سطوح", src: "الجار الجديد" },
  { en: "invite", ar: "يعزم", src: "الجار الجديد" },
  { en: "queue", ar: "طابور", src: "في السوبر ماركت" },
  { en: "bill", ar: "حساب", src: "في القهوة" },
  { en: "traffic", ar: "مرور", src: "مشكلة في الطريق" },
  { en: "arrive", ar: "يوصل", src: "مشكلة في الطريق" },
  { en: "instead", ar: "بدل", src: "في القهوة" }
];

/* extra sentences for the typing test, longer than the lesson lines */
const EXTRA_SENTENCES = [
  { en: "I usually wake up early and make a cup of tea before work.", ar: "عادة بصحى بدري وأعمل كوباية شاي قبل الشغل." },
  { en: "She asked me to wait near the door for a few minutes.", ar: "طلبت مني أستنى جنب الباب كام دقيقة." },
  { en: "The weather was cold, so we stayed at home all evening.", ar: "الجو كان بارد، فقعدنا في البيت طول المسا." },
  { en: "He writes everything down because he forgets quickly.", ar: "بيكتب كل حاجة لأنه بينسى بسرعة." },
  { en: "My brother lives in another city and visits us every month.", ar: "أخويا ساكن في مدينة تانية وبيزورنا كل شهر." },
  { en: "Please send me the address when you get home tonight.", ar: "ابعتلي العنوان لما توصل البيت بالليل." },
  { en: "We need to buy some bread and milk on the way back.", ar: "محتاجين نشتري عيش ولبن في السكة ونحنا راجعين." },
  { en: "The train was late, but nobody seemed to care.", ar: "القطر اتأخر، بس محدش بان عليه إنه مهتم." },
  { en: "I would like to learn how to cook a few simple meals.", ar: "عايز أتعلم أطبخ كام أكلة بسيطة." },
  { en: "She speaks slowly so that everyone can understand her.", ar: "بتتكلم ببطء عشان الكل يفهمها." }
];

/* public sources the words page can refresh from (CORS-friendly raw files) */
const SOURCES = {
  words: "https://raw.githubusercontent.com/JackShannon/1000-most-common-words/master/1000-common-english-words.txt",
  wordsBig: "https://raw.githubusercontent.com/first20hours/google-10000-english/master/google-10000-english-usa.txt",
  wordsLabel: "1000 كلمة إنجليزية شائعة · GitHub",
  wordsBigLabel: "10,000 كلمة حسب التكرار · GitHub"
};

/* live sources: fresh words every refresh, plus a free translation endpoint */
const LIVE_SOURCES = {
  datamuse: "https://api.datamuse.com/words?md=f&max=100&ml=",
  seeds: ["everyday", "work", "home", "travel", "food", "time", "people", "money", "city", "health", "shopping", "family"],
  randomWords: "https://random-word-api.herokuapp.com/word?number=25",
  translate: "https://api.mymemory.translated.net/get?q="
};
