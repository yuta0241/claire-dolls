/* ===== メンバー情報 ===== */
const EMPTY = {profile:"", nickname:"", birthday:"", mbti:"", food:"", character:"", song:"", rule:"", boom:"", point:"",
  blood:"", hobby:"", skill:"", comment:"", x:"", instagram:"", hide:[]}; /* 空欄の項目は表示しない */
/* MEMBERS：photo=画像URL、nickname=ニックネーム、birthday=誕生日、mbti=MBTI、
   food=好きな食べ物、character=好きなキャラクター、song=好きなくれどる曲、
   rule=自分だけの謎ルール、boom=マイブーム、point=沼落ち注意ポイント、comment=メッセージ、
   blood=血液型、hobby=趣味、skill=特技（旧項目。値がある時だけ表示）、
   hide=表示しない項目、x / instagram=アカウントID（@は付けても付けなくてもOK。URLを入れてもOK）、
   join=加入日（YYYY-MM-DD）。加入から約3か月間、カードと色ドットに NEW バッジが出る */
const MEMBERS = [
  {name:"嶋田 はるみ", read:"しまだ はるみ", colorName:"水色",     color:"#7cc8ee", photo:"images/harumi.webp",
     profile:"images/profiles/harumi.txt",
     nickname:"嶋田、はるみん", birthday:"1月21日", mbti:"ISFP",
     food:"お刺身、ナス", character:"もっさりもさお", song:"over the limit",
     rule:"起きたら関節を鳴らす", boom:"美味しい居酒屋めぐり", point:"低めの声",
     comment:"はるみにしかない空気感でみんなを虜に！\nあなたの日常に幸せを届けられますように🕊️",
     x:"harumi_cledol", instagram:"shimada__harumi"},
  {name:"遠藤 えみり", read:"えんどう えみり", colorName:"白",       color:"#ffffff", photo:"images/emiri.webp",
     profile:"images/profiles/emiri.txt",
     nickname:"えちゃん", birthday:"1月30日", mbti:"INTP",
     food:"生物、ママのご飯", character:"ウィッシュミーメル、御幸一也", song:"雪花舞い散り君想ふ",
     rule:"内側重心で歩く", boom:"新たなジャンルや分野に興味を持ってチャレンジする事", point:"ライブと特典会でのギャップ",
     comment:"食べるの大好き！ハングリー精神で毎日全力ライブ🎤✨\nみんなに、えちゃんのこといっちゃん好きになってもらえるように、沢山の笑顔と幸せ届けられるよう頑張ります🤍",
     x:"echan_cledol", instagram:"echan_cledol"},
  {name:"煌 かれん",   read:"きらめけ かれん", colorName:"紫",       color:"#b48be0", photo:"images/karen.webp",
     profile:"images/profiles/karen.txt",
     nickname:"カレンチャンツッツツ、れれれ", birthday:"7月13日", mbti:"ENFP",
     food:"かに、麻辣担", character:"マリーちゃん、マイメロ", song:"夢みる星の姫",
     rule:"カラー衣装のとき靴下2枚重ね♡🧦", boom:"みんなのXを覗く", point:"ふわふわに見えてちゃんと歌う！",
     comment:"今推せば古参です♡♡♡",
     x:"karen_cledol", instagram:"oyasumikarenya"},
  {name:"あも",        read:"あも",          colorName:"赤",       color:"#ee5d6c", photo:"images/amo.webp",
     profile:"images/profiles/amo.txt",
     nickname:"あも様、あもちゃん", birthday:"11月29日", mbti:"ENFP",
     food:"ファミチキ、ハンバーガー", character:"キティ、コリラックマ", song:"雨音のステップビート",
     rule:"‼️を使っている人はみんなあも推しだと思っている", boom:"服爆買い！", point:"話すほどハマる、あもワールド♡",
     comment:"あも様の生き様、見届けてくれたら嬉しいな♡\nみんなに幸せを届けられるようなアイドルを目指して頑張ります！",
     x:"amo_cledol", instagram:"amo_cledol"},
  {name:"心守 ちる",   read:"みまも ちる",    colorName:"オレンジ", color:"#ffa94d", photo:"images/chiru.webp",
     profile:"images/profiles/chiru.txt",
     nickname:"ちるちゃん・ちるちる", birthday:"5月5日", mbti:"ESTJ",
     food:"キャラメル味のアイス", character:"おでかけ子ザメ", song:"FairyTale",
     rule:"歩く時にルールを決めて歩く（白いところだけ歩くとか）", boom:"サメ🦈", point:"笑顔が多いけど、誰よりも負けず嫌いなところ",
     comment:"みんなの心を守れるヒーローのような存在になりたくて日々成長中！\nちるを推すと毎回成長がみれてわくわくできる所がおすすめポイント✨\nちるの人生これからみまもって！",
     x:"chiru_cledol", instagram:"chiru_cledol"},
  {name:"ゆめの らむ", read:"ゆめの らむ", colorName:"ピンク", color:"#f58fb5", photo:"images/ramu.webp",
     profile:"images/profiles/ramu.txt",
     nickname:"らむちゃん・らむにく🐑", birthday:"1月2日", mbti:"ENFJ",
     food:"海鮮・中華", character:"キティちゃん・アイカツ", song:"over the limit",
     rule:"思い立ったらすぐ行動！", boom:"ガチャ活・動画編集", point:"コロコロ変わる表情と溢れる愛情♡",
     comment:"高校卒業後、夢を追いかけて上京してきました！\nとにかくチャレンジ！継続！\n💖夢膨らむ！期待膨らむ！ゆめのらむ！💖",
     x:"ramu12niku", instagram:"ramu_cledol", join:"2027-01-02"},
].map(m => ({...EMPTY, ...m}));
