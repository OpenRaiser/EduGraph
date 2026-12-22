// Language courses mix named readings, sample utterances and thematic units.
// A title is evidence about that specific lesson. Never propagate a parent
// topic to all its exercises, or infer the content of an unknown work.
const readings = {
  primary: {
    '儿歌、儿童诗、古诗': '两件宝|江雪',
    古诗词: '江南|画|静夜思|春晓|赠汪伦|池上|小池|登鹳雀楼|望庐山瀑布|夜宿山寺|敕勒歌|咏柳|村居|绝句|山行|暮江吟|题西林壁|枫桥夜泊|示儿|山居秋暝|宿建德江|西江月夜行黄沙道中|竹石|马诗|石灰吟|望洞庭|夜书所见|鹿柴|望天门山|饮湖上初晴后雨|雪梅|凉州词|出塞|夏日绝句|题临安邸|己亥杂诗|早春呈水部张十八员外|六月二十七日望湖楼醉书|浪淘沙|江南春|书湖阴先生壁',
    儿童诗: '小小的船|项链|四季|影子|比尾巴|青蛙写诗|明天要远足|大还是小|雪地里的小画家|植物妈妈有办法|场景歌|树之歌|拍手歌|田家四季歌|花的学校|听听秋的声音|秋晚的江上|花牛歌',
    儿童故事: '犟龟|小狗学叫|一块奶酪|方帽子店|我家的杏熟了|小木船',
    图文识字: '天地人|金木水火土|口耳目|日月水火|对韵歌|大小多少|小书包|日月明|升国旗',
    寓言故事: '乌鸦喝水|守株待兔|陶罐和铁罐|鹿角和鹿腿|坐井观天|寒号鸟|我要的是葫芦|狐假虎威|自相矛盾|揠苗助长|亡羊补牢|南辕北辙|滥竽充数|掩耳盗铃|刻舟求剑|画蛇添足',
    '童话、寓言、故事': '雨点儿|小蜗牛|小蝌蚪找妈妈|雾在哪里|雪孩子|纸船和风筝|风娃娃|一个豆荚里的五粒豆|卖火柴的小女孩|海的女儿|巨人的花园|在牛肚子里旅行|总也倒不了的老屋|去年的树|宝葫芦的秘密|去外婆家|数星星的孩子|称赞|快乐的小河',
    中国神话传说: '盘古开天地|精卫填海|女娲补天|牛郎织女|猎人海力布|大禹治水|后羿射日|羿射九日|嫦娥奔月',
    中华智慧故事: '曹冲称象|田忌赛马|司马光|王戎不取道旁李|铁杵成针|囊萤夜读|西门豹治邺|两小儿辩日',
    历史人物故事: '将相和|晏子使楚|为中华之崛起而读书|不懂就要问',
    科学家事迹: '一定要争气',
    革命人物事迹: '手术台就是阵地|一个粗瓷大碗',
    爱国故事: '我将无我不负人民',
    写景文: '秋天|秋天的雨|黄山奇石|日月潭|葡萄沟|观潮|走月亮|草原|海滨小城|美丽的小兴安岭|富饶的西沙群岛|铺满金色巴掌的水泥道|海上日出|记金华的双龙洞|鸟的天堂|四季之美|香港璀璨的明珠|长城|颐和园|第一场雪|小站',
    记人叙事类文本: '玲玲的画|一封信|妈妈睡了|大青树下的小学|搭石|盼|表里的生物|慈母情深|父爱之舟|背影|圆明园的毁灭|梅兰芳蓄须明志|竹节人|爸爸的计划|青山不老|我的伯父鲁迅先生',
    散文: '白鹭|夏天里的成长|落花生|桂花雨|丁香结|匆匆|燕子|荷花|爬山虎的脚|猫|珍珠鸟|祖父的园子|月迹|彩虹|搭船的鸟|金色的草地|我家的小狗|我爱故乡的杨梅|大自然的声音|读不完的大书|繁星|麻雀|爬天都峰|牛和鹅|一只窝囊的大老虎|陀螺|少年中国说|忆读书|走遍天下书为侣|好的故事',
    小说: '草船借箭|景阳冈|猴王出世|红楼春趣|少年闰土|穷人|桥|腊八粥|小英雄雨来|鲁滨逊漂流记|汤姆索亚历险记|骑鹅旅行记|诺曼底号遇难记',
    革命英雄事迹: '刘胡兰|朱德的扁担|狼牙山五壮士|黄继光|我的战友邱少云|军神',
    革命故事: '八角楼上|金色的鱼钩|开国大典|十六年前的回忆|灯光|青山处处埋忠骨',
    革命题材诗歌: '七律长征|延安我把你追寻|三黑和土地|有的人纪念鲁迅有感',
    传统节日: '北京的春节|难忘的泼水节|端午粽',
    说明文: '太阳|松鼠|冀中的地道战|什么比猎豹的速度更快|夜间飞行的秘密|呼风唤雨的世纪|飞向蓝天的恐龙|纳米技术就在我们身边|新型玻璃|鲸|蟋蟀的住宅|赵州桥|秦兵马俑',
    说明性文章: '金字塔|风向袋的制作|故宫博物院',
    科普作品: '宇宙生命之谜|只有一个地球',
    科幻作品: '他们那时候多有趣啊',
    书信: '航天员写给孩子的信',
    科学短文: '琥珀|我是什么|真理诞生于一百个问号之后|蝙蝠和雷达|蜜蜂|花钟',
  },
  junior: {
    散文: '春|秋天的怀念|从百草园到三味书屋|阿长与山海经|叶圣陶先生二三事|紫藤萝瀑布|藤野先生|背影|壶口瀑布|济南的冬天|散步|雨的四季|荷叶母亲|白杨礼赞|昆明的雨|安塞腰鼓|一棵小桃树|老山界|谁是最可爱的人|金色花|往事依依|再塑生命的人|回忆我的母亲|我的白鸽|回忆鲁迅先生|永久的生命|我为什么而活着',
    小说: '猫|故乡|孔乙己|社戏|我的叔叔于勒|变色龙|最后一课|孤独之旅|范进中举|刘姥姥进大观园|智取生辰纲|驿路梨花|台阶|溜索|小圣施威降大圣|蒲柳人家',
    诗歌: '沁园春雪|黄河颂|周总理你在哪里|我爱这土地|乡愁|你是人间的四月天|我看|祖国啊我亲爱的祖国|回延安|假如生活欺骗了你|未选择的路|天上的街市|梅岭三章',
    古代诗词: '木兰诗|满江红|蒹葭|关雎|茅屋为秋风所破歌|石壕吏|卖炭翁|白雪歌送武判官归京|观沧海|次北固山下|天净沙秋思|水调歌头|行路难|闻王昌龄左迁龙标遥有此寄|峨眉山月歌|江南逢李龟年|行军九日思长安故园|夜上受降城闻笛|秋词|夜雨寄北|十一月四日风雨大作|潼关|野望|黄鹤楼|使至塞上|渡荆门送别|钱塘湖春行|庭中有奇树|龟虽寿|赠从弟|梁甫行|饮酒|春望|雁门太守行|赤壁|渔家傲(天接云涛连晓雾)|浣溪沙(一曲新词酒一杯)|采桑子(轻舟短棹西湖好)|相见欢(金陵城上西楼)|如梦令(常记溪亭日暮)|酬乐天扬州初逢席上见赠|月夜忆舍弟|长沙过贾谊宅|左迁至蓝关示侄孙湘|商山早行|十五从军征|南乡子登京口北固亭有怀|过零丁洋|山坡羊潼关怀古|咸阳城东楼|浣溪沙(漠漠轻寒上小楼)|丑奴儿书博山道中壁',
    文言文: '岳阳楼记|鱼我所欲也|曹刿论战|出师表|三峡|孟子三章|孟子二章|论语十二章|庄子二则|桃花源记|小石潭记|爱莲说|陋室铭|醉翁亭记|湖心亭看雪|生于忧患死于安乐|愚公移山|送东阳马生序|马说|诫子书|狼|陈太丘与友期行|咏雪|卖油翁|孙权劝学|北冥有鱼|核舟记|记承天寺夜游|邹忌讽齐王纳谏|穿井得一人|杞人忧天|答谢中书书|与朱元思书|得道多助失道寡助|富贵不能淫|周亚夫军细柳|陈涉世家',
    杰出人物事迹: '邓稼先|伟大的悲剧|说和做记闻一多先生言行片段|美丽的颜色|列夫托尔斯泰|天上有颗南仁东星',
    议论文: '纪念白求恩|敬业与乐业|中国人失掉自信力了吗|国行公祭为佑世界和平|谈创造性思维|创造宣言|精神的三间小屋|怀疑与学问|最苦与最乐|培养德智体美劳全面发展的社会主义建设者和接班人|谈骨气|想和做|就英法联军远征中国致巴特勒上尉的信',
    新闻报道: '消息二则|首届诺贝尔奖颁发|一着惊海天|人民解放军百万大军横渡长江|我三十万大军胜利南渡长江|中国人首次进入自己的空间站|飞天凌空',
    主题演讲: '应有格物致知精神|我一生中的重要抉择|庆祝奥林匹克运动复兴25周年|最后一次讲演',
    说明文: '中国石拱桥|大自然的语言|苏州园林|梦回繁华|蝉|阿西莫夫短文两篇|恐龙无处不有|被压扁的沙子|时间的脚印|大雁归来|人民英雄永垂不朽',
    戏剧: '屈原|天下第一楼|枣儿|威尼斯商人',
    文学作品内涵: '皇帝的新装|女娲造人|赫尔墨斯和雕像者|赫耳墨斯和雕像者|蚊子和狮子',
  },
  senior: {
    散文鉴赏: '故都的秋|一个消逝了的山村|记念刘和珍君|荷塘月色|我与地坛|想北平|故乡的榕树|小狗包弟',
    小说鉴赏: '祝福|大卫科波菲尔|复活|阿Q正传|荷花淀|林教头风雪山神庙|装在套子里的人|边城|林黛玉进贾府|老人与海|百合花|哦香雪|促织|变形记',
    诗歌鉴赏: '氓|蜀道难|大堰河我的保姆|沁园春长沙|短歌行|归园田居|梦游天姥吟留别|登高|琵琶行|念奴娇赤壁怀古|永遇乐京口北固亭怀古|声声慢|雨巷|再别康桥|锦瑟|离骚|孔雀东南飞|春江花月夜|燕歌行|无衣|将进酒|书愤|虞美人',
    剧本鉴赏: '茶馆|雷雨|窦娥冤|哈姆莱特|玩偶之家',
    中华文化核心思想理念: '论语十二章|人皆有不忍人之心|大学之道|兼爱|老子四章',
    论证思路与逻辑: '劝学|师说|六国论|过秦论|改造我们的学习|实践是检验真理的唯一标准|拿来主义|反对党八股|谏太宗十思疏|答司马谏议书',
    新闻类文本阅读: '包身工|喜看稻菽千重浪|心有一团火温暖众人心|以工匠精神雕琢时代品质',
    古代文化知识: '陈情表|兰亭集序|屈原列传|鸿门宴|苏武传|赤壁赋|登泰山记|烛之武退秦师|庖丁解牛|荆轲刺秦王|项脊轩志',
    社会科学论著阅读: '社会历史的决定性基础|乡土中国',
  },
};

function normalizeWork(text) {
  return text.normalize('NFKC').replace(/\s+/gu, '').split('/')[0]
    .replace(/^\*+/, '')
    .replace(/^(?:阅读|精读|略读|课文|识字|古诗词诵读)?(?:第?(?:\d+[课.、*]?|[一二三四五六七八九十]+[课.、]))(?=[^\d])/u, '')
    .replace(/\((?:节选|选段|节录|选文|其[一二三四五六七八九十]+|[一二三四五六七八九十]+)\)/gu, '')
    .replace(/^水调歌头\(明月几时有\)$/u, '水调歌头')
    .replace(/[《》“”‘’·、，。,!！?？*—：:]/gu, '');
}

const workMaps = new Map(Object.entries(readings).map(([stage, classes]) => [
  stage, new Map(Object.entries(classes).flatMap(([name, list]) => list.split('|').map(work => [work, name]))),
]));

// Generic composition instructions such as "主次分明" only have a definite
// meaning here when the edition is a calligraphy workbook.
const calligraphy = [
  [/^(?:在[上下左右]的|框廓|柳体常用)部件/, '汉字部件', .94],
  [/^(?:方框儿|三撇儿|四点底|山\(山\)部|.?\(亠\)部)$/, '偏旁部首', .9],
  [/^(?:曲头竖|四点分散|永字八法|提折|横\(长横短横\)|[点横竖撇捺弯斜卧折钩]{1,5}(?:的?练习|的变化|与[横撇钩]的重与变)|赵体点画(?:\(.+\))?)$/, '汉字笔画', .9],
  [/^(?:堆积结构|并重堆|[上下左右][大小紧][上下左右][大小松]|上下等匀|左右等匀|左右对称|错让呼应|错落要?有致|同形异态|轻重平衡|重心要平稳|主次要?分明|主次有序|整齐平正|分布均匀|内紧外舒|向背分明|点画呼应|避就相让|斜中求正|虚实相生|参差变化|纵横变化|各自要成形|同中要有变)$/, '汉字间架结构', .82],
  [/中竖独撑|长伸下横|弯钩独撑|重心须正|层层相叠|米字格/, '汉字间架结构', .81],
  [/^幅式\d|正文款识|行列整齐|和谐的行列关系|均匀有秩格调一致/, '书法作品幅式', .8],
  [/^生活中的书法|欧体与颜体特点比较|^(?:平正|方整|厚重|圆劲|宽博舒展|拙中见巧)$/, '书法欣赏', .68],
  [/^我来学[欧赵颜柳]体$/, '毛笔楷书', .84],
  [/^(?:胆巴碑试临|摹帖与临帖)$/, '毛笔临摹', .94],
  [/^(?:起笔|收笔)的方式$/, '毛笔运笔法', .91],
  [/^认识工具$/, '书写用具使用与护理', .75],
  [/^书写好习惯$/, '书写规范', .73],
  [/我的座右铭|我写我名|写名字|写个?福字?|写贺卡|写春联/, '写字', .58],
];

function chinese(book, raw, parents, add) {
  const {stage, grade, volume} = book;
  const text = raw.normalize('NFKC').replace(/\s/g, '').replace(/[⋯…]{2,}.*$/, '');
  const work = normalizeWork(text);
  const subless = text.includes('——') ? normalizeWork(text.split('/')[0].replace(/—{2,}.*$/u, '')) : '';
  const unit = parents.join('').normalize('NFKC').replace(/\s/g, '');
  if (stage === 'primary') {
    // Two-column contents sometimes contain two complete titles in one
    // OCR row. Require both to be known, and keep both as candidates only.
    const pair = text.split(/\d+\*/);
    if (pair.length === 2) {
      const works = pair.map(normalizeWork);
      if (works.every(w => workMaps.get(stage).has(w))) {
        for (const w of works) add(workMaps.get(stage).get(w), .78, '合并目录行中的篇名《' + w + '》');
        return;
      }
    }
    if (/^语文园地[一二三四五六七八九十\d]*$/.test(work)) add('语言积累与运用', .64, '语文园地的综合积累与运用练习');
    if (work === '我上学了') add('语文实践活动', .54, '入学语文活动');
    if (/我上学了/.test(unit) && /^(?:我是中国人|我爱我们的祖国|我是小学生|我爱学语文)$/.test(work)) {
      add('语文实践活动', .68, '入学教育语文实践活动');
      return;
    }
    if (/快乐读书吧/.test(unit)) {
      if (work === '读读童话故事') { add('整本书阅读', .88, '低年级快乐读书吧整本书阅读'); return; }
      if (work === '在那奇妙的王国里') { add('儿童文学名著', .78, '中年级快乐读书吧童话阅读'); return; }
      if (work === '从前有座山') { add('文学作品', .75, '高年级快乐读书吧民间故事阅读'); return; }
      if (work === '笑与泪经历与成长') { add('成长故事', .82, '高年级快乐读书吧成长故事阅读'); return; }
    }
    if (/^(?:习作)?例文$/.test(work)) {
      if (grade === 'grade3' || grade === 'grade4') { add('习作', .72, '中年级习作例文栏目'); return; }
      if (grade === 'grade5' || grade === 'grade6') { add('文章表达方法', .72, '高年级习作例文栏目'); return; }
    }
    if (/^现代诗(?:[二两三四五六七八九十]|\d+)首$/.test(work)) {
      add('儿童诗', .78, '小学现代诗选读');
      return;
    }
    if (work === '普罗米修斯') { add('人物形象', .74, '神话故事《普罗米修斯》的人物形象阅读'); return; }
    if (work === '古人谈读书') { add('阅读方法', .78, '经典《古人谈读书》的阅读方法学习'); return; }
    if (/^文言文[二两三]则$/.test(work)) add('诗文大意', .65, '小学文言短篇的文意理解');
    if (/书法/.test(book.variant ?? '')) {
      if (work === '布局' && /作品的幅式/.test(unit)) add('书法作品幅式', .83, '书法作品布局');
      if (work === '综合练习' && /结构的综合练习/.test(unit)) add('汉字间架结构', .67, '结构单元的综合练习');
      for (const [pattern, name, score] of calligraphy) {
        if (pattern.test(work)) add(name, score, '书法练习「' + work.slice(0, 25) + '」');
      }
    }
    // Grade-band-matched primary genre mappings (avoid 1-2 / 5-6 falling into 3-4-only nodes)
    if (grade === 'grade1' || grade === 'grade2') {
      if (/^古诗词?(?:[二两三四五六七八九十]|\d+)首$/.test(work)) { add('儿歌、儿童诗、古诗', .94, '低年级古诗选读'); return; }
      if (/^(?:江南|登鹳雀楼|望庐山瀑布|敕勒歌|江雪|两件宝|小小的船|四季|影子|比尾巴|雪地里的小画家|植物妈妈有办法|场景歌|树之歌|拍手歌|田家四季歌)$/.test(work)) {
        add('儿歌、儿童诗、古诗', .91, '低年级诗文篇目《' + work + '》'); return;
      }
      if (/^(?:秋天|黄山奇石|日月潭|葡萄沟)$/.test(work)) { add('写景诗文', .91, '低年级写景课文《' + work + '》'); return; }
      if (/^(?:乌鸦喝水|坐井观天|寒号鸟|我要的是葫芦)$/.test(work)) { add('童话、寓言、故事', .91, '低年级寓言故事《' + work + '》'); return; }
    }
    if (grade === 'grade5' || grade === 'grade6') {
      if (/^(?:冀中的地道战|什么比猎豹的速度更快|太阳|鲸|金字塔|风向袋的制作|故宫博物院)$/.test(work)) {
        add('说明性文章', .91, '高年级说明性课文《' + work + '》'); return;
      }
      if (/^(?:开国大典|金色的鱼钩|灯光)$/.test(work)) { add('革命传统作品', .88, '高年级革命传统课文《' + work + '》'); return; }
      if (/^(?:桂花雨|落花生|珍珠鸟|白鹭|草原|丁香结|第一场雪|走遍天下书为侣|好的故事|小站)$/.test(work)) {
        add('文学作品', .78, '高年级文学作品《' + work + '》'); return;
      }
      if (/^口语交际(?:演讲|请你支持我|意见不同怎么办|制定班级公约)$/.test(work)) { add('发言', .78, '高年级口语发言任务'); return; }
      if (/^习作(?:二十年后的家乡|故事新编|变形记|笔尖流出的故事|插上科学的翅膀飞)$/.test(work)) { add('想象作文', .88, '高年级想象作文任务'); return; }
      if (/^习作(?:漫画老师|多彩的活动|传承好家风)$/.test(work)) { add('记实作文', .85, '高年级记实作文任务'); return; }
      if (/^习作学写倡议书$/.test(work)) { add('常见应用文', .91, '高年级应用文倡议书写作'); return; }
    }
  }
  if (stage === 'junior') {
    if (/^阅读/.test(text) && work === '短文两篇') add('文章主要内容', .52, '短文阅读，题名未标明体裁');
    if (work === '活动探究' && grade === 'grade9' && volume === 'vol2') add('文学活动', .52, '九年级下册语文活动探究单元');
    if (work === '无题' && grade === 'grade9' && volume === 'vol1' && /课外古诗词/.test(unit)) {
      add('古代诗词', .94, '九年级上册课外古诗词《无题》'); return;
    }
    if (grade === 'grade9' && volume === 'vol1' && /第一单元/.test(unit)) {
      if (work === '任务一学习鉴赏') { add('诗歌', .82, '九年级上册诗歌活动探究鉴赏任务'); return; }
      if (work === '任务三尝试创作') { add('诗歌', .82, '九年级上册诗歌活动探究创作任务'); return; }
    }
  }
  if (stage === 'senior' && work === '记录家乡的人和物' && /家乡文化生活/.test(unit)) {
    add('文化调查的方法', .76, '家乡文化生活单元中的乡土人物与事物记录');
  }
  const matchedWork = workMaps.get(stage)?.has(work) ? work : (subless && workMaps.get(stage)?.has(subless) ? subless : '');
  const genre = matchedWork ? workMaps.get(stage).get(matchedWork) : null;
  if (genre) {
    const broad = ['古代文化知识', '文学作品内涵', '中华文化核心思想理念'].includes(genre);
    const uncertainTitle = stage === 'primary' && /^(?:去外婆家|快乐的小河|彩虹|我将无我不负人民)$/.test(matchedWork);
    add(genre, uncertainTitle ? .78 : broad ? .78 : .91, '课文《' + matchedWork + '》的体裁或主题');
    return;
  }
  if (/^(?:古诗词?|诗词曲?|古代诗歌|古诗文|唐诗)(?:[二三四五六七八九十\d]+首|诵读|赏析|积累|鉴赏)?$/.test(work)) {
    add(({ primary: '古诗词', junior: '古代诗词', senior: '诗歌鉴赏' })[stage], .97, '古诗词选读');
    return;
  }
  if (/^文言文/.test(work)) add(stage === 'junior' ? '文言文' : '古代文化知识', .79, '文言阅读');
  const rules = {
    primary: [
      [/^识字$/, '常用汉字'], [/^口语交际/, '口语交际'], [/^习作(?!起步)/, '习作'],
      [/^习作修改|修改习作/, '习作修改'], [/^汉语拼音$/, '声母'], [/^汉语拼音$/, '韵母'],
      [/^(?:aoe|iuü(?:yw)?|aieiui|aoouiu|ieüe(?:er)?|aneninunün|angengingong)$/, '韵母'],
      [/^(?:bpmf|dtnl|gkh|jqx|zcs|zhchshr|iuüyw|yw)$/, '声母'],
      [/^寓言(?:二则|两则|故事)/, '寓言故事'], [/^快乐读书吧/, '整本书阅读'],
      [/偏旁|部首|字旁|反文旁|耳旁|[字木水土人耳手刀心火言足示衣马金石禾米牛扌]旁|字头|字底|宝盖|绞丝旁|走之|[门国同字]框|[两三]点水|耳刀|[氵亻扌冫彳亠]部/, '偏旁部首'],
      [/独体字|合体字|[上下左右穿插包围叠]结构|包围|[宽窄长短大小]的字|结构[基布通]|结字规律|左窄|左宽|上窄|上宽|等宽|均等|主笔|收放|穿插|布白|疏密|重心平稳|中宫收紧/, '汉字间架结构'],
      [/笔画|笔划|[横竖撇捺钩弯折提]的(?:写法|组合)|点的(?:写法|组合)|^[长短斜垂露悬针左右卧平反弧出锋收头中尖背相向方横竖撇捺点提折弯钩与和]+$/, '汉字笔画'],
      [/集字/, '集字'], [/碑帖|[碑帖]选临|原碑节临/, '楷书碑帖'], [/临摹/, '毛笔临摹'],
      [/书法作品幅式|书法幅式/, '书法作品幅式'], [/欣赏|书法赏析/, '书法欣赏'],
      [/(?:隶|楷|行|篆|草)书/, '书体'], [/运笔|提按/, '运笔'], [/执笔/, '执笔方法'],
      [/书写姿势/, '写字姿势'], [/书写用具/, '书写用具使用与护理'],
    ],
    junior: [
      [/^名著导读/, '文学名著'], [/^整本书阅读/, '整本书阅读', .96], [/^课外古诗词/, '古代诗词'], [/^口语交际/, '口语表达'],
      [/^阅读综合实践$/, '文章主要内容', .52],
      [/^专题学习活动有朋自远方来$/, '交际对象与场合', .72],
      [/^专题学习活动少年正是读书时$/, '课外阅读', .82],
      [/^专题学习活动人无信不立$/, '仁爱诚信', .95],
      [/^专题学习活动身边的文化遗产$/, '作家作品知识与文化常识', .76],
      [/^专题学习活动君子自强不息$/, '人格魅力', .65],
      [/^专题学习活动我们的数字时代$/, '跨媒介阅读与运用', .80],
      [/^任务二亲近动物丰富生命体验$/, '生活感悟', .70],
      [/^任务三记叙与动物的相处$/, '记叙文', .94],
      [/^写作学会记事$/, '记叙文', .93],
      [/^写作如何突出中心$/, '谋篇布局', .86],
      [/^写作学写传记$/, '叙事性文本', .88],
      [/^写作学习描写景物$/, '写作手法', .88],
      [/^写作语言要连贯$/, '语言表达技巧', .91],
      [/^写作表达要得体$/, '语言表达技巧', .91],
      [/^写作观点要明确$/, '观点与意图', .93],
      [/^写作学会深入思考$/, '写作过程', .72],
      [/^写作.*(?:构思|布局)/, '谋篇布局'], [/^写作.*修改/, '作文修改'],
      [/^写作.*(?:想象|联想)/, '联想与想象'], [/^写作.*记叙/, '记叙文'],
      [/^写作.*(?:议论|论证)/, '议论文'], [/^写作.*说明/, '说明文'],
      [/^写作.*真情/, '真情实感'], [/^写作.*观察/, '多角度观察'],
    ],
    senior: [
      [/整本书阅读/, '整本书阅读方法'], [/古今词义/, '古今词义演变'], [/词语积累|词义的辨析/, '词语'],
      [/文化.*调查/, '文化调查的方法'], [/认识多媒介/, '常见媒介的特点'], [/善用多媒介/, '跨媒介表达与交流'],
      [/辨识媒介信息/, '信息来源真实性辨识'], [/逻辑的力量|逻辑谬误/, '论证思路与逻辑'],
      [/论证方法/, '论证方法'], [/学习写作.*评论/, '文学评论写作'],
    ],
  };
  for (const [pattern, name, score = .92] of rules[stage] ?? []) {
    if (pattern.test(work)) {
      if (name === '书法欣赏' && !/书法|碑|帖|字体|字帖|楷书/.test(unit + work)) continue;
      add(name, score, '语文专项「' + work.slice(0, 25) + '」');
    }
  }
  if (stage === 'primary' && /识字$/.test(unit) && /^[\u4e00-\u9fff]{2,7}$/.test(work)) {
    add('常用汉字', .84, '识字单元下的识字课');
  }
}

// Words are compared at English word boundaries; "art" must not match "party".
// Topics do not imply a grammatical construction, and vice versa.
const englishTopics = {
  primary: [
    [/\b(?:hello|hi|good ?bye|see you|how are you|good (?:morning|afternoon|evening|night)|welcome back|nice to (?:see|meet)|how do you do)\b/, '问候与告别'],
    [/\b(?:what'?s your name|what is your name|my name|about me|introductions?|this is me|introduce myself|who am i)\b/, '介绍与自我介绍'],
    [/\b(?:thank(?:s| you)|sorry|excuse me|apologies)\b/, '感谢与道歉'],
    [/\b(?:where is the|where's the|way to the|how (?:can|do) i get|ask(?:ing)? the way|directions?)\s*(?:post office|station|bank|park|hospital|library|cinema|school|to|museum|$)\b/, '问路用语'],
    [/\b(?:shopping|shop|store|how much (?:is|are|does)|supermarket|at the market|buying)\b/, '购物用语'],
    [/\b(?:doctor's|seeing a doctor|see a doctor|toothache|headache|have a cold|at the hospital|what's the matter)\b/, '就医用语'],
    [/\b(?:on the phone|telephone|phone call|speaking please|speak to|this is .+ speaking)\b/, '打电话用语'],
    [/\b(?:favo[u]?rite|hobbies|hobby|i (?:don'?t )?(?:like|love)|do you like|i prefer|do you prefer)\b(?! to be)/, '喜好与情感表达'],
    [/\b(?:weather|sunny|rainy|windy|cloudy|snowy|raining|snowing|it'?s (?:cold|hot|warm|cool))\b/, '天气与日常生活'],
    [/\b(?:seasons?|autumn|winter|spring|summer)\b(?! festival| holiday| vacation| camp)/, '季节的特征与变化'],
    [/\b(?:christmas|halloween|new year|thanksgiving|spring festival|lantern festival|mid autumn|dragon boat festival|(?:children|mother|father|teacher)s?'?s? day|festivals?)\b/, '中外主要节日'],
    [/\b(?:animals?|zoo|pets?|pandas?|bears?|tigers?|ducks?|rabbits?|monkeys?|elephants?|dogs?|cats?|birds?|dolphins?|giraffes?)\b/, '常见的动物及其生活环境'],
    [/\b(?:sports?|football|soccer|swimming|basketball|baseball|volleyball|tennis|ping pong|olympics?|badminton|skating|running race)\b/, '常见的体育运动'],
    [/\b(?:jobs?|occupations?|careers?|what does .+ do|want to be (?:a|an)|what do you want to be)\b/, '常见职业与人们的生活'],
    [/\b(?:school rules|class rules|classroom rules|don't .+ in class)\b/, '班级与学校规则'],
    [/\b(?:famil(?:y|ies)|mother|father|sister|brother|parents|grandparents|mum|dad)\b(?!'?s day)/, '交流简单的个人与家庭信息'],
    [/\b(?:school life|school days?|subjects?|our school|our classroom|back to school|at school|at home|school club|school things)\b/, '家庭与学校生活'],
    [/\b(?:what time|time for|daily routine|my day|go to bed|get up|o'clock)\b/, '时间管理与生活自理'],
    [/\b(?:friendship|my friends?|new friends?|help each other|good friends?)\b/, '同伴交往与友好互助'],
    [/\b(?:robots?|computers?|technology|internet)\b/, '科学技术改变生活'],
    [/\b(?:outer space|space travel|astronaut|solar system)\b/, '地球与宇宙探索'],
    [/^(?:abc|alphabet|the alphabet|letters a to z|26 letters)$/, '26个字母的认读'],
    [/\b(?:phonics|let's spell)\b/, '简单拼读规则'],
    [/\b(?:how many|counting|numbers?|i can count)\b/, '基数词与序数词'],
    [/\b(?:party invitation|invitation card)\b/, '邀请卡'],
    [/\b(?:sing a song|let's sing|songs and chants)\b/, '演唱英语歌曲与歌谣'],
  ],
  junior: [
    [/\b(?:natural disasters?|earthquakes?|floods?|rainstorms?)\b/, '自然灾害与防范措施'],
    [/\b(?:save|saving|protecting) (?:the )?(?:earth|planet|environment|trees)|\b(?:recycle|recycling|earth day|low carbon|green world|environment)\b/, '环保意识与行为'],
    [/\b(?:pollution|polluted)\b/, '环境污染及其原因'],
    [/\b(?:space|mars|astronauts?)\b/, '地球与宇宙探索'],
    [/\b(?:sports?|olympics?|soccer|basketball|football|cycling|faster higher stronger)\b/, '体育活动与体育精神'],
    [/\b(?:health|healthy|keep fit|teenage problems|never give up)\b/, '身心健康与抗挫能力'],
    [/\b(?:school life|back to school|our classroom|our school|school day|after class|club activities)\b/, '多彩安全的学校生活'],
    [/\b(?:volunteers?|volunteering|charities|red cross|helping others)\b/, '志愿服务与公共服务'],
    [/\b(?:teamwork|teams|working together)\b/, '交流合作与团队精神'],
    [/\b(?:friends?|friendship|getting along|neighbours?)\b/, '人际关系与人际交往'],
    [/\b(?:famil(?:y|ies)|our local area|sisters?|parents)\b/, '家庭与社区生活'],
    [/\b(?:music|movies?|plays|television|films?|drama|tv programmes?)\b/, '中外影视戏剧音乐等艺术形式'],
    [/\b(?:science and technology|technology|amazing science|computers?|robots?|inventions?|invented)\b/, '科学技术与人类创新'],
    [/\b(?:chinese new year|thanksgiving|festivals?|christmas)\b/, '中外主要节日及其历史渊源'],
    [/\b(?:dining customs|table manners)\b/, '中外餐桌礼仪'],
    [/\b(?:language learning|good learners|how to learn)\b/, '学习方法与策略'],
    [/\b(?:careers?|future jobs)\b/, '职业启蒙与职业精神'],
    [/\b(?:good morning|goodbye|hello|good afternoon)\b/, '问候与告别'],
    [/\b(?:would you like to come|can you come to|invitation)\b/, '邀请与应答'],
    [/\b(?:what time|when is your birthday|how old)\b/, '时间、日期与年龄的表达'],
    [/^could you please/, '请求与提供帮助'],
    [/^(?:if you|if we) .+ (?:will|'ll|you'll|we'll)/, '条件状语从句'],
    [/\b(?:more \w+ than|taller than|older than|younger than)\b/, '比较级的构成与用法'],
    [/\bthe (?:highest|best|biggest|largest|most \w+)\b/, '最高级的构成与用法'],
    [/^i (?:think|believe|know) that /, '宾语从句'],
    [/^i like music that /, '定语从句'],
    [/^could you please tell me (?:where|how|what)/, '宾语从句'],
    [/^it must belong to /, '情态动词表推测'],
    [/^(?:what|when|how) (?:are|was|were) .+ (?:made|invented)/, '被动语态的构成'],
  ],
  senior: [
    [/\b(?:natural disasters?|disaster|earthquakes?|disaster survival)\b/, '自然灾害与防灾减灾'],
    [/\b(?:environment|pollution|green living|save the planet|earth first|earth protection|climate change|conservation)\b/, '环境问题与环境保护'],
    [/\b(?:animals?|plants?|wildlife|nature|national park|biodiversity)\b/, '自然生态与生物多样性'],
    [/\b(?:space exploration|outer space|astronauts?|space and beyond)\b/, '宇宙探索与航天'],
    [/\b(?:school|education|learning english|exploring english|language learning)\b/, '学校生活与语言学习'],
    [/\b(?:friendship|friends|family|relationships|getting along|personal feelings)\b/, '个人情感与人际关系'],
    [/\b(?:festivals?|celebrations?|celebrate|christmas|thanksgiving)\b/, '节假日与庆典活动'],
    [/\b(?:diet|healthy|health|fitness|fit for life|mind and body)\b/, '饮食健康与运动'],
    [/\b(?:sports?|olympic|literature|poetry|poems?|painting|art|artists?|music)\b/, '文学、艺术与体育'],
    [/\b(?:technology|innovation|invention|internet|bioengineering|ai|vr|robots?|smart homes|digital humans|world online)\b/, '科学技术与现代生活'],
    [/\b(?:volunteering|volunteers?|charity)\b/, '社会服务与志愿活动'],
    [/\b(?:travel|travelling|traveling|travellers|transport|tourism|places of interest)\b/, '旅游与交通'],
    [/\b(?:history|culture|customs|traditions|heritage sites)\b/, '历史、社会与文化'],
    [/\bcareers?\b/, '生涯规划与计划愿望'],
    [/\b(?:managing your time|time management)\b/, '时间与精力管理'],
  ],
};

function english(stage, raw, add) {
  const text = raw.toLowerCase().replace(/[’‘]/g, "'")
    .replace(/^(?:(?:starter\s+)?(?:unit|module|lesson|topic|part)\s*\d+\b[\s.:–-]*|(?:listening|reading|speaking|writing)\s*:\s*)+/i, '')
    .replace(/\s*'\s*/g, "'").replace(/\b(what|where|who|how|it|that|let) s\b/g, "$1's")
    .replace(/\bi m\b/g, "i'm").replace(/\bls\b/g, 'is').replace(/\blt\b/g, 'it')
    .replace(/[.,?!:–—-]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!text || /\p{Script=Han}/u.test(text) || /^(review|revision|self check|self assessment|appendix|contents|word list)\b/.test(text)) return;
  const patterns = [
    [/^(?:there (?:is|are|was|were)|(?:is|are|was|were) there) /, 'there be 句型'],
    [/^(?:(?:what|where|how|when|why) did |did you |i went |we went |what happened )/, '一般过去时'],
    [/^(?:what (?:was|were) \w+ doing|i was \w+ing|we were \w+ing)/, '过去进行时'],
    [/^(?:(?:have|has) \w+ (?:ever|already|been|read)\b|i've had|i have been)/, '现在完成时'],
    [/^(?:(?:what |when |where )?will (?:you|we|people|they|he|she)|i'll |we'll |(?:i'm|i am|we're|we are) going to (?:study|be|visit|do|play|have|read))/, '一般将来时'],
    [/^(?:(?:what|where) (?:are|is) \w+ (?:doing|wearing|eating|drinking|reading|playing|going|watching|making|writing|drawing)|(?:i'm|we're|she's|he's|they're|it[' ]s) (?:watching|taking|playing|reading|doing|eating|making|running|cooking|raining|snowing))\b/, '现在进行时'],
  ];
  for (const [pattern, name] of patterns) {
    if (pattern.test(text)) add(name, .94, '单元标题中的句型');
  }
  for (const [pattern, name] of englishTopics[stage] ?? []) {
    const hit = text.match(pattern);
    if (!hit) continue;
    if (name === '季节的特征与变化' && /\b(?:this|last|next) (?:winter|summer|spring|autumn)\b/.test(text)) continue;
    if (name === '人际关系与人际交往' && /animal friends/.test(text)) continue;
    if (name === '家庭与社区生活' && /\bthan\b/.test(text)) continue;
    if (name === '科学技术与人类创新' && /study computer science/.test(text)) continue;
    add(name, .88, '单元主题或交际用语「' + hit[0] + '」');
  }
  if (/^(?:what|where|who|whose|which|when|why|how)(?:'s)? .+/.test(text) && /\?/.test(raw)) {
    add('特殊疑问句', .86, '标题使用特殊疑问句');
  } else if (/^(?:is|are|do|does|did|can|could|would|will|have|has) (?:you|it|he|she|they|we|this|that|your) /.test(text) && /\?/.test(raw)) {
    add('一般疑问句', .86, '标题使用一般疑问句');
  }
}

const japaneseRules = {
  junior: [
    // A lesson title or a sample utterance can suggest an activity without
    // establishing that its grammar is the teaching target. Score accordingly.
    [/^(?:折り紙|公園|誕生日|趣味|ペット\/王文君のインコ|鳥の巣箱\/トキ|電気\/風車の村|島の学校\/湖がプール)$/, '日语学习生活词汇', .55],
    [/^(?:学校案内|発表の準備\/日本の古い家)$/, '日语口头陈述', .65],
    [/^(?:わたしの1日|農業体験\/おいしい野菜|象の重さ\/アルキメデスの発見|小さな親切\/盲導犬を育てた人|ボランティア\/山の掃除)$/, '日语人物与事件介绍', .63],
    [/^応援$/, '日语情感态度表达', .63],
    [/^ねずみの相談$/, '日语会话技巧', .55],
    [/^(?:工場見学\/学校新聞|ブログ\/秘密の部屋)$/, '日语书面表达', .59],
    [/^箸とスプーン\/小さな発見$/, '日语并列关系', .65],
    [/^ロボット\/子どもの頃の夢を忘れない$/, '日语动词词形变化', .73, '动词否定形式「忘れない」'],
    [/\/みんなで地球を守ろう$/, '日语建议表达', .79, '共同倡议「みんなで…守ろう」'],
    [/^風邪\/風邪を引かない体$/, '日语词语搭配', .8, '搭配「風邪を引く」'],
    [/^おもしろい絵\/見方を変える$/, '日语形容词', .73, '形容词修饰名词「おもしろい絵」'],
    [/^遅刻\/約束の大切さ$/, '日语后缀构词法', .77, '名词化后缀「さ」'],
    [/^世界のお茶\/海を渡ったお茶$/, '日语动词词形变化', .67, '过去形式「渡った」'],
    [/\/心に残っている言葉$/, 'Vている形式', .82, '课题含「残っている」'],
    [/^(おはようございます|さようなら|行ってきます|はじめまして|こんにちは)$/, '日语日常问候语'],
    [/^(買い物|図書館で\/電話|バス停で)$/, '日语基本交际用语'],
    [/^(家族の写真|夏休みの思い出)$/, '日语人物与事件介绍'],
    [/^(手紙\/漢字の意味の違い|言葉の意味\/年賀状)$/, '日语词语的文化内涵'],
    [/^雨とあめ/, '日语词汇声调'],
    [/平仮名|ひらがな/, '平假名'], [/片仮名|カタカナ/, '片假名'],
    [/ないでください/, 'Vないでください句型'], [/てください/, 'Vてください句型'],
    [/たことがある/, 'Vたことがある经历表达'], [/と思う$/, 'Sと思う句型'],
  ],
  senior: [
    [/^(?:部活の選択|健康的な生活習慣|豊かな海|火災の予防|賢い消費|タンチョウの保護|1ミリの奇跡|十年後の自分|国境のない地球)$/, '词语搭配', .59],
    [/^(?:高齢化社会とわたしたち|進学と進路)$/, '并列关系', .69, '标题以「と」并列两个名词性成分'],
    [/^(?:ごみ問題|交通安全)$/, '构词法', .61, '复合名词'],
    [/^モノのインターネット$/, '外来词', .78, '外来词「インターネット」'],
    [/^自分にできるボランティア活動$/, '外来词', .76, '外来词「ボランティア」'],
    [/^砂漠を緑に$/, '省略表达', .78, '标题「砂漠を緑に」省略谓语'],
    [/^町案内$/, '口头陈述', .56],
    [/^三つの節約$/, '语篇关键信息', .55, '题名提示提取三项节约措施'],
    [/^雨にも負けず$/, '语篇情感态度', .65, '诗歌中的情感态度'],
    [/^ひと朝だけの朝顔$/, '助词', .69, '限定助词「だけ」'],
    [/^おじぎ$/, '非言语交际'], [/^鑑真精神の継承$/, '中日文化融通'],
    [/^(餃子|中国のアニメ|年越し|莫高窟|シルクロードの昔と現在)$/, '语篇文化信息'],
    [/^わたしの日本語学習$/, '学习经验交流'],
    [/^ている$/, 'Vている表达'], [/^てある$/, 'Vてある表达'], [/^ておく$/, 'Vておく表达'],
  ],
};

const russianRules = {
  junior: [
    [/^(?:о наших школах|я люблю моих родителей)$/, '代词变格', .8, '物主代词的格变化'],
    [/^(?:наш город|наш район|мой день|моё свободное время)$/, '人称代词和物主代词', .77, '物主代词修饰名词'],
    [/^я интересуюсь иностранными языками$/, '形容词性、数、格变化', .79, '形容词与名词复数第五格一致'],
    [/^друзья$/, '名词特殊复数和变格', .82, 'друг 的特殊复数 друзья'],
    [/^(?:магазин|праздники)$/, '主题词汇理解与运用', .57],
    [/^какая сегодня погода$/, '疑问句', .8, '天气询问句'],
    [/^что вы хотите купить$/, '动词不定式和变位', .81, '变位动词 хотите 后接不定式 купить'],
    [/辅音字母/, '辅音'], [/非重读音节/, '非重读音节'], [/拼写规则/, '俄语读音与拼写对应'],
    [/поздравляете/, '祝贺表达'], [/^давайте познакомимся/, '情境会话交流'],
    [/^(?:как пройти|как вы себя чувствуете)/, '情境会话交流'],
    [/^(?:куда вы идёте|куда вы ездили)/, '定向和不定向运动动词'],
    [/^что вы (?:делали|уже сделали|будете делать)/, '动词的人称、时、体、式'],
    [/^(?:кому ты|с кем вы|чем вы)/, '代词变格'],
  ],
  senior: [
    [/^(?:спорт|отдых|магазин|здоровье)$/, '日常生活用语', .56],
    [/^(?:путешествие в космос|отношения между людьми)$/, '词语搭配', .68, '名词与前置词短语的组合'],
    [/^(?:дети и родители|учителя и ученики|искусство и литература)$/, '词语运用', .53, '主题词汇'],
    [/^(?:как я вас узнаю|какая ваша школьная жизнь|у вас большая семья|вы любите путешествовать|вы пользуетесь интернетом|что вы едите на завтрак)$/, '日常对话', .67, '日常交际问句'],
    [/^почему вы хотите быть учителем$/, '意图表达', .63, '职业意愿交流'],
    [/^что такое дружба$/, '口头表达', .54, '讨论友谊的含义'],
    [/^самопроверка$/, '自我评价', .79, '学习自测'],
    [/^россия$/, '俄罗斯基本国情'], [/^наша родина китай$/, '中国基本国情'],
    [/^как правильно вести себя в транспорте/, '交际礼仪'],
    [/^который час$/, '钟点表示法'], [/^когда ваш день рождения/, '日期表示法'],
    [/^какая подруга лучше/, '形容词比较级'],
  ],
};

export function languageMatches({book, title, parents = [], nodes} = {}) {
  if (!book || typeof title !== 'string' || !Array.isArray(nodes) || !nodes.length) return [];
  const raw = title.normalize('NFKC').trim();
  const {subject, stage} = book;
  if (!raw || !['chinese', 'english', 'russian', 'japanese'].includes(subject) ||
      !['primary', 'junior', 'senior'].includes(stage)) return [];
  const candidates = new Map();
  function add(name, score, evidence) {
    const viable = nodes.filter(n => n?.key && n.name === name && (!n.subject || n.subject === subject)
      && (!n.stage || n.stage === stage) && (!n.node_kind || n.node_kind === 'knowledge_point'));
    if (viable.length !== 1) return;
    const {key} = viable[0];
    if ((candidates.get(key)?.score ?? 0) < score) {
      candidates.set(key, {key, score, reason: evidence + '对应「' + name + '」'});
    }
  }
  if (subject === 'chinese') chinese(book, raw, Array.isArray(parents) ? parents : [], add);
  if (subject === 'english') english(stage, raw, add);
  if (subject === 'japanese' || subject === 'russian') {
    const japanese = subject === 'japanese';
    const text = japanese ? raw.replace(/\s/g, '').replace(/^第\d+[課课]/, '')
      : raw.toLowerCase().replace(/\u0301/g, '').replace(/^урок\s*\d+\s*/, '')
        .replace(/[?!—,.]/g, ' ').replace(/\s+/g, ' ').trim();
    for (const [pattern, name, score, signal] of (japanese ? japaneseRules : russianRules)[stage] ?? []) {
      const broad = /语篇文化信息|日语人物与事件介绍|学习经验交流|情境会话交流|日语基本交际用语/.test(name);
      if (pattern.test(text)) add(name, score ?? (broad ? .8 : .89), signal || '课题「' + text + '」');
    }
  }
  return [...candidates.values()].sort((a, b) => b.score - a.score).slice(0, 2);
}
