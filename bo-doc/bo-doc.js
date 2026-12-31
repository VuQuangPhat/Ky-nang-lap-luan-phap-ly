/* Bộ đọc chung các trang cụm (LT-09, 25/12/2026).
   Bản duy nhất: repo Ky-nang-lap-luan-phap-ly, tệp bo-doc/bo-doc.js. Các trang cụm nạp bằng
   <script src="/Ky-nang-lap-luan-phap-ly/bo-doc/bo-doc.js"></script> (cùng nguồn vuquangphat.github.io).
   Việc của bộ đọc:
   1. Đọc Sheet bộ não qua gviz CSV; không đọc được thì dùng bản lưu nhúng trong trang (<script id="snap">).
   2. Tách ô bảng theo dấu | có hoặc không có dấu cách (nhận cả "a|b" và "a | b").
   3. Liên kết sâu theo mã: #mã nhóm, #mã mục, #ND-…, #CS-…, #SL-… mở đúng chỗ, kể cả khi đổi hash.
   4. Tra tiền tố cụm: chữ "DNTM:tm-luat-ad" thành liên kết sang trang cụm DNTM, mục tm-luat-ad.
      Tiền tố = cum_id tab CUM (CC-004) → mã bộ não (cột ma_nao) → url_html ở DANH_MUC_NAO,
      đọc qua Apps Script chỉ đọc của MASTER BRAIN. Trang không giữ link trang cụm nào.
   5. Đoạn kiểm liên kết gãy: mở trang với ?kiem=1 (hoặc #kiem-lien-ket) để hiện bảng kiểm.
   Không sửa nội dung ở đây: nội dung ở Sheet. */
(function () {
  'use strict';
  var PHIEN_BAN = '2026-12-31a';

  // Bản sao cột ma_nao tab CUM (CC-004, Sheet Điều hành dự án học Luật). Chỉ là mã, không phải link.
  // Đổi ở tab CUM thì sửa ở đây; đoạn kiểm báo khi mã không còn trong DANH_MUC_NAO. Ô rỗng = cụm chưa có trang.
  var CUM_NAO = { KN: 'HT-003', DNTM: 'HT-004', DS: 'HT-006', QT: 'HT-002', TT: 'HT-007', BDS: 'HT-022', NT: 'HT-021' };

  // Apps Script chỉ đọc của MASTER BRAIN (CAU_HINH khóa sync_status). Đổi URL thì sửa cả ở đây.
  var API_DANH_MUC = 'https://script.google.com/macros/s/AKfycbwfvrUOgruHqTleOYHjsRUXztt8PSqQzljI8a9M5YrC5T6ooK2hSI1iJJ0477TOGZAXjg/exec';
  var KHOA_CACHE = 'bodoc-danh-muc';
  var HAN_CACHE = 12 * 3600 * 1000;

  var MA_RE = /(^|[^\p{L}\p{N}_])(KN|DNTM|DS|TT|BDS|NT|QT):([A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)(?![\p{L}\p{N}_])/gu;

  // ---------- 1. Đọc dữ liệu ----------
  function csv(t) {
    var r = [], row = [], f = '', q = false;
    for (var i = 0; i < t.length; i++) {
      var c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n') { row.push(f); r.push(row); row = []; f = ''; }
      else if (c !== '\r') f += c;
    }
    if (f !== '' || row.length) { row.push(f); r.push(row); }
    return r;
  }
  function objs(a) {
    if (!a || !a.length) return [];
    var h = a[0];
    return a.slice(1).filter(function (r) { return r.some(function (x) { return x !== ''; }); })
      .map(function (r) { var o = {}; h.forEach(function (k, i) { o[k] = (r[i] == null ? '' : String(r[i])).trim(); }); return o; });
  }
  function laBangId(a) { return !!(a && a[0] && a[0][0] === 'id'); }
  function docTab(sheetId, ten) {
    var u = 'https://docs.google.com/spreadsheets/d/' + sheetId + '/gviz/tq?tqx=out:csv&headers=1&sheet=' + encodeURIComponent(ten);
    return fetch(u, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw Error('HTTP ' + r.status); return r.text(); })
      .then(function (t) { if (/^\s*</.test(t)) throw Error('Sheet không mở quyền xem bằng link'); return csv(t); });
  }
  // cfg: {sheetId, tabs:{muc:'MUC',nd:'NOI_DUNG',...}, batBuoc:['muc','nd']}
  // Tab bắt buộc lỗi thì cả lần đọc lỗi; tab khác lỗi hoặc không có cột id thì trả [].
  function docSheet(cfg) {
    var keys = Object.keys(cfg.tabs), bb = cfg.batBuoc || ['muc', 'nd'];
    return Promise.all(keys.map(function (k) {
      return docTab(cfg.sheetId, cfg.tabs[k]).catch(function (e) { if (bb.indexOf(k) >= 0) throw e; return null; });
    })).then(function (res) {
      var D = {};
      keys.forEach(function (k, i) {
        if (bb.indexOf(k) >= 0 && !laBangId(res[i])) throw Error('Tab ' + cfg.tabs[k] + ' không đúng dạng');
        D[k] = laBangId(res[i]) ? objs(res[i]) : [];
      });
      D.live = true;
      return D;
    });
  }
  function tuBanLuu(snap, keys) {
    var D = { live: false, ngay: snap.ngay || '' };
    keys.forEach(function (k) { D[k] = laBangId(snap[k]) ? objs(snap[k]) : []; });
    return D;
  }
  // cfg như docSheet, thêm snap: phần tử <script id="snap"> hoặc đối tượng bản lưu.
  function doc(cfg) {
    var snap = cfg.snap && cfg.snap.textContent !== undefined ? JSON.parse(cfg.snap.textContent) : (cfg.snap || {});
    return docSheet(cfg).catch(function (e) {
      var D = tuBanLuu(snap, Object.keys(cfg.tabs)); D.loi = String(e && e.message || e); return D;
    });
  }

  // ---------- 2. Tách ô ----------
  function tachO(dong) { return String(dong).split(/\s*\|\s*/); }

  // ---------- 3. Liên kết sâu ----------
  function tim(id) {
    if (!id) return null;
    try { id = decodeURIComponent(id); } catch (e) {}
    return document.getElementById(id) || document.getElementById('sl-' + id) || null;
  }
  // moTo(id): hàm mở của trang (mở <details>, cuộn). Gọi sau khi render.
  function lienKetSau(moTo) {
    var chay = function () {
      var id = location.hash.slice(1);
      if (!id || id === 'kiem-lien-ket') return;
      var el = tim(id); if (el) moTo(el.id);
    };
    setTimeout(chay, 50);
    addEventListener('hashchange', chay);
  }

  // ---------- 4. Tra tiền tố cụm ----------
  var hua = null;
  function jsonp(url) {
    return new Promise(function (ok, loi) {
      var cb = 'bodoc_' + Date.now() + '_' + Math.floor(Math.random() * 1e6), sc = document.createElement('script'), xong = false;
      var tm = setTimeout(function () { ket(Error('Hết thời gian đọc DANH_MUC_NAO')); }, 20000);
      function ket(e, v) { if (xong) return; xong = true; clearTimeout(tm); try { delete window[cb]; } catch (x) { window[cb] = undefined; } sc.remove(); e ? loi(e) : ok(v); }
      window[cb] = function (v) { ket(null, v); };
      sc.onerror = function () { ket(Error('Không kết nối được Apps Script')); };
      sc.src = url + (url.indexOf('?') >= 0 ? '&' : '?') + 'callback=' + encodeURIComponent(cb) + '&t=' + Date.now();
      document.head.appendChild(sc);
    });
  }
  // Trả {mã bộ não: url_html} từ DANH_MUC_NAO (lưu tạm 12 giờ trên máy).
  function danhMuc(lamMoi) {
    if (hua && !lamMoi) return hua;
    if (!lamMoi) {
      try { var c = JSON.parse(localStorage.getItem(KHOA_CACHE) || 'null'); if (c && Date.now() - c.t < HAN_CACHE && c.m) return (hua = Promise.resolve(c.m)); } catch (e) {}
    }
    hua = jsonp(API_DANH_MUC).then(function (d) {
      if (!d || !d.ok || !Array.isArray(d.danh_muc)) throw Error('DANH_MUC_NAO trả về sai dạng');
      var m = {};
      d.danh_muc.forEach(function (r) { if (r && r.id) m[String(r.id).trim()] = String(r.url_html || '').trim(); });
      try { localStorage.setItem(KHOA_CACHE, JSON.stringify({ t: Date.now(), m: m })); } catch (e) {}
      return m;
    });
    hua.catch(function () { hua = null; });
    return hua;
  }
  function urlCum(tienTo, m) {
    var ma = CUM_NAO[tienTo]; if (!ma) return '';
    var u = m && m[ma]; if (!u) return '';
    // url_html còn trỏ Sheet (trang cụm chưa chạy) thì coi như chưa có trang
    if (!/\.github\.io\//.test(u)) return '';
    return u.split('#')[0];
  }
  var BO_QUA = { A: 1, SCRIPT: 1, STYLE: 1, TEXTAREA: 1, INPUT: 1, SELECT: 1, OPTION: 1, CODE: 1, svg: 1, SVG: 1 };
  // Biến chữ "TIEN_TO:mã" trong root thành liên kết. cumNay: tiền tố của trang đang xem (liên kết trong trang).
  function ganMaCum(root, cumNay) {
    if (!root) return 0;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        for (var p = n.parentNode; p && p !== root; p = p.parentNode) if (BO_QUA[p.nodeName]) return NodeFilter.FILTER_REJECT;
        MA_RE.lastIndex = 0; return MA_RE.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    var ns = []; while (w.nextNode()) ns.push(w.currentNode);
    var dem = 0, canTra = false;
    ns.forEach(function (n) {
      var t = n.nodeValue, f = document.createDocumentFragment(), p = 0, mm;
      MA_RE.lastIndex = 0;
      while ((mm = MA_RE.exec(t))) {
        var bd = mm.index + mm[1].length, tt = mm[2], id = mm[3];
        f.append(t.slice(p, bd));
        var a = document.createElement('a');
        a.className = 'ma-cum'; a.textContent = tt + ':' + id; a.dataset.ma = tt + ':' + id;
        if (tt === cumNay) { a.setAttribute('href', '#' + id); a.title = 'Mở mục ' + id + ' trong trang này'; }
        else if (!CUM_NAO[tt]) { a.classList.add('chua-co'); a.title = 'Cụm ' + tt + ' chưa có trang'; }
        else { a.title = 'Sang cụm ' + tt + ', mục ' + id; a.setAttribute('role', 'link'); a.tabIndex = 0; canTra = true; }
        f.append(a); p = bd + tt.length + 1 + id.length; dem++;
      }
      f.append(t.slice(p)); n.replaceWith(f);
    });
    if (canTra) {
      danhMuc().then(function (m) {
        root.querySelectorAll('a.ma-cum:not([href]):not(.chua-co)').forEach(function (a) {
          var x = a.dataset.ma.split(':'), u = urlCum(x[0], m);
          if (u) { a.href = u + '#' + x[1]; a.removeAttribute('role'); }
          else { a.classList.add('chua-co'); a.title = 'Chưa tìm thấy trang của cụm ' + x[0] + ' trong DANH_MUC_NAO'; }
        });
      }).catch(function () {
        root.querySelectorAll('a.ma-cum:not([href]):not(.chua-co)').forEach(function (a) { a.title += ' (chưa đọc được danh mục bộ não; bấm để thử lại)'; });
      });
      if (!root.dataset.bodocClick) {
        root.dataset.bodocClick = '1';
        var di = function (a) {
          danhMuc(true).then(function (m) { var x = a.dataset.ma.split(':'), u = urlCum(x[0], m); if (u) location.href = u + '#' + x[1]; else alertNhe(a, 'Chưa tìm thấy trang của cụm ' + x[0]); })
            .catch(function () { alertNhe(a, 'Chưa đọc được danh mục bộ não'); });
        };
        root.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a.ma-cum:not([href]):not(.chua-co)'); if (a) { e.preventDefault(); di(a); } });
        root.addEventListener('keydown', function (e) { if (e.key !== 'Enter') return; var a = e.target.closest && e.target.closest('a.ma-cum:not([href]):not(.chua-co)'); if (a) { e.preventDefault(); di(a); } });
      }
    }
    return dem;
  }
  function alertNhe(a, t) { a.title = t; a.classList.add('chua-co'); }

  // ---------- 5. Đoạn kiểm liên kết gãy ----------
  function canKiem() { return /(^|[?&])kiem=1(&|$)/.test(location.search) || location.hash === '#kiem-lien-ket'; }
  function tach(v) { return String(v || '').split(';').map(function (x) { return x.trim(); }).filter(Boolean); }
  // Lấy tập mã của trang cụm khác: đọc mã trang (cùng nguồn) để lấy SHEET_ID, rồi đọc Sheet; không được thì dùng bản lưu.
  function maTrangKhac(url) {
    var duong = url.replace(/^https?:\/\/[^/]+/, '');
    return fetch(duong.split('#')[0], { cache: 'no-store' }).then(function (r) { if (!r.ok) throw Error('HTTP ' + r.status); return r.text(); }).then(function (h) {
      var ids = new Set(), m = h.match(/SHEET_ID\s*=\s*'([^']+)'/), s = h.match(/<script id="snap" type="application\/json">([\s\S]*?)<\/script>/);
      var them = function (D) {
        (D.muc || []).forEach(function (r) { ids.add(r.id); });
        (D.nd || []).forEach(function (r) { ids.add(r.id); ids.add(r.nhom); });
        (D.cs || []).forEach(function (r) { ids.add(r.id); });
        (D.sl || []).forEach(function (r) { ids.add(r.id); });
      };
      var tuHtml = function () { (h.match(/\sid="([^"]+)"/g) || []).forEach(function (x) { ids.add(x.slice(5, -1)); }); };
      var keys = ['muc', 'nd', 'cs', 'sl'];
      if (!m) { tuHtml(); return { ids: ids, nguon: 'mã trang (trang không đọc Sheet)' }; }
      return docSheet({ sheetId: m[1], tabs: { muc: 'MUC', nd: 'NOI_DUNG', cs: 'CSPL', sl: 'SUY_LUAN' }, batBuoc: ['muc', 'nd'] })
        .then(function (D) { them(D); return { ids: ids, nguon: 'Sheet' }; })
        .catch(function () { if (s) them(tuBanLuu(JSON.parse(s[1]), keys)); return { ids: ids, nguon: 'bản lưu' }; });
    });
  }
  // D: dữ liệu trang; opt: {cum, root}. Trả Promise<danh sách lỗi>. Hiện bảng khi canKiem().
  function kiem(D, opt) {
    opt = opt || {};
    var root = opt.root || document.body, loi = [], ghi = function (loai, cho, ma, ly_do) { loi.push({ loai: loai, cho: cho, ma: ma, ly_do: ly_do }); };
    var nhom = new Set(), muc = new Set();
    (D.muc || []).forEach(function (r) { muc.add(r.id); });
    (D.nd || []).forEach(function (r) { if (r.nhom) nhom.add(r.nhom); });
    var co = function (x) { return nhom.has(x) || muc.has(x); };
    var lyDo = function (x) { return muc.has(x) ? 'là mã mục; cột này chỉ nhận mã nhóm nên trang không hiện liên kết' : 'mã nhóm không có trên trang'; };
    // a) liên kết # trong trang trỏ tới chỗ không có
    root.querySelectorAll('a[href^="#"]').forEach(function (a) {
      var id = a.getAttribute('href').slice(1); if (!id || id === 'kiem-lien-ket') return;
      if (!tim(id)) { var b = a.closest('[id]'); ghi('Liên kết trong trang', b ? b.id : '', '#' + id, 'không có mục mang mã này'); }
    });
    // b) mã ở cột liên kết của Sheet không có trên trang (trang bỏ qua lặng lẽ)
    (D.nd || []).forEach(function (r) { tach(r.lien_quan).forEach(function (x) { MA_RE.lastIndex = 0; if (!nhom.has(x) && !MA_RE.test(' ' + x)) ghi('NOI_DUNG.lien_quan', r.id, x, lyDo(x)); MA_RE.lastIndex = 0; }); });
    (D.muc || []).forEach(function (r) { tach(r.can_truoc).forEach(function (x) { if (!co(x)) ghi('MUC.can_truoc', r.id, x, 'mã không có trên trang'); }); });
    (D.cs || []).forEach(function (r) { tach(r.dung_o).forEach(function (x) { if (!nhom.has(x)) ghi('CSPL.dung_o', r.id, x, lyDo(x)); }); });
    (D.sl || []).forEach(function (r) { if (r.nhom && !nhom.has(r.nhom)) ghi('SUY_LUAN.nhom', r.id, r.nhom, lyDo(r.nhom)); if (r.muc && !muc.has(r.muc)) ghi('SUY_LUAN.muc', r.id, r.muc, 'mã mục không có trên trang'); });
    // c) liên kết sang cụm khác
    var xc = [];
    root.querySelectorAll('a.ma-cum').forEach(function (a) {
      var x = a.dataset.ma.split(':'), b = a.closest('[id]');
      if (x[0] === opt.cum) { if (!tim(x[1])) ghi('Mã cụm (trong trang)', b ? b.id : '', a.dataset.ma, 'không có mục mang mã này'); }
      else if (!CUM_NAO[x[0]]) ghi('Mã cụm', b ? b.id : '', a.dataset.ma, 'cụm ' + x[0] + ' chưa có trang');
      else xc.push({ tt: x[0], id: x[1], cho: b ? b.id : '' });
    });
    var xong = !xc.length ? Promise.resolve() : danhMuc(true).then(function (m) {
      Object.keys(CUM_NAO).forEach(function (k) { if (CUM_NAO[k] && !(CUM_NAO[k] in m)) ghi('Bảng tiền tố', 'bo-doc.js', k + ' → ' + CUM_NAO[k], 'mã bộ não không có trong DANH_MUC_NAO'); });
      var theoCum = {};
      xc.forEach(function (x) { (theoCum[x.tt] = theoCum[x.tt] || []).push(x); });
      return Promise.all(Object.keys(theoCum).map(function (tt) {
        var u = urlCum(tt, m);
        if (!u) { theoCum[tt].forEach(function (x) { ghi('Mã cụm', x.cho, tt + ':' + x.id, 'không tìm thấy url_html của ' + CUM_NAO[tt]); }); return null; }
        return maTrangKhac(u).then(function (r) {
          theoCum[tt].forEach(function (x) { if (!r.ids.has(x.id)) ghi('Mã cụm', x.cho, tt + ':' + x.id, 'trang cụm ' + tt + ' không có mã này (theo ' + r.nguon + ')'); });
        }).catch(function (e) { theoCum[tt].forEach(function (x) { ghi('Mã cụm', x.cho, tt + ':' + x.id, 'chưa mở được trang cụm ' + tt + ' (' + e.message + ')'); }); });
      }));
    }).catch(function (e) { xc.forEach(function (x) { ghi('Mã cụm', x.cho, x.tt + ':' + x.id, 'chưa kiểm được: ' + e.message); }); });
    return xong.then(function () {
      if (opt.hien || canKiem()) bangKiem(loi, D);
      if (window.console) console.info('[bo-doc ' + PHIEN_BAN + '] Kiểm liên kết: ' + loi.length + ' chỗ gãy', loi);
      return loi;
    });
  }
  function e(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function bangKiem(loi, D) {
    var cu = document.getElementById('bodoc-kiem'); if (cu) cu.remove();
    var box = document.createElement('section');
    box.id = 'bodoc-kiem';
    box.setAttribute('style', 'box-sizing:border-box;max-width:100%;margin:12px 0;padding:12px 14px;border:2px solid ' + (loi.length ? '#b45309' : '#15803d') + ';border-radius:10px;background:#fff;color:#1f2937;font-size:.9rem;overflow-wrap:anywhere');
    var dau = '<b>Kiểm liên kết (bộ đọc chung ' + PHIEN_BAN + '): ' + (loi.length ? loi.length + ' chỗ gãy' : '0 chỗ gãy') + '</b> · dữ liệu ' + (D.live ? 'đọc trực tiếp từ Sheet' : 'bản lưu ' + e(D.ngay));
    var than = loi.length ? '<div style="overflow-x:auto;margin-top:8px"><table style="border-collapse:collapse;width:100%;min-width:0;table-layout:fixed"><colgroup><col style="width:24%"><col style="width:18%"><col style="width:22%"><col style="width:36%"></colgroup><tr><th style="text-align:left;border-bottom:1px solid #ccc;padding:4px">Loại</th><th style="text-align:left;border-bottom:1px solid #ccc;padding:4px">Ở</th><th style="text-align:left;border-bottom:1px solid #ccc;padding:4px">Mã</th><th style="text-align:left;border-bottom:1px solid #ccc;padding:4px">Lý do</th></tr>' +
      loi.map(function (l) { return '<tr><td style="padding:4px;vertical-align:top">' + e(l.loai) + '</td><td style="padding:4px;vertical-align:top">' + e(l.cho) + '</td><td style="padding:4px;vertical-align:top">' + e(l.ma) + '</td><td style="padding:4px;vertical-align:top">' + e(l.ly_do) + '</td></tr>'; }).join('') + '</table></div>' : '';
    box.innerHTML = dau + than;
    var m = document.getElementById('main') || document.body;
    m.parentNode.insertBefore(box, m);
  }

  window.BoDoc = Object.freeze({
    phienBan: PHIEN_BAN, CUM_NAO: CUM_NAO,
    csv: csv, objs: objs, docSheet: docSheet, tuBanLuu: tuBanLuu, doc: doc,
    tachO: tachO, tim: tim, lienKetSau: lienKetSau,
    danhMuc: danhMuc, ganMaCum: ganMaCum, kiem: kiem, canKiem: canKiem
  });
})();
