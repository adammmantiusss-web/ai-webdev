/* ИИ / веб — интерактивный гид. Все интерактивные блоки без внешних зависимостей. */
(function () {
  'use strict';

  const $ = (selector, ctx = document) => ctx.querySelector(selector);
  const $$ = (selector, ctx = document) => Array.from(ctx.querySelectorAll(selector));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;

  const escapeHtml = (value) => String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  /* ---------- Уведомления и копирование ---------- */
  const toast = $('#toast');
  const toastText = $('#toastText');
  let toastTimer = null;

  function showToast(message, duration = 2400) {
    if (!toast || !toastText) return;
    toastText.textContent = message;
    toast.classList.add('is-visible');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-visible'), duration);
  }

  function legacyCopy(text) {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '-1000px';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    area.setSelectionRange(0, text.length);
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (error) { ok = false; }
    area.remove();
    return ok;
  }

  function copyText(text) {
    const fallback = () => new Promise((resolve, reject) => {
      legacyCopy(text) ? resolve() : reject(new Error('copy-failed'));
    });
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(fallback);
    }
    return fallback();
  }

  function markCopied(button, label = 'Скопировано') {
    const textEl = button.querySelector('span');
    if (!textEl) return;
    if (!button.dataset.originalLabel) button.dataset.originalLabel = textEl.textContent;
    if (button._copyTimer) clearTimeout(button._copyTimer);
    textEl.textContent = label;
    button.classList.add('is-copied');
    button._copyTimer = setTimeout(() => {
      button.classList.remove('is-copied');
      textEl.textContent = button.dataset.originalLabel;
    }, 1900);
  }

  /* ---------- Тема ---------- */
  const themeToggle = $('#themeToggle');
  function syncThemeButton() {
    if (!themeToggle) return;
    const isLight = root.getAttribute('data-theme') === 'light';
    themeToggle.setAttribute('aria-label', isLight ? 'Переключить на тёмную тему' : 'Переключить на светлую тему');
    themeToggle.setAttribute('title', isLight ? 'Тёмная тема' : 'Светлая тема');
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', isLight ? '#F4F1E8' : '#090B0F');
  }
  if (themeToggle) {
    syncThemeButton();
    themeToggle.addEventListener('click', () => {
      const next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('aiweb-theme', next); } catch (error) {}
      syncThemeButton();
    });
  }

  /* ---------- Мобильное меню ---------- */
  const menuToggle = $('#menuToggle');
  const mobileMenu = $('#mobileMenu');
  function setMenu(open) {
    if (!menuToggle || !mobileMenu) return;
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    mobileMenu.hidden = !open;
    document.body.classList.toggle('menu-open', open);
  }
  if (menuToggle && mobileMenu) {
    menuToggle.addEventListener('click', () => setMenu(mobileMenu.hidden));
    $$('a', mobileMenu).forEach((link) => link.addEventListener('click', () => setMenu(false)));
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !mobileMenu.hidden) {
        setMenu(false);
        menuToggle.focus();
      }
    });
    window.addEventListener('resize', () => {
      if (window.innerWidth > 1080 && !mobileMenu.hidden) setMenu(false);
    });
  }

  /* ---------- Скролл: шапка, прогресс, кнопка «наверх» ---------- */
  const header = $('#siteHeader');
  const progress = $('#scrollProgress');
  const toTop = $('#toTop');
  function onScroll() {
    const y = window.scrollY || root.scrollTop;
    if (header) header.classList.toggle('is-scrolled', y > 12);
    const max = root.scrollHeight - window.innerHeight;
    if (progress) progress.style.width = (max > 0 ? Math.min(100, (y / max) * 100) : 0) + '%';
    if (toTop) toTop.classList.toggle('is-visible', y > 700);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();
  if (toTop) {
    toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }));
  }

  /* ---------- Появление блоков и счётчики ---------- */
  const revealEls = $$('.reveal');
  if (reduceMotion || !('IntersectionObserver' in window)) {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  } else {
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -6% 0px' });
    revealEls.forEach((el) => revealObserver.observe(el));
  }

  const counters = $$('[data-count]');
  if (!reduceMotion && counters.length && 'IntersectionObserver' in window) {
    counters.forEach((el) => { el.textContent = '0'; });
    const counterObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        observer.unobserve(el);
        const target = parseInt(el.dataset.count, 10) || 0;
        const duration = 900;
        const started = performance.now();
        const tick = (now) => {
          const part = Math.min(1, (now - started) / duration);
          const eased = 1 - Math.pow(1 - part, 3);
          el.textContent = String(Math.round(target * eased));
          if (part < 1) requestAnimationFrame(tick);
          else el.textContent = String(target);
        };
        requestAnimationFrame(tick);
      });
    }, { threshold: 0.5 });
    counters.forEach((el) => counterObserver.observe(el));
  }

  /* ---------- Активный пункт навигации ---------- */
  const navLinks = $$('.nav .nav-link');
  const navPairs = navLinks
    .map((link) => ({ link, section: $(link.getAttribute('href')) }))
    .filter((pair) => pair.section);
  if (navPairs.length && 'IntersectionObserver' in window) {
    const navObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        navLinks.forEach((link) => link.classList.remove('is-active'));
        const match = navPairs.find((pair) => pair.section === entry.target);
        if (match) match.link.classList.add('is-active');
      });
    }, { rootMargin: '-42% 0px -52% 0px', threshold: 0 });
    navPairs.forEach((pair) => navObserver.observe(pair.section));
  }

  /* ---------- Hero: ИИ пишет код ---------- */
  const CODE_LINES = [
    [['export ', 'kw'], ['function ', 'kw'], ['Hero', 'fn'], ['() {', 'p']],
    [['  return (', 'p']],
    [['    <', 'tag'], ['section', 'tag'], [' ', 'p'], ['className', 'attr'], ['=', 'p'], ['"hero"', 'str'], ['>', 'tag']],
    [['      <', 'tag'], ['span', 'tag'], [' ', 'p'], ['className', 'attr'], ['=', 'p'], ['"badge"', 'str'], ['>', 'tag'], ['Новое меню', 'txt'], ['</', 'tag'], ['span', 'tag'], ['>', 'tag']],
    [['      <', 'tag'], ['h1', 'tag'], ['>', 'tag'], ['Кофе, который будит город', 'txt'], ['</', 'tag'], ['h1', 'tag'], ['>', 'tag']],
    [['      <', 'tag'], ['p', 'tag'], ['>', 'tag'], ['Обжарка по четвергам. Уютно. Вкусно.', 'txt'], ['</', 'tag'], ['p', 'tag'], ['>', 'tag']],
    [['      <', 'tag'], ['button', 'tag'], [' ', 'p'], ['className', 'attr'], ['=', 'p'], ['"cta"', 'str'], ['>', 'tag'], ['Забронировать стол', 'txt'], ['</', 'tag'], ['button', 'tag'], ['>', 'tag']],
    [['    </', 'tag'], ['section', 'tag'], ['>', 'tag']],
    [['  );', 'p']],
    [['}', 'p']]
  ];
  const lineEnds = [];
  let totalChars = 0;
  CODE_LINES.forEach((line, index) => {
    if (index > 0) totalChars += 1;
    totalChars += line.reduce((sum, token) => sum + token[0].length, 0);
    lineEnds.push(totalChars);
  });

  function renderCode(limit) {
    let left = limit;
    let out = '';
    for (let i = 0; i < CODE_LINES.length; i += 1) {
      if (i > 0) {
        if (left <= 0) break;
        out += '\n';
        left -= 1;
      }
      const tokens = CODE_LINES[i];
      for (let j = 0; j < tokens.length; j += 1) {
        if (left <= 0) break;
        const part = tokens[j][0].slice(0, left);
        left -= part.length;
        out += '<span class="tok-' + tokens[j][1] + '">' + escapeHtml(part) + '</span>';
      }
    }
    return out;
  }

  const heroEditor = $('#heroEditor');
  const heroCode = $('#heroCode');
  const aiBadgeText = $('#aiBadgeText');
  const heroStatus = $('#heroStatus');
  const previewSite = $('#previewSite');
  const previewLiveText = $('#previewLive span');
  const pvEls = {
    badge: $('[data-pv="badge"]'),
    title: $('[data-pv="title"]'),
    text: $('[data-pv="text"]'),
    button: $('[data-pv="button"]')
  };

  if (heroEditor && heroCode) {
    let heroChars = 0;
    let heroTimer = null;
    const pvSteps = [
      ['badge', lineEnds[3]],
      ['title', lineEnds[4]],
      ['text', lineEnds[5]],
      ['button', lineEnds[6]]
    ];

    const syncHero = (chars) => {
      pvSteps.forEach(([key, end]) => {
        if (pvEls[key]) pvEls[key].classList.toggle('is-shown', chars >= end);
      });
      let status = 'Анализирую задачу';
      if (chars >= lineEnds[7]) status = 'Финальные штрихи';
      else if (chars >= lineEnds[3]) status = 'Пишу код и проверяю';
      else if (chars >= lineEnds[1]) status = 'Собираю структуру';
      if (heroStatus) heroStatus.textContent = status;
    };

    const finishHero = () => {
      heroEditor.dataset.state = 'done';
      if (aiBadgeText) aiBadgeText.textContent = 'Готово';
      if (heroStatus) heroStatus.textContent = 'Код готов к ревью';
      if (previewLiveText) previewLiveText.textContent = 'live';
      if (previewSite) previewSite.classList.add('is-shown');
      Object.values(pvEls).forEach((el) => { if (el) el.classList.add('is-shown'); });
    };

    const heroReset = () => {
      heroEditor.dataset.state = 'writing';
      if (aiBadgeText) aiBadgeText.textContent = 'ИИ пишет';
      if (previewLiveText) previewLiveText.textContent = 'сборка';
      if (previewSite) previewSite.classList.remove('is-shown');
      Object.values(pvEls).forEach((el) => { if (el) el.classList.remove('is-shown'); });
      heroChars = 0;
      heroCode.innerHTML = '<span class="code-caret"></span>';
      if (heroStatus) heroStatus.textContent = 'Анализирую задачу';
    };

    const heroTick = () => {
      heroChars = Math.min(totalChars, heroChars + 2);
      heroCode.innerHTML = renderCode(heroChars) + '<span class="code-caret"></span>';
      syncHero(heroChars);
      if (heroChars >= totalChars) {
        finishHero();
        heroTimer = setTimeout(startHero, 3800);
      } else {
        heroTimer = setTimeout(heroTick, 16);
      }
    };

    function startHero() {
      if (heroTimer) clearTimeout(heroTimer);
      heroReset();
      heroTimer = setTimeout(heroTick, 420);
    }

    if (reduceMotion) {
      heroCode.innerHTML = renderCode(totalChars);
      syncHero(totalChars);
      finishHero();
    } else {
      startHero();
    }
  }

  /* ---------- Подсветка карточек за курсором ---------- */
  if (!reduceMotion && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    $$('.cap-card').forEach((card) => {
      card.addEventListener('pointermove', (event) => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', ((event.clientX - rect.left) / rect.width * 100).toFixed(1) + '%');
        card.style.setProperty('--my', ((event.clientY - rect.top) / rect.height * 100).toFixed(1) + '%');
      });
    });
  }

  /* ---------- Фильтры (сценарии и инструменты) ---------- */
  function initFilter(options) {
    const buttons = $$(options.buttonSelector);
    const items = $$(options.itemSelector);
    const countEl = $(options.countSelector);
    if (!buttons.length || !items.length) return;

    buttons.forEach((button) => {
      button.addEventListener('click', () => {
        const filter = button.dataset[options.dataKey];
        buttons.forEach((btn) => {
          const active = btn === button;
          btn.classList.toggle('is-active', active);
          btn.setAttribute('aria-pressed', String(active));
        });
        let visibleCount = 0;
        items.forEach((item) => {
          const cats = (item.dataset.cat || '').split(/\s+/);
          const show = filter === 'all' || cats.includes(filter);
          item.hidden = !show;
          if (show) {
            visibleCount += 1;
            if (!reduceMotion && typeof item.animate === 'function') {
              item.animate(
                [
                  { opacity: 0, transform: 'translateY(10px) scale(.985)' },
                  { opacity: 1, transform: 'translateY(0) scale(1)' }
                ],
                { duration: 320, delay: Math.min(visibleCount * 35, 175), easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }
              );
            }
          }
        });
        if (countEl) countEl.textContent = String(visibleCount);
      });
    });
  }

  initFilter({
    buttonSelector: '[data-cap-filter]',
    itemSelector: '#capGrid .cap-card',
    countSelector: '#capCount',
    dataKey: 'capFilter'
  });
  initFilter({
    buttonSelector: '[data-tool-filter]',
    itemSelector: '#toolsGrid .tool-card',
    countSelector: '#toolCount',
    dataKey: 'toolFilter'
  });

  /* ---------- Процесс: вкладки-шаги ---------- */
  const wfTabs = $$('.wf-tab');
  const wfPanels = $$('.wf-panel');
  const wfCurrent = $('#wfCurrent');
  const wfProgressBar = $('#wfProgressBar');
  const wfPrev = $('#wfPrev');
  const wfNext = $('#wfNext');
  let wfIndex = 0;

  function activateWf(index, focusTab = false) {
    if (!wfTabs.length) return;
    wfIndex = Math.max(0, Math.min(wfTabs.length - 1, index));
    wfTabs.forEach((tab, i) => {
      const active = i === wfIndex;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      if (active && focusTab) tab.focus();
    });
    wfPanels.forEach((panel, i) => {
      const active = i === wfIndex;
      panel.hidden = !active;
      panel.classList.toggle('is-active', active);
    });
    if (wfCurrent) wfCurrent.textContent = String(wfIndex + 1);
    if (wfProgressBar) wfProgressBar.style.width = (((wfIndex + 1) / wfTabs.length) * 100) + '%';
    if (wfPrev) wfPrev.disabled = wfIndex === 0;
    if (wfNext) wfNext.disabled = wfIndex === wfTabs.length - 1;
  }

  wfTabs.forEach((tab, i) => {
    tab.addEventListener('click', () => activateWf(i));
    tab.addEventListener('keydown', (event) => {
      let next = null;
      if (event.key === 'ArrowDown' || event.key === 'ArrowRight') next = wfIndex + 1;
      else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') next = wfIndex - 1;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = wfTabs.length - 1;
      if (next === null) return;
      event.preventDefault();
      activateWf(next, true);
    });
  });
  if (wfPrev) wfPrev.addEventListener('click', () => activateWf(wfIndex - 1));
  if (wfNext) wfNext.addEventListener('click', () => activateWf(wfIndex + 1));
  activateWf(0);

  /* ---------- Копирование промптов из блоков «Процесс» ---------- */
  $$('.copy-btn[data-copy-target]').forEach((button) => {
    button.addEventListener('click', () => {
      const target = document.getElementById(button.dataset.copyTarget);
      if (!target) return;
      copyText(target.textContent.trim())
        .then(() => {
          markCopied(button);
          showToast('Промпт скопирован в буфер обмена');
        })
        .catch(() => showToast('Не удалось скопировать — выделите текст вручную', 3000));
    });
  });

  /* ---------- Промпт-лаборатория ---------- */
  const ROLES = {
    frontend: {
      label: 'Frontend-разработчик',
      line: 'Ты — senior frontend-разработчик. Ты пишешь чистый семантический код, думаешь о доступности и не добавляешь зависимости без необходимости.'
    },
    designer: {
      label: 'UI/UX-дизайнер',
      line: 'Ты — UI/UX-дизайнер. Ты мыслишь структурой, иерархией и сценариями пользователя, а не только красивыми картинками.'
    },
    qa: {
      label: 'QA-инженер',
      line: 'Ты — QA-инженер. Ты замечаешь крайние случаи, формулируешь проверяемые ожидания и не пропускаешь баги в релиз.'
    },
    copywriter: {
      label: 'Копирайтер и редактор',
      line: 'Ты — копирайтер и редактор. Ты пишешь коротко, конкретно и в голосе бренда, без канцелярита и клише.'
    },
    analyst: {
      label: 'Продакт-аналитик',
      line: 'Ты — продакт-аналитик. Ты опираешься на метрики, формулируешь гипотезы и отличаешь корреляцию от причины.'
    }
  };

  const TASKS = {
    component: {
      label: 'Сверстать компонент',
      goal: 'Сверстай адаптивный компонент «карточка товара» для интернет-магазина.',
      reqs: [
        'Семантическая разметка и доступность: контраст, focus-visible, aria-атрибуты.',
        'Адаптивность от 360px: мобильная и десктопная раскладка.',
        'Состояния: обычное, hover, focus, disabled и загрузка.'
      ],
      format: 'Готовый код одним блоком и короткое объяснение ключевых решений.',
      checks: [
        'Корректно ли поведение на узких экранах?',
        'Есть ли alt-тексты и подписи у интерактивных элементов?',
        'Не ломается ли вёрстка при длинном названии товара?'
      ],
      avoid: 'Не используй тяжёлые библиотеки и инлайн-стили, если задачу решает нативный HTML и CSS.'
    },
    concept: {
      label: 'Придумать концепцию',
      goal: 'Предложи концепцию первого экрана для лендинга нового продукта.',
      reqs: [
        'Три разных направления: смелое, минималистичное и премиальное.',
        'Для каждого — идея, палитра, шрифтовая пара и структура первого экрана.',
        'Учти целевую аудиторию и одно главное действие пользователя.'
      ],
      format: 'Сравнительная таблица трёх концепций и рекомендация, какой вариант выбрать и почему.',
      checks: [
        'Понятен ли оффер за первые 5 секунд?',
        'Есть ли один явный призыв к действию?',
        'Выдержана ли визуальная иерархия?'
      ],
      avoid: 'Не предлагай шаблонные фиолетовые градиенты, стоковые улыбки и карусели ради каруселей.'
    },
    text: {
      label: 'Написать текст',
      goal: 'Напиши тексты для лендинга: заголовок, подзаголовок, три преимущества и подписи к кнопкам.',
      reqs: [
        'Говори о выгоде пользователя, а не о характеристиках продукта.',
        'Держи один тон голоса: уверенный, тёплый, без канцелярита.',
        'Дай по два варианта заголовка и главной кнопки.'
      ],
      format: 'Структурированный список по блокам страницы.',
      checks: [
        'Нет ли общих слов вроде «качественно» и «инновационно»?',
        'Понятен ли оффер без дополнительного контекста?',
        'Не длиннее ли заголовок девяти слов?'
      ],
      avoid: 'Не используй восклицательные знаки, клише и обещания, которые нельзя подтвердить.'
    },
    bug: {
      label: 'Найти баг',
      goal: 'Найди причину бага и предложи исправление: [вставь код и опиши симптом].',
      reqs: [
        'Сначала перечисли три самые вероятные гипотезы, затем проверь каждую.',
        'Объясни, как воспроизвести проблему минимальным числом шагов.',
        'Предложи точечное исправление и тест, который не даст багу вернуться.'
      ],
      format: 'Гипотезы → проверка → патч → тест.',
      checks: [
        'Воспроизводится ли баг по описанию?',
        'Не ломает ли исправление соседние сценарии?',
        'Есть ли тест на регресс?'
      ],
      avoid: 'Не переписывай весь файл, если достаточно точечного изменения.'
    },
    tests: {
      label: 'Спроектировать тесты',
      goal: 'Составь план тестирования и набор проверок для ключевого пользовательского сценария.',
      reqs: [
        'Раздели проверки на позитивные, негативные и граничные случаи.',
        'Для каждой проверки укажи ожидаемый результат.',
        'Отдельно отметь, что нельзя проверить автоматически.'
      ],
      format: 'Таблица тест-кейсов и короткий список ручных проверок.',
      checks: [
        'Покрыты ли пустые значения, ошибки сети и повторная отправка?',
        'Понятно ли, что считать успешным результатом?',
        'Нет ли дублирующихся проверок?'
      ],
      avoid: 'Не придумывай инструменты, которых нет в проекте: используй стек, указанный в контексте.'
    },
    a11y: {
      label: 'Проверить доступность',
      goal: 'Проверь интерфейс на доступность по WCAG 2.2 AA и составь план исправлений.',
      reqs: [
        'Пройдись по контрасту, клавиатурной навигации, фокусу, alt-текстам и ARIA.',
        'Раздели проблемы на критичные и незначительные.',
        'Для каждой проблемы дай конкретное исправление в коде.'
      ],
      format: 'Таблица «проблема → критичность → как исправить».',
      checks: [
        'Можно ли пользоваться интерфейсом только с клавиатуры?',
        'Виден ли фокус на каждом интерактивном элементе?',
        'Есть ли понятные подписи у форм и иконок?'
      ],
      avoid: 'Не добавляй ARIA-роли, если хватает нативных HTML-элементов.'
    },
    growth: {
      label: 'Улучшить метрики',
      goal: 'Предложи план улучшения ключевой метрики лендинга.',
      reqs: [
        'Сформулируй три гипотезы с ожидаемым эффектом и способом проверки.',
        'Для каждой укажи метрику успеха и минимальный срок теста.',
        'Отдели быстрые правки от серьёзных изменений.'
      ],
      format: 'Таблица гипотез и план действий на две недели.',
      checks: [
        'У каждой гипотезы есть измеримый результат?',
        'Можно ли проверить её без большого бюджета?',
        'Не противоречат ли гипотезы друг другу?'
      ],
      avoid: 'Не предлагай изменения «на вкус» без метрики и критерия остановки.'
    },
    docs: {
      label: 'Собрать документацию',
      goal: 'Собери понятную документацию для проекта: README, быстрый старт и основные правила.',
      reqs: [
        'Структура: что это, зачем, как запустить, как устроено, как внести вклад.',
        'Пиши для нового участника команды, который видит проект впервые.',
        'Добавь примеры команд и короткий чек-лист перед первым пул-реквестом.'
      ],
      format: 'Готовый текст README в Markdown.',
      checks: [
        'Сможет ли новичок запустить проект по инструкции?',
        'Нет ли ссылок на несуществующие файлы и команды?',
        'Не устарела ли информация?'
      ],
      avoid: 'Не пересказывай каждую строку кода — объясняй смысл и договорённости.'
    },
    visual: {
      label: 'Придумать визуал',
      goal: 'Составь ТЗ для генерации серии иллюстраций (иконок, баннеров) в едином стиле.',
      reqs: [
        'Опиши стиль: настроение, палитра, композиция, свет, уровень детализации.',
        'Подготовь 3–4 готовых промпта с едиными персонажами или объектами.',
        'Укажи нужные аспекты и формат, а также то, чего на изображении быть не должно.'
      ],
      format: 'Мини-гайд по стилю и список готовых промптов.',
      checks: [
        'Серия выглядит как один набор?',
        'Нет ли текста и лишних деталей на изображении?',
        'Подходит ли визуал аудитории и площадке?'
      ],
      avoid: 'Не копируй стиль конкретного живого художника и не используй чужие логотипы.'
    }
  };

  const SAMPLES = [
    { key: 'component', role: 'frontend', task: 'component', context: 'Лендинг для кофейни у дома: тёмная тема, меню, форма брони столика. Стек — HTML, CSS и немного JavaScript.' },
    { key: 'concept', role: 'designer', task: 'concept', context: 'Сервис доставки полезных завтраков для занятых людей в большом городе. Нужен первый экран, который объясняет ценность за 5 секунд.' },
    { key: 'text', role: 'copywriter', task: 'text', context: 'Онлайн-школа английского для взрослых. Тон — дружелюбный и уверенный, без обещаний выучить язык за неделю.' },
    { key: 'tests', role: 'qa', task: 'tests', context: 'Форма оформления заказа в интернет-магазине керамики: имя, телефон, адрес, промокод и оплата.' },
    { key: 'bug', role: 'frontend', task: 'bug', context: 'В мобильном меню после клика по ссылке остаётся открытым оверлей. Стек: React и CSS-модули.' },
    { key: 'growth', role: 'analyst', task: 'growth', context: 'Лендинг онлайн-курса по фотографии. Трафик из соцсетей, конверсия в заявку 2,1%, средний чек 12 000 ₽.' },
    { key: 'visual', role: 'designer', task: 'visual', context: 'Серия иллюстраций для блога о финансовой грамотности: плоский стиль, тёплые оттенки, без стоковых персонажей.' },
    { key: 'docs', role: 'copywriter', task: 'docs', context: 'Open-source библиотека UI-компонентов на React. Нужно понятное README для новых контрибьюторов.' },
    { key: 'a11y', role: 'qa', task: 'a11y', context: 'Страница тарифов SaaS-сервиса: три карточки, переключатель месяц/год и кнопки оплаты.' }
  ];

  const promptForm = $('#promptForm');
  const labRole = $('#labRole');
  const labTask = $('#labTask');
  const labContext = $('#labContext');
  const contextCount = $('#contextCount');
  const optChecks = $('#optChecks');
  const optPlan = $('#optPlan');
  const optQuestions = $('#optQuestions');
  const promptOutput = $('#promptOutput');
  const promptChars = $('#promptChars');
  const promptBadge = $('#promptBadge');
  const copyPrompt = $('#copyPrompt');
  const randomPrompt = $('#randomPrompt');
  let currentPrompt = '';
  let hasRenderedPrompt = false;
  let promptTimer = null;
  let lastSampleKey = '';

  function updateContextCount() {
    if (contextCount && labContext) contextCount.textContent = String(labContext.value.length);
  }

  function buildPromptData(roleKey, taskKey, context, options) {
    const role = ROLES[roleKey] || ROLES.frontend;
    const task = TASKS[taskKey] || TASKS.component;
    const contextText = (context || '').trim() || 'Уточни у меня ключевые детали проекта, если их не хватает для качественного результата.';
    const sections = [];
    let roleLine = role.line;
    if (options.questions) roleLine += ' Если вводных не хватает, сначала задай до 3 уточняющих вопросов.';
    sections.push({ label: 'РОЛЬ', text: roleLine });
    sections.push({ label: 'ЗАДАЧА', text: task.goal });
    sections.push({ label: 'КОНТЕКСТ', text: contextText });
    const reqs = task.reqs.slice();
    if (options.plan) reqs.unshift('Сначала предложи краткий план из 3–5 шагов, затем переходи к результату.');
    sections.push({ label: 'ТРЕБОВАНИЯ', items: reqs });
    sections.push({ label: 'ФОРМАТ ОТВЕТА', text: task.format });
    if (options.checks) sections.push({ label: 'КРИТЕРИИ ПРИЁМКИ', items: task.checks });
    sections.push({ label: 'ЧЕГО НЕ ДЕЛАТЬ', text: task.avoid });
    const plain = sections
      .map((section) => section.label + '\n' + (section.items ? section.items.map((item) => '— ' + item).join('\n') : section.text))
      .join('\n\n');
    return { sections, plain };
  }

  function renderPromptHtml(data) {
    return data.sections.map((section) => {
      const label = '<span class="p-label">' + escapeHtml(section.label) + '</span>';
      if (section.items) {
        return '<div class="p-section">' + label + '<ul class="p-list">' + section.items.map((item) => '<li>' + escapeHtml(item) + '</li>').join('') + '</ul></div>';
      }
      return '<div class="p-section">' + label + '<p class="p-text">' + escapeHtml(section.text) + '</p></div>';
    }).join('');
  }

  function generatePrompt(animate) {
    if (!promptForm || !promptOutput) return;
    const data = buildPromptData(labRole.value, labTask.value, labContext.value, {
      checks: optChecks.checked,
      plan: optPlan.checked,
      questions: optQuestions.checked
    });
    currentPrompt = data.plain;

    const apply = () => {
      promptOutput.innerHTML = renderPromptHtml(data);
      if (promptChars) promptChars.textContent = String(data.plain.length);
      if (promptBadge) promptBadge.textContent = 'готов к работе';
      promptOutput.classList.remove('is-refreshing');
      promptOutput.scrollTop = 0;
    };

    if (promptTimer) {
      clearTimeout(promptTimer);
      promptTimer = null;
    }
    promptOutput.classList.remove('is-refreshing');

    if (!animate || !hasRenderedPrompt || reduceMotion) {
      apply();
      hasRenderedPrompt = true;
      return;
    }

    promptOutput.classList.add('is-refreshing');
    if (promptBadge) promptBadge.textContent = 'генерирую…';
    promptTimer = setTimeout(apply, 180);
  }

  function loadSample(sample, focusPanel = false) {
    if (!sample || !labRole || !labTask) return;
    labRole.value = sample.role;
    labTask.value = sample.task;
    if (labContext) labContext.value = sample.context;
    updateContextCount();
    generatePrompt(true);
    if (focusPanel) {
      const labSection = $('#lab');
      if (labSection) labSection.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      showToast('Промпт для задачи «' + TASKS[sample.task].label + '» готов', 2800);
    }
  }

  if (promptForm) {
    generatePrompt(false);
    updateContextCount();

    promptForm.addEventListener('submit', (event) => {
      event.preventDefault();
      generatePrompt(true);
    });

    if (labContext) {
      labContext.addEventListener('input', updateContextCount);
    }

    if (copyPrompt) {
      copyPrompt.addEventListener('click', () => {
        if (!currentPrompt) generatePrompt(false);
        copyText(currentPrompt)
          .then(() => {
            markCopied(copyPrompt);
            showToast('Промпт скопирован в буфер обмена');
          })
          .catch(() => showToast('Не удалось скопировать — выделите текст в консоли вручную', 3000));
      });
    }

    if (randomPrompt) {
      randomPrompt.addEventListener('click', () => {
        const available = SAMPLES.filter((sample) => sample.key !== lastSampleKey && ROLES[sample.role] && TASKS[sample.task]);
        const sample = available[Math.floor(Math.random() * available.length)] || SAMPLES[0];
        lastSampleKey = sample.key;
        loadSample(sample, false);
        const icon = randomPrompt.querySelector('.icon');
        if (icon && !reduceMotion && typeof icon.animate === 'function') {
          icon.animate(
            [{ transform: 'rotate(0deg)' }, { transform: 'rotate(180deg)' }],
            { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' }
          );
        }
        showToast('Пример загружен: ' + ROLES[sample.role].label.toLowerCase() + ' → ' + TASKS[sample.task].label.toLowerCase(), 2400);
      });
    }
  }

  $$('.cap-link').forEach((button) => {
    button.addEventListener('click', () => {
      const preferred = SAMPLES.find((sample) => sample.key === button.dataset.sample);
      const sample = preferred || SAMPLES.find((item) => item.role === button.dataset.role && item.task === button.dataset.task);
      if (sample) loadSample(sample, true);
    });
  });

  /* ---------- Аккордеоны: мифы и FAQ ---------- */
  $$('.myth').forEach((myth) => {
    const button = $('.myth-toggle', myth);
    const body = $('.myth-body', myth);
    if (!button || !body) return;
    button.addEventListener('click', () => {
      const open = !myth.classList.contains('is-open');
      myth.classList.toggle('is-open', open);
      button.setAttribute('aria-expanded', String(open));
      body.setAttribute('aria-hidden', String(!open));
    });
  });

  $$('.faq-item').forEach((item) => {
    const button = $('.faq-q', item);
    const answer = $('.faq-a', item);
    if (!button || !answer) return;
    button.addEventListener('click', () => {
      const open = !item.classList.contains('is-open');
      item.classList.toggle('is-open', open);
      button.setAttribute('aria-expanded', String(open));
      answer.setAttribute('aria-hidden', String(!open));
    });
  });

  /* ---------- Год в подвале ---------- */
  const yearEl = $('#year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
})();
