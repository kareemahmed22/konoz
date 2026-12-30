// KONOZ v0.4 — محتوى عينة تجريبي فقط، ليس محتوى مستر خالد الباز الحقيقي.
// نطق كل كلمة تسجيل بشري حقيقي حر الترخيص مضمّن في audio/ (المصادر في ../../AUDIO_SOURCES.md).
var KONOZ_DATA = {
  grades: [
    { id: "p1", label: "أولى إعدادي" },
    { id: "p2", label: "تانية إعدادي" },
    { id: "p3", label: "تالتة إعدادي" },
    { id: "g1", label: "أولى ثانوي" },
    { id: "g2", label: "تانية ثانوي" },
    { id: "g3", label: "تالتة ثانوي" }
  ],
  words: [
    // ---- أولى إعدادي ----
    { id:"journey", word:"journey", audio:"audio/journey.mp3", audioBy:"Dvortygirl", audioLicense:"CC BY-SA 3.0", pos:"noun", posAr:"اسم", meaning:"رحلة", grade:"p1", unit:"Unit 1: Stories & Adventures",
      example:"The journey to Aswan took twelve hours.", exampleAr:"استغرقت الرحلة إلى أسوان اثنتي عشرة ساعة.",
      derivatives:[{w:"journeys",m:"رحلات (جمع)"}], synonym:"trip", antonym:null },
    { id:"brave", word:"brave", audio:"audio/brave.mp3", audioBy:"Dvortygirl", audioLicense:"CC BY-SA 3.0", pos:"adjective", posAr:"صفة", meaning:"شجاع", grade:"p1", unit:"Unit 1: Stories & Adventures",
      example:"The brave firefighter saved the child.", exampleAr:"أنقذ رجل الإطفاء الشجاع الطفل.",
      derivatives:[{w:"bravely",m:"بشجاعة"},{w:"bravery",m:"الشجاعة"}], synonym:"courageous", antonym:"cowardly" },
    { id:"discover", word:"discover", audio:"audio/discover.mp3", audioBy:"Dvortygirl", audioLicense:"CC BY-SA 3.0", pos:"verb", posAr:"فعل", meaning:"يكتشف", grade:"p1", unit:"Unit 1: Stories & Adventures",
      example:"Scientists discover new species every year.", exampleAr:"يكتشف العلماء أنواعًا جديدة كل عام.",
      derivatives:[{w:"discovery",m:"اكتشاف"},{w:"discoverer",m:"مكتشِف"}], synonym:"find out", antonym:null },
    { id:"ancient", word:"ancient", audio:"audio/ancient.mp3", audioBy:"Dvortygirl", audioLicense:"CC BY-SA 3.0", pos:"adjective", posAr:"صفة", meaning:"قديم جدًا / أثري", grade:"p1", unit:"Unit 2: Our World",
      example:"We visited the ancient temples of Luxor.", exampleAr:"زرنا معابد الأقصر القديمة.",
      derivatives:[], synonym:"very old", antonym:"modern" },
    { id:"protect", word:"protect", audio:"audio/protect.mp3", audioBy:"Dvortygirl", audioLicense:"CC BY-SA 3.0", pos:"verb", posAr:"فعل", meaning:"يحمي", grade:"p2", unit:"Unit 2: Our World",
      example:"We must protect the environment.", exampleAr:"يجب أن نحمي البيئة.",
      derivatives:[{w:"protection",m:"حماية"},{w:"protective",m:"وقائي"}], synonym:"defend", antonym:"harm" },
    { id:"environment", word:"environment", audio:"audio/environment.mp3", audioBy:"Neskaya", audioLicense:"CC BY-SA 3.0", pos:"noun", posAr:"اسم", meaning:"البيئة", grade:"p2", unit:"Unit 2: Our World",
      example:"Planting trees helps the environment.", exampleAr:"زراعة الأشجار تساعد البيئة.",
      derivatives:[{w:"environmental",m:"بيئي"}], synonym:"surroundings", antonym:null },
    // ---- كلمات موزعة على المراحل الست (4 لكل مرحلة) ----
    { id:"achieve", word:"achieve", audio:"audio/achieve.mp3", audioBy:"Dvortygirl", audioLicense:"CC BY-SA 3.0", pos:"verb", posAr:"فعل", meaning:"يحقق / ينجز", grade:"p2", unit:"Unit 1: Success",
      example:"You can achieve your goals with hard work.", exampleAr:"يمكنك تحقيق أهدافك بالعمل الجاد.",
      derivatives:[{w:"achievement",m:"إنجاز"}], synonym:"accomplish", antonym:"fail" },
    { id:"challenge", word:"challenge", audio:"audio/challenge.mp3", audioBy:"BirdHopper", audioLicense:"CC BY-SA 4.0", pos:"noun", posAr:"اسم", meaning:"تحدٍّ", grade:"p2", unit:"Unit 1: Success",
      example:"Learning English is a challenge, but it is fun.", exampleAr:"تعلّم الإنجليزية تحدٍّ، لكنه ممتع.",
      derivatives:[{w:"challenging",m:"مليء بالتحديات"}], synonym:"difficulty", antonym:null },
    { id:"confident", word:"confident", audio:"audio/confident.mp3", audioBy:"TreeMama", audioLicense:"CC BY-SA 3.0", pos:"adjective", posAr:"صفة", meaning:"واثق من نفسه", grade:"p3", unit:"Unit 1: Success",
      example:"She felt confident before the exam.", exampleAr:"شعرت بالثقة قبل الامتحان.",
      derivatives:[{w:"confidence",m:"الثقة"},{w:"confidently",m:"بثقة"}], synonym:"sure of oneself", antonym:"shy" },
    { id:"benefit", word:"benefit", audio:"audio/benefit.mp3", audioBy:"Dvortygirl", audioLicense:"CC BY-SA 3.0", pos:"noun / verb", posAr:"اسم / فعل", meaning:"فائدة / يستفيد", grade:"p3", unit:"Unit 2: Daily Life",
      example:"Reading has many benefits.", exampleAr:"للقراءة فوائد كثيرة.",
      derivatives:[{w:"beneficial",m:"مفيد / نافع"}], synonym:"advantage", antonym:"disadvantage" },
    { id:"increase", word:"increase", audio:"audio/increase.mp3", audioBy:"Dvortygirl", audioLicense:"CC BY-SA 3.0", pos:"verb", posAr:"فعل", meaning:"يزيد / يزداد", grade:"p3", unit:"Unit 2: Daily Life",
      example:"Prices increase every year.", exampleAr:"تزيد الأسعار كل عام.",
      derivatives:[{w:"increase (noun)",m:"زيادة"},{w:"increasing",m:"متزايد"}], synonym:"rise", antonym:"decrease" },
    { id:"recycle", word:"recycle", audio:"audio/recycle.mp3", audioBy:"Vealhurl", audioLicense:"CC BY-SA 4.0", pos:"verb", posAr:"فعل", meaning:"يعيد تدوير", grade:"p3", unit:"Unit 2: Daily Life",
      example:"We recycle plastic bottles at school.", exampleAr:"نعيد تدوير الزجاجات البلاستيكية في المدرسة.",
      derivatives:[{w:"recycling",m:"إعادة التدوير"},{w:"recyclable",m:"قابل للتدوير"}], synonym:"reuse", antonym:"waste" },
    
    { id:"poverty", word:"poverty", audio:"audio/poverty.mp3", audioBy:"Dvortygirl", audioLicense:"CC BY-SA 3.0", pos:"noun", posAr:"اسم", meaning:"الفقر", grade:"g1", unit:"Unit 1: People & Society",
      example:"Education can reduce poverty.", exampleAr:"يمكن للتعليم أن يقلل الفقر.",
      derivatives:[{w:"poor",m:"فقير"}], synonym:null, antonym:"wealth" },
    { id:"society", word:"society", audio:"audio/society.mp3", audioBy:"Dvortygirl", audioLicense:"CC BY-SA 3.0", pos:"noun", posAr:"اسم", meaning:"المجتمع", grade:"g1", unit:"Unit 1: People & Society",
      example:"Technology has changed society.", exampleAr:"غيّرت التكنولوجيا المجتمع.",
      derivatives:[{w:"social",m:"اجتماعي"}], synonym:"community", antonym:null },
    { id:"ambitious", word:"ambitious", audio:"audio/ambitious.mp3", audioBy:"Neskaya", audioLicense:"CC BY-SA 3.0", pos:"adjective", posAr:"صفة", meaning:"طموح", grade:"g1", unit:"Unit 1: People & Society",
      example:"He is ambitious and wants to become a doctor.", exampleAr:"هو طموح ويريد أن يصبح طبيبًا.",
      derivatives:[{w:"ambition",m:"طموح (اسم)"},{w:"ambitiously",m:"بطموح"}], synonym:"determined", antonym:"lazy" },
    { id:"essential", word:"essential", audio:"audio/essential.mp3", audioBy:"Dvortygirl", audioLicense:"CC BY-SA 3.0", pos:"adjective", posAr:"صفة", meaning:"أساسي / ضروري جدًا", grade:"g1", unit:"Unit 2: Science & Future",
      example:"Water is essential for life.", exampleAr:"الماء ضروري للحياة.",
      derivatives:[{w:"essentially",m:"أساسًا"},{w:"essence",m:"جوهر"}], synonym:"vital", antonym:"unnecessary" },
    { id:"generate", word:"generate", audio:"audio/generate.mp3", audioBy:"Dvortygirl", audioLicense:"CC BY-SA 3.0", pos:"verb", posAr:"فعل", meaning:"يولّد / ينتج", grade:"g2", unit:"Unit 2: Science & Future",
      example:"Solar panels generate electricity.", exampleAr:"تولّد الألواح الشمسية الكهرباء.",
      derivatives:[{w:"generation",m:"جيل / توليد"},{w:"generator",m:"مولّد"}], synonym:"produce", antonym:"consume" },
    { id:"consequence", word:"consequence", audio:"audio/consequence.mp3", audioBy:"Dvortygirl", audioLicense:"CC BY-SA 3.0", pos:"noun", posAr:"اسم", meaning:"نتيجة / عاقبة", grade:"g2", unit:"Unit 2: Science & Future",
      example:"Every action has a consequence.", exampleAr:"لكل فعل نتيجة.",
      derivatives:[{w:"consequently",m:"وبالتالي"}], synonym:"result", antonym:"cause" },
    
    { id:"inevitable", word:"inevitable", audio:"audio/inevitable.mp3", audioBy:"Dvortygirl", audioLicense:"CC BY-SA 3.0", pos:"adjective", posAr:"صفة", meaning:"حتمي / لا مفر منه", grade:"g2", unit:"Unit 1: The Future",
      example:"Change is inevitable.", exampleAr:"التغيير حتمي.",
      derivatives:[{w:"inevitably",m:"حتمًا"}], synonym:"unavoidable", antonym:"avoidable" },
    { id:"sustainable", word:"sustainable", audio:"audio/sustainable.mp3", audioBy:"Vealhurl", audioLicense:"CC BY-SA 4.0", pos:"adjective", posAr:"صفة", meaning:"مستدام", grade:"g2", unit:"Unit 1: The Future",
      example:"We need sustainable energy sources.", exampleAr:"نحتاج إلى مصادر طاقة مستدامة.",
      derivatives:[{w:"sustainability",m:"الاستدامة"},{w:"sustain",m:"يحافظ على / يدعم"}], synonym:"renewable", antonym:"unsustainable" },
    { id:"opportunity", word:"opportunity", audio:"audio/opportunity.mp3", audioBy:"Dvortygirl", audioLicense:"CC BY-SA 3.0", pos:"noun", posAr:"اسم", meaning:"فرصة", grade:"g3", unit:"Unit 1: The Future",
      example:"This course is a great opportunity to improve.", exampleAr:"هذه الدورة فرصة عظيمة للتحسّن.",
      derivatives:[], synonym:"chance", antonym:null },
    { id:"significant", word:"significant", audio:"audio/significant.mp3", audioBy:"Neskaya", audioLicense:"CC BY-SA 3.0", pos:"adjective", posAr:"صفة", meaning:"مهم / ذو دلالة", grade:"g3", unit:"Unit 2: Ideas",
      example:"There was a significant improvement in his marks.", exampleAr:"حدث تحسّن ملحوظ في درجاته.",
      derivatives:[{w:"significance",m:"أهمية"},{w:"significantly",m:"بشكل ملحوظ"}], synonym:"important", antonym:"insignificant" },
    { id:"phenomenon", word:"phenomenon", audio:"audio/phenomenon.mp3", audioBy:"Baryonic Being~commonswiki (as credited on Commons)", audioLicense:"Public domain", pos:"noun", posAr:"اسم", meaning:"ظاهرة", grade:"g3", unit:"Unit 2: Ideas",
      example:"Rain in summer is a rare phenomenon here.", exampleAr:"المطر في الصيف ظاهرة نادرة هنا.",
      derivatives:[{w:"phenomena",m:"ظواهر (جمع)"}], synonym:"event", antonym:null },
    { id:"contribute", word:"contribute", audio:"audio/contribute.mp3", audioBy:"Dvortygirl", audioLicense:"CC BY-SA 3.0", pos:"verb", posAr:"فعل", meaning:"يساهم / يشارك", grade:"g3", unit:"Unit 2: Ideas",
      example:"Everyone can contribute to cleaning the street.", exampleAr:"يمكن للجميع المساهمة في تنظيف الشارع.",
      derivatives:[{w:"contribution",m:"مساهمة"},{w:"contributor",m:"مساهِم"}], synonym:"take part", antonym:null }
  ],
  lessons: [
    { id:"present-simple", title:"Present Simple", titleAr:"المضارع البسيط", grade:"p1",
      explain:"نستخدم المضارع البسيط للتعبير عن الحقائق العامة، والعادات والروتين اليومي، والمواعيد الثابتة. الفكرة الأساسية: شيء يحدث دائمًا أو عادةً، وليس الآن فقط.",
      formation:["I / You / We / They + verb (base form)","He / She / It + verb + s / es","Negative: don't / doesn't + verb","Question: Do / Does + subject + verb?"],
      signals:["always","usually","often","sometimes","never","every day"],
      examples:[
        {en:"The sun rises in the east.", ar:"الشمس تشرق من الشرق. (حقيقة)"},
        {en:"She plays tennis every Friday.", ar:"هي تلعب التنس كل يوم جمعة. (عادة)"},
        {en:"They don't watch TV in the morning.", ar:"هم لا يشاهدون التلفاز في الصباح."}
      ],
      mistake:{wrong:"He go to school by bus.", right:"He goes to school by bus.", why:"مع he / she / it نضيف s أو es لنهاية الفعل في المضارع البسيط."},
      quiz:[
        {q:"She ___ to school every day.", options:["go","goes","going","went"], answer:1, why:"مع she نضيف es للفعل: goes."},
        {q:"They ___ football on Fridays.", options:["plays","play","is play","played"], answer:1, why:"مع they يأتي الفعل في صورته الأساسية بدون s."},
        {q:"___ he like coffee?", options:["Do","Does","Is","Are"], answer:1, why:"السؤال في المضارع البسيط مع he يبدأ بـ Does، وبعدها الفعل بدون s."}
      ]},
    { id:"past-simple", title:"Past Simple", titleAr:"الماضي البسيط", grade:"p2",
      explain:"نستخدم الماضي البسيط لحدث بدأ وانتهى في وقت محدد في الماضي. الأفعال المنتظمة تنتهي بـ ed، وهناك أفعال شاذة تتغير صورتها تمامًا مثل go → went.",
      formation:["Subject + verb-ed (regular verbs)","Subject + irregular past form (go → went, see → saw)","Negative: didn't + verb (base form)","Question: Did + subject + verb (base form)?"],
      signals:["yesterday","last night / week / year","ago","in 2010"],
      examples:[
        {en:"We visited the museum yesterday.", ar:"زرنا المتحف أمس."},
        {en:"He didn't come to the party.", ar:"هو لم يأتِ إلى الحفلة."},
        {en:"Did you see the match?", ar:"هل شاهدت المباراة؟"}
      ],
      mistake:{wrong:"Did you went to school?", right:"Did you go to school?", why:"بعد Did يرجع الفعل لصورته الأساسية، لأن Did نفسها تدل على الماضي."},
      quiz:[
        {q:"I ___ my keys yesterday.", options:["lose","lost","loses","losing"], answer:1, why:"كلمة yesterday تدل على الماضي، والماضي من lose هو lost."},
        {q:"She didn't ___ the film.", options:["watched","watch","watches","watching"], answer:1, why:"بعد didn't يأتي الفعل في صورته الأساسية."},
        {q:"___ they travel last summer?", options:["Do","Does","Did","Are"], answer:2, why:"السؤال عن حدث في الماضي يبدأ بـ Did."}
      ]},
    { id:"future-forms", title:"Future Forms: will / going to", titleAr:"صيغ المستقبل", grade:"p3",
      explain:"نستخدم will لقرار يُتخذ لحظة الكلام، أو وعد، أو توقع عام. ونستخدم going to لخطة مقررة من قبل، أو لتوقع مبني على دليل حاضر نراه الآن.",
      formation:["Subject + will + verb (base form)","Subject + am / is / are + going to + verb (base form)"],
      signals:["tomorrow","next week","soon","I think / I promise (will)","Look! + دليل حاضر (going to)"],
      examples:[
        {en:"I will help you with your homework.", ar:"سأساعدك في واجبك. (قرار / وعد)"},
        {en:"We are going to travel tomorrow. We booked the tickets.", ar:"سنسافر غدًا، فقد حجزنا التذاكر. (خطة مقررة)"},
        {en:"Look at the clouds! It is going to rain.", ar:"انظر إلى السحب! سوف تمطر. (دليل حاضر)"}
      ],
      mistake:{wrong:"I will to call you.", right:"I will call you.", why:"بعد will يأتي الفعل في صورته الأساسية مباشرة بدون to."},
      quiz:[
        {q:"Watch out! You ___ drop the glass.", options:["will","are going to","drops","dropped"], answer:1, why:"هناك دليل حاضر (الكوب على وشك الوقوع)، فنستخدم going to."},
        {q:"I promise I ___ study harder.", options:["am going to","will","studies","studied"], answer:1, why:"الوعد يُعبَّر عنه بـ will."},
        {q:"She ___ visit her grandmother next Friday; she bought the ticket.", options:["will","is going to","go","went"], answer:1, why:"خطة مقررة مسبقًا (اشترت التذكرة)، فنستخدم going to."}
      ]},
    { id:"present-perfect", title:"Present Perfect", titleAr:"المضارع التام", grade:"g1",
      explain:"نستخدم المضارع التام لحدث وقع في الماضي وله أثر أو نتيجة في الحاضر، أو لخبرة في الحياة، أو لحدث بدأ في الماضي وما زال مستمرًا. لا نذكر معه وقتًا محددًا منتهيًا مثل yesterday.",
      formation:["I / You / We / They + have + past participle (V3)","He / She / It + has + past participle (V3)"],
      signals:["already","just","ever","never","since + نقطة بداية","for + مدة","yet"],
      examples:[
        {en:"I have just finished my homework.", ar:"لقد أنهيت واجبي للتو."},
        {en:"She has lived here since 2020.", ar:"هي تعيش هنا منذ عام 2020."},
        {en:"Have you ever visited Luxor?", ar:"هل زرت الأقصر من قبل؟"}
      ],
      mistake:{wrong:"I have seen him yesterday.", right:"I saw him yesterday.", why:"مع yesterday (وقت محدد منتهٍ) نستخدم الماضي البسيط، لا المضارع التام."},
      quiz:[
        {q:"He ___ already eaten lunch.", options:["have","has","is","did"], answer:1, why:"مع he نستخدم has + التصريف الثالث."},
        {q:"We have known each other ___ 2019.", options:["for","since","from","at"], answer:1, why:"مع نقطة بداية محددة (2019) نستخدم since، ومع المدة نستخدم for."},
        {q:"___ you ever ridden a camel?", options:["Has","Have","Do","Is"], answer:1, why:"السؤال عن خبرة مع you يبدأ بـ Have + التصريف الثالث."}
      ]},
    { id:"passive-voice", title:"Passive Voice", titleAr:"المبني للمجهول", grade:"g2",
      explain:"نستخدم المبني للمجهول عندما نركّز على الحدث أو على من وقع عليه الفعل، لا على الفاعل، أو عندما يكون الفاعل غير معروف أو غير مهم. يتغير فعل be حسب الزمن، ويبقى التصريف الثالث ثابتًا.",
      formation:["Object + am / is / are + past participle (present)","Object + was / were + past participle (past)","Object + will be + past participle (future)","... + by + agent (عند الحاجة لذكر الفاعل)"],
      signals:["by + الفاعل (أحيانًا)","التركيز على النتيجة لا الفاعل"],
      examples:[
        {en:"The room is cleaned every day.", ar:"تُنظَّف الغرفة كل يوم."},
        {en:"The bridge was built in 1990.", ar:"بُني الجسر عام 1990."},
        {en:"English is spoken in many countries.", ar:"يُتحدث بالإنجليزية في بلدان كثيرة."}
      ],
      mistake:{wrong:"The car was repair yesterday.", right:"The car was repaired yesterday.", why:"بعد فعل be في المبني للمجهول نحتاج التصريف الثالث للفعل (repaired)."},
      quiz:[
        {q:"The window ___ yesterday.", options:["broke","was broken","is break","breaks"], answer:1, why:"النافذة كُسرت (وقع عليها الفعل) في الماضي: was + التصريف الثالث."},
        {q:"Rice ___ in Egypt.", options:["grows","is grown","grow","grew by"], answer:1, why:"الأرز يُزرع (مبني للمجهول في المضارع): is + التصريف الثالث."},
        {q:"The homework will ___ tomorrow.", options:["collect","be collected","collects","collected"], answer:1, why:"المبني للمجهول في المستقبل: will be + التصريف الثالث."}
      ]},
    { id:"conditionals", title:"Conditionals (Zero, First, Second)", titleAr:"الجمل الشرطية", grade:"g3",
      explain:"النوع الصفري (Zero) للحقائق العامة: If + مضارع بسيط، مضارع بسيط. النوع الأول (First) لاحتمال حقيقي في المستقبل: If + مضارع بسيط، will + فعل. النوع الثاني (Second) لافتراض غير واقعي أو تمنٍّ: If + ماضٍ بسيط، would + فعل.",
      formation:["Zero: If + present simple, present simple","First: If + present simple, will + verb","Second: If + past simple, would + verb"],
      signals:["if","unless (= if not)","when (في الحقائق)"],
      examples:[
        {en:"If you heat ice, it melts.", ar:"إذا سخّنت الثلج فإنه يذوب. (حقيقة)"},
        {en:"If it rains, we will stay at home.", ar:"إذا أمطرت فسنبقى في المنزل. (احتمال مستقبلي)"},
        {en:"If I were rich, I would travel the world.", ar:"لو كنت غنيًا لسافرت حول العالم. (افتراض)"}
      ],
      mistake:{wrong:"If I will see him, I will tell him.", right:"If I see him, I will tell him.", why:"لا نستخدم will بعد If في النوع الأول؛ نستخدم المضارع البسيط."},
      quiz:[
        {q:"If she studies hard, she ___ the exam.", options:["passes","will pass","would pass","passed"], answer:1, why:"احتمال حقيقي في المستقبل (النوع الأول): If + مضارع، will + فعل."},
        {q:"If I ___ a bird, I would fly.", options:["am","was","were","be"], answer:2, why:"في النوع الثاني نستخدم were مع جميع الضمائر، حتى I."},
        {q:"If you mix red and blue, you ___ purple.", options:["get","will get","would get","got"], answer:0, why:"حقيقة عامة (النوع الصفري): If + مضارع بسيط، مضارع بسيط."}
      ]}
  ]
};

// ---- v0.4: تعريفات امتحانات وواجبات عينة لكل مرحلة ----
// المحركات جاهزة لمحتوى مستر خالد الحقيقي: لما يوصل، التعريفات دي
// تتبدل بامتحانات وواجبات صريحة بنفس الشكل (id/grade/title/lessonId/
// wordIds/durationMin) من غير تغيير في كود الامتحان أو الواجب.
KONOZ_DATA.exams = [];
KONOZ_DATA.homework = [];
KONOZ_DATA.grades.forEach(function (g) {
  var lesson = null, wordIds = [];
  KONOZ_DATA.lessons.forEach(function (l) { if (l.grade === g.id) lesson = l; });
  KONOZ_DATA.words.forEach(function (w) { if (w.grade === g.id) wordIds.push(w.id); });
  KONOZ_DATA.exams.push({
    id: "exam-" + g.id + "-1", grade: g.id, sample: true,
    title: "امتحان شامل عينة — " + g.label,
    lessonId: lesson ? lesson.id : "", wordIds: wordIds.slice(),
    durationMin: 10, mode: "meaning"
  });
  KONOZ_DATA.exams.push({
    id: "exam-" + g.id + "-2", grade: g.id, sample: true,
    title: "امتحان كلمات وقواعد عينة — " + g.label,
    lessonId: lesson ? lesson.id : "", wordIds: wordIds.slice(),
    durationMin: 10, mode: "word"
  });
  KONOZ_DATA.homework.push({
    id: "hw-" + g.id + "-lesson", grade: g.id, sample: true,
    title: "واجب درس " + (lesson ? lesson.titleAr : "القواعد") + " — " + g.label,
    lessonId: lesson ? lesson.id : "", wordIds: wordIds.slice(0, 2),
    dueInDays: 3, mode: "meaning"
  });
  KONOZ_DATA.homework.push({
    id: "hw-" + g.id + "-words", grade: g.id, sample: true,
    title: "واجب كلمات المرحلة — " + g.label,
    lessonId: "", wordIds: wordIds.slice(),
    dueInDays: 4, mode: "word"
  });
});
if (typeof module !== "undefined" && module.exports) { module.exports = KONOZ_DATA; }
