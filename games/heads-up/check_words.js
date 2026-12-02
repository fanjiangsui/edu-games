// 檢查題庫：每類題數、全題庫重複、題目長度。用法：node check_words.js
global.window = {}; require('./assets/words.js');
const C = window.HEADSUP.categories; let bad = 0; const seen = new Map();
for (const c of C) {
  for (const k of ['id', 'name', 'icon', 'hint']) if (!c[k]) { console.log(' 缺欄位', c.id, k); bad++; }
  const total = c.easy.length + c.hard.length;
  console.log(`${c.name}: 簡單 ${c.easy.length}、挑戰 ${c.hard.length}，共 ${total}`);
  if (total < 60 || total > 80) { console.log(' 題數應在 60–80', c.name); bad++; }
  if (c.easy.length < 30) { console.log(' 簡單題太少（小朋友模式不夠玩）', c.name); bad++; }
  for (const lv of ['easy', 'hard']) for (const w of c[lv]) {
    if (!w || typeof w !== 'string' || w.trim() !== w) { console.log(' 空白或格式錯', c.name, JSON.stringify(w)); bad++; }
    if ([...w].length > 8) { console.log(' 太長（>8 字）', c.name, w); bad++; }
    if (seen.has(w)) { console.log(' 重複', w, seen.get(w), c.name); bad++; } else seen.set(w, c.name);
  }
}
console.log(bad ? 'ERRORS ' + bad : `OK，共 ${seen.size} 題`);
process.exit(bad ? 1 : 0);
