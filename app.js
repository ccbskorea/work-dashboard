/* 업무 현황 대시보드 — 필터 · 체크 상태 저장 · D-day · 요약 KPI */

(function () {
  'use strict';

  var STORE_KEY = 'work-dashboard:checks:v1';

  /* ---------------- 체크 상태 저장 ---------------- */

  function loadChecks() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return {};
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function saveChecks(state) {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch (e) {
      /* 저장할 수 없는 환경(사생활 보호 모드 등)에서는 조용히 넘어간다 */
    }
  }

  var checks = loadChecks();
  var boxes = Array.prototype.slice.call(document.querySelectorAll('.todo input[type="checkbox"]'));

  function cardNames() {
    return Array.prototype.slice.call(document.querySelectorAll('.todo[data-card]'))
      .map(function (list) { return list.getAttribute('data-card'); });
  }

  function updateProgress(cardName) {
    var list = document.querySelector('.todo[data-card="' + cardName + '"]');
    if (!list) return;
    var items = list.querySelectorAll('input[type="checkbox"]');
    var done = 0;
    items.forEach(function (box) { if (box.checked) done += 1; });
    var label = document.querySelector('[data-progress="' + cardName + '"]');
    if (label) {
      label.textContent = done + ' / ' + items.length + ' 완료';
      label.classList.toggle('is-done', done === items.length && items.length > 0);
    }
  }

  /* ---------------- 요약 KPI · 헤더 문구 ---------------- */

  var kpiDue = document.getElementById('kpiDue');
  var kpiChecks = document.getElementById('kpiChecks');
  var kpiChecksHint = document.getElementById('kpiChecksHint');
  var heroSub = document.getElementById('heroSub');

  function refreshSummary(dueCount) {
    var remaining = boxes.filter(function (b) { return !b.checked; }).length;
    var total = boxes.length;

    if (kpiDue && typeof dueCount === 'number') {
      kpiDue.textContent = dueCount;
    }
    if (kpiChecks) {
      kpiChecks.textContent = remaining;
    }
    if (kpiChecksHint) {
      kpiChecksHint.textContent = '전체 ' + total + '개';
    }
    if (heroSub) {
      if (remaining === 0) {
        heroSub.textContent = '체크는 다 끝났어요. 마감만 확인하면 돼요';
      } else if (typeof dueCount === 'number' && dueCount > 0) {
        heroSub.textContent = '남은 체크 ' + remaining + '개 · 7일 안에 마감 ' + dueCount + '건';
      } else {
        heroSub.textContent = '남은 체크 ' + remaining + '개 · 마감은 위에서 확인';
      }
    }
  }

  function refreshAll(dueCount) {
    cardNames().forEach(updateProgress);
    refreshSummary(dueCount);
  }

  boxes.forEach(function (box) {
    var key = box.getAttribute('data-key');
    if (key && checks[key]) box.checked = true;

    box.addEventListener('change', function () {
      var k = box.getAttribute('data-key');
      if (!k) return;
      if (box.checked) {
        checks[k] = true;
      } else {
        delete checks[k];
      }
      saveChecks(checks);
      var list = box.closest('.todo');
      if (list) updateProgress(list.getAttribute('data-card'));
      refreshSummary(window.__dueCount);
    });
  });

  /* ---------------- 오늘 날짜 · D-day ---------------- */

  function startOfDay(d) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }

  function parseDate(value) {
    if (!value) return null;
    var parts = value.split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return null;
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function daysBetween(from, to) {
    return Math.round((startOfDay(to) - startOfDay(from)) / 86400000);
  }

  function ddayText(diff) {
    if (diff === 0) return 'D-DAY';
    return diff > 0 ? 'D-' + diff : 'D+' + Math.abs(diff);
  }

  var today = new Date();

  var todayLabel = document.getElementById('todayLabel');
  if (todayLabel) {
    var weekdays = ['일', '월', '화', '수', '목', '금', '토'];
    todayLabel.textContent =
      today.getFullYear() + '년 ' + (today.getMonth() + 1) + '월 ' + today.getDate() + '일 ' +
      weekdays[today.getDay()] + '요일';
  }

  document.querySelectorAll('.dday[data-date]').forEach(function (node) {
    var diff = daysBetween(today, parseDate(node.getAttribute('data-date')));
    if (diff === null) return;
    node.textContent = ddayText(diff);
    node.classList.toggle('is-today', diff === 0);
    node.classList.toggle('is-past', diff < 0);
  });

  /* 7일 안에 닥치는 마감 개수 (타임라인 카드 기준) */
  var dueCount = 0;
  document.querySelectorAll('.tl[data-date]').forEach(function (node) {
    var diff = daysBetween(today, parseDate(node.getAttribute('data-date')));
    if (diff !== null && diff >= 0 && diff <= 7) dueCount += 1;
  });
  window.__dueCount = dueCount;

  refreshAll(dueCount);

  /* ---------------- 필터 탭 ---------------- */

  var tabs = Array.prototype.slice.call(document.querySelectorAll('.tab'));
  var cards = Array.prototype.slice.call(document.querySelectorAll('.card'));
  var items = Array.prototype.slice.call(document.querySelectorAll('.tl'));
  var empty = document.getElementById('emptyState');

  function applyFilter(filter) {
    var shown = 0;

    cards.forEach(function (card) {
      var cats = (card.getAttribute('data-cat') || '').split(/\s+/);
      var match = filter === 'all' || cats.indexOf(filter) !== -1;
      card.hidden = !match;
      if (match) shown += 1;
    });

    items.forEach(function (item) {
      var cats = (item.getAttribute('data-cat') || '').split(/\s+/);
      item.hidden = !(filter === 'all' || cats.indexOf(filter) !== -1);
    });

    if (empty) empty.hidden = shown !== 0;
  }

  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      tabs.forEach(function (other) {
        var active = other === tab;
        other.classList.toggle('is-active', active);
        other.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      applyFilter(tab.getAttribute('data-filter') || 'all');
    });
  });

  applyFilter('all');

  /* ---------------- PWA 서비스 워커 ---------------- */

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    });
  }
})();
