/* 曼米中文 · 新手教學：用真的遊戲畫面，一步一步帶著玩（三國殺、情書、卡卡頌、矮人礦坑、大富翁、說書人）
   一步是 { say:[中文, English], t:公開的牌局, me:自己的牌, hi:"要圈起來的東西", flow:[[要按的東西, 按好之後會出現的東西, 提示]…], need:function(動作){ 對不對 }, oops }
   有 need 的步驟要自己動手做對才會往下走；沒有的按「下一步」。牌局都是寫死的，跟真的房間、分數完全沒有關係。 */
(function(){
  var MG = window.MG, T = MG.Tut = {}, S = {}, cur = null;
  function A(n, v){ var a = []; while(a.length < n) a.push(typeof v === "function" ? v() : v); return a; }

  // ---------- 情書 ----------
  S.love = function(){
    var NM = ["你", "小安", "大明"], b = { nm: NM, n: 3, bt: {}, aw: {}, w: [], rd: 1, ph: "play", cur: 0, al: [1, 1, 1], pr: [0, 0, 0], tk: [0, 0, 0], goal: 5, dp: [[], [], []], dk: 14, up: [], old: false, lg: [], rv: null, wn: [], sp: -1, one: false }, n = 0;
    function s(o, t, me){ o.t = Object.assign({}, b, t); o.t.k = "x" + (++n); if(o.need) o.t.w = [0]; o.me = Object.assign({ p: 0, pv: null }, me); return o; }
    var l1 = { n: 2, k: "play", a: 0, c: 1, t: 1, g: 5, o: 1 }, l2 = { n: 3, k: "play", a: 2, c: 2, t: 0 }, l3 = { n: 4, k: "play", a: 0, c: 3, t: 2, o: 2 };
    return [
      s({ say: ["每個人手上只有一張牌，別人看不到。牌上的數字越大越厲害。", "Everyone holds just one card, and keeps it secret. Bigger numbers are stronger."], hi: ".lv-h .lv-c" }, { cur: 2 }, { h: [3] }),
      s({ say: ["輪到你的時候，先抽一張，再從兩張裡面打一張。打出「守衛」可以猜別人的牌，猜對他就出局。偷偷告訴你：小安手上是「王子」！", "On your turn you draw a card, then play one of the two. The Guard lets you guess a card. Psst: 小安 has the Prince!"],
        flow: [['.lv-h .v1', '.lv-h .v1.on', "點「守衛」 Tap the Guard"], ['[data-t="1"]', '.sel[data-t="1"]', "選小安 Choose 小安"], ['[data-g="5"]', '[data-g="5"].on', "猜「王子」 Guess the Prince"], ['[data-l="go"]', null, "按紅色的按鈕 Tap the red button"]],
        need: function(v){ return v.c === 1 && v.t === 1 && v.g === 5; }, oops: ["用「守衛」，選小安，猜「王子」", "Use the Guard, choose 小安, guess the Prince"] }, { cur: 0 }, { h: [3, 1] }),
      s({ say: ["猜對了！小安出局。中間這一格會告訴你剛剛發生什麼事。", "Right! 小安 is out. This box always tells you what just happened."], hi: ".lv-ev" }, { cur: 2, al: [1, 0, 1], dp: [[1], [5], []], lg: [l1], dk: 13 }, { h: [3] }),
      s({ say: ["換大明。他打出「神父」，偷看了你的牌。打出來的牌都會留在名字下面，可以拿來猜他手上還有什麼。", "大明 played the Priest and looked at your card. Played cards stay under each name, so you can guess what is left."], hi: '[data-seat="2"]' }, { cur: 2, al: [1, 0, 1], dp: [[1], [5], [2]], lg: [l1, l2], dk: 12 }, { h: [3] }),
      s({ say: ["你抽到公主，數字最大！但是公主打出去就輸了，所以要留著。打另外一張「男爵」：兩個人比大小，小的出局。", "You drew the Princess, the highest card! If you play her you lose, so keep her. Play the Baron: compare cards, and the lower one is out."],
        flow: [['.lv-h .v3', '.lv-h .v3.on', "點「男爵」 Tap the Baron"], ['[data-l="go"]', null, "按紅色的按鈕 Tap the red button"]], need: function(v){ return v.c === 3; }, oops: ["公主打出去就出局了！打「男爵」", "Never play the Princess! Play the Baron"] }, { cur: 0, al: [1, 0, 1], dp: [[1], [5], [2]], lg: [l1, l2], dk: 11 }, { h: [3, 9] }),
      s({ say: ["你是 9，大明只有 4，大明出局。只剩你一個，你拿到 1 顆愛心！先拿到規定的愛心，就贏了。如果牌堆先抽完，就比誰手上的數字大。", "You had 9, 大明 had 4. You are the last one left, so you win a heart! Collect enough hearts to win. If the deck runs out first, the highest card wins."], hi: ".lv-end" }, { cur: 0, ph: "show", al: [1, 0, 0], tk: [1, 0, 0], dp: [[1, 3], [5], [2, 4]], lg: [l1, l2, l3], rv: [9, -1, -1], wn: [0], one: true }, { h: [9], pv: { k: 3, t: 2, c: 4, m: 9 } }),
      s({ say: ["牌不用背，每張牌下面都有寫。真的不知道要出什麼，就按「幫我想」。", "No need to memorise the cards: each one explains itself. If you are stuck, tap Hint."], hi: ".lv-h .lv-c" }, { cur: 1 }, { h: [2] })
    ];
  };

  // ---------- 三國殺（畫面用原版的） ----------
  S.sgs = function(easy){
    var X = MG.SgsStd, DK = X.DK, used = {}; function c(k, r){ for(var i = 0; i < DK.length; i++) if(DK[i].k === k && !used[i] && (r == null || DK[i].s % 2 === r)){ used[i] = 1; return i; } return 0; }
    var sha = c("sha", 0), sha2 = c("sha", 0), shan = c("shan"), tao = c("tao"), dao = c("qinglong"), wu = c("wu"), e1 = c("sha", 0), e2 = c("sha", 0), n = 0, NM = ["你", "大明", "小安", "小美"];
    var b = { std: 1, nm: NM, n: 4, bt: {}, aw: {}, w: [], ph: "play", cur: 0, pile: 70, tb: [], lg: [], win: "", hr: ["machao", "caocao", "sunquan", "zhenji"], hp: [4, 2, 4, 3], mx: [4, 4, 4, 3], al: [1, 1, 1, 1], hn: [4, 4, 4, 4], eq: [{}, {}, {}, {}], jd: [[], [], [], []], rl: ["", "Z", "", ""], hid: 0, play: 0 }, k0 = [sha, shan, tao, dao];
    function s(o, t, me){ o.t = Object.assign({}, b, t); o.t.k = "x" + (++n); o.t.w = [o.need ? 0 : o.t.cur || 1]; o.me = Object.assign({ p: 0, h: k0, r: "F", q: null }, me); o.t.hn = o.t.hn.slice(); o.t.hn[0] = o.me.h.length; return o; }
    function play(o){ return { m: "換你出牌！|Your turn! Play your cards", no: "結束出牌|End turn", play: 1, o: o }; } function log(l){ return l.map(function(m, i){ return { m: m, n: i + 1 }; }); }
    var S1 = { l: "殺|Slash", as: "sha", cs: [sha], n: [1, 1], tg: [1, 3], tn: [1, 1] }, W1 = { l: "裝備|Equip", as: "qinglong", cs: [dao], n: [1, 1], eq: "w" }, T1 = { l: "桃|Peach", as: "tao", cs: [tao], n: [1, 1] };
    return [
      s({ say: ["一開始每個人會拿到一個祕密身分。你是「反賊」，目標是打倒「主公」大明。只有主公是公開的，其他人是誰要自己猜。", "Everyone gets a secret role. You are a Rebel: defeat the Lord, 大明. Only the Lord is known. You have to guess the others."], hi: '.sg-in .gl, .sg-tb [data-seat="1"]' }),
      s({ say: ["<b>主公、忠臣</b>是一隊，要打倒所有反賊和內奸。<b>反賊</b>是一隊，打倒主公就贏。<b>內奸</b>自己一個人，要留到最後再打倒主公。看誰打主公、誰幫主公，就能猜出身分。", "The Lord and Loyalists are one team. The Rebels are the other. The Spy is alone and must be the last one standing with the Lord. Watch who attacks the Lord!"], hi: ".sg-tb" }),
      s({ say: ["綠色的是血，沒有血就倒下。上面是別人，下面是你和你的牌。", "Green gems are health. At zero you are out. The others are at the top. You and your cards are at the bottom."], hi: ".sg-p .hp" }),
      s({ say: ["輪到你會先抽 2 張牌，然後可以出牌。「殺」就是攻擊。打主公看看！", "On your turn you draw 2 cards, then play. Slash is an attack. Attack the Lord!"],
        flow: [['.sg-h [data-c="' + sha + '"]', '.sg-h .on[data-c="' + sha + '"]', "點「殺」 Tap Slash"], ['[data-seat="1"]', '.pick[data-seat="1"]', "點大明 Tap 大明"], ['[data-go]', null, "按「出牌」 Tap Play"]], need: function(v){ return v.o === 0 && v.t && v.t[0] === 1; }, oops: ["點「殺」，再點大明", "Tap Slash, then 大明"] }, { play: 1 }, { q: play([S1]) }),
      s({ say: ["大明沒有「閃」，扣 1 血！一個回合只能出一張「殺」。沒有要做的事，就按「結束出牌」換下一個人。", "大明 had no Dodge and lost 1 HP! You can Slash once per turn. When you are done, tap End turn."], flow: [['.sg-bt [data-o="-1"]', null, "按「結束出牌」 Tap End turn"]], need: function(v){ return v.o === -1; }, oops: ["這次先按「結束出牌」", "Tap End turn this time"] },
        { play: 1, hp: [4, 1, 4, 3], tb: [sha], lg: log(["#0 對 #1 用「殺」|#0 used Slash on #1", "💥 #1 扣 1 血|#1 lost 1 HP"]) }, { h: [shan, tao, dao], q: play([]) }),
      s({ say: ["換小安。他對你出「殺」！看到紅色的橫條，就是要你決定。用「閃」躲開。", "小安 attacks you! A red bar means you must decide. Use Dodge."], flow: [['.sg-h [data-c="' + shan + '"]', '.sg-h .on[data-c="' + shan + '"]', "點「閃」 Tap Dodge"], ['[data-go]', null, "按「閃」的按鈕 Tap the button"]], need: function(v){ return v.o === 0; }, oops: ["不出就會扣 1 血。這次用「閃」", "You would lose 1 HP. Use Dodge this time"] },
        { cur: 2, hp: [4, 1, 4, 3], tb: [e1], lg: log(["#2 對 #0 用「殺」|#2 used Slash on #0"]) }, { h: [shan, tao, dao], q: { m: "#2 對你用「殺」，要出「閃」嗎？|#2 used Slash on you. Play a Dodge?", no: "不出|No", o: [{ l: "閃|Dodge", as: "shan", cs: [shan], n: [1, 1] }] } }),
      s({ say: ["躲開了！可是小美也來打你，這次沒有「閃」，扣 1 血。<b>小安和小美都打你，他們可能是忠臣。</b>", "Dodged! But 小美 hit you too, and you had no Dodge left. They both attack you, so they may be Loyalists."], hi: ".sg-mb .hp, .sg-m" }, { cur: 3, hp: [3, 1, 4, 3], tb: [e2], lg: log(["#0 出了「閃」|#0 played Dodge", "#3 對 #0 用「殺」|#3 used Slash on #0", "💥 #0 扣 1 血|#0 lost 1 HP"]) }, { h: [tao, dao] }),
      s({ say: ["又輪到你了。受傷的時候可以用「桃」，回 1 血。", "Your turn again. When you are hurt, use a Peach to heal 1 HP."], flow: [['.sg-h [data-c="' + tao + '"]', '.sg-h .on[data-c="' + tao + '"]', "點「桃」 Tap Peach"], ['[data-go]', null, "按「出牌」 Tap Play"]], need: function(v){ return v.o === 0; }, oops: ["先點「桃」", "Tap the Peach first"] }, { play: 1, hp: [3, 1, 4, 3], lg: log(["#0 抽了 2 張牌|#0 drew 2"]) }, { h: [tao, dao, sha2, wu], q: play([T1]) }),
      easy ? null : s({ say: ["「殺」不是誰都打得到。隔壁的人距離是 1，隔一個人是 2。武器上的數字是可以打多遠。裝備「青龍偃月刀」就可以打到距離 3。", "You can only hit players within range. Your neighbour is at distance 1, the next one is 2. A weapon shows how far you can reach. Equip the Green Dragon Blade: range 3."],
        flow: [['.sg-h [data-c="' + dao + '"]', '.sg-h .on[data-c="' + dao + '"]', "點「青龍偃月刀」 Tap the blade"], ['[data-go]', null, "按「出牌」 Tap Play"]], need: function(v){ return v.o === 0; }, oops: ["先裝備武器", "Equip the weapon first"] }, { play: 1, hp: [4, 1, 4, 3], lg: log(["🍑 #0 用「桃」，回 1 血|#0 used Peach: +1 HP"]) }, { h: [dao, sha2, wu], q: play([W1]) }),
      s({ say: ["除了「殺、閃、桃」，還有很多特別的牌。點一下牌就有說明；灰色的牌現在不能用，點它會告訴你為什麼。最後，主公只剩 1 血，再打他一次！", "There are many special cards too. Tap a card to read it. Grey cards cannot be used now: tap one to see why. The Lord has 1 HP left. Attack again!"],
        flow: [['.sg-h [data-c="' + sha2 + '"]', '.sg-h .on[data-c="' + sha2 + '"]', "點「殺」 Tap Slash"], ['[data-seat="1"]', '.pick[data-seat="1"]', "點大明 Tap 大明"], ['[data-go]', null, "按「出牌」 Tap Play"]], need: function(v){ return v.t && v.t[0] === 1; }, oops: ["點「殺」，再點大明", "Tap Slash, then 大明"] }, { play: 1, hp: [4, 1, 4, 3], eq: [easy ? {} : { w: dao }, {}, {}, {}] }, { h: [sha2, wu], q: play([{ l: "殺|Slash", as: "sha", cs: [sha2], n: [1, 1], tg: easy ? [1, 3] : [1, 2, 3], tn: [1, 1] }]) }),
      s({ say: ["主公倒下了，反賊贏！你已經會玩了。玩的時候不知道怎麼辦，就按「幫我想」，它會幫你選好牌，要不要用還是你決定。", "The Lord is down. The Rebels win! Now you can play. If you are stuck, tap Hint. It picks a move for you, and you decide whether to use it."], hi: '.sg-tb [data-seat="1"], [data-hint]' }, { hp: [4, 0, 4, 3], al: [1, 0, 1, 1], rl: ["", "Z", "", ""], tb: [sha2], lg: log(["#0 對 #1 用「殺」|#0 used Slash on #1", "☠️ #1（主公）倒下了|#1 (Lord) is out"]) }, { h: [wu] })
    ].filter(Boolean);
  };

  // ---------- 卡卡頌 ----------
  S.cc = function(){
    var n = 0, b = { nm: ["你", "小安", "大明"], n: 3, bt: {}, aw: {}, w: [], cur: 0, tl: 4, dn: 70, men: [7, 7, 7], pt: [0, 0, 0], farm: 0, lg: [], bd: [[0, 0, 3, 0, -1, -1]] };
    function s(o, t){ o.t = Object.assign({}, b, t); o.t.k = "x" + (++n); o.t.w = o.need ? [0] : []; o.me = { p: 0 }; return o; }
    var B1 = b.bd.concat([[0, -1, 4, 2, -1, -1]]), B2 = B1.concat([[1, 0, 20, 1, 0, 0]]);
    return [
      s({ say: ["大家一起拼一張地圖。有圍牆和房子的是城市，淺色的線是路，綠色是草地。輪到你，就會拿到一塊新的。", "Together you build one map. Walls with houses are city, pale lines are road, green is field. On your turn you get one new tile."], hi: ".cc-tl" }, { cur: 1 }),
      s({ say: ["把這一塊接上去：城市要接城市、路要接路、草地要接草地。黃色的格子都可以放。放在上面，把城市圍起來！", "Join your tile: city to city, road to road, field to field. Yellow squares are allowed. Put it on top to close the city!"],
        flow: [['.sq-c[data-s="0,-1"]', '.cc-tl.new', "點上面的黃色格子 Tap the top yellow square"], ['.cc-o [data-m="0"]', '.cc-o .on[data-m="0"]', "派一個人去城市 Send a follower to the city"], ['[data-b="ok"]', null, "按「放好了」 Tap Done"]], need: function(v){ return v.x === 0 && v.y === -1 && v.m === 0; }, oops: ["放在上面的格子，再派人去城市", "Put it on top and send a follower to the city"] }),
      s({ say: ["城市圍起來了，你得 4 分！你的人也回來了。城市一塊 2 分，有盾牌再多 2 分。", "The city is closed: 4 points for you! Your follower comes back. Each tile is 2 points, and a shield adds 2."], hi: ".mb .se.mine" }, { cur: 1, bd: B1, pt: [4, 0, 0], lg: [{ n: 1, k: "put", a: 0, f: "c" }, { n: 2, k: "score", w: [0], p: 4, f: "c", z: 2 }] }),
      s({ say: ["又輪到你，這次是一條路。派一個人去占路。", "Your turn again. This time it is a road. Send a follower to it."],
        flow: [['.sq-c[data-s="1,0"]', '.cc-tl.new', "點右邊的黃色格子 Tap the square on the right"], ['.cc-o [data-m="0"]', '.cc-o .on[data-m="0"]', "派一個人去路 Send a follower to the road"], ['[data-b="ok"]', null, "按「放好了」 Tap Done"]], need: function(v){ return v.x === 1 && v.y === 0 && v.m === 0; }, oops: ["放在右邊，再派人去路", "Put it on the right and send a follower to the road"] }, { tl: 20, bd: B1, pt: [4, 0, 0], dn: 67 }),
      s({ say: ["路還沒有到底，所以你的人要留在那裡等。每個人只有 7 個人，不要一次全部派出去！路完成時，一塊 1 分。", "The road is not finished, so your follower waits there. You only have 7 followers. Do not send them all at once! A road scores 1 per tile."], hi: ".cc-tl .at, .mb .se.mine" }, { cur: 1, bd: B2, pt: [4, 0, 0], men: [6, 7, 7], lg: [{ n: 3, k: "put", a: 0, f: "r" }] }),
      s({ say: ["已經有人的路或城市，別人就不能再派人進去。但是如果兩邊後來接在一起，人比較多的人得分，一樣多就都得分。", "If someone is already on a road or city, you cannot join it. But if two parts are linked later, the player with more followers scores. If tied, both do."], hi: ".cc-tl .at" }, { cur: 1, bd: B2, pt: [4, 0, 0], men: [6, 7, 7], lg: [{ n: 3, k: "put", a: 0, f: "r" }] }),
      s({ say: ["修道院旁邊八格都放滿，就有 9 分。板塊全部放完，遊戲就結束。不知道放哪裡，就按「幫我想」。", "An abbey scores 9 when all 8 squares around it are filled. The game ends when the tiles run out. If you are stuck, tap Hint."], hi: ".cc-now" }, { tl: 1, cur: 0, w: [0], bd: B2, pt: [4, 0, 0], men: [6, 7, 7] })
    ];
  };

  // ---------- 矮人礦坑 ----------
  S.mine = function(easy, C){
    var n = 0, G = [{ o: 0 }, { o: 0 }, { o: 0 }], b = { nm: ["你", "小安", "大明", "小美"], n: 4, bt: {}, aw: {}, w: [], rd: 1, rds: 3, ph: "play", cur: 0, bd: [[0, 0, 0, 0]], gl: G, br: A(4, function(){ return [0, 0, 0]; }), hn: [6, 6, 6, 6], au: null, dn: 43, ro: null, got: [], won: -1, np: 0, lg: [], sh: [0, 0, 0, 0], fn: C && C.fn === "std" ? "std" : "more" }, more = b.fn === "more";
    function s(o, t, me){ o.t = Object.assign({}, b, t); o.t.k = "x" + (++n); o.t.w = o.need || (t && t.ph === "show") ? [0] : []; o.me = Object.assign({ p: 0, r: 0, kn: {}, au: 0, got: 0, h: [0, 4, 30, 21, 41, 3] }, me); return o; }
    var d1 = [[0, 0, 0, 0], [1, 0, 0, 0]], d2 = d1.concat([[2, 0, 4, 0], [3, 0, 7, 0]]), d3 = d1.concat([[2, 0, 4, 0], [3, 0, 1, 0], [4, 0, 4, 0], [5, 0, 0, 0], [6, 0, 4, 0]]), R = [[1, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], d4 = d3.concat([[7, 0, 4, 0]]), GO = [{ t: 5, r: 0, o: 1 }, { t: 0, r: 0, o: 1 }, { t: 6, r: 0, o: 1 }];
    return [
      s({ say: ["每個人有一個祕密身分。你是「好矮人」，要跟大家一起挖到黃金。可是有人是「壞矮人」，會偷偷搞破壞！", "Everyone has a secret role. You are a Miner: dig to the gold together. But someone is a Saboteur!"], hi: ".mi-ro" }, { cur: 1 }),
      s({ say: ["左邊的梯子是起點，右邊三張「？」只有一張是黃金。路要從梯子一直接到黃金。", "Start at the ladder. Only one of the three “?” cards is gold. Build a tunnel from the ladder to the gold."], hi: ".mi-c.hid" }, { cur: 1 }),
      s({ say: ["輪到你，每次做一件事。先放一張路吧！", "On your turn you do one thing. Place a path card first!"], flow: [['.mh[data-c="0"]', '.mh.on[data-c="0"]', "點第一張路 Tap the first path"], ['[data-s="1,0"]', '.mi-c.new', "放在梯子的右邊 Put it to the right of the ladder"], ['[data-b="go"]', null, "按「放好了」 Tap Done"]], need: function(v){ return v.k === "path" && v.x === 1; }, oops: ["把第一張放在梯子的右邊", "Put the first card to the right of the ladder"] }),
      s({ say: ["糟糕！有人弄壞了你的十字鎬。工具壞了就不能放路，要先用「修理」。", "Oh no! Someone broke your pickaxe. With a broken tool you cannot build. Use a Repair card."], flow: [['.mh[data-c="2"]', '.mh.on[data-c="2"]', "點「修理」 Tap Repair"], ['.pks [data-t="0"]', '.pks .on[data-t="0"]', "選自己 Choose yourself"], ['[data-b="go"]', null, "按「修好」 Tap Repair"]], need: function(v){ return v.k === "fix" && v.t === 0; }, oops: ["用綠色的「修理」，選自己", "Use the green Repair card on yourself"] }, { bd: d1, br: R, lg: [{ n: 1, k: "break", a: 2, t: 0, w: 0 }] }, { h: [1, 4, 30, 21, 41, 3] }),
      s({ say: ["是大明弄壞的，他又放了一條死路，好可疑！弄壞他的燈，讓他不能放路。", "大明 did it, and then placed a dead end. Very suspicious! Break his lamp so he cannot build."], flow: [['.mh[data-c="2"]', '.mh.on[data-c="2"]', "點「燈・弄壞」 Tap Break"], ['.pks [data-t="2"]', '.pks .on[data-t="2"]', "選大明 Choose 大明"], ['[data-b="go"]', null, "按「弄壞」 Tap Break"]], need: function(v){ return v.k === "break" && v.t === 2; }, oops: ["用紅色的「弄壞」，選大明", "Use the red Break card on 大明"] }, { bd: d2, np: 1, lg: [{ n: 2, k: "fix", a: 0, t: 0, w: 0 }, { n: 3, k: "path", a: 2, x: 3, y: 0, c: 7 }] }, { h: [1, 4, 21, 41, 3, 5] }),
      more && s({ say: ["你的燈也壞了，可是手上沒有「修理」。沒關係：丟兩張不要的牌，就可以修好一樣工具！", "Now your lamp is broken, and you have no Repair card. No problem: give up any two cards to repair one tool!"], flow: [['[data-b="two"]', '[data-b="no"]', "按「丟兩張牌修工具」 Tap Give up 2"], ['.mh[data-c="3"]', '.mh.on[data-c="3"]', "點一張不要的牌 Tap a card you don't need"], ['.mh[data-c="4"]', '.mh.on[data-c="4"]', "再點一張 Tap one more"], ['[data-b="go"]', null, "按「修好燈」 Tap Repair"]], need: function(v){ return v.k === "two" && v.w === 1; }, oops: ["丟兩張牌，修好你的燈", "Give up two cards to repair your lamp"] }, { bd: d2, br: [[0, 1, 0], [0, 0, 0], [0, 1, 0], [0, 0, 0]], lg: [{ n: 4, k: "break", a: 0, t: 2, w: 1 }, { n: 5, k: "break", a: 2, t: 0, w: 1 }] }, { h: [1, 4, 41, 3, 5, 42] }),
      more && s({ say: ["紫色的「再抽兩張」：抽兩張牌，然後還可以再出一張！", "The purple card: draw two cards, then you may play one more!"], flow: [['.mh[data-c="4"]', '.mh.on[data-c="4"]', "點「再抽」 Tap Draw 2"], ['[data-b="go"]', null, "按「抽兩張」 Tap Draw 2"]], need: function(v){ return v.k === "draw"; }, oops: ["用紫色的「再抽兩張」", "Use the purple card"] }, { bd: d2, br: [[0, 0, 0], [0, 0, 0], [0, 1, 0], [0, 0, 0]], lg: [{ n: 6, k: "two", a: 0, w: 1 }] }, { h: [1, 4, 41, 3, 42] }),
      s({ say: ["用「地圖」可以偷看一張終點，只有你知道。看看中間那張！", "A Map lets you look at one goal in secret. Check the middle one!"], flow: [['.mh[data-c="2"]', '.mh.on[data-c="2"]', "點「地圖」 Tap Map"], ['[data-g="1"]', '.sel[data-g="1"]', "點中間的「？」 Tap the middle card"], ['[data-b="go"]', null, "按「偷看」 Tap Look"]], need: function(v){ return v.k === "map" && v.t === 1; }, oops: ["選中間那張", "Choose the middle one"] }, { bd: d3, br: [[0, 0, 0], [0, 0, 0], [0, 1, 0], [0, 0, 0]] }, { h: more ? [1, 4, 41, 3, 44, 46] : [1, 4, 41, 3, 5] }),
      s({ say: ["中間就是黃金！只差一張路了，接過去！", "The middle one is the gold! You need just one more path. Go!"], flow: [['.mh[data-c="1"]', '.mh.on[data-c="1"]', "點橫的路 Tap the straight path"], ['[data-s="7,0"]', '.mi-c.new', "放在黃金旁邊 Put it next to the gold"], ['[data-b="go"]', null, "按「放好了」 Tap Done"]], need: function(v){ return v.k === "path" && v.x === 7; }, oops: ["放在中間終點的旁邊", "Put it next to the middle goal"] }, { bd: d3, br: [[0, 0, 0], [0, 0, 0], [0, 1, 0], [0, 0, 0]] }, { h: more ? [1, 4, 3, 44, 46] : [1, 4, 3, 5], kn: { 1: 0 } }),
      s({ say: ["挖到黃金，好矮人贏了！現在分金塊：每張金塊卡不一樣多。你挖到的，所以你先看、先選。選一張！", "Gold! The miners win. Now share it: each gold card is different. You reached the gold, so you look and pick first!"], flow: [['[data-gc="2"]', null, "點最多的那一張 Tap the biggest one"]], need: function(v){ return v.g === 2; }, oops: ["選 3 個的那一張", "Pick the one with 3"] }, { ph: "gold", bd: d4, gl: GO, ro: [0, 0, 1, 0], gc: [-1, -1, -1], won: 0, lg: [{ n: 9, k: "goal", a: 0, t: 1, g: 1 }, { n: 10, k: "end", b: 0 }] }, { gv: [1, 2, 3] }),
      s({ say: ["你有 3 個金塊！別人拿幾個要保密，最後才公開。如果所有的牌都用完還沒挖到，就是壞矮人贏。玩三輪，每輪重新發身分，金塊最多的人贏。", "You have 3 gold! What the others got stays secret until the end. If the cards run out first, the Saboteurs win. Play three rounds with new roles each time. Most gold wins."], hi: ".mb .se.mine" }, { ph: "show", bd: d4, gl: GO, ro: [0, 0, 1, 0], gc: [1, 3, 0], won: 0, lg: [{ n: 10, k: "end", b: 0 }, { n: 11, k: "take", a: 0 }] }, { gv: [0, 0, 3], au: 3, got: 3 }),
      s({ say: ["最後一件事：有的礦坑還有巨石和寶石，每輪都不一樣。巨石擋路，要繞過去，或用「落石」炸開。把路放在寶石上，馬上多 1 個金塊！大礦坑還有兩個礦車站，挖到一個，另一個也通了。", "One last thing: some mines have boulders and gems. Go around a boulder, or blast it with a Rockfall card. Put a path on a gem and get 1 gold at once! In the big mine, reach one cart station and the other opens too."], hi: ".mi-c.bld,.mi-c.jew", cut: 1 }, { cur: 1, bd: d1, rk: [[2, 0], [4, 1], [5, -1], [6, 0]], gm: [[2, 1], [4, -1], [6, 2]] })
    ].filter(Boolean);
  };

  // ---------- 大富翁 ----------
  S.rich = function(){
    var n = 0, b = { nm: ["你", "小安", "大明"], n: 3, bt: {}, aw: {}, w: [], ph: "roll", cur: 0, wh: 0, cash: [1500, 1500, 1500], pos: [0, 0, 0], al: [1, 1, 1], jl: [0, 0, 0], jf: [0, 0, 0], own: {}, h: {}, mg: {}, dc: null, dbl: 0, au: null, tr: null, tc: 0, ac: 1, dq: null, lg: [] };
    function s(o, t){ o.t = Object.assign({}, b, t); o.t.k = "x" + (++n); o.t.w = o.need ? [0] : []; o.me = { p: 0 }; return o; }
    var all = { 1: 0, 3: 0, 6: 1, 11: 2 };
    return [
      s({ say: ["每個人有 1500 元，在臺灣繞圈圈，買地、蓋房子、收過路費。最後最有錢的人贏。點格子可以看價錢。", "Everyone starts with 1500. Travel around Taiwan, buy land, build and collect rent. The richest player wins. Tap a square to see its price."], hi: ".ri-l .pn" }, { cur: 1, wh: 1 }),
      s({ say: ["輪到你，擲骰子！", "Your turn. Roll the dice!"], flow: [['[data-b="roll"]', null, "按「擲骰子」 Tap Roll"]], need: function(v){ return v.k === "roll"; }, oops: ["先擲骰子", "Roll the dice first"] }),
      s({ say: ["走到馬祖，還沒有人買。買下來，別人停在這裡就要付你錢！如果不買，就會拿去拍賣。", "You are on Matsu, and nobody owns it. Buy it, and others will pay you when they stop here! If you say no, it goes to auction."], flow: [['[data-b="buy"]', null, "按「買」 Tap Buy"]], need: function(v){ return v.k === "buy"; }, oops: ["這次先買下來", "Buy it this time"] }, { ph: "buy", pos: [3, 0, 0], dc: [1, 2], lg: [{ n: 1, k: "roll", a: 0, d: [1, 2] }, { n: 2, k: "mv", a: 0, f: 0, t: 3 }] }),
      s({ say: ["買到了！有顏色的框就是主人的顏色。好了就結束回合。", "It is yours! The coloured frame shows the owner. Now end your turn."], flow: [['[data-b="end"]', null, "按「結束回合」 Tap End turn"]], need: function(v){ return v.k === "end"; }, oops: ["按「結束回合」", "Tap End turn"] }, { ph: "end", cash: [1440, 1500, 1500], pos: [3, 0, 0], own: { 3: 0 }, dc: [1, 2], lg: [{ n: 3, k: "buy", a: 0, p: 3, m: 60 }] }),
      s({ say: ["小安停在你的地，付你過路費！你走到別人的地，也要付錢。", "小安 stopped on your land and paid you rent! You must pay too when you stop on theirs."], hi: ".ri-e" }, { cur: 1, wh: 1, cash: [1444, 1496, 1500], pos: [3, 3, 0], own: { 3: 0 }, dc: [2, 1], lg: [{ n: 3, k: "buy", a: 0, p: 3, m: 60 }, { n: 4, k: "paid", a: 1, t: 0, m: 4, w: "rent" }] }),
      s({ say: ["過了一會兒，你有蘭嶼和馬祖，同一個顏色都是你的，可以蓋房子了！房子越多，過路費越高。", "Later you own both Lanyu and Matsu, the full colour set. Now you can build! More houses mean higher rent."], flow: [['[data-b="own"]', '.ri-m', "按「蓋房子」 Tap Build"], ['[data-do="build"][data-p="3"]', null, "在馬祖蓋一間 Build on Matsu"]], need: function(v){ return v.k === "build"; }, oops: ["先蓋一間房子", "Build a house first"], cut: 1 }, { ph: "end", cash: [900, 1100, 1200], pos: [12, 14, 22], own: Object.assign({ 12: 0, 14: 1 }, all), dc: [4, 5] }),
      s({ say: ["差一塊就能湊成一組的時候，可以跟別人「交換」地或錢。別人也會來問你要不要換。", "If you need one more piece for a set, offer a trade. Others may ask you to trade too."], hi: ".ses" }, { ph: "end", wh: 0, cash: [850, 1100, 1200], pos: [12, 14, 22], own: Object.assign({ 12: 0, 14: 1 }, all), h: { 3: 1 }, dc: [4, 5] }),
      s({ say: ["錢不夠的時候，可以賣房子或「抵押」地。真的付不出來，就破產出局。時間到了，就比誰的財產多。不知道怎麼辦，就按「幫我想」。", "Short of money? Sell houses or mortgage land. If you still cannot pay, you are bankrupt. When time runs out, the richest player wins. If you are stuck, tap Hint."], hi: ".ses, .mb .se.mine" }, { cur: 1, wh: 1, cash: [850, 1100, 1200], pos: [12, 14, 22], own: Object.assign({ 12: 0, 14: 1 }, all), h: { 3: 1 }, dc: [4, 5] })
    ];
  };

  // ---------- 說書人 ----------
  S.tale = function(){
    var L = MG.TG.tale.LIST, n = 0, u = {}; function c(w){ for(var i = 0; i < L.length; i++) if(!u[i] && L[i].w.indexOf(w) >= 0){ u[i] = 1; return i; } return 0; }
    var fr = c("朋友"), h = [c("愛"), c("火"), c("動物"), fr, c("累"), c("國王")], a = c("朋友"), d1 = c("音樂"), d2 = c("旅行"), h2 = h.filter(function(q){ return q !== fr; }).concat([c("夜晚")]);
    var b = { nm: ["你", "小安", "大明", "小美"], n: 4, bt: {}, aw: {}, w: [], rd: 1, ph: "clue", st: 1, clue: "", sc: [0, 0, 0, 0], tb: [], need: 1, goal: 30, dc: 60, dn: [], got: null, vt: [], all: 0, ow: null };
    function s(o, t, me){ o.t = Object.assign({}, b, t); o.t.k = "x" + (++n); o.t.w = o.need || (t && t.ph === "show") ? [0] : []; o.me = Object.assign({ p: 0, h: h, pk: [], v: -1 }, me); return o; }
    return [
      s({ say: ["每個人有 6 張圖，別人看不到。每一輪有一個人當「說書人」，這次是小安。", "Everyone has 6 secret pictures. Each round one player is the storyteller. This time it is 小安."], hi: ".ses .se.on" }),
      s({ say: ["小安選了一張圖，說：「朋友」。你也要選一張像「朋友」的圖，讓別人以為是小安的！", "小安 chose a picture and said “Friends”. Pick one of yours that fits too, so others think it is 小安’s!"], flow: [['.ta-h [data-h="3"]', '.ta-h .on[data-h="3"]', "選這張 Tap this one"], ['[data-b="go"]', null, "按紅色的按鈕 Tap the red button"]], need: function(v){ return v.p && v.p[0] === 3; }, oops: ["選像「朋友」的那一張", "Pick the one that looks like friends"] }, { ph: "pick", clue: "朋友 Friends", dn: [2, 3] }),
      s({ say: ["四張圖混在一起了。猜猜看，哪一張是小安的？不能選自己的。", "The four pictures are mixed. Which one is 小安’s? You cannot pick your own."], flow: [['.ta-t [data-v="2"]', '.ta-t .on[data-v="2"]', "選第 3 張 Tap number 3"], ['[data-b="vote"]', null, "按「就是這張」 Tap This one"]], need: function(v){ return v.v === 2; }, oops: ["第 3 張比較像「朋友」", "Number 3 looks more like friends"] }, { ph: "vote", clue: "朋友 Friends", tb: [d1, fr, a, d2], dn: [2] }, { h: h2, pk: [fr] }),
      s({ say: ["猜對了！你和小安都得 3 分。大明以為你的圖是小安的，所以你再多 1 分。", "Right! You and 小安 score 3 each. 大明 thought your picture was the answer, so you get 1 more."], hi: ".ta-k.ans, .mb .se.mine" }, { ph: "show", clue: "朋友 Friends", tb: [d1, fr, a, d2], ow: [2, 0, 1, 3], vt: [2, -1, 1, 2], got: [4, 3, 0, 3], sc: [4, 3, 0, 3] }, { h: h2, pk: [fr], v: 2 }),
      s({ say: ["如果每個人都猜對，或沒有人猜對，說書人就是 0 分，其他人 2 分。所以說的話不能太簡單，也不能太難。", "If everyone or no one finds it, the storyteller gets 0 and the others 2. So the clue should be not too easy and not too hard."], hi: ".ses" }, { ph: "show", clue: "朋友 Friends", tb: [d1, fr, a, d2], ow: [2, 0, 1, 3], vt: [2, -1, 1, 2], got: [4, 3, 0, 3], sc: [4, 3, 0, 3] }, { h: h2, pk: [fr], v: 2 }),
      s({ say: ["換你當說書人！選一張圖，打一句話，或是按「我用嘴巴說」講給大家聽。想不到就按「幫我想」。先到 30 分就結束。", "Now you are the storyteller! Pick a picture and type a clue, or tap Say it aloud. No ideas? Tap Hint. The game ends at 30 points."], hi: ".ta-f, .ta-h" }, { st: 0, sc: [4, 3, 0, 3] }, { h: h2 })
    ];
  };

  // ---------- 播放 ----------
  T.S = S; T.A = A;   // 其他遊戲的教學寫在 tut2.js
  T.has = function(id){ return !!S[id]; };
  function key(id){ return "mm_tut_" + id; }
  T.seen = function(id){ try{ return !!localStorage.getItem(key(id)); }catch(e){ return true; } };
  function mark(id){ try{ localStorage.setItem(key(id), "1"); }catch(e){} }
  T.close = function(){ if(cur) cur(); };
  T.open = function(id, cfg, done){
    T.close(); var M = MG.TG[id], easy = id === "sgs" && cfg && cfg.ver === "easy", C0 = cfg || {}, P0, L, i = -1, off0 = MG.Stage.on(id), off = function(){ document.documentElement.classList.remove("tut-on"); off0(); }, d = document.createElement("div"), x, ui, el, lock = false; mark(id); if(T.know) T.know(id); document.documentElement.classList.add("tut-on");
    var pc = { words: T.WORDS || [], lang: "en", phon: T.phon || "zy" }; pc[id] = id === "sgs" ? { ver: "std" } : { ver: C0.ver, hand: C0.hand, mode: C0.mode, fn: C0.fn }; P0 = M.prep(pc) || {}; L = S[id](easy, M.conf(pc[id]), P0);
    d.className = "tut"; d.innerHTML = '<div class="tut-b"><div class="tut-n"><span></span><button type="button" class="mg-btn sm" data-x="skip">跳過教學 Skip</button></div><p class="z"></p><p class="e"></p><div class="tut-f"><b class="go"></b><button type="button" class="mg-btn primary" data-x="next">下一步 Next</button></div></div><div class="tut-s"><div class="tg-stu ' + id + '"><div class="tg-c"></div></div></div>'; document.body.appendChild(d); el = d.querySelector(".tg-c");
    function end(){ if(cur !== end) return; cur = null; off(); feel(); d.remove(); if(done) done(); } cur = end;
    x = { P: P0, C: M.conf(pc[id]), el: el, tut: 1, solo: 1, my: function(){ return !!L[i].need && !x.sent; }, now: Date.now, hint: function(){}, newHint: function(){}, send: function(v){ x.act(v); }, redo: function(){ ui.render(false); paint(); }, fonts: function(){ if(cur === end) paint(); }, act: function(v){ var s = L[i]; if(!s.need) return false; if(s.need(v)){ x.sent = true; MG.beep("ok"); lock = true; setTimeout(function(){ lock = false; if(cur === end) go(i + 1); }, 250); } else { MG.beep("bad"); MG.toast(s.oops.join(" "), 3500); setTimeout(function(){ if(cur === end){ x.t = Object.assign({}, x.t, { k: x.t.k + "r" }); draw(true); } }, 0); } return true; } };
    ui = id === "sgs" ? MG.SgsStd.ui(x) : M.ui(x); var feel = MG.Feel ? MG.Feel.on(id, x) : function(){};
    function go(n){ if(n >= L.length) return end(); i = n; x.t = L[i].t; x.me = L[i].me; x.sent = false; if(x.again) x.again(); draw(true); if(L[i].cut) MG.Stage.clean(); }
    function draw(nk){ ui.render(nk); paint(); }
    function paint(){
      var s = L[i], q = null, h = s.hi; if(s.flow && !x.sent){ s.flow.some(function(f){ if(f[1] && el.querySelector(f[1])) return false; q = f; return true; }); h = q && (q[3] || q[0]); }
      MG.$$(".tut-hi", el).forEach(function(z){ z.classList.remove("tut-hi"); }); var l = h ? MG.$$(h, el) : []; l.forEach(function(z){ z.classList.add("tut-hi"); z.classList.toggle("tut-p", window.getComputedStyle(z).position === "static" || z.classList.contains("tut-p")); var R = window.getComputedStyle(z).borderTopLeftRadius; z.classList.toggle("tut-r", parseFloat(R) < 6 || (/%/.test(R) && z.offsetWidth > 200 && z.offsetWidth > z.offsetHeight * 1.5) || z.classList.contains("tut-r")); });
      d.querySelector(".tut-n span").textContent = (i + 1) + "／" + L.length; d.querySelector(".z").innerHTML = s.say[0]; MG.glue(d, ".z"); MG.brk(d.querySelector(".z")); d.querySelector(".e").innerHTML = s.say[1]; d.querySelector(".go").textContent = q ? "→ " + q[2] : ""; var b = d.querySelector('[data-x="next"]'); b.style.display = s.need ? "none" : ""; b.textContent = i === L.length - 1 ? "開始玩 Let's play" : "下一步 Next";
      if(l[0]){ inMap(l); inList(l[0]); } if(l[0]){ var sc = d.querySelector(".tut-s"), r = l[0].getBoundingClientRect(), z = sc.getBoundingClientRect(); if(r.bottom > z.bottom + 1 || r.top < z.top - 1) sc.scrollTop += r.top - z.top - Math.max(10, (z.height - r.height) / 2); }
    }
    function inList(e){   // 在可以捲的小清單裡面：捲到看得到的地方
      var m, r, q; for(m = e.parentNode; m && m !== el; m = m.parentNode){ if(m.scrollHeight <= m.clientHeight + 2 || !/auto|scroll/.test(window.getComputedStyle(m).overflowY)) continue; r = e.getBoundingClientRect(); q = m.getBoundingClientRect(); if(r.top < q.top || r.bottom > q.bottom) m.scrollTop += ((r.top + r.bottom) / 2 - (q.top + q.bottom) / 2) / (q.height / (m.offsetHeight || 1) || 1); }
    }
    function inMap(l){   // 在地圖裡面的：把地圖移過去，看得到才知道要點哪裡
      var m = l[0].closest && l[0].closest(".pn-s"), q, L0 = 1e9, T0 = 1e9, R0 = -1e9, B0 = -1e9, k; if(!m) return; l.forEach(function(e){ if(!m.contains(e)) return; var r = e.getBoundingClientRect(); L0 = Math.min(L0, r.left); T0 = Math.min(T0, r.top); R0 = Math.max(R0, r.right); B0 = Math.max(B0, r.bottom); });
      q = m.getBoundingClientRect(); k = q.width / (m.offsetWidth || 1) || 1; if(L0 < q.left + 6 || R0 > q.right - 6) m.scrollLeft += ((L0 + R0) / 2 - (q.left + q.right) / 2) / k; if(T0 < q.top + 6 || B0 > q.bottom - 6) m.scrollTop += ((T0 + B0) / 2 - (q.top + q.bottom) / 2) / k;
    }
    d.onclick = function(e){ var b = e.target.closest("[data-x]"); e.stopPropagation(); if(lock) return; if(b){ if(b.dataset.x === "skip") end(); else { MG.beep("pop"); go(i + 1); } return; } if(L[i].need && el.contains(e.target)){ if(e.target.closest("[data-inf],[data-hint],[data-rule],[data-f=help],[data-a=help],[data-z=help],[data-r=help],[data-m=help],[data-l=help],[data-l=hint],[data-b=help],[data-b=hint],[data-b=pass]")) return; ui.click(e); if(cur === end && !x.sent) paint(); } };
    go(0); return end;
  };
  // 第一次一個人玩：先問要不要看教學
  T.ask = function(id, cfg, go){
    if(!S[id] || T.seen(id)) return go(); if(MG.Guide) MG.Guide.told[id] = 1; var ch = 0, d = MG.dialog('<h3>第一次玩' + MG.esc(MG.TG[id].info.t) + '嗎？ <small>First time?</small></h3>' + (MG.Guide ? '<div class="how">' + MG.Guide.html(id, cfg) + '</div>' : '') + '<p>可以先跟著做一次，大約兩分鐘。 <small>Follow along once: about two minutes.</small></p><div class="mg-row end"><button type="button" class="mg-btn" data-close>直接玩 Just play</button><button type="button" class="mg-btn primary" data-tt>先學怎麼玩 Learn first</button></div>', { onClose: function(){ mark(id); if(ch) T.open(id, cfg, go); else go(); } });
    d.querySelector("[data-tt]").onclick = function(){ ch = 1; d.close(); };
  };
  T.btn = function(id, cls){ return S[id] ? '<button type="button" class="mg-btn ' + (cls || "") + '" data-tut="' + id + '">學怎麼玩 How to play</button>' : ''; };
  document.addEventListener("click", function(e){ var b = e.target.closest && e.target.closest("[data-tut]"); if(b){ var g = b.closest("dialog"); if(g) g.close(); T.open(b.dataset.tut, T.cfg ? T.cfg(b.dataset.tut) : null); } });
})();
