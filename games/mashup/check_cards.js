// 檢查卡片：數量、長度、重複。用法：node check_cards.js
global.window = {}; require('./assets/cards.js');
const D = window.MASHUP; let bad = 0;
for (const k of ['who','where','what']) {
  const a = D[k]; const seen = new Set();
  console.log(k, a.length);
  a.forEach((t,i) => {
    if (t.length > 12) { console.log(' 太長', k, i+1, t, t.length); bad++; }
    if (seen.has(t)) { console.log(' 重複', k, t); bad++; } seen.add(t);
    if (/[|<>"]/.test(t) && !/[「」]/.test(t)) {}
    if (k === 'where' && !t.startsWith('在')) { console.log(' where 要以「在」開頭', t); bad++; }
  });
}
console.log(bad ? 'ERRORS ' + bad : 'OK');
process.exit(bad ? 1 : 0);
