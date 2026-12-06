/* Cảnh báo sáng – chạy bằng dấu trang trên reports.30shine.com (đã đăng nhập 30Shine).
 * Đọc đúng các file số liệu mà 2 báo cáo Sale v7 (0019) và Chất lượng salon (0029) dùng,
 * trình duyệt tự gửi phiên đăng nhập của bạn. Không gửi số liệu đi đâu cả: chỉ hiện lên màn hình để chép.
 */
(function () {
  'use strict';
  // Salon: tự lấy mọi salon tài khoản được xem (máy chủ đã lọc theo quyền). Muốn giới hạn: điền mã, vd [22, 208].
  var CHI_SALON = [];
  // Tên nhân viên mới mà danh sách của báo cáo chưa có (chỉ dùng khi báo cáo thiếu tên)
  var TEN_THEM = { 31810: ['Nguyễn Tuyết Vân', 'Skinner'], 21590: ['Võ Thành Ngọc Anh', 'Skinner'],
    21607: ['Phó Nguyễn Thanh Thanh', 'Skinner'], 21439: ['Hồ Văn Dư', 'Stylist'], 21432: ['Ngần Đức An', 'Stylist'],
    21403: ['Võ Quốc Trọng', 'Stylist'] };
  var NGUONG_SALE = 0.7;   // UDN/MP/Topup/Book hôm qua < 70% mức TB 14 ngày của chính người đó → ⚠️
  var NGUONG_BOOK = 0.8;   // tỉ lệ khách book được phục vụ < 80% (salon)
  var SO_NGAY = 14;
  var S = '/0019_baocao-sale-v7/', C = '/0029-baocao-chatluong-salon/', R = '/0005_BaocaoChatluong/data/';
  var THU = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

  if (!/reports\.30shine\.com$/.test(location.hostname)) {
    alert('Mở trang reports.30shine.com (đã đăng nhập) rồi bấm dấu trang này.');
    return;
  }

  var box = document.getElementById('cb-sang') || document.createElement('div');
  box.id = 'cb-sang';
  box.style.cssText = 'position:fixed;inset:0;z-index:2147483646;background:rgba(0,0,0,.45);display:flex;align-items:flex-start;justify-content:center;padding:16px;overflow:auto;font-family:system-ui,-apple-system,Segoe UI,sans-serif';
  box.innerHTML = '<div style="background:#fff;border-radius:16px;max-width:560px;width:100%;padding:18px;box-shadow:0 10px 40px rgba(0,0,0,.3)">' +
    '<div style="font-weight:700;font-size:17px;margin-bottom:8px">Năng suất &amp; cảnh báo</div>' +
    '<pre id="cb-txt" style="white-space:pre-wrap;font:14px/1.5 system-ui,-apple-system,sans-serif;margin:0 0 12px">Đang tải số liệu…</pre>' +
    '<button id="cb-copy" style="width:100%;padding:14px;font-size:16px;font-weight:700;border:0;border-radius:10px;background:#1a7f37;color:#fff">CHÉP CẢNH BÁO</button>' +
    '<button id="cb-close" style="width:100%;padding:10px;margin-top:8px;font-size:14px;border:0;border-radius:10px;background:#eef2f7">Đóng</button></div>';
  document.body.appendChild(box);
  var txt = document.getElementById('cb-txt');
  document.getElementById('cb-close').onclick = function () { box.remove(); };
  document.getElementById('cb-copy').onclick = function () {
    var b = this;
    navigator.clipboard.writeText(txt.textContent).then(function () { b.textContent = 'ĐÃ CHÉP ✓'; },
      function (e) { alert('Không chép được: ' + e + '\nGiữ tay vào chữ để chọn và chép.'); });
  };

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function num(v) { v = Number(v); return isFinite(v) ? v : 0; }
  function tr(v) { return (v / 1e6).toFixed(1).replace('.', ',') + 'tr'; }
  function pct(v) { return Math.round(v * 100) + '%'; }
  function unwrap(j) { return Array.isArray(j) ? j : (j && j.data) || []; }
  function sid(r) { var v = r.Salon_ID != null ? r.Salon_ID : (r.SalonId != null ? r.SalonId : r.salon_ID); return Number(v); }

  var het = false, capNhat = '';
  function get(url) {
    return fetch(url, { credentials: 'same-origin', cache: 'no-store' }).then(function (r) {
      if (r.status === 401 || r.status === 403) { het = true; return []; }
      if (!r.ok) return null;
      if (url.indexOf(HQ + '.json') >= 0 && !capNhat) capNhat = r.headers.get('Last-Modified') || '';
      return r.text().then(function (t) { return t ? unwrap(JSON.parse(t)) : []; });
    }).catch(function () { return null; });
  }
  function firstOk(urls) {
    var i = 0;
    function next() { if (i >= urls.length) return Promise.resolve([]); return get(urls[i++]).then(function (r) { return r && r.length ? r : next(); }); }
    return next();
  }

  // Ngày xem: 0 = hôm nay (số đến lúc báo cáo cập nhật), 1 = hôm qua
  var now = new Date();
  var chon = prompt('Xem ngày nào? 0 = hôm nay (đến giờ báo cáo cập nhật), 1 = hôm qua', '0');
  if (chon === null) { box.remove(); return; }
  var lui = parseInt(chon, 10) || 0;
  var laHomNay = lui === 0;
  var hq = new Date(now.getFullYear(), now.getMonth(), now.getDate() - lui);
  var ngay = [];
  for (var k = SO_NGAY; k >= 0; k--) ngay.push(iso(new Date(hq.getFullYear(), hq.getMonth(), hq.getDate() - k)));
  var HQ = iso(hq);

  function daily(dir, name) {
    return Promise.all(ngay.map(function (d) {
      return get(dir + name + '/' + name + '-' + d + '.json').then(function (rows) { return { d: d, rows: rows || [] }; });
    }));
  }

  function nfc(x) { return String(x || '').normalize('NFC').trim(); }
  function fk(v) { return Math.round(v / 1000).toLocaleString('vi-VN') + 'k'; }

  Promise.all([
    firstOk([S + 'sale-dim-staff/sale-dim-staff.json', '/dim/sale-dim-staff.json', S + 'sale-dim-staff.json']),
    firstOk([C + 'clsalon-dim-staff/clsalon-dim-staff.json', '/dim/clsalon-dim-staff.json', C + 'clsalon-dim-staff.json']),
    firstOk([S + 'sale-dim-category/sale-dim-category.json', '/dim/sale-dim-category.json', S + 'sale-dim-category.json']),
    daily(S, 'sale-staff-category'),
    daily(S, 'sale-topup-mua'),
    daily(C, 'clsalon-book-stylist'),
    daily(C, 'clsalon-book-skinner'),
    get(C + 'clsalon-book-salon/clsalon-book-salon-' + HQ + '.json'),
    firstOk(['/dim/dim-salon.json']),
    get(S + 'sale-staff-day/sale-staff-day-' + HQ + '.json'),
    get(R + 'rating-cldv-salon-' + HQ + '.json'),
    get(R + 'rating-cldv-raw-salon-' + HQ + '.json')
  ]).then(function (res) {
    if (het) { txt.textContent = '❌ Phiên đăng nhập báo cáo đã hết. Tải lại trang, đăng nhập 30Shine rồi bấm dấu trang lại.'; return; }
    var info = {}, idByName = {};
    res[0].concat(res[1]).forEach(function (r) {
      var id = r.staff_ID != null ? r.staff_ID : r.Staff_ID;
      if (id == null || !r.staff_name) return;
      if (!info[id]) info[id] = { n: nfc(r.staff_name), p: nfc(r.staff_position) };
      idByName[nfc(r.staff_name).toLowerCase()] = id;
    });
    Object.keys(TEN_THEM).forEach(function (id) { if (!info[id]) info[id] = { n: TEN_THEM[id][0], p: TEN_THEM[id][1] }; });
    var udnType = {};
    res[2].forEach(function (r) { if (nfc(r.Nganh_hang) === '3.DV_UND') udnType[nfc(r.Type_new)] = 1; });
    var cat = res[3], topDays = res[4], bkSt = res[5], bkSk = res[6], bookSalon = res[7] || [];
    var staffDay = res[9] || [], ratSalon = res[10] || [], ratRaw = res[11] || [];
    var daInCot = false;
    function soSalon(t) { var m = String(t || '').match(/^\s*(\d+)/); return m ? m[1] : nfc(t).toLowerCase(); }
    var tenSalon = {};
    (res[8] || []).forEach(function (r) { var id = r.salon_id != null ? r.salon_id : r.Salon_ID; if (id != null) tenSalon[id] = r.salon_name || r.Salon_name; });
    var ids = {};
    cat.forEach(function (x) { x.rows.forEach(function (r) { var i = sid(r); if (isFinite(i)) { ids[i] = 1; if (!tenSalon[i] && r.Salon_name) tenSalon[i] = r.Salon_name; } }); });
    var SALONS = Object.keys(ids).map(Number)
      .filter(function (i) { return !CHI_SALON.length || CHI_SALON.indexOf(i) >= 0; })
      .map(function (i) { return { id: i, ten: tenSalon[i] || ('Salon ' + i) }; })
      .sort(function (a, b) { return String(a.ten).localeCompare(String(b.ten), 'vi', { numeric: true }); });
    if (!SALONS.length) { txt.textContent = '⚠️ Không có số salon nào cho tài khoản này trong ' + SO_NGAY + ' ngày qua.'; return; }
    var d0 = new Date(HQ + 'T00:00:00');
    var gio = '';
    if (capNhat) { var dm = new Date(capNhat); if (!isNaN(dm)) gio = pad(dm.getHours()) + 'h' + pad(dm.getMinutes()) + ' ' + pad(dm.getDate()) + '/' + pad(dm.getMonth() + 1); }
    var L = [(laHomNay ? 'Năng suất HÔM NAY – ' : 'Năng suất & cảnh báo – ') + THU[d0.getDay()] + ' ' + pad(d0.getDate()) + '/' + pad(d0.getMonth() + 1) + '/' + d0.getFullYear(),
      gio ? 'Số liệu cập nhật lúc ' + gio : 'Chưa biết giờ cập nhật số liệu',
      laHomNay ? '(Hôm nay chưa hết ngày nên không so mức TB)' : '(⚠️ = dưới ' + pct(NGUONG_SALE) + ' mức TB ' + SO_NGAY + ' ngày của chính người đó)', ''];

    SALONS.forEach(function (sal) {
      // nv[id] = {role, d: {iso: {udn, mp, topup, book}}}
      var nv = {}, coSo = false;
      function cell(id, d) {
        var o = nv[id] || (nv[id] = { role: '', d: {} });
        return o.d[d] || (o.d[d] = { udn: 0, mp: 0, topup: 0, book: 0 });
      }
      cat.forEach(function (x) {
        x.rows.forEach(function (r) {
          if (sid(r) !== sal.id || r.staff_ID == null) return;
          var tn = nfc(r.Type_new), c = cell(r.staff_ID, x.d);
          if (udnType[tn]) c.udn += num(r.DT_DV_detail);
          if (tn.indexOf('_SP') >= 0) c.mp += num(r.DT_SP_detail);
          if (x.d === HQ) coSo = true;
        });
      });
      topDays.forEach(function (x) {
        x.rows.forEach(function (r) {
          if (sid(r) !== sal.id) return;
          var id = idByName[nfc(r.staff_name).toLowerCase()];
          if (id != null) cell(id, x.d).topup += num(r.DT_mua);
        });
      });
      [[bkSt, 'StylistId', 'st'], [bkSk, 'Meta_skinnerID', 'sk']].forEach(function (cfg) {
        cfg[0].forEach(function (x) {
          x.rows.forEach(function (r) {
            if (sid(r) !== sal.id || r[cfg[1]] == null) return;
            cell(r[cfg[1]], x.d).book += num(r.sl != null ? r.sl : r.cou);
            nv[r[cfg[1]]].role = nv[r[cfg[1]]].role || cfg[2];
          });
        });
      });

      staffDay.forEach(function (r) {
        if (sid(r) !== sal.id || r.staff_ID == null) return;
        if (num(r.SL_khach_BI_staff) > 0 || num(r.DT_DV_staff) + num(r.DT_SP_staff) > 0) { cell(r.staff_ID, HQ); nv[r.staff_ID].lam = true; coSo = true; }
      });
      L.push('🏠 ' + sal.ten);
      if (!coSo) { L.push('⚠️ Báo cáo chưa có số ngày ' + HQ.slice(8) + '/' + HQ.slice(5, 7) + '.', ''); return; }

      function dong(id, keys) {
        var o = nv[id], h = o.d[HQ] || { udn: 0, mp: 0, topup: 0, book: 0 };
        var truoc = Object.keys(o.d).filter(function (d) { return d < HQ; });
        var nhan = { udn: 'UDN', mp: 'MP', topup: 'Topup', book: 'Book' }, canh = [];
        var parts = keys.map(function (key) {
          var tb = truoc.length >= 3 ? truoc.reduce(function (s, d) { return s + o.d[d][key]; }, 0) / truoc.length : 0;
          var low = !laHomNay && tb > 0 && h[key] / tb < NGUONG_SALE;
          if (low) canh.push(nhan[key] + ' ' + pct(h[key] / tb));
          return nhan[key] + ' ' + (key === 'book' ? h[key] : fk(h[key])) + (low ? '⚠️' : '');
        });
        var nm = info[id] ? info[id].n : ('Mã ' + id);
        return { s: '• ' + nm + ': ' + parts.join(' · '), canh: canh.length, nm: nm, co: truoc.length > 0, di: o.lam || keys.some(function (x) { return h[x] > 0; }) };
      }
      function role(id) {
        var p = info[id] ? info[id].p.toLowerCase() : '';
        if (p.indexOf('skinner') >= 0) return 'sk';
        if (p.indexOf('stylist') >= 0) return 'st';
        return nv[id].role;
      }
      [['st', '✂️ Stylist (UDN · MP · Book)', ['udn', 'mp', 'book']], ['sk', '💆 Skinner (MP · Topup · Book)', ['mp', 'topup', 'book']]].forEach(function (g) {
        var rows = Object.keys(nv).filter(function (id) { return role(id) === g[0]; })
          .map(function (id) { return dong(id, g[2]); });
        var coTen = {};
        rows.forEach(function (r) { if (r.di) coTen[r.nm.toLowerCase()] = 1; });
        var vang = rows.filter(function (r) { return !r.di && r.co && !coTen[r.nm.toLowerCase()]; }).map(function (r) { return r.nm; });
        rows = rows.filter(function (r) { return r.di; }).sort(function (a, b) { return b.canh - a.canh; });
        L.push(g[1]);
        if (!rows.length) L.push('(không có số)');
        rows.forEach(function (r) { L.push(r.s); });
        if (vang.length && !laHomNay) L.push('  (không có số hôm qua – nghỉ hoặc làm salon khác: ' + vang.join(', ') + ')');
      });

      // ---- Ghi nhận: ai có MP / UDN / Topup hôm qua ----
      var gn = { mp: [], udn: [], topup: [] };
      Object.keys(nv).forEach(function (id) {
        var h = nv[id].d[HQ]; if (!h) return;
        var nm = info[id] ? info[id].n : ('Mã ' + id);
        ['mp', 'udn', 'topup'].forEach(function (k) { if (h[k] > 0) gn[k].push({ nm: nm, v: h[k] }); });
      });
      if (gn.mp.length || gn.udn.length || gn.topup.length) {
        L.push('🌟 Ghi nhận');
        [['mp', 'MP'], ['udn', 'UDN'], ['topup', 'Topup']].forEach(function (k) {
          var ds = gn[k[0]].sort(function (a, b) { return b.v - a.v; });
          if (ds.length) L.push('  • ' + k[1] + ': ' + ds.map(function (x) { return x.nm + ' ' + fk(x.v); }).join(', '));
        });
      }
      var b = bookSalon.filter(function (r) { return sid(r) === sal.id; }), tong = 0, den = 0;
      b.forEach(function (r) { var sl = num(r.sl_CusBook_day); tong += sl; if (num(r.count_sty_skin) !== 0) den += sl; });
      if (tong) {
        var tl = den / tong;
        L.push((tl < NGUONG_BOOK ? '📅 ⚠️ ' : '📅 ✓ ') + 'Khách book đến: ' + den + '/' + tong + ' (' + pct(tl) + ')' +
          (tl < NGUONG_BOOK ? ' – ' + (tong - den) + ' khách bỏ book' : ''));
      }
      // ---- Rating (báo cáo 0005, khoá theo tên salon) ----
      var key = soSalon(sal.ten), sao = [0, 0, 0, 0, 0];
      ratSalon.forEach(function (r) {
        if (soSalon(r.salon_name) !== key) return;
        for (var i = 1; i <= 5; i++) sao[i - 1] += num(r[i + '_sao']);
      });
      var bills = ratRaw.filter(function (r) { return soSalon(r.salon_name) === key; });
      var tongR = sao.reduce(function (a, b) { return a + b; }, 0);
      if (!tongR) bills.forEach(function (r) { var v = Math.round(num(r.rating)); if (v >= 1 && v <= 5) { sao[v - 1]++; tongR++; } });
      var xau = bills.filter(function (r) { var v = num(r.rating); return v >= 1 && v <= 3; });
      var soXau = sao[0] + sao[1] + sao[2];
      if (!tongR && !bills.length) {
        L.push('⭐ Rating: báo cáo chưa có số ngày này');
      } else {
        var tbR = tongR ? (sao[0] + 2 * sao[1] + 3 * sao[2] + 4 * sao[3] + 5 * sao[4]) / tongR : 0;
        L.push((soXau ? '⭐ ⚠️ ' : '⭐ ✓ ') + 'Rating: ' + tongR + ' bill đánh giá · TB ' + tbR.toFixed(2).replace('.', ',') +
          ' · 4 sao: ' + sao[3] + ' · 1-2-3 sao: ' + soXau);
        xau.forEach(function (r) {
          var nguoi = [];
          Object.keys(r).forEach(function (k) {
            var v = r[k];
            if (!v || typeof v !== 'string' || !isNaN(v) || /salon|fb|tag|cate|detail|date|ngay|source|khach|customer/i.test(k)) return;
            if (/stylist|skinner|staff|nhan_?vien|nhansu|^st_|^sk_|name|ten/i.test(k)) {
              var t = nfc(v);
              var id = idByName[t.toLowerCase()];
              nguoi.push(t + (id != null && info[id] && info[id].p ? ' (' + info[id].p + ')' : ''));
            }
          });
          if (!nguoi.length && !daInCot) { daInCot = true; L.push('  (chưa nhận ra cột tên nhân sự – các cột: ' + Object.keys(r).join(', ') + ')'); }
          var tag = nfc(r.Category_FB_name || r.FB_name), fb = nfc(r.FB_detail);
          L.push('  • ' + num(r.rating) + '⭐' + (nguoi.length ? ' – ' + nguoi.join(', ') : '') +
            (tag ? ' – ' + tag : '') + (fb ? ' – "' + fb.slice(0, 80) + '"' : ''));
        });
      }
      L.push('');
    });
    txt.textContent = L.join('\n').trim();
    // Tô màu trên màn hình: số 0 màu đỏ, có số màu xanh (bản chép vẫn là chữ thường)
    txt.innerHTML = txt.textContent.replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; })
      .replace(/(UDN|MP|Topup|Book) (\d[\d.,]*k?)/g, function (m, nhan, so) {
        var khong = /^0k?$/.test(so);
        return nhan + ' <b style="color:' + (khong ? '#d32f2f' : '#1b8a3a') + '">' + so + '</b>';
      });
  }).catch(function (e) { txt.textContent = '❌ Lỗi: ' + e; });
})();
