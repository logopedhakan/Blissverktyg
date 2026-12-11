/* Kontoret — Kalkylator's rules, without the page (2026-12-11), so node can test them.
   Ported from the earlier Kalkylator. The expression is kept as text with its own
   signs: digits, '.', + - × ÷ ^ ( ) √. It is shown with a decimal comma in Swedish.
   press(state, key, on) is the whole keypad: it gives back a new state, or the same
   state when the key does nothing there. A state:
     { expr: '12+3', prev: '', done: false, error: false }
   After '=' the new state has done: true and hist: { expr, result } once. */
'use strict';
const KtKalk = (() => {
  const BIN = ['+', '-', '×', '÷', '^'];
  // which setting each sign belongs to; a sign whose setting is off cannot be typed
  const FEATURE = { '+': 'add', '-': 'sub', '×': 'mul', '÷': 'div', '(': 'paren', ')': 'paren', '√': 'sqrt', '^': 'pow' };
  const OPS = [
    { key: 'add', sym: '+', sv: 'Plus', en: 'Plus' },
    { key: 'sub', sym: '−', sv: 'Minus', en: 'Minus' },
    { key: 'mul', sym: '×', sv: 'Gånger', en: 'Times' },
    { key: 'div', sym: '÷', sv: 'Delat med', en: 'Divided by' },
    { key: 'paren', sym: '( )', sv: 'Parenteser', en: 'Brackets' },
    { key: 'sqrt', sym: '√', sv: 'Roten ur', en: 'Square root' },
    { key: 'pow', sym: 'xʸ', sv: 'Upphöjt till', en: 'To the power of' },
  ];
  const EMPTY = { expr: '', prev: '', done: false, error: false };

  /* ---- reading and working out an expression ---- */
  function tokenize(str) {
    const out = [], map = { '+': 'add', '-': 'sub', '×': 'mul', '÷': 'div', '^': 'pow', '(': 'lparen', ')': 'rparen', '√': 'sqrt' };
    let i = 0;
    while (i < str.length) {
      const c = str[i];
      if (c === ' ') { i++; continue; }
      if (/[0-9.]/.test(c)) {
        let j = i;
        while (j < str.length && /[0-9.]/.test(str[j])) j++;
        const s = str.slice(i, j);
        if ((s.match(/\./g) || []).length > 1 || s === '.') throw new Error('Fel');
        out.push({ type: 'num', value: parseFloat(s) });
        i = j; continue;
      }
      if (map[c]) { out.push({ type: map[c] }); i++; continue; }
      throw new Error('Fel');
    }
    return out;
  }
  /* the usual order: brackets, roots and powers, then × ÷, then + −.
     A power leans right (2^3^2 = 2^9) and a power comes before a minus sign (-2^2 = -4). A number before a bracket or a root
     multiplies: 2(3) = 6, 2√9 = 6. */
  function evaluate(str) {
    const t = tokenize(str);
    let pos = 0;
    const peek = () => t[pos];
    const starts = (x) => x && (x.type === 'num' || x.type === 'lparen' || x.type === 'sqrt');
    function primary() {
      const x = peek();
      if (!x) throw new Error('Fel');
      if (x.type === 'lparen') {
        pos++;
        const v = expr();
        if (!peek() || peek().type !== 'rparen') throw new Error('Fel');
        pos++; return v;
      }
      if (x.type === 'num') { pos++; return x.value; }
      throw new Error('Fel');
    }
    // a sign before a number binds looser than a power: -2^2 = -(2^2) = -4
    function unary() {
      const x = peek();
      if (x && x.type === 'sub') { pos++; return -unary(); }
      if (x && x.type === 'add') { pos++; return unary(); }
      return power();
    }
    function power() {
      const b = root();
      if (peek() && peek().type === 'pow') { pos++; return Math.pow(b, unary()); }
      return b;
    }
    function root() {
      if (peek() && peek().type === 'sqrt') { pos++; const v = unary(); if (v < 0) throw new Error('Fel'); return Math.sqrt(v); }
      return primary();
    }
    function term() {
      let v = unary();
      for (;;) {
        const x = peek();
        if (x && x.type === 'mul') { pos++; v *= unary(); }
        else if (x && x.type === 'div') { pos++; const d = unary(); if (d === 0) throw new Error('Fel'); v /= d; }
        else if (starts(x)) v *= power();
        else return v;
      }
    }
    function expr() {
      let v = term();
      for (;;) {
        const x = peek();
        if (x && x.type === 'add') { pos++; v += term(); }
        else if (x && x.type === 'sub') { pos++; v -= term(); }
        else return v;
      }
    }
    const r = expr();
    if (pos !== t.length || !isFinite(r)) throw new Error('Fel');
    return r;
  }
  /** a result as text: 12 digits at most, very large or small ones as 1.5e+20 */
  function format(n) {
    const r = parseFloat(n.toPrecision(12));
    let s = (Object.is(r, -0) ? 0 : r).toString();
    if (s.length > 16) s = r.toExponential(6);
    return s;
  }

  /* ---- showing and reading aloud ---- */
  /** as it is shown: a real minus sign and, in Swedish, a decimal comma */
  function show(expr, sv = true) {
    if (expr === '') return '0';
    return expr.replace(/-/g, '−').replace(/\./g, sv ? ',' : '.');
  }
  /** as it is read aloud: "12 plus 3 gånger 4", "roten ur 9" */
  function spoken(expr, sv = true) {
    if (expr === '' || expr === undefined) return sv ? 'noll' : 'zero';
    const W = sv
      ? { '+': ' plus ', '-': ' minus ', '×': ' gånger ', '÷': ' delat med ', '^': ' upphöjt till ', '√': ' roten ur ', '(': ' parentes ', ')': ' slut parentes ', '.': ' komma ', e: ' gånger tio upphöjt till ' }
      : { '+': ' plus ', '-': ' minus ', '×': ' times ', '÷': ' divided by ', '^': ' to the power of ', '√': ' square root of ', '(': ' open bracket ', ')': ' close bracket ', '.': ' point ', e: ' times ten to the power of ' };
    return expr.replace(/e\+?/g, 'e').replace(/[+\-×÷^√().e]/g, (c) => W[c]).replace(/\s+/g, ' ').trim();
  }
  /** the question and its answer, read aloud */
  function spokenAnswer(expr, result, sv = true) {
    return `${spoken(expr, sv)} ${sv ? 'är lika med' : 'equals'} ${spoken(result, sv)}`;
  }

  /* ---- pasted text: only what the keypad could have typed ---- */
  function cleanPaste(text, sv = true, on = () => true) {
    let s = String(text || '').replace(/\s/g, '').replace(/\*/g, '×').replace(/\//g, '÷').replace(/[−–]/g, '-').replace(/:/g, '÷');
    // in Swedish the comma is the decimal sign; in English it separates thousands
    s = sv ? s.replace(/,/g, '.') : s.replace(/,/g, '');
    return s.split('').filter(c => /[0-9.+\-×÷^()√]/.test(c) && (!FEATURE[c] || on(FEATURE[c]))).join('').slice(0, 200);
  }

  /* ---- the keypad ---- */
  const fresh = (s) => (s.error || s.done ? { ...EMPTY } : { ...s, done: false });
  function press(s, key, on = () => true) {
    if (FEATURE[key] && !on(FEATURE[key])) return s;
    const last = s.expr.slice(-1);
    if (/^[0-9]$/.test(key)) {
      const n = fresh(s);
      n.expr = n.expr === '0' ? key : n.expr + key;
      return n;
    }
    if (key === '.') {
      const n = fresh(s);
      const seg = n.expr.split(/[+\-×÷^()√]/).pop();
      if (seg.includes('.')) return s;
      const l = n.expr.slice(-1);
      n.expr += n.expr === '' || BIN.includes(l) || l === '(' || l === '√' ? '0.' : '.';
      return n;
    }
    if (BIN.includes(key)) {
      if (s.error) return key === '-' ? { ...EMPTY, expr: '-' } : s;
      const n = { ...s, done: false, prev: s.done ? '' : s.prev };   // after '=': go on from the answer
      if (n.expr === '') return key === '-' ? { ...n, expr: '-' } : s;
      if (last === '√') return s;                                     // the root still waits for its number
      if (last === '(') return key === '-' ? { ...n, expr: n.expr + '-' } : s;
      if (BIN.includes(last)) {
        if (key === '-' && last !== '-') return { ...n, expr: n.expr + '-' };   // 5×-2
        const prevSign = n.expr.slice(-2, -1);
        if (last === '-' && BIN.includes(prevSign)) return s;           // 5×- waits for a number
        return { ...n, expr: n.expr.slice(0, -1) + key };               // a new sign replaces the last one
      }
      return { ...n, expr: n.expr + key };
    }
    if (key === '(' || key === '√') { const n = fresh(s); n.expr += key; return n; }
    if (key === ')') {
      if (s.error || s.done) return s;
      const open = (s.expr.match(/\(/g) || []).length, shut = (s.expr.match(/\)/g) || []).length;
      if (open <= shut || last === '(' || last === '√' || BIN.includes(last) || s.expr === '') return s;
      return { ...s, expr: s.expr + ')' };
    }
    if (key === '=') {
      // nothing to work out: empty, an answer already, or a lone number
      if (s.expr === '' || s.error || s.done || /^-?[0-9.]+$/.test(s.expr)) return s;
      try {
        const result = format(evaluate(s.expr));
        return { expr: result, prev: s.expr, done: true, error: false, hist: { expr: s.expr, result } };
      } catch (_) { return { expr: s.expr, prev: s.expr, done: true, error: true }; }
    }
    if (key === 'del') {
      if (s.error) return { ...EMPTY };
      if (s.expr === '') return s;
      return { ...s, expr: s.expr.slice(0, -1), done: false };
    }
    if (key === 'clear') return s.expr === '' && s.prev === '' && !s.error ? s : { ...EMPTY };
    return s;
  }
  /* a pasted or chosen number goes in: after an answer it starts anew */
  function insert(s, text) {
    if (!text) return s;
    const n = fresh(s);
    n.expr = (n.expr === '0' ? '' : n.expr) + text;
    return n;
  }
  return { OPS, FEATURE, EMPTY, tokenize, evaluate, format, show, spoken, spokenAnswer, cleanPaste, press, insert };
})();
if (typeof module === 'object' && module.exports) module.exports = KtKalk;
