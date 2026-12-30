// The calculator's math and behaviour. To change only the look, edit style.css instead.
const DEFAULTS = { first: '10,000', rate: '4', yearly: '0', until: '1', age: '0', startYear: '2027', years: '100', dividend: '0', changes: [], source: 'mine', picked: [], repeat: false, frequency: 'yearly', monthly: '500', monthlyUntil: '100' };

function project(p) {
  let total = 0, cum = 0, sum = 0, logs = 0;
  return Array.from({ length: p.years }, (_, i) => {
    const yr = i + 1;
    const monthly = p.monthly !== null;
    const each = monthly && yr <= p.lastMonthlyYear ? p.monthly : 0;
    const deposit = monthly ? (yr === 1 ? p.first : 0) + each * 12 : yr === 1 ? p.first : yr <= p.lastDepositYear ? p.yearly : 0;
    const change = p.overrides.find((o) => o.year === yr);
    const n = p.history.length;
    const past = n && (p.repeat || yr <= n) ? p.history[(yr - 1) % n] : null;
    const rate = change ? change.rate : past ? SP500[past] / 100 : p.rate;
    const spYear = !change && past ? past : '';
    const beginning = total + deposit;
    if (monthly) {
      // Own rate: a twelfth each month. S&P year: the monthly step that adds up to that year's real return.
      const step = spYear ? Math.pow(1 + rate, 1 / 12) - 1 : rate / 12;
      if (yr === 1) total += p.first;
      for (let m = 0; m < 12; m++) total = (total + each) * (1 + step);
    } else {
      total = beginning * (1 + rate);
    }
    const interest = total - beginning;
    cum += deposit;
    sum += rate;
    logs += Math.log(1 + rate);
    return { spYear, yr, age: p.age + yr, year: p.startYear ? p.startYear + i : 0, deposit, cum, beginning, rate, interest, total,
      dividend: total * p.dividend, average: sum / yr, geometric: Math.exp(logs / yr) - 1 };
  });
}

const $ = (id) => document.getElementById(id);
const money = (v) => (v < 0 ? '-$' : '$') + Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: 0 });
const pct = (v) => Number((v * 100).toFixed(2)) + '%';
const num = (s) => { const v = Number(String(s).replace(/[$,%\s]/g, '')); return Number.isFinite(v) ? v : 0; };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

let form = { ...DEFAULTS };
try { form = { ...DEFAULTS, ...JSON.parse(localStorage.getItem('compound') || '{}') }; } catch (e) {}
let showAll = false;

function save() { try { localStorage.setItem('compound', JSON.stringify(form)); } catch (e) {} }

function drawChanges() {
  $('changes').replaceChildren(...form.changes.map((c, i) => {
    const row = document.createElement('div');
    row.className = 'change';
    for (const [key, text] of [['year', 'Yr #'], ['rate', 'Rate %']]) {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.value = c[key];
      input.oninput = () => { c[key] = input.value; save(); draw(); };
      label.append(text, input);
      row.append(label);
    }
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = 'Remove';
    remove.onclick = () => { form.changes.splice(i, 1); save(); drawChanges(); draw(); };
    row.append(remove);
    return row;
  }));
}

function draw() {
  const years = clamp(Math.round(num(form.years)), 1, 100);
  const rows = project({
    age: Math.round(num(form.age)), startYear: Math.round(num(form.startYear)),
    first: num(form.first), yearly: num(form.yearly), lastDepositYear: Math.round(num(form.until)),
    rate: clamp(num(form.rate), -99, 100) / 100, dividend: num(form.dividend) / 100, years,
    monthly: form.frequency === 'monthly' ? num(form.monthly) : null, lastMonthlyYear: Math.round(num(form.monthlyUntil)),
    history: form.source === 'sp' ? [...form.picked].sort((a, b) => a - b) : [], repeat: form.repeat,
    overrides: form.changes.filter((c) => c.year && c.rate).map((c) => ({ year: num(c.year), rate: clamp(num(c.rate), -99, 100) / 100 })),
  });
  const last = rows[rows.length - 1];
  $('after').textContent = `After ${years} years`;
  $('total').textContent = money(last.total);
  $('facts').innerHTML = [['Total deposits', money(last.cum)], ['Interest earned', money(last.total - last.cum)],
    ['Average return', pct(last.average)], ['Geometric return', pct(last.geometric)]]
    .map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');

  const max = Math.max(...rows.map((r) => r.total), 1);
  $('line').setAttribute('points', rows.map((r, i) => `${(i / Math.max(rows.length - 1, 1)) * 600},${196 - (r.total / max) * 190}`).join(' '));

  const columns = [['Year', (r) => r.year || ''], ['Age', (r) => r.age], ['Yr #', (r) => r.yr], ['Deposits', (r) => money(r.deposit)],
    ['Cum. dep.', (r) => money(r.cum)], ['Beginning total', (r) => money(r.beginning)], ['ROR', (r) => pct(r.rate) + (r.spYear ? `<small>${r.spYear}</small>` : '')],
    ['Interest', (r) => money(r.interest)], ['Grand total', (r) => money(r.total)], ['Dividend', (r) => money(r.dividend)]]
    .filter(([h]) => h !== 'Dividend' || num(form.dividend) !== 0);
  // These columns are left out on a phone so the grand total stays on screen.
  const wide = (h) => (['Year', 'Yr #', 'Cum. dep.', 'Beginning total', 'Dividend'].includes(h) ? ' class="wide"' : '');
  $('head').innerHTML = `<tr>${columns.map(([h]) => `<th${wide(h)}>${h}</th>`).join('')}</tr>`;
  $('rows').innerHTML = (showAll ? rows : rows.slice(0, 10)).map((r) => `<tr>${columns.map(([h, f]) => `<td${wide(h)}>${f(r)}</td>`).join('')}</tr>`).join('');
  $('dividend-note').hidden = num(form.dividend) === 0;
  $('more').hidden = rows.length <= 10;
  $('more').textContent = showAll ? 'Show first 10 years' : `Show all ${rows.length} years`;
}

for (const input of $('inputs').elements) {
  input.value = form[input.name];
  input.oninput = () => { form[input.name] = input.value; save(); draw(); };
}
$('add').onclick = () => { form.changes = [...form.changes, { year: '', rate: '' }]; save(); drawChanges(); };
$('more').onclick = () => { showAll = !showAll; draw(); };
// Yearly or monthly deposits
function drawFrequency() {
  const monthly = form.frequency === 'monthly';
  $('monthlyMode').setAttribute('aria-pressed', monthly);
  $('yearlyMode').setAttribute('aria-pressed', !monthly);
  $('monthly-note').hidden = !monthly;
  for (const el of document.querySelectorAll('.monthly-only')) el.hidden = !monthly;
  for (const el of document.querySelectorAll('.yearly-only')) el.hidden = monthly;
}
for (const [id, frequency] of [['yearlyMode', 'yearly'], ['monthlyMode', 'monthly']]) {
  $(id).onclick = () => { form.frequency = frequency; save(); drawFrequency(); draw(); };
}

// S&P 500 history controls
const HISTORY = Object.keys(SP500).map(Number);
function drawHistory() {
  const on = form.source === 'sp';
  $('history').hidden = !on;
  $('sp').setAttribute('aria-pressed', on);
  $('mine').setAttribute('aria-pressed', !on);
  $('repeat').checked = form.repeat;
  for (const b of $('years').children) b.setAttribute('aria-pressed', form.picked.includes(Number(b.dataset.year)));
  const count = form.picked.length;
  $('picked').textContent = count
    ? `${count} ${count === 1 ? 'year' : 'years'} chosen, from ${Math.min(...form.picked)} to ${Math.max(...form.picked)}.`
    : 'No years chosen yet, so my own rate is used.';
}
function change(patch) { form = { ...form, ...patch }; save(); drawHistory(); draw(); }
for (const y of HISTORY) {
  $('from').add(new Option(y, y));
  $('to').add(new Option(y, y));
  const b = document.createElement('button');
  b.type = 'button';
  b.dataset.year = y;
  b.innerHTML = `${y}<small>${SP500[y]}%</small>`;
  b.onclick = () => change({ picked: form.picked.includes(y) ? form.picked.filter((x) => x !== y) : [...form.picked, y] });
  $('years').append(b);
}
$('from').value = 2000;
$('to').value = 2025;
$('mine').onclick = () => change({ source: 'mine' });
$('sp').onclick = () => change({ source: 'sp' });
$('use').onclick = () => {
  const [a, b] = [Number($('from').value), Number($('to').value)].sort((x, y) => x - y);
  change({ picked: HISTORY.filter((y) => y >= a && y <= b) });
};
$('clear').onclick = () => change({ picked: [] });
$('repeat').onchange = () => change({ repeat: $('repeat').checked });

drawFrequency();
drawHistory();
drawChanges();
draw();
