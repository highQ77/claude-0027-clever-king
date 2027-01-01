// 中英語系：以中文原文為鍵。T('第 {0} 手', 5) 會帶入參數；沒有對應時回傳原文
const EN = {
  機靈王: 'Clever King', 小黑: 'Onyx', 小白: 'Pearl', 你: 'You', '{0}（你）': '{0} (you)', 選單: 'Menu',
  // 選單
  '先連成五子，就能摘下他的王冠。': 'Make five in a row and take his crown.', 選擇對手: 'Choose your opponent', 低: 'Easy', 中: 'Mid', 高: 'Hard', '{0}階': '{0}', 打瞌睡的王: 'Sleepy King', 認真的王: 'Focused King', 全力的王: 'Fierce King', 適合輕鬆下幾局: 'For a relaxed game', 會往前多看幾步: 'Thinks a few moves ahead', 擅長連續衝四: 'Loves chains of fours',
  '{0} 勝 {1} 負': '{0} won, {1} lost', 尚未交手: 'Not played yet', 執子: 'Your stones', 執黑先手: 'Black, first', 執白後手: 'White, second', 開始對局: 'Start game', 雙人對戰: 'Two players', '繼續上局 · {0}階第 {1} 手': 'Continue · {0}, move {1}', 教學: 'Learn', 評析: 'Review', 關於: 'About', 更多: 'More',
  音效開啟: 'Sound on', 音效關閉: 'Sound off', 音樂開啟: 'Music on', 音樂關閉: 'Music off',
  // 關於
  關於機靈王: 'About Clever King', '一款 3D 五子棋。機靈王戴著王冠等你挑戰，先連成五子，王冠就歸你。': 'A 3D game of five in a row. The Clever King is waiting with his crown. Line up five stones first and it is yours.', 怎麼玩: 'How to play', '黑棋先下，雙方輪流把棋子放在線的交叉點。': 'Black goes first. Take turns placing stones where the lines cross.', '橫、直、斜任一方向先連成五顆就贏，超過五顆也算。沒有禁手。': 'Five or more in a row wins, across, down or diagonally. No moves are forbidden.', 三種玩法: 'Three ways to play', '單人挑戰低、中、高三階的機靈王。': 'Challenge the King at easy, mid or hard.', '雙人各用一台裝置，輸入同一組房號連線對弈。': 'Play a friend online: one room code, two devices.', '下完可以看評析，找出關鍵的一手。': 'Review a finished game to find the move that decided it.', 操作: 'Controls', '滑鼠點一下落子。觸控點一下預覽，再點一次落子。': 'Click to place a stone. On a touch screen, tap to preview and tap again to place.', '鍵盤用方向鍵移動，Enter 落子。': 'On a keyboard, move with the arrow keys and press Enter.', 開發者: 'Developers', '音樂：Cutie-Patootie，Music by Eric Matyas，www.soundimage.org。字型：WD XL Lubrifont。使用 three.js 與 PeerJS 製作。': 'Cutie-Patootie: Music by Eric Matyas, www.soundimage.org. Typeface: WD XL Lubrifont. Built with three.js and PeerJS.', 看新手教學: 'Open lessons', 關閉: 'Close',
  // 對局
  '第 {0} 手': 'Move {0}', 輪到你: 'Your turn', 等待中: 'Waiting', 思考中: 'Thinking', 連線中斷: 'Disconnected', '輪到你了 · 機靈王': 'Your turn · Clever King', 悔棋: 'Undo', 提示: 'Hint', 說話: 'Chat', 認輸: 'Resign', 確定: 'Sure?', '點一下預覽，再點一次落子': 'Tap to preview, tap again to place', 點擊交叉點落子: 'Click a crossing to place a stone', 軍師推算中: 'Working out a hint', '建議下在 {0}': 'Try {0}',
  '你是小白，等小黑先下': 'You are Pearl. Onyx goes first.', '你是小黑，先手。{0}': 'You are Onyx and go first. {0}',
  平手: 'Draw', '{0}獲勝': '{0} wins', 王冠歸你: 'The crown is yours', 你比對手: 'You vs them', 難度: 'Level', 手數: 'Moves', 用時: 'Time', 看評析: 'See review', 再來一局: 'Play again', 回選單: 'Menu', 重新開房: 'New room', 等對手同意: 'Waiting', 換邊再戰: 'Swap sides', 說一句話: 'Say something',
  '五子棋棋盤。方向鍵移動游標，Enter 落子。': 'Five in a row board. Arrow keys move the cursor, Enter places a stone.',
  // 棋型
  活三: 'Open three', 衝四: 'Four!', 活四: 'Open four', 雙三: 'Double three', 四三: 'Four-three', 雙四: 'Double four', 擋四: 'Blocked!', 擋三: 'Blocked', 破局: 'Shattered',
  // 機靈王的台詞
  '呼啊……你先，我瞇一下。': 'Yawn… you start, I will rest my eyes.', '輕輕下就好，我剛睡醒。': 'Go easy, I just woke up.', '來吧，我會認真看。': 'Come on, I am watching closely.', '別急，每一手我都記著。': 'Take your time. I remember every move.', '今天不留情面。': 'No mercy today.', '我已經算到很後面了。': 'I am already far ahead of you.',
  '嗯……': 'Hmm…', '讓我想想。': 'Let me think.', '這裡，還是那裡？': 'Here, or there?', '等等，你什麼時候連起來的？': 'Wait, when did you line those up?', '這手有點痛！': 'Ouch, that one hurts!', '糟，得擋。': 'Uh-oh, I have to block.', '這條線，看到了嗎？': 'Did you spot this line?', '你該擋了。': 'You had better block.', '嘿嘿，連起來了。': 'Heh, they connect.',
  '結局我已經看到了。': 'I can already see the ending.', '再走幾步你就懂了。': 'A few more moves and you will see.', '想連？沒門。': 'Connect? Not a chance.', '這裡先封住。': 'I will seal this off.', '好吧，就這一次。': 'Fine, just this once.', '反悔？我當沒看見。': 'Taking it back? I saw nothing.', '王冠還是我的！': 'The crown stays mine!', '承讓，承讓。': 'Good game, good game.', '我的王冠！': 'My crown!', '還給我啦！': 'Give it back!', '下滿了？真難得。': 'A full board? How rare.',
  // 教學
  上一課: 'Back', 下一課: 'Next', 跳過: 'Skip', 挑戰低階: 'Play easy', 在棋盤上點一下作答: 'Click the board to answer',
  連成五子就贏: 'Five in a row wins', '黑白輪流下在線的交叉點，橫、直、斜都算。你是黑棋，已經有四顆連在一起，補上第五顆。': 'Players take turns where the lines cross. Rows, columns and diagonals all count. You are black with four in a row, so add the fifth.', '五子連線，這樣就贏了！': 'Five in a row. That wins the game!', '要和那四顆排成一直線，下在發亮的位置。': 'It has to line up with the four. Play on the glowing spot.',
  '看到四顆，馬上擋': 'Block every four', '白棋連了四顆，左邊已經被你擋住。再不擋右邊，他下一手就贏了。': 'White has four in a row. You already block the left side. Leave the right open and white wins next move.', '擋得好。對手有四顆時，先擋再說。': 'Well blocked. When they have four, always block first.', '白棋下一手就會連成五子，要擋在缺口上。': 'White makes five next move. Block the gap.',
  三顆就要小心: 'Watch the threes', '白棋有三顆相連，兩頭都是空的，這叫「活三」。放著不管會變成四顆，兩頭都能贏，你只擋得住一頭。': 'White has three with both ends empty, an “open three”. Ignore it and it becomes a four that wins at either end, and you can only block one.', '沒錯，趁三顆的時候先堵住一頭。': 'Right. Close one end while it is still a three.', '貼著那三顆，擋住其中一頭。': 'Play right next to the three, at either end.',
  換你進攻: 'Your turn to attack', '這次活三是你的。再下一顆變成四顆，而且兩頭都空著，對手就擋不完了。': 'Now the open three is yours. Make it four with both ends empty and they cannot stop it.', '這叫「活四」。對手擋一頭，你就從另一頭贏。': 'That is an “open four”. They block one end, you win at the other.', '把三顆接成連續的四顆，兩頭都要留空。': 'Extend the three to four in a row, with both ends empty.',
  一手做兩件事: 'Two threats at once', '高手的贏法：下一顆子，同時形成兩條活三，對手一次只能擋一條。找出橫線和直線交會的那一點。': 'How strong players win: one stone makes two open threes, and only one can be blocked. Find where the row and the column meet.', '這就是「雙三」。學會這招，就能去挑戰機靈王了。': 'That is a “double three”. Now you are ready for the King.', '看橫的兩顆和直的兩顆，延長後會在哪裡相遇？': 'Extend the two across and the two down. Where do they meet?',
  // 雙人
  '小黑先手，小白後手。兩台裝置輸入同一組房號，就能對弈。': 'Onyx goes first, Pearl second. Enter the same room code on two devices to play.', 開房間時擔任: 'Play as', 我當小黑: 'I am Onyx', 我當小白: 'I am Pearl', 開房間: 'Create room', 已經有房號: 'Have a room code?', '5 碼房號': '5-letter code', 加入: 'Join', 房號: 'Room code', 複製房號: 'Copy code', 複製邀請連結: 'Copy invite link', 已複製: 'Copied', 請手動複製: 'Copy it by hand', 取消: 'Cancel',
  '把房號傳給朋友，對方加入後會自動開局。': 'Send this code to a friend. The game starts when they join.', 正在開房間: 'Creating room', 正在加入房間: 'Joining room', 等待對手加入: 'Waiting for your opponent', '已連上，準備開局': 'Connected, getting ready', 正在回到剛才的對局: 'Returning to your game', '連線中斷，正在重新連線': 'Connection lost, reconnecting', '離開會結束這場對戰。': 'Leaving ends this match.', 離開: 'Leave', 留下: 'Stay', 知道了: 'OK',
  對手離開了: 'Opponent left', 對手沒有回來: 'Opponent did not return', '{0}，房間已關閉。': '{0}. The room is closed.', '{0}。': '{0}.', '{0}想悔棋，可以嗎？': '{0} wants to undo. Allow it?', 可以: 'Allow', 不行: 'No', 對手沒有同意悔棋: 'They declined the undo', 等對手同意悔棋: 'Waiting for them to agree', '{0}想換邊再戰一局。': '{0} wants to swap sides and play again.', 來吧: 'Let’s go', 先等等: 'Not yet',
  '好棋！': 'Nice move!', 讓我想想: 'Let me think', 哼哼: 'Heh heh', 哎呀: 'Oh no', 小心囉: 'Watch out', 快一點嘛: 'Hurry up!',
  '找不到這個房間，請確認房號，也請對方留在房間裡。': 'Room not found. Check the code, and ask your friend to keep the room open.', '這個瀏覽器不支援點對點連線。': 'This browser does not support peer-to-peer connections.', '連不上配對伺服器，請檢查網路後再試一次。': 'Could not reach the matching server. Check your connection and try again.', '這個房間已經有兩位棋手了。': 'This room already has two players.', '連線逾時。可能是其中一方的網路擋住了直接連線，換個網路再試。': 'Timed out. One of your networks may block direct connections. Try another network.',
  // 評析
  正在覆盤: 'Reviewing', '重新推演第 {0} 手的局面': 'Replaying the position at move {0}', 準確度: 'Accuracy', 你的勝率: 'Your winning chance', 未下完: 'Unfinished', 你贏了: 'You won', 你認輸了: 'You resigned', '關鍵在第 {0} 手': 'Turning point: move {0}', 你沒有明顯失誤: 'No clear mistakes', 開局: 'Start', '按播放，或用方向鍵逐手回顧。': 'Press Play, or step through with the arrow keys.', 推演較好的下法: 'Show a better line', 播放: 'Play', 暫停: 'Pause', 下一個失誤: 'Next mistake', 逐手紀錄: 'Move list', 回到開局: 'Back to start', 上一手: 'Previous move', 下一手: 'Next move', 跳到終局: 'Go to end', '你的勝率隨手數變化，數值見下方逐手紀錄': 'Your winning chance move by move. Values are in the move list below.',
  致勝手: 'Winning', 最佳: 'Best', 好手: 'Good', 緩手: 'Slow', 疑問手: 'Doubtful', 敗著: 'Losing',
  // 載入
  載入中: 'Loading', 擺好棋盤: 'Setting the board', 掛上月洞門: 'Hanging the moon gate', 雕琢木棋盤: 'Carving the wood', 請機靈王就座: 'Seating the King', 磨亮腦袋: 'Sharpening his mind', 五子連線: 'Five in a row', 點一下跳過: 'Tap to skip', '無法啟動 3D 畫面，請確認瀏覽器已開啟 WebGL。': 'Could not start 3D. Check that WebGL is enabled in your browser.',
};
const WORD = { 機靈王: 'CLEVER KING', 開局: 'BEGIN', 續局: 'RESUME', 評析: 'REVIEW', 教學: 'LEARN', 對戰: 'VERSUS' }, CJK = /[\u4e00-\u9fff]/;
let lang = 'zh'; try { lang = localStorage.getItem('jlw.lang') || (/^zh/i.test(navigator.language) ? 'zh' : 'en'); } catch {}
export const isEn = () => lang === 'en';
export function T(s, ...a) { if (lang === 'en') s = EN[s] ?? s; return a.length ? s.replace(/\{(\d)\}/g, (_, i) => a[i]) : s; }
/** 標誌與過場大字 */
export const big = (w) => (lang === 'en' && WORD[w]) || w;
export const bigLetters = () => [...new Set((lang === 'en' ? Object.values(WORD).join('') + '機靈王' : Object.keys(WORD).join('') + WORD.機靈王).replace(/ /g, ''))].join(''); // 也先備好另一種語言的標誌，切換時不卡
// 靜態文字：啟動時記下原文，切換時整批替換
const fixed = []; { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT); for (let n = w.currentNode; n; n = w.nextNode()) { if (n.nodeType === 3) { if (CJK.test(n.data) && !n.parentElement.closest('script,style,h1')) { const s = n.data.trim(); fixed.push((v) => (n.data = v(s))); } } else for (const k of ['aria-label', 'placeholder', 'title']) { const s = n.getAttribute(k); if (s && CJK.test(s)) fixed.push((v) => n.setAttribute(k, v(s))); } } }
export function setLang(l) { if (l) { lang = l; try { localStorage.setItem('jlw.lang', l); } catch {} } document.documentElement.lang = lang === 'en' ? 'en' : 'zh-Hant'; document.title = T('機靈王'); fixed.forEach((f) => f(T)); }
setLang();
