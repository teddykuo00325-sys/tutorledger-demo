// 儀表板畫法要和 TutorLedger/tools/usage_dashboard_html.py 一致。
//   python3 usage_dashboard_html.py snapshot.json py.html && node test/stats.test.js snapshot.json py.html
const fs = require('fs'), assert = require('assert');
const { render } = require('../stats/render.js');
const [, , snap, py] = process.argv;
const html = fs.readFileSync(py, 'utf8');
const out = render(JSON.parse(fs.readFileSync(snap, 'utf8')));
const sub = html.match(/<p class="sub">(.*?)<\/p>/)[1];
const body = html.slice(html.indexOf('</p>', html.indexOf('class="sub"')) + 4, html.indexOf('<p class="foot">')).trim();
assert.strictEqual(out.sub, sub);
// 座標的四捨五入(x.x5)兩種語言差 0.1,只容許這個;其他文字與數字要完全一樣
const DEC = /\d+\.\d/g, a = out.body.trim();
assert.strictEqual(a.replace(DEC, '#'), body.replace(DEC, '#'));
const na = a.match(DEC), nb = body.match(DEC);
na.forEach((x, i) => assert.ok(Math.abs(x - nb[i]) < 0.11, `${x} vs ${nb[i]}`));
console.log('ok', body.length);
