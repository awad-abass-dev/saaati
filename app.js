(function () {
  'use strict';
  var DAYS = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];
  var KEY = 'saaati.v1';
  var rowsEl = document.getElementById('rows');
  var reqEl = document.getElementById('required');
  var rateEl = document.getElementById('rate');
  var statusEl = document.getElementById('status');

  var state = load();

  function blank() {
    var days = DAYS.map(function (_, i) { return { inT: '', outT: '', brk: '', off: i === 6 }; });
    return { required: 9, rate: '', days: days };
  }
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY));
      if (s && Array.isArray(s.days) && s.days.length === 7) return s;
    } catch (e) {}
    return blank();
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }

  function toMin(t) {
    if (!/^\d{2}:\d{2}$/.test(t)) return null;
    var p = t.split(':');
    return +p[0] * 60 + +p[1];
  }
  function fmt(mins) {
    var sign = mins < 0 ? '-' : '';
    var m = Math.round(Math.abs(mins));
    var h = Math.floor(m / 60), r = m % 60;
    if (h === 0 && r === 0) return '0 س';
    var out = [];
    if (h) out.push(h + ' س');
    if (r) out.push(r + ' د');
    return sign + out.join(' و ');
  }
  function clampNum(v, lo, hi, dflt) {
    var n = parseFloat(v);
    if (!isFinite(n)) return dflt;
    return Math.min(hi, Math.max(lo, n));
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }

  var refs = [];
  function build() {
    rowsEl.textContent = '';
    refs = [];
    DAYS.forEach(function (name, i) {
      var d = state.days[i];
      var row = el('div', 'grid row');
      row.appendChild(el('span', 'day', name));

      function timeField(label, key, id) {
        var wrap = el('div');
        var l = el('label', 'm', label);
        l.setAttribute('for', id);
        var inp = document.createElement('input');
        inp.type = 'time'; inp.id = id; inp.value = d[key] || '';
        inp.addEventListener('input', function () { d[key] = inp.value; update(); });
        wrap.appendChild(l); wrap.appendChild(inp);
        return { wrap: wrap, input: inp };
      }
      var a = timeField('الحضور', 'inT', 'in' + i);
      var b = timeField('الانصراف', 'outT', 'out' + i);

      var bw = el('div');
      var bl = el('label', 'm', 'استراحة (دقيقة)');
      bl.setAttribute('for', 'brk' + i);
      var br = document.createElement('input');
      br.type = 'number'; br.id = 'brk' + i; br.min = '0'; br.max = '600'; br.step = '5';
      br.inputMode = 'numeric'; br.placeholder = '0'; br.value = d.brk;
      br.addEventListener('input', function () { d.brk = br.value; update(); });
      bw.appendChild(bl); bw.appendChild(br);

      var offW = el('div', 'off');
      var off = document.createElement('input');
      off.type = 'checkbox'; off.id = 'off' + i; off.checked = !!d.off;
      var ol = el('label', '', 'إجازة');
      ol.setAttribute('for', 'off' + i);
      off.addEventListener('change', function () { d.off = off.checked; update(); });
      offW.appendChild(off); offW.appendChild(ol);

      var res = el('span', 'res zero', '');
      row.appendChild(a.wrap); row.appendChild(b.wrap); row.appendChild(bw);
      row.appendChild(offW); row.appendChild(res);
      rowsEl.appendChild(row);
      refs.push({ a: a.input, b: b.input, br: br, res: res });
    });
  }

  function compute() {
    var req = Math.round(clampNum(state.required, 1, 24, 9) * 60);
    var t = { days: 0, worked: 0, over: 0, short: 0, results: [] };
    state.days.forEach(function (d, i) {
      var r = refs[i];
      r.a.disabled = r.b.disabled = r.br.disabled = !!d.off;
      var inM = toMin(d.inT), outM = toMin(d.outT);
      if (d.off || inM === null || outM === null) { t.results.push(null); return; }
      var span = outM - inM;
      if (span <= 0) span += 1440;
      var brk = Math.round(clampNum(d.brk, 0, 600, 0));
      var worked = Math.max(0, span - brk);
      var diff = worked - req;
      t.days++; t.worked += worked;
      if (diff > 0) t.over += diff; else t.short += -diff;
      t.results.push({ worked: worked, diff: diff });
    });
    return t;
  }

  function update() {
    state.required = reqEl.value;
    state.rate = rateEl.value;
    var t = compute();
    t.results.forEach(function (x, i) {
      var r = refs[i].res;
      if (!x) { r.textContent = ''; r.className = 'res zero'; return; }
      var txt;
      if (x.diff > 0) { txt = 'إضافي ' + fmt(x.diff); r.className = 'res pos'; }
      else if (x.diff < 0) { txt = 'ناقص ' + fmt(-x.diff); r.className = 'res neg'; }
      else { txt = 'مطابق'; r.className = 'res zero'; }
      r.textContent = txt;
    });
    var net = t.over - t.short;
    document.getElementById('s-days').textContent = String(t.days);
    document.getElementById('s-worked').textContent = fmt(t.worked);
    document.getElementById('s-over').textContent = fmt(t.over);
    document.getElementById('s-short').textContent = fmt(t.short);
    var netEl = document.getElementById('s-net');
    netEl.textContent = (net > 0 ? '+' : net < 0 ? '-' : '') + fmt(Math.abs(net));
    netEl.className = net > 0 ? 'pos' : net < 0 ? 'neg' : '';
    var rate = parseFloat(state.rate);
    var vb = document.getElementById('value-box');
    if (isFinite(rate) && rate > 0 && t.days > 0) {
      vb.hidden = false;
      var val = (net / 60) * rate;
      document.getElementById('s-value').textContent = val.toLocaleString('en-US', { maximumFractionDigits: 2 });
    } else { vb.hidden = true; }
    save();
    return { t: t, net: net };
  }

  function say(msg) {
    statusEl.textContent = msg;
    setTimeout(function () { if (statusEl.textContent === msg) statusEl.textContent = ''; }, 3000);
  }

  document.getElementById('copy').addEventListener('click', function () {
    var r = update();
    var lines = ['ملخص ساعات العمل الأسبوعي', 'أيام محسوبة: ' + r.t.days, 'إجمالي ساعات العمل: ' + fmt(r.t.worked),
      'إجمالي الإضافي: ' + fmt(r.t.over), 'إجمالي الناقص: ' + fmt(r.t.short),
      'الصافي: ' + (r.net < 0 ? '-' : '') + fmt(Math.abs(r.net))];
    var text = lines.join('\n');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { say('تم النسخ'); }, function () { say('تعذر النسخ'); });
    } else { say('النسخ غير مدعوم في هذا المتصفح'); }
  });
  document.getElementById('print').addEventListener('click', function () { window.print(); });
  document.getElementById('reset').addEventListener('click', function () {
    if (!window.confirm('مسح كل بيانات الجدول؟')) return;
    state = blank();
    reqEl.value = state.required; rateEl.value = '';
    build(); update(); say('تم مسح الجدول');
  });
  reqEl.addEventListener('input', update);
  rateEl.addEventListener('input', update);

  reqEl.value = state.required;
  rateEl.value = state.rate;
  build();
  update();

  /* contact form: insert-only into Supabase through the public anon key + RLS */
  var form = document.getElementById('contact');
  var cs = document.getElementById('c-status');
  var cfg = window.SAAATI_CONFIG || {};
  function cmsg(t, cls) { cs.textContent = t; cs.className = cls || ''; }
  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (document.getElementById('c-site').value) { cmsg('تم الإرسال. شكرا لك.', 'ok'); return; }
    var name = document.getElementById('c-name').value.trim();
    var contact = document.getElementById('c-contact').value.trim();
    var body = document.getElementById('c-msg').value.trim();
    if (body.length < 5) { cmsg('اكتب رسالة من 5 أحرف على الأقل.', 'err'); return; }
    if (body.length > 1000 || name.length > 80 || contact.length > 120) { cmsg('النص أطول من المسموح.', 'err'); return; }
    var last = +localStorage.getItem('saaati.last') || 0;
    if (Date.now() - last < 60000) { cmsg('انتظر دقيقة قبل إرسال رسالة أخرى.', 'err'); return; }
    if (!cfg.url || !cfg.key) { cmsg('الإرسال غير متاح الآن. راسلني على واتساب.', 'err'); return; }
    cmsg('جار الإرسال...', '');
    var hdrs = { 'Content-Type': 'application/json', apikey: cfg.key, Prefer: 'return=minimal' };
    if (cfg.key.indexOf('eyJ') === 0) hdrs.Authorization = 'Bearer ' + cfg.key;
    fetch(cfg.url + '/rest/v1/messages', {
      method: 'POST',
      headers: hdrs,
      body: JSON.stringify({ name: name || null, contact: contact || null, body: body })
    }).then(function (r) {
      if (!r.ok) throw new Error(String(r.status));
      try { localStorage.setItem('saaati.last', String(Date.now())); } catch (e) {}
      form.reset(); cmsg('وصلت رسالتك. شكرا لك.', 'ok');
    }).catch(function () { cmsg('تعذر الإرسال. راسلني على واتساب.', 'err'); });
  });
})();
