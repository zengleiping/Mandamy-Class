/* 曼米中文 · 每個遊戲「怎麼玩」的兩三句話：第一次玩的人一進來就知道目標是什麼、要按哪裡
   出現的地方：學生等待老師開始的畫面、第一次一個人玩之前、牌桌上面的「目標」小條（按「知道了」就不再出現，記在這台裝置）
   g 目標、t 輪到你的時候做什麼；每一句是 [中文, English] */
(function(){
  var MG = window.MG, D = {
    love: { g: ["讓別人出局，或是最後手上的數字最大，就拿到一顆愛心。", "Knock the others out, or hold the highest card at the end, to win a heart."], t: ["你會有兩張牌，選一張打出去，另一張留著。牌上有寫它的效果。", "You hold two cards. Play one and keep the other. Each card says what it does."] },
    sgs: { g: ["每個人有祕密身分。照你的身分去打倒別人，或是保護主公。", "Everyone has a secret role. Do what your role says: attack, or protect the lord."], t: ["出「殺」打人，用「閃」躲開，用「桃」補血。能用的牌會亮起來。", "Play Slash to attack, Dodge to avoid it, Peach to heal. Usable cards light up."] },
    cc: { g: ["拼地圖、派人占地方，分數最高的人贏。", "Build the map, place your people, and score the most points."], t: ["① 點黃色格子放板塊　② 要不要派一個人　③ 按「放好了」。", "1. Tap a yellow square. 2. Place a person if you like. 3. Tap Done."] },
    mine: { g: ["好矮人：把路接到黃金，再分金塊。壞矮人：不要讓他們接到！最後金塊最多的人贏。", "Miners: build a path to the gold and share it. Saboteurs: stop them! Most gold wins."], t: ["選一張路牌，放在亮起來的格子；或是用工具牌弄壞別人、修好自己。巨石要繞過去，挖到寶石多 1 個金塊，挖到礦車站，另一個站也會通。", "Put a path card on a lit square, or use a tool card to break or repair tools. Go around boulders; a gem gives 1 gold. Cart stations are linked."] },
    rich: { g: ["買地、收過路費，最後錢最多的人贏。", "Buy land and collect rent. The richest player wins."], t: ["按「擲骰子」，走到沒有人的地，可以買下來。", "Roll the dice. If you land on a free place, you can buy it."] },
    tale: { g: ["說書人說一句話，大家猜是哪一張圖。", "The storyteller gives a clue. Everyone guesses which picture it is."], t: ["你是說書人：選一張圖，說一句話。不是的話：選一張最像那句話的圖，再投票。", "Storyteller: pick a picture and give a clue. Others: pick the picture that fits best, then vote."] },
    fuji: { g: ["最先把手上的牌出完的人贏。", "Be the first to get rid of all your cards."], t: ["選一張牌出。大牌會沖掉比它小的牌；一樣的數字會加起來。", "Play one card. It flushes all lower cards. Equal numbers add up."] },
    cuke: { g: ["一共七輪，最後一輪不要贏！贏的人要拿黃瓜，超過五根就出局。", "Seven rounds. Do NOT win the last one! The winner takes cucumbers; more than five and you are out."], t: ["出一樣大或更大的牌，不然就出最小的那一張。", "Play the same number or higher, or else your lowest card."] },
    roach: { g: ["同一種牌收到 4 張的人就輸了，其他人都贏。", "Whoever collects 4 of the same kind loses. Everyone else wins."], t: ["蓋一張牌給別人，說它是什麼，可以騙人。收到牌的人猜「真的」還是「騙人」。", "Give someone a face-down card and say what it is. You may lie. They guess True or Lie."] },
    zam: { g: ["每一輪出最大的牌，就收走桌上的牌。收最多的人贏。", "Play the highest card to take all the cards. Most cards wins."], t: ["你看不到自己的牌，別人看得到。選一張蓋著的牌出就好。", "You cannot see your own cards, but others can. Just choose one and play it."] },
    boom: { g: ["不要抽到爆炸貓！留到最後的人贏。", "Do not draw an Exploding Kitten! The last player left wins."], t: ["想出牌就先選牌，不想出也可以。最後要抽一張牌，就換下一個人。", "Play cards if you like. Then draw one card to end your turn."] },
    gem: { g: ["買卡片，先到 15 分。", "Buy cards and reach 15 points first."], t: ["只做一件事：拿三個不同顏色的寶石，或點一張卡把它買下來。卡片下面的圓圈是價錢。", "Do one thing: take 3 different gems, or tap a card to buy it. The circles are its price."] },
    joker: { g: ["每一關都有目標分數，到了就過關。", "Each round has a target score. Reach it to move on."], t: ["先買小丑（會幫你加分），再選牌、按「出牌」。", "First buy jokers (they add points). Then choose cards and play them."] },
    "joker.vocab": { g: ["每一關都有目標分數，到了就過關。", "Each round has a target score. Reach it to move on."], t: ["先買小丑（會幫你加分），再選「同一個生詞」的牌一起出：詞語、讀音、翻譯、圖片。", "First buy jokers (they add points). Then play tiles of the same word together: word, sound, meaning, picture."] },
    "joker.poker": { g: ["每一關都有目標分數，到了就過關。", "Each round has a target score. Reach it to move on."], t: ["先買小丑（會幫你加分），再選 1～5 張牌湊牌型：一對、順子、同花…", "First buy jokers (they add points). Then play 1–5 cards as a poker hand: pair, straight, flush…"] },
    avalon: { g: ["好人要讓三個任務成功；壞人要讓三個任務失敗，而且不要被發現。", "Good: make 3 quests succeed. Evil: make 3 quests fail without being caught."], t: ["每個人有祕密身分。大家討論誰去出任務，一起投票；去的人再偷偷選成功或失敗。", "Everyone has a secret role. Talk about who should go, then vote. Those who go secretly choose success or fail."] },
    "rummi.vocab": { g: ["最先把手上的牌出完的人贏。", "Be the first to play all your tiles."], t: ["同一個生詞的牌，2～4 張一組，放到桌上。沒有就按「抽一張」。", "Put 2–4 tiles of the same word on the table as a set. If you cannot, tap Draw."] },
    "rummi.num": { g: ["最先把手上的牌出完的人贏。", "Be the first to play all your tiles."], t: ["3 張以上一組：數字一樣、顏色不一樣，或同一個顏色連號。沒有就按「抽一張」。", "Sets of 3 or more: same number in different colours, or a run in one colour. If you cannot, tap Draw."] },
    "mj.vocab": { g: ["把手上的牌湊成幾組，再加一對，就「胡」了。", "Turn your hand into sets plus one pair to win."], t: ["同一個生詞的 3 種牌是一組。每次抽一張，再丟一張沒有用的。", "Three different tiles for one word make a set. Draw one, then discard one you do not need."] },
    "mj.num": { g: ["把手上的牌湊成幾組，再加一對，就「胡」了。", "Turn your hand into sets plus one pair to win."], t: ["3 張一樣，或同花色連號 3 張，是一組。每次抽一張，再丟一張沒有用的。", "Three of a kind, or three in a row in one suit, make a set. Draw one, then discard one you do not need."] },
    "dobble.tower": { g: ["比快！中間的牌和你的牌，一定有一個一樣的。", "Be quick! The middle card and your card always share one match."], t: ["找到就點它，把中間的牌拿走。拿最多張的人贏。", "Tap the match to take the middle card. Most cards wins."] },
    "dobble.well": { g: ["比快！中間的牌和你的牌，一定有一個一樣的。", "Be quick! The middle card and your card always share one match."], t: ["找到就點它，把自己的牌丟掉。先丟完的人贏。", "Tap the match to throw your card away. First to run out wins."] },
    "dobble.potato": { g: ["比快！你的牌和別人的牌，一定有一個一樣的。", "Be quick! Your card and anyone else's card always share one match."], t: ["在別人的牌上點它，把你的牌全部給他。拿最少張的人贏。", "Tap it on the other player's card to give them all your cards. Fewest cards wins."] },
    "dobble.gift": { g: ["比快！中間的牌和別人的牌，一定有一個一樣的。", "Be quick! The middle card and anyone else's card always share one match."], t: ["在別人的牌上點它，把中間的牌塞給他。拿最少張的人贏。", "Tap it on the other player's card to give them the middle card. Fewest cards wins."] },
    "dobble.triplet": { g: ["比快！九張牌裡面，有三張有同一個圖案。", "Be quick! Three of the nine cards share the same picture."], t: ["在三張牌上都點那個圖案，就把牌拿走。拿最多張的人贏。", "Tap it on all three cards to take them. Most cards wins."] },
    match: { g: ["把意思一樣的兩個配在一起，越快越好。", "Match the pairs as fast as you can."], t: ["先點左邊一個，再點右邊一個。", "Tap one on the left, then its partner on the right."] },
    "blast.pick": { g: ["在石頭掉到最下面以前，打掉正確的那一個。", "Blast the right answer before it reaches the bottom."], t: ["看上面的題目，點寫著答案的石頭。點錯、漏掉都會少一顆心。", "Read the question at the top and tap the answer. A wrong tap or a miss costs a heart."] },
    "blast.type": { g: ["在詞語掉到最下面以前，打出它的拼音。", "Type the pinyin before the word reaches the bottom."], t: ["聲調用數字，例如 ni3hao3，再按 Enter。", "Use numbers for tones, like ni3hao3, then press Enter."] },
    whack: { g: ["打正確的貓咪！", "Whack the right cat!"], t: ["看上面的題目，貓咪跑出來的時候，點拿著答案的那一隻。點錯、漏掉都會少一顆心。", "Read the question at the top. When the cats pop up, tap the one with the answer. A wrong tap or a miss costs a heart."] },
    quiz: { g: ["一題一題回答，答得越快分數越高。", "Answer each question. The faster you answer, the more points you get."], t: ["看題目（或聽聲音），從選項裡面選一個。", "Read (or listen), then choose one answer."] },
    order: { g: ["照你聽到的順序，把詞排好。", "Put the words in the order you hear them."], t: ["按「聽」，記住順序，再照順序點下面的詞，最後按「確定」。", "Tap Listen and remember the order. Tap the words in that order, then tap Submit."] },
    cards: { g: ["輪流選一張卡，翻開來回答，幫你的組拿分數。", "Take turns choosing a card and answering to win points for your team."], t: ["輪到你們這組，就說出想要的卡，再回答問題。", "When it is your team's turn, say which card you want, then answer."] },
    find: { g: ["幫忙找東西！有一個人看不到東西在哪裡。", "Find the hidden thing! One person cannot see where it is."], t: ["看得到的人用中文說「往上、往左…」，操控的人照著走。", "Those who can see it give directions in Chinese. The player moves that way."] }
  };
  function of(id, c){ c = c || {}; var k = id; if(id === "dobble") k += "." + (c.mode || "tower"); else if(id === "rummi" || id === "mj") k += "." + (c.ver === "num" ? "num" : "vocab"); else if(id === "joker") k += "." + (c.ver === "poker" ? "poker" : "vocab"); else if(id === "blast") k += "." + (c.input === "type" ? "type" : "pick"); return D[k] || D[id] || null; }
  function line(h, x){ return '<div class="gd-l"><b class="gd-k">' + h + '</b><p>' + x[0] + '<small>' + x[1] + '</small></p></div>'; }
  function html(id, c){ var d = of(id, c); return d ? line("目標 Goal", d.g) + line(MG.isTable(id) && !(MG.TG[id] || {}).race ? "輪到你 Your turn" : "怎麼做 How", d.t) : ""; }
  function key(id){ return "mm_goal_" + id; }
  function seen(id){ try{ return !!localStorage.getItem(key(id)); }catch(e){ return true; } } function mark(id){ try{ localStorage.setItem(key(id), "1"); }catch(e){} }
  function dlg(id, c, go){ MG.dialog('<h3>' + MG.esc(MG.gameTitle(id)) + '</h3><div class="how">' + html(id, c) + '</div><div class="mg-row end"><button type="button" class="mg-btn primary" data-close>' + (go ? '開始 Start' : '知道了 Got it') + '</button></div>', { onClose: function(){ mark(id); if(go) go(); } }); }
  MG.Guide = { of: of, html: html, seen: seen, mark: mark, show: dlg,
    // 生詞遊戲第一次一個人玩：先看兩句話再開始（牌桌遊戲有自己的教學）
    first: function(id, c, go){ if(!of(id, c) || seen(id) || MG.isTable(id)) return go(); MG.Guide.told[id] = 1; dlg(id, c, go); },
    // 遊戲畫面上面的「目標」小條
    told: {},   // 倒數或開場視窗剛看過，牌桌上就不再顯示一次（中途加入、重新整理的人才會看到）
    strip: function(id, c){ return !of(id, c) || seen(id) || MG.Guide.told[id] ? "" : '<div class="tg-goal">' + html(id, c) + '<button type="button" class="mg-btn sm" data-goal="' + id + '">知道了 Got it</button></div>'; }
  };
  if(MG.Tut) MG.Tut.know = mark;
  document.addEventListener("click", function(e){ var b = e.target.closest && e.target.closest("[data-goal]"); if(!b) return; e.stopPropagation(); mark(b.dataset.goal); var p = b.closest(".tg-goal"); if(p) p.parentNode.removeChild(p); }, true);
})();
