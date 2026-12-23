// Additional English titles not covered by alignment-language. Only complete
// phrases and explicit grammatical forms may yield automatic matches.
function clean(value) {
  return value.normalize('NFKC').trim()
    .replace(/^(?:(?:starter\s+)?(?:u\s*n\s*i\s*t|module|lesson|topic|part)\s*(?:\d+|I\b)[\s.:–-]*|(?:listening|reading|speaking|writing)\s*:\s*)+/i, '')
    .replace(/\b(?:ln|lt|ls|l'm)\b/g, s => 'I' + s.slice(1))
    .replace(/(?<=[a-z])I(?=[a-z]|I|\b)|(?<=[A-Z])I(?=[a-z])|(?<=I)I(?=[a-z])/g,'l')
    .replace(/(?:[\s.,·。]+一[\s.]*|[\s·。]+|[.]38·|\s+page|\s+\([12]\))$/i,'')
    .replace(/^\s*0\s+/, '').replace(/\b(?:G00d|z00|sch001|t0|d0|0f)\b/gi, s => s.replace(/0/g,'o').replace(/1/g,'l'))
    .replace(/[’‘]/g,"'").toLowerCase().replace(/\s*'\s*/g,"'")
    .replace(/\b(let|don|it|there|he|she|i|they) (s|t|m|re)\b/g,"$1'$2")
    .replace(/[.,?!:–—•-]+/g,' ').replace(/\s+/g,' ').trim();
}
const compact = s => s.replace(/[\s']/g,'');
const phrases = {
  primary: [
    ['问候与告别', 'greetings|hello|good morning|nice to meet you|how are you|meeting new people'],
    ['介绍与自我介绍', "introductions|introduction|myself|i'm sam|i'm liu tao|i'm danny|i'm from the usa|this is my teacher|this is our teacher"],
    ['交流简单的个人与家庭信息','personal information|how old are you|where are you from|my relatives|relatives|my family tree|my birthday is in april|i was born on may 23rd'],
    ['礼貌用语', "may i help you|can i help you|good manners|may i use your crayon|can i use your pencil please|pass me the milk please|pass me a hamburger please|may i have some grapes|can i have some cookies|can i have some chicken|may i have a pie|it's the polite thing to do"],
    ['常用短语与习惯用语', "happy birthday|happy birthday to you|happy holidays|have a good time in hainan|dinner's ready|dinner is ready|let's go|let's eat|be careful|have a drink|tidy up|it's seven thirty five|what time is it"],
    ['常用短语与习惯用语', 'days of the week|days of a week|days and months|months of the year|months of a year|dates of the month|months and years|in the morning|at weekends|on weekends|at the weekend|on the weekend', .79],
    ['时间管理与生活自理', 'get up on time|my daily life|daily life|daily activities|cleaning my room|housework|chores|wash your face|put on your clothes|you must come to school on time|i go to school at 8 00|katie always gets up early'],
    ['时间管理与生活自理', 'my week|free time|good habits|my school calendar|weekdays|keeping clean|how can we keep clean|cleaning day|play time|dinner time', .78],
    ['基数词与序数词', "january is the first month|july is the seventh month|it's on the fifth floor|it's one hundred|i have fifty markers"],
    ['课堂指令用语', 'work quietly|sit down|follow me|point to the window|look at me|touch your head|find your partner|look at my nose'],
    ['打电话用语', 'phoning home|calling home|a phone call'],
    ['问路用语', 'go straight on|turn right|turn left'],
    ['购物用语','shopping day|how much is the football'],
    ['就医用语', "seeing the doctor|in the hospital|feeling sick|i'm not feeling well|i don't feel well today|i hurt my knee|i am ill today"],
    ['喜好与情感表达', "feelings|feelings and reactions|feelings and body|feeling excited|how are you feeling|my favourites|my favorites|things we like|i like pe|she likes singing|i'm not afraid|what's your favourite food|you look so happy"],
    ['中外主要节日', "teachers' day|national day|october 1 st is our national day|may day|is may day a holiday|merry christmas|children's day|easter eggs"],
    ['常见职业与人们的生活', "he's a doctor|she's a nurse|they are artists|she was a driver before|he looks like a cook"],
    ['常见的体育运动', "pe lessons|physical exercises|let's run a race|i can swim very fast|let's play football"],
    ['常见的动物及其生活环境', "animals|animal world|visiting a zoo|talking about animals|talking about squirrels|they're cows|these snakes are short"],
    ['地球与宇宙探索', 'the universe|the earth|our earth looks like this in space|i will study the moon'],
    ['科学技术改变生活', 'great inventions|let me check the map online'],
    ['同伴交往与友好互助', "friends|classmates|my classmates|a new classmate|my best friend|e friends|my e friend|she is my e pal|playing together|helping others|helping each other|i can help you|good helpers|being helpful|visiting friends|a friend in australia"],
    ['家庭与学校生活', "school|my school|my new school|welcome to school|welcome to my school|going to school|i often walk to school|i go to school by bus|school lunch|my class|my classes|my classroom|classroom|in the classroom|in class|in the playground|after school|after school activities|school activities|what do you take to school|what do you do in school clubs|a new school year|a new student|our teachers|my schoolbag|my home|my house|my bedroom|my family|family activities|our new home|we like school|on duty|we have art in the art room"],
    ['身边的事物与环境', "things around us|around my home|what is around your home|my neighbourhood|my community|our community|my garden|in the children's garden|my room|in my room|our new rooms|in the kitchen|in the bathroom|in the sky|in the forest|in the street|around our city|my home town|our houses"],
    ['身边的事物与环境', 'colours|colors|my toys|toys|my clothes|our clothes|the clothes we wear|dolls|shapes|fruits|vegetables|food and drinks|food and drink|foods and drinks|food and meals|in the park|in a nature park|at the beach|on the beach', .75],
    ['中外学校与家庭生活', 'school in canada'],
    ['世界主要国家的基本信息','countries we know|my country and english speaking countries|china is a great country|countries'],
    ['活动安排与计划类语篇', 'my weekend plan|a travel plan|travel plans|summer holiday plans|planning a trip|my vacation plan|vacation plans|making plans|my holiday plans', .82],
    ['提示牌与告示牌类语篇','reading signs|signs', .82],
    ['规则类语篇','public rules|traffic rules|rules', .82],
    ['26个字母的认读', "letters are fun|the english letters|it's the abc song"],
    ['元音字母的基本读音','the short vowel sounds|the long vowel sounds'],
    ['歌谣、歌曲与韵文','greeting song'],
    ['物主代词', "these are your eyes|that is his car|it's my ruler|her pen is red|it's my skirt|this is my pencil"],
    ['形容词的基本用法', "it's too short|my hair is short|it's thin|i'm tall|she looks cute|she's very nice|she is very kind|he's cool|they're lovely|they're little and cute|big or small|she has long hair|it has two big eyes|the ruler is long|he has a funny face"],
    ['名词的单数与复数', 'one foot and two feet|he has two feet'],
    ['一般过去时','last weekend|my last weekend|we bought ice creams|we lived in a small house|he worked in an office|we had a good time|anne wanted to dance|i helped a deaf man to get home|went to beijing on my last holiday|it was my birthday on saturday'],
    ['一般现在时','we usually eat pizza on sundays|she wears a white and black sweater|i live in a big house|i have a kite|i have a ship|i have a new toy|i have a ball|i have a new ruler'],
    ['现在进行时', 'they are playing|he is wearing a blue t shirt'],
    ['特殊疑问句', 'what can you see|what would you like|whose toy is this|how can we do it|who was she'],
    ['人称代词', "i'm/you're/he's/she's/we're/they're happy"],
    ['一般疑问句', 'are you going away for the holiday'],
    ['一般过去时', 'was i a good girl back then|it was here just now'],
    ['一般将来时', 'my mom is going to plant vegetables'],
    ['动词 be 的用法', "i'm in class two|they are in class three|we're twins|she is a new pupil|i'm a boy|these are flowers|it's a circle|it's a mouth|it's a lemon|it's a pineapple|it's a grapefruit"],
    ['形容词的基本用法', "she's a nice teacher|it's red|i'm hungry|it smells delicious|it looks fun|you look great|he's kind to children|some stories are more interesting"],
    ['祈使句', 'do like this|have some coke|look at this t shirt|look at the t shirts|let me show you our new school|let s have some fruit'],
    ['陈述句', "i can run fast|i can swim|i can sing|i can fly|he can play the guitar|peter can jump high|they can dance|we can dance|they're near the window|sue is behind john|the toy car is under the bed|it's on your head|it's at the station|it's in the west|we are in the east of the city", .8],
    ['基数词与序数词', "it's more than twenty thousand kilometres long|it's more than four hundred metres high"],
    ['介绍与自我介绍', "this is my fish|this is my room|this is my head|he's our pe teacher|more about me|me", .81],
    ['交流简单的个人与家庭信息', 'my birthday|my body|my heroes|happy family|growing up', .8],
    ['礼貌用语', "may i take your order|would you like to go with us|shall we go to the theatre|this is a present for you|welcome to my home|welcome to my house|welcome to our home|welcome to my new home|good behaviour|the magic words", .81],
    ['日常简短对话与独白', "at the restaurant|in the restaurant|dining out|at the snack bar|i'd like a hamburger|what a day|what a mess|what a nice room|what a beautiful kite|saying cheese|want some soup|having a birthday party|a birthday party|invitations|making contact|at the table|at table|a party|welcome to m house", .67],
    ['喜好与情感表达', 'feeling fun|we love nature|i like red|like dancing|this is really fun', .8],
    ['家庭与学校生活', 'home|visiting a school|teachers|open day|home sweet home|in the library|school is great fun|the class|the class play|meeting a new teacher|a visit to a middle school|school things|interesting lessons|school life|our school|our school day', .82],
    ['同伴交往与友好互助', 'you and me|come meet our friends|fun for you and me|boys and girls', .71],
    ['活动安排与计划类语篇', 'plans|weekend activities|a trip to beijing|a trip to hong kong|an outing|having a picnic|going outing|going to beijing|my future|holiday fun|weekend fun', .62],
    ['书信类语篇','writing home|letter from jenny', .74],
    ['配图故事与叙事性日记', "little ellen's diary|mary's diary", .8],
    ['归纳故事的主要情节', "the giant's garden|the five peas|three little pigs|the ugly duckling|cinderella|the lion and the mouse|the king's new clothes|waiting for another hare|slow and steady wins the race|great storybooks|world famous fables|interesting fables|stories|story time|a boy and a wolf|a girl and three bears|billy's adventures|the water journey", .67],
    ['听懂简单小故事的大意','tell me a story', .72],
    ['观看英语动画理解大意','funny cartoons', .74],
    ['中外饮食习惯','food and restaurants|meals in a day|a healthy diet|food and health|it’s like an english salad', .68],
    ['时间管理与生活自理', 'the weekend|time|week|weekend|day and night|a different weekend|keeping healthy|healthy life|staying healthy|the secret to good health|advice on how to keep healthy', .64],
    ['季节的特征与变化','seasons|seasons and clothes|it’s the middle of winter'],
    ['天气与日常生活','wind|it’s cold in harbin', .79],
    ['自然灾害与人身安全','an accident|accidents|road safety|how to stay safe|we mustn’t cross the street now|fire', .76],
    ['常见的动物及其生活环境','on the farm|a day on the farm|a chicken|so many ants|life in the arctic', .7],
    ['身边的事物与环境','neighbourhood|in the community|in town|in the city|city life|country life|in the fields|tall buildings|trees|air|water|the environment and us|planting trees|we shouldn’t waste water|care for the earth|all around me|around the city|reusing things|a circus in the park|drawing in the park', .69],
    ['地球与宇宙探索','space', .76],
    ['中外文化标志物与名胜古迹', "visiting museums|great cities of the world|it's one of the famous mountains in china|beijing is a great city|in beijing|in china", .7],
    ['世界主要国家的基本信息','around the world|an interesting country|travel abroad|li ming goes to canada|jenny and danny come to china', .69],
    ['常用短语与习惯用语','in the future|then and now|put on|special days|good news|good health to you|have a great trip|outdoor fun', .7],
    ['特殊疑问句',"what do they have|colors what color is this|clothes where's my skirt|fruit what's thisq/what are these", .81],
    ['日常简短对话与独白','working or playing|bank or beach', .6],
    ['形容词的基本用法','healthy or unhealthy|hard|i’m late|a lucky day|a terrible day|a magic day|an unusual day', .73],
    ['现在进行时','sally is going to beijing|the talent show is coming soon', .78],
    ['介绍与自我介绍','i’m new here', .79],
    ['人物、物品与地点介绍','great people|who is your hero|dr sun yatsen|li ming comes home|uncle booky s study|places to go|children of our world', .67],
    ['就医用语','looking for a hospital', .75],
    ['日常简短对话与独白','coming to my party|enjoying a birthday|having fun|i clap one|asking for help|communication|communications', .65],
    ['喜好与情感表达','i like the city very much|i like music|i love reading', .79],
    ['身边的事物与环境','let s live a low carbon life|planting trees is good for us|cities|big cities|a country life is a healthy life|nature and culture|changes in our lives', .69],
    ['认读单词与短句','they are sweet potatoes|everyone has something to do|they are li ming’s|apples are good for us|i know a short cut|can swim', .56],
    ['配图故事与叙事性日记','past experiences|adventures|the world of my dreams|our dreams', .58],
    ['时间管理与生活自理','health|healthy me|it’s time to play the violin', .59],
    ['常见的体育运动','sports|i’m good at sports', .78],
    ['活动安排与计划类语篇','plan|when i grow up|going somewhere|the year 2050', .59],
    ['家庭与学校生活','family|i have music class on friday|going school', .72],
    ['同伴交往与友好互助','can i join you', .73],
    ['介绍与自我介绍','i was born in january|i’m in class one grade three', .76],
    ['打电话用语','phone call', .8],
    ['日常简短对话与独白','where are my shoes|we should learn to take care of|look at these beautiful places in|when do you have|tell what it is by feeling', .58],
    ['常用短语与习惯用语','our winter holidays|of the week|what color is|what color do|how old are|advice on', .56],
    ['祈使句','wash your hands first|let s do sums', .8],
    ['人物、物品与地点介绍','early years of deng jiaxian|bobby’s house|my cousins', .7],
    ['陈述句','i am very fast|they are near the window|i’m healthy', .65],
    ['操作指令类语篇','making a spinner|making a party hat|touch and feel|smell and taste|taste and smell|look and see|listen and hear', .72],
    ['分类记忆词汇','opposites|interesting opposites|body|parts of the body|my face|my abilities|means of transport|transportation|foods we need|different tastes|food|fruit|meals|months|dates|holidays|activities|positions', .59],
  ],
  junior: [
    ['祈使句', "don't eat in class"],
    ['被动语态的构成','teenagers should be allowed to choose their own clothes'],
    ['动名词作主语和宾语','i remember meeting all of you in grade 7'],
    ['习惯用语', "i used to be afraid of the dark|believe it or not"],
    ['中外待人接物礼仪的差异',"you're supposed to shake hands"],
    ['礼貌用语的运用', 'good manners'],
    ['表达情感','feeling excited'],
    ['描写人物与事物',"this is me|my name's gina|looking different", .81],
    ['多彩安全的学校生活', 'a school day|my class|english week|online school|my favorite subject is science'],
    ['家庭与社区生活','my house|dream homes|people around us|around town|home'],
    ['自我认识与自我管理','know yourself'],
    ['与自然和谐共生','animal care|our animal friends|wild animals|birdwatching|animals helping people|the world of nature|pets', .81],
    ['中外典型饮食及其文化寓意','dumplings around the world|the history of tea'],
    ['中外优秀艺术家及其作品','vincent van gogh'],
    ['世界主要国家的标志物','the forbidden city'],
    ['中外文学作品及其价值观','the frog prince|the fox without a tail|an old man tried to move the mountains', .82],
    ['尊重文化习俗差异','different cultures|culture quiz', .8],
    ['借助体态语表达意义','body language'],
    ['基数词','numbers|fun with numbers', .81],
    ['家乡与社会的变迁','past and present|the changing world', .78],
    ['理财意识与理性消费','shopping|shopping at home|shopping for food', .76],
    ['主语+系动词+表语','it smells good|life is full of the unexpected'],
    ['动词短语','look after'],
    ['祈使句','enjoy your meal|enjoy your holidays|do it yourself|let’s celebrate'],
    ['祈使句','welcome to sunshine town', .75],
    ['礼貌用语的运用',"i'd like some noodles", .8],
    ['常见固定搭配','full of the unexpected', .75],
    ['询问与告知','finding your way|finding the way|lost and found', .7],
    ['日记与活动计划','making plans|my day|a day out|a holiday journey', .73],
    ['记述个人经历','past events|my past life|life history|the big move|the first day', .74],
    ['中外文学作品及其价值观','literature|poems|ancient stories|lao she|ender s game', .78],
    ['阅读短篇小说','story time|detective stories|the wise man’s advice|the rewards of kindness|the magic trick|growing good corn|suhe and jingky|two geniuses', .67],
    ['阅读名人传记','celebrities|great people|heroes|role models|a girl named wilma', .7],
    ['与自然和谐共生','animals|an amazing plant|water', .67],
    ['自然灾害与防范措施','the storm', .71],
    ['不同地区的生态特征与自然景观','the seasons and the weather|the weather|seasons|the four seasons|travelling in china|travelling around the world', .64],
    ['世界主要国家的基本信息','asia|china and the world|the land and the people|our world', .65],
    ['语言与文化的关系','english around the world|culture and history|different kinds of english', .74],
    ['中外服饰与建筑','fashion|our clothes', .69],
    ['人际关系与人际交往','getting together|across generations|the birthday party|personal celebrations', .69],
    ['身心健康与抗挫能力','optimism and pessimism|food and lifestyle|the way to success', .7],
    ['自我认识与自我管理','abilities|growing up|preparing for the future|different dreams|the bad attitude', .63],
    ['丰富积极的生活','leisure activities|outdoor fun|a good read|our hobbies|journeys|travel|travelling|online tours|having fun', .66],
    ['科学技术与人类创新','electricity|a special machine|life in the future|the future world|discoveries|online everywhere', .66],
    ['交流合作与团队精神','a united effort|building bridges', .72],
    ['志愿服务与公共服务','helping|sunshine for all', .64],
    ['多彩安全的学校生活','educational exchanges|education', .72],
    ['家乡与社会的变迁','life now|a place to live', .62],
    ['使用工具书查找信息','encyclopaedias', .77],
    ['描写人物与事物','the wise man|not too short|amazing things', .62],
    ['表达情感','you are my sunshine', .71],
    ['记述个人经历','susan’s day|wang wei’s dream', .6],
    ['世界主要国家的基本信息','traveling in china', .63],
    ['宾语从句','you find what you are looking for', .75],
    ['借助体态语表达意义','say it without words', .74],
    ['同级比较','the same as', .7],
  ],
  senior: [
    ['中外戏剧与影视作品','stage and screen|movie mirror of life|lights camera action'],
    ['名人传记阅读','tu youyou awarded nobel prize|john snow defeats king cholera|scientists who changed the world|a pioneer for all people', .83],
    ['社会服务与志愿活动','volunteering in the bush'],
    ['科学技术与现代生活','the world of science|online habits', .83],
    ['环境问题与环境保护','climate change requires world'],
    ['个人情感与人际关系','hope and love|caring for each other|understanding each other|attitudes towards our elders', .81],
    ['理财与理性消费','everyday economics', .8],
    ['文化多样性的理解与尊重','culture and cuisine', .8],
    ['兴趣爱好与文娱活动','music preferences'],
    ['讲述中国故事与文化自信','the world meets china|confucius and today’s society', .8],
    ['生涯规划与计划愿望','working out what you want to do'],
    ['比较级与最高级的构成','faster higher stronger'],
    ['感叹句','what an adventure'],
    ['wish 后的虚拟语气','wish you were here'],
    ['祈使句','let’s talk teens|laugh out loud'],
    ['习语与谚语','never too old to learn|food for thought|out of this world|paying the price|making a difference|onwards and upwards', .78],
    ['媒体价值取向辨识','the media|the mass media', .68],
    ['学习焦虑与急躁的自我调节','relieving stress in your life|fighting stress', .76],
    ['监控与调整学习过程','learning to learn|what kind of learner am i|improving yourself|self control|achieving my best', .69],
    ['日常活动与作息','feeling good|looking good feeling good', .6],
    ['饮食健康与运动','food matters|more than a meal|on the move', .68],
    ['生涯规划与计划愿望','looking forwards|dreams and dreamers|a glimpse of the future|choices|decisions', .62],
    ['学校生活与语言学习','learning to discover|learning to act', .64],
    ['个人情感与人际关系','conflict and compromise|being a teenager|growing up|honesty and care|attitude to life|achieving effective communication|lessons in life|knowing me knowing you', .69],
    ['借助非语言手段沟通','non verbal communication'],
    ['邀请与应答','inviting a friend to', .71],
    ['问题—解决结构','dilemma and solution', .77],
    ['表达并论证观点','a moral dilemma|honesty and responsibility|things that matter|what’s being gifted', .66],
    ['法治意识与公共秩序','rules are rules', .67],
    ['自然生态与生物多样性','into the wild|a delicate world|survival', .7],
    ['阅读科普与说明类文本','human biology|first aid for burns|geography|the senses|bridges', .72],
    ['阅读文学作品','science fiction|satisfaction guaranteed|war and peace', .72],
    ['名人传记阅读','a life’s work|the story of success', .65],
    ['讲述中国故事与文化自信','visiting qufu|china and the future', .71],
    ['历史、社会与文化','back to the past|times change|across the globe|reaching out across the sea', .65],
    ['旅游与交通','on the road|and the heart of canada', .64],
    ['语言的意象效果','dancing with words', .72],
    ['词义内涵','a successful failure|face values', .7],
    ['阅读文学作品','(novel)', .8],
    ['名人传记阅读','(biography)', .8],
    ['饮食健康与运动','(podcast) food', .65],
    ['文学、艺术与体育','meeting the muse', .63],
    ['个人情感与人际关系','connections|the way we are', .64],
    ['描述人物与事物','the things around us|an honest cleaner', .73],
    ['习语与谚语','into the unknown|road to success|breaking boundaries|no limits', .64],
    ['学习焦虑与急躁的自我调节','fighting stress liste', .63],
    ['新闻报道与广告的文体特征','news about', .61],
    ['理解主旨要义','adventuring listen|cultur achieving effective listen', .56],
    ['阅读新闻与时评','(column articl', .59],
  ],
};

const index = new Map(Object.entries(phrases).map(([stage, rows]) => [stage,
  new Map(rows.flatMap(([name, titles, score = .89]) => titles.split('|').map(t => [compact(clean(t)), {name, score}]))),
]));
const grammar = [
  [/^there(?:'s| isn't| aren't| wasn't| weren't) \w+/, 'there be 句型'],
  [/^(?:i|we|they|he|she) (?:will|won't) [a-z]+(?: |$)/, '一般将来时'],
  [/^(?:i'm|we're|they're|he's|she's|i am|we are|they are|he is|she is) going to (?:help|travel|bring|make|buy|see|sing|learn|plant)\b/, '一般将来时'],
  [/^(?:i|she|he|it|they|we) didn't [a-z]+\b/, '一般过去时'],
  [/^(?:don't (?:be|touch|feed|talk|run)|let's (?:make|play|go|have|do|colour)|keep our city clean|protect the earth|put it on the desk|put on your sweater)\b/, '祈使句'],
];

// A vocabulary topic or a reading/listening label suggests an exercise type,
// not a taught concept. No blanket match for arbitrary English or OCR noise.
const vocab = {
  primary: ['在语境中理解词义', /^(?:vacation|music|talent show|hot soup|birthdays?|art|crafts|tastes|sounds|friends and colours|(?:my )?(?:summer|winter) (?:vacation|holidays?)|television|seeing a film|travell?ing|games|mascots|dreams|on vacation|a parade day|kite|abilities|celebrations|changes|travel|a bus|life|restaurant|ability|(?:wonderful|interesting) holidays|health food|room|drink|face|kitchen|colours|past experiences|visiting museums|my cousins|my best friend|plan|school|health)$/],
  junior: ['主题范围内的扩展词汇', /^(?:language|books|creativity|the unexplained|memory|special days|planes|museums|problems|colours|art world|election promises|the picture of peace|the same as|animals)$/],
  senior: ['主题相关的扩展词汇', /^(?:our world|places|my space|progress|achievements|creativity|inspiration|words|the universal language|information|success|humour|the media|scientists)$/],
};
function skillHint(stage, text, raw) {
  const [name, pattern] = vocab[stage];
  if (pattern.test(text)) return {name, score:.56, clue:'主题词'};
  // A damaged title can suggest a skill only if it resolves to a known
  // complete expression. Preserve the original text and cap its score.
  const repaired = text.replace(/^1 (?=ender|across)/,'').replace(/^1(?= |')/,'i').replace(/^m /,'my ')
    .replace(/^ln(?=tro|vit|ter)/,'in').replace(/^lntro/,'intro')
    .replace(/^aii /,'all ').replace(/\bbaii\b/,'ball').replace(/^c10thes$/,'clothes')
    .replace(/^let s /,"let's ").replace(/^let , s /,"let's ")
    .replace(/^t's cold/,"it's cold").replace(/^i m /,"i'm ")
    .replace(/^0?can i hel ou$/,'can i help you').replace(/^(?:《|為|禹|lesson 厂)\s*/,'')
    .replace(/^、v/,'w').replace(/\b0ay\b/,'day').replace(/(?:\s*[。·《])$/,'');
  if (repaired !== text) {
    const found = index.get(stage).get(compact(repaired));
    if (found) return {name:found.name, score:Math.min(found.score,.66),clue:'疑似题名识别错误，按可辨短语'};
    if (pattern.test(repaired)) return {name,score:.51,clue:'疑似题名识别错误，按可辨主题词'};
  }
  if (stage === 'junior' && /\blistening\s*:\s*[a-z]{3}/i.test(raw))
    return {name:'获取关键细节', score:.61, clue:'听力活动'};
  if (stage === 'junior' && /\breading\s*:\s*.*[a-z]{3}/i.test(raw))
    return {name:'归纳主旨要义', score:.61, clue:'阅读活动'};
  if (stage === 'senior' && /\breading [ab]\s*:\s*[a-z]+/i.test(raw))
    return {name:'理解主旨要义', score:.58, clue:'阅读活动'};
  if (stage === 'primary') {
    if (/^appendix \d+ (?:useful expressions|proverbs)$/.test(text)) return {name:'常用短语与习惯用语',score:.77,clue:'表达附录'};
    if (/^appendix \d+ songs in each unit$/.test(text)) return {name:'歌谣、歌曲与韵文',score:.81,clue:'歌曲附录'};
    if (/^appendix \d+ (?:words in each unit|vocabulary|lrregular verbs|irregular verbs)$/.test(text)) return {name:'单词的音、形、义',score:.62,clue:'词表附录'};
    if (/^appendix \d+ short plays$/.test(text)) return {name:'朗读对话与短文',score:.63,clue:'短剧附录'};
    if (/^appendix \d+ english pronunciation patterns$/.test(text)) return {name:'简单拼读规则',score:.71,clue:'语音附录'};
    if (/^(?:would you like to come to my|can you tell me more about|can help you|can ou do m homework|do ou want (?:some tea|coffee or tea)|do ou have a kite)$/.test(text))
      return {name:'日常简短对话与独白',score:.55,clue:'对话片段'};
    if (/^(?:there is |[ls]s? there )/.test(text) && /library|bookshop/.test(text))
      return {name:'there be 句型', score:.63, clue:'残缺的存在句'};
    if (/^reading is fun$/.test(text)) return {name:'保持英语学习兴趣',score:.57,clue:'阅读兴趣主题'};
  }
  return null;
}

export function englishMatches({book, title, nodes} = {}) {
  if (book?.subject !== 'english' || !index.has(book.stage) || typeof title !== 'string' || !Array.isArray(nodes)) return [];
  const text = clean(title).replace(/\s+text builder\b.*$/, '');
  if (!text || /^(?:review|revision|recycle|self check|self assessment|let's look back|unit|lesson|module|bonus)\b/.test(text)) return [];
  const literal = index.get(book.stage).get(compact(text));
  const structure = /^[a-z][a-z0-9 ']*$/.test(text) && grammar.find(([re]) => re.test(text));
  const hit = literal ?? (structure ? {name:structure[1],score:.91} : skillHint(book.stage, text, title));
  const name = hit?.name;
  if (!name) return [];
  const eligible = nodes.filter(n => n?.key && n.name === name && (!n.subject || n.subject === 'english')
    && (!n.stage || n.stage === book.stage) && (!n.node_kind || n.node_kind === 'knowledge_point'));
  if (eligible.length !== 1) return [];
  const clue = hit.clue ?? (literal ? '英语单元主题或交际用语' : '英语标题句型');
  return [{key:eligible[0].key, score:hit.score, reason:clue + '「' + text +
    (hit.score < .85 ? '」提示可练习「' + name + '」，待核实' : '」对应「' + name + '」')}];
}
