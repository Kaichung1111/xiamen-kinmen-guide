window.TRIP_DATA = {
  weatherCities: [
    { id: 'xiamen', name: '廈門市區', subtitle: '思明區・中山路', lat: 24.4798, lng: 118.0894 },
    { id: 'gulangyu', name: '鼓浪嶼', subtitle: '琴島・菽莊花園', lat: 24.4476, lng: 118.0672 },
    { id: 'tulou', name: '南靖土樓', subtitle: '雲水謠古鎮', lat: 24.6458, lng: 117.0748 },
    { id: 'kinmen', name: '金門', subtitle: '水頭碼頭・尚義', lat: 24.4367, lng: 118.3186 }
  ],
  outboundFlights: [
    {
      pnr: '5GSZ2U',
      airline: '立榮航空 UNI Air',
      flightNo: 'B7-8961',
      aircraft: 'AT7 (ATR 72)',
      date: '2027 / 01 / 22 (五)',
      departCity: '台中 (RMQ)',
      departTime: '14:25',
      arriveCity: '金門 (KNH)',
      arriveTime: '15:30',
      duration: '1小時05分',
      passengers: [
        { name: '廖瑞瑜', ticket: '5252472263367', senior: false },
        { name: '曾愷中', ticket: '5252472263368', senior: false },
        { name: '姚美慧', ticket: '5252472263365', senior: false },
        { name: '廖德昭', ticket: '5252472263366', senior: true }
      ]
    },
    {
      pnr: '5GTS99',
      airline: '立榮航空 UNI Air',
      flightNo: 'B7-8961',
      aircraft: 'AT7 (ATR 72)',
      date: '2027 / 01 / 22 (五)',
      departCity: '台中 (RMQ)',
      departTime: '14:25',
      arriveCity: '金門 (KNH)',
      arriveTime: '15:30',
      duration: '1小時05分',
      passengers: [
        { name: '廖乙臻', ticket: '5252472263383', senior: true },
        { name: '廖玉貴', ticket: '5252472263382', senior: true }
      ]
    }
  ],
  ferryPassengers: [
    { idx: 1, name: '廖瑞瑜', gender: '女', permit: '0407607302', type: '全票', senior: false },
    { idx: 2, name: '曾愷中', gender: '男', permit: '0672654703', type: '全票', senior: false },
    { idx: 3, name: '廖玉貴', gender: '女', permit: '0133231707', type: '敬老票', senior: true },
    { idx: 4, name: '廖昭德', gender: '男', permit: '0105452107', type: '敬老票', senior: true },
    { idx: 5, name: '廖乙臻', gender: '女', permit: '0405619704', type: '敬老票', senior: true },
    { idx: 6, name: '姚美慧', gender: '女', permit: '0340251105', type: '全票', senior: false }
  ],
  outboundFerry: {
    code: 'P0TQ38',
    vessel: '迅安輪',
    cabin: '普通艙',
    date: '2027 / 01 / 22 (五)',
    departPort: '金門水頭碼頭',
    departTime: '17:00',
    arrivePort: '廈門五通碼頭',
    arriveTime: '17:30'
  },
  returnFerry: {
    code: 'P0TQ38',
    vessel: '新捷安',
    cabin: '普通艙',
    date: '2027 / 01 / 27 (三)',
    departPort: '廈門五通碼頭',
    departTime: '12:30',
    arrivePort: '金門水頭碼頭',
    arriveTime: '13:00'
  },
  days: [
    {
      day: 1, date: '1/22', weekday: '週五', region: '台中 → 金門 → 廈門',
      title: '輕鬆啟程・小三通順遊抵廈門',
      summary: '午後從台中搭乘立榮航空飛抵金門，轉乘 17:00 迅安輪橫渡金廈海峽，傍晚入住思明區飯店享用暖胃閩南海鮮餐。',
      highlights: ['立榮 B7-8961 飛金門', '迅安輪小三通渡海', '中山路暖胃閩南菜'],
      mustEat: '清蒸黃花魚、海蠣煎、閩南排骨湯',
      elderNote: '全程專車接駁碼頭與飯店，台胞證與敬老證隨身放好，過關可走敬老優先通道。',
      aiPrompt: 'Warm sunlit watercolor travel postcard of a white passenger ferry crossing calm emerald strait from Kinmen toward glowing Xiamen Wutong Harbor skyline at sunset, cozy family travel mood, no text',
      stops: [
        { id: 'd1_s1', time: '12:45', title: '台中清泉崗機場報到', sub: '立榮航空櫃檯領登機證（代號 5GSZ2U / 5GTS99）', tip: '提前 1.5 小時抵達較不趕，長輩可先在候機室喝溫水休息。', pace: '平緩好走', lat: 24.2647, lng: 120.6206, q: '台中清泉崗機場' },
        { id: 'd1_s2', time: '14:25', title: '飛往金門尚義機場', sub: '立榮航空 B7-8961（15:30 抵達金門）', tip: '起降時準備薄荷糖或溫水，舒緩長輩耳鳴不適。', pace: '專車／搭機省力', lat: 24.4279, lng: 118.3592, q: '金門尚義機場' },
        { id: 'd1_s3', time: '17:00', title: '金門水頭碼頭搭「迅安輪」', sub: '小三通往廈門五通碼頭（代號 P0TQ38，航程 30 分）', tip: '領票出示全員台胞證，3 位長輩使用敬老票享優先登船。', pace: '客輪平穩', lat: 24.4136, lng: 118.2889, q: '金門水頭碼頭' },
        { id: 'd1_s4', time: '18:15', title: '抵達廈門五通碼頭・入住飯店', sub: '專車直達思明區市中心飯店辦理入住', tip: '通關寬敞平坦，搭車約 25 分鐘進市區先放行李小憩。', pace: '專車直達', lat: 24.5349, lng: 118.1886, q: '廈門五通客運碼頭' },
        { id: 'd1_s5', time: '19:15', title: '中山路老字號閩南晚餐', sub: '清蒸時令海鮮、閩南湯品與手工點心', tip: '第一晚吃清淡溫熱、不辛辣的合菜，早點回房養精蓄銳。', pace: '平緩好走', lat: 24.4526, lng: 118.0815, q: '廈門中山路步行街' }
      ]
    },
    {
      day: 2, date: '1/23', weekday: '週六', region: '鼓浪嶼・八市',
      title: '鼓浪嶼琴島漫步・紅磚洋樓風情',
      summary: '搭渡輪登世界文化遺產鼓浪嶼，搭乘環島電瓶車賞海景洋樓、走訪菽莊花園與鋼琴博物館，傍晚回本島逛八市品嚐道地海味。',
      highlights: ['菽莊花園海濱借景', '環島電瓶車輕鬆遊', '八市老城古早味'],
      mustEat: '龍頭路沙茶麵、葉氏麻糍、閩南薑母鴨',
      elderNote: '鼓浪嶼全島無汽車，強烈建議搭乘環島電瓶車串聯海濱景點，保留體力不爬日光岩高階。',
      aiPrompt: 'Warm sunlit watercolor travel postcard of Gulangyu Island in Xiamen with terracotta red-brick colonial villas, green banyan trees, and Shuzhuang Garden bridge over calm turquoise sea, no text',
      stops: [
        { id: 'd2_s1', time: '09:00', title: '廈鼓碼頭乘船登鼓浪嶼', sub: '約 20 分鐘抵達三丘田碼頭，避開早班人潮', tip: '船艙平穩，二樓可欣賞鷺江兩岸風光，幫長輩加件防風外套。', pace: '渡輪平穩', lat: 24.4773, lng: 118.0749, q: '廈鼓碼頭' },
        { id: 'd2_s2', time: '09:45', title: '菽莊花園＆鋼琴博物館', sub: '藏海造園美學、四十四橋與世界珍貴古鋼琴', tip: '濱海步道平坦開闊、涼亭座椅多，吹海風聽琴聲最愜意。', pace: '平緩好走', lat: 24.4422, lng: 118.0642, q: '鼓浪嶼菽莊花園' },
        { id: 'd2_s3', time: '12:00', title: '龍頭路閩南風味午餐', sub: '老字號茶點、沙茶麵與清炒時蔬', tip: '挑選有空調與靠背座椅的餐廳，飯後坐著泡茶聊天休息。', pace: '平緩好走', lat: 24.4468, lng: 118.0679, q: '鼓浪嶼龍頭路' },
        { id: 'd2_s4', time: '14:00', title: '電瓶車環島・萬國建築巡禮', sub: '輕鬆覽盡港仔後沙灘、協和禮拜堂與林語堂故居', tip: '坐電瓶車沿海岸線慢行，喜歡紅磚老洋樓隨時停下拍全家福。', pace: '電瓶車省力', lat: 24.4452, lng: 118.0618, q: '鼓浪嶼港仔後海濱浴場' },
        { id: 'd2_s5', time: '17:00', title: '廈門八市逛古早市集＆晚餐', sub: '感受老廈門煙火氣，晚餐享用暖身薑母鴨', tip: '八市地面平緩，挑主街走即可，傍晚薑母鴨溫補驅寒很適合長輩。', pace: '平緩好走', lat: 24.4563, lng: 118.0772, q: '廈門第八海鮮市場' }
      ]
    },
    {
      day: 3, date: '1/24', weekday: '週日', region: '南普陀・沙坡尾・環島路',
      title: '南普陀祈福・環島海濱慢旅',
      summary: '早晨赴千年古剎南普陀寺祈福品素餅，漫遊沙坡尾懷舊避風塢，午後在演武大橋與環島路木棧道悠閒觀海遠眺金門。',
      highlights: ['南普陀寺祈福品素餅', '沙坡尾避風塢午茶', '環島路無障礙觀海棧道'],
      mustEat: '南普陀素菜素餅、海景鮮蝦粥、古早花生湯',
      elderNote: '南普陀寺大雄寶殿與放生池皆在平地，無須登五老峰；環島路木棧道平順好推好走。',
      aiPrompt: 'Warm sunlit watercolor travel postcard of Nanputuo Temple curved golden eaves framed by lush green hills and Xiamen Huandao Road wooden seaside boardwalk overlooking turquoise sea, no text',
      stops: [
        { id: 'd3_s1', time: '09:00', title: '南普陀寺祈福參拜', sub: '閩南名剎免費領環保清香，品嚐招牌南普陀素餅', tip: '參拜天王殿與大雄寶殿即可，平緩好走，買現烤綠豆／椰子素餅。', pace: '平緩好走', lat: 24.4408, lng: 118.0970, q: '廈門南普陀寺' },
        { id: 'd3_s2', time: '11:15', title: '沙坡尾避風塢＆藝術西區', sub: '老漁船港灣與世茂雙子塔同框，慢步賞景', tip: '港灣邊有許多舒適茶座，走累了隨時坐下看雙子塔。', pace: '平緩好走', lat: 24.4368, lng: 118.0867, q: '廈門沙坡尾' },
        { id: 'd3_s3', time: '12:30', title: '沙坡尾海景合菜午餐', sub: '一邊看鼓浪嶼海景、一邊品嚐現做閩南菜', tip: '安排包廂或靠窗大桌，飯後稍作休息再出發。', pace: '平緩好走', lat: 24.4355, lng: 118.0885, q: '廈門世茂海峽大廈' },
        { id: 'd3_s4', time: '14:30', title: '演武大橋觀景平台・環島路木棧道', sub: '貼近海面的無障礙景觀台，晴天可清楚遠眺大小金門', tip: '全線無階梯、海風清爽，非常適合拍全家海景合照。', pace: '平緩好走', lat: 24.4316, lng: 118.0947, q: '廈門演武大橋觀景平台' },
        { id: 'd3_s5', time: '16:30', title: '曾厝垵品茶吃點心＆海濱晚餐', sub: '清幽老茶館喝鐵觀音，傍晚賞夕陽吃海味', tip: '避開擁擠窄巷，走外圍海濱步道前往茶館與餐廳最舒服。', pace: '平緩好走', lat: 24.4264, lng: 118.1219, q: '廈門曾厝垵' }
      ]
    },
    {
      day: 4, date: '1/25', weekday: '週一', region: '漳州南靖・雲水謠古鎮',
      title: '世界遺產土樓・雲水謠古榕溪畔',
      summary: '全家包車輕鬆前往南靖土樓景區，近距離欣賞懷遠樓與和貴樓百年建築奇蹟，午後在雲水謠千年老榕樹溪畔泡茶賞景。',
      highlights: ['懷遠樓圓形土樓奇觀', '和貴樓沼澤奇蹟', '雲水謠千年古榕溪流'],
      mustEat: '客家梅菜扣肉、山泉嫩豆腐、土雞燉湯',
      elderNote: '獨立包車 7–9 人座商務車最舒適，車程中停休息站；雲水謠古道鵝卵石路可挑平磚旁側走。',
      aiPrompt: 'Warm sunlit watercolor travel postcard of circular Fujian Nanjing Tulou earthen heritage building nestled in misty green hills beside Yunshuiyao ancient stream, giant banyan tree and wooden waterwheel, no text',
      stops: [
        { id: 'd4_s1', time: '08:30', title: '飯店包車出發前往南靖土樓', sub: '舒適商務車直達，沿途欣賞閩南田園山景', tip: '車上備好頸枕、溫茶與小點心，中途停服務區伸展上洗手間。', pace: '專車直達', lat: 24.5130, lng: 117.7500, q: '南靖土樓' },
        { id: 'd4_s2', time: '11:00', title: '和貴樓＆懷遠樓土樓巡禮', sub: '世界文化遺產，體驗沼澤建樓與最美雙環圓樓', tip: '兩座土樓均在一樓平地參觀導覽，輕鬆聽故事不用爬樓梯。', pace: '平緩好走', lat: 24.6512, lng: 117.0714, q: '南靖懷遠樓' },
        { id: 'd4_s3', time: '12:30', title: '土樓客家農家風味午餐', sub: '現採山菜、客家豆腐、清燉土雞湯', tip: '農家菜天然鮮甜，可請店家少油少鹽，長輩吃得健康安心。', pace: '平緩好走', lat: 24.6458, lng: 117.0748, q: '雲水謠古鎮' },
        { id: 'd4_s4', time: '14:00', title: '雲水謠古鎮・大水車與老榕樹', sub: '沿溪散步拍照，在百年榕樹下品嚐閩南烏龍茶', tip: '溪邊平坦處多茶棚，走一小段就能坐著聽溪水聲品茗。', pace: '微坡慢行', lat: 24.6442, lng: 117.0762, q: '雲水謠大水車' },
        { id: 'd4_s5', time: '18:45', title: '返回廈門市區・養生燉湯晚餐', sub: '車程中可小睡補眠，回到市區喝暖心養生湯', tip: '今日車程較長，晚餐安排飯店附近餐廳，飯後早點泡腳休息。', pace: '專車直達', lat: 24.4798, lng: 118.0894, q: '廈門思明區' }
      ]
    },
    {
      day: 5, date: '1/26', weekday: '週二', region: '集美學村・山海步道',
      title: '海上地鐵集美行・空中步道賞海',
      summary: '搭廈門最美「海上地鐵 1 號線」跨海遊集美學村與鰲園，午後搭電梯漫遊山海健康步道，傍晚採買伴手禮並享惜別團圓宴。',
      highlights: ['海上地鐵跨海風景', '集美鰲園嘉庚建築', '山海步道電梯觀景'],
      mustEat: '集美古厝閩南菜、烏龍茶點、團圓海鮮宴',
      elderNote: '地鐵 1 號線避開上下班尖峰有座位；山海健康步道備有多處無障礙電梯，輕鬆登高賞海景。',
      aiPrompt: 'Warm sunlit watercolor travel postcard of coastal metro train gliding over sparkling turquoise sea toward Jimei School Village red-tiled Minnan Jiageng architecture and elevated coastal skywalk, no text',
      stops: [
        { id: 'd5_s1', time: '09:30', title: '體驗「海上地鐵」1 號線', sub: '高崎站至集美學村站跨海段，窗外彷彿海上列車', tip: '09:30 後人潮少，全家人都能坐著欣賞跨海碧波美景。', pace: '地鐵省力', lat: 24.5738, lng: 118.0968, q: '廈門地鐵集美學村站' },
        { id: 'd5_s2', time: '10:15', title: '集美學村・鰲園與龍舟池', sub: '欣賞紅磚燕尾脊與西洋圓柱融合的嘉庚建築', tip: '龍舟池畔與鰲園皆為平地步道，遮蔭涼亭多、視野遼闊。', pace: '平緩好走', lat: 24.5714, lng: 118.1059, q: '廈門集美鰲園' },
        { id: 'd5_s3', time: '12:15', title: '集美大社古厝午餐', sub: '懷舊紅磚巷弄裡享用道地閩南家常料理', tip: '菜色溫潤好入口，飯後搭專車返回本島不須轉乘奔波。', pace: '平緩好走', lat: 24.5752, lng: 118.1024, q: '集美大社' },
        { id: 'd5_s4', time: '14:45', title: '廈門山海健康步道（悠然園段）', sub: '搭無障礙電梯直上空中步道，眺望篔簹湖與海滄大橋', tip: '全線坡度極緩有扶手，走 30 分鐘精華段拍海景照即可。', pace: '電梯省力', lat: 24.4827, lng: 118.0819, q: '廈門山海健康步道狐尾山' },
        { id: 'd5_s5', time: '17:00', title: '伴手禮採買＆老廈門惜別晚宴', sub: '選購茶葉、素餅與花生酥，全家歡聚團圓宴', tip: '提醒：肉類製品不可帶回台灣，可改買茶葉、素餅、花生酥安心帶回！', pace: '平緩好走', lat: 24.4539, lng: 118.0825, q: '廈門中山路中華城' }
      ]
    },
    {
      day: 6, date: '1/27', weekday: '週三', region: '廈門 → 金門 → 台中',
      title: '悠閒早茶・小三通滿載回憶返台',
      summary: '睡到自然醒享用飯店早餐與打包伴手禮，專車前往五通碼頭搭乘 12:30 新捷安客輪返回金門，再搭機平安返抵台中。',
      highlights: ['悠閒早餐整理行囊', '12:30 新捷安返金門', '金門牛肉麵／伴手禮'],
      mustEat: '飯店豐盛早餐、金門現沖牛肉麵、貢糖',
      elderNote: '出發前雙重確認 6 位家人的台胞證、身分證與護照；切勿攜帶任何肉類製品入境金門。',
      aiPrompt: 'Warm sunlit watercolor travel postcard of modern passenger ferry departing Xiamen Wutong Terminal across sparkling blue-teal sea toward golden Kinmen coastline on a crisp morning, joyful farewell atmosphere, no text',
      stops: [
        { id: 'd6_s1', time: '08:30', title: '飯店悠閒早餐・清點證件行李', sub: '核對 6 本台胞證、身分證與隨身常備藥品', tip: '所有肉類零食請在廈門吃完，切勿帶過海關以免受罰。', pace: '平緩好走', lat: 24.4798, lng: 118.0894, q: '廈門思明區' },
        { id: 'd6_s2', time: '10:30', title: '退房專車前往廈門五通碼頭', sub: '提前 1.5 小時抵達碼頭領票（代號 P0TQ38）與通關', tip: '候船大廳寬敞舒適，有免稅店與座椅可從容候船。', pace: '專車直達', lat: 24.5349, lng: 118.1886, q: '廈門五通客運碼頭' },
        { id: 'd6_s3', time: '12:30', title: '搭乘「新捷安」客輪返回金門', sub: '廈門五通 → 金門水頭碼頭（航程 30 分，預計 13:00 抵達）', tip: '抵達水頭碼頭辦理入境後，領取行李搭專車前往金城或機場。', pace: '客輪平穩', lat: 24.4136, lng: 118.2889, q: '金門水頭碼頭' },
        { id: 'd6_s4', time: '13:45', title: '金門午餐＆前往尚義機場返台中', sub: '享用道地金門牛肉麵／採購貢糖後搭機返家', tip: '在交通分頁可補登回程航班時間，提醒全家提前 45 分鐘報到。', pace: '專車直達', lat: 24.4279, lng: 118.3592, q: '金門尚義機場' }
      ]
    }
  ]
};
