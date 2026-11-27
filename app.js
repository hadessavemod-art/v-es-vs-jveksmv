/**
 * Логика веб-приложения Путеводитель МБОУ СОШ №60
 * Версия 3.0 (Финал: корректные ошибки входа, дата, динамический статус дня, ультракомпактное расписание, адрес Дузенко 14А)
 */

document.addEventListener('DOMContentLoaded', () => {
  const authScreen = document.getElementById('auth-screen');
  const appScreen = document.getElementById('app-screen');
  const loginForm = document.getElementById('login-form');
  const phoneInput = document.getElementById('phone-input');
  const passwordInput = document.getElementById('password-input');
  const authError = document.getElementById('auth-error');
  const loginSpinner = document.getElementById('login-spinner');
  
  const themeToggle = document.getElementById('theme-toggle');
  const classSelect = document.getElementById('class-select');
  const logoutBtn = document.getElementById('logout-btn');
  const dayTabs = document.getElementById('day-tabs');
  const toggleTodayBtn = document.getElementById('toggle-view-today');
  const toggleWeekBtn = document.getElementById('toggle-view-week');
  const scheduleVerticalContainer = document.getElementById('schedule-vertical-container');
  
  const teacherSearch = document.getElementById('teacher-search');
  const subjectFilters = document.getElementById('subject-filters');
  const teachersCountInfo = document.getElementById('teachers-count-info');
  const teachersContainer = document.getElementById('teachers-container');

  const cookieBanner = document.getElementById('cookie-banner');
  const acceptCookieBtn = document.getElementById('accept-cookie-btn');

  let activeDay = new Date().getDay();
  if (activeDay === 0 || activeDay === 6) activeDay = 1;

  let currentSelectedClass = localStorage.getItem('selectedClass') || '9В';
  let currentScheduleView = 'today';
  let currentSubjectFilter = 'ALL';
  let timerInterval = null;

  // Инициализация темы
  const savedTheme = localStorage.getItem('theme') || 'light';
  document.documentElement.setAttribute('data-theme', savedTheme);
  updateThemeIcons(savedTheme);

  // Проверка сохраненной сессии
  checkAuthSession();

  // ИСПРАВЛЕНИЕ 1: Авторизация с точной обработкой HTTP 401 и сетевых ошибок
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    showAuthError('');
    loginSpinner.classList.remove('hidden');

    const phone = phoneInput.value.trim();
    const password = passwordInput.value.trim();

    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, password })
      });

      if (response.status === 401) {
        showAuthError('Неверный логин или пароль');
      } else if (!response.ok) {
        showAuthError('Ошибка сервера при авторизации. Попробуйте позже.');
      } else {
        const data = await response.json();
        if (data.success) {
          authScreen.classList.add('hidden');
          appScreen.classList.remove('hidden');
          initApp();
        } else {
          showAuthError(data.message || 'Неверный логин или пароль');
        }
      }
    } catch (err) {
      // Локальная проверка при отсутствии backend
      const rawPhone = phone.replace(/\D/g, '');
      if ((rawPhone === '79000000000' || phone === '+7 (900) 000-00-00') && password === 'admin123') {
        authScreen.classList.add('hidden');
        appScreen.classList.remove('hidden');
        initApp();
      } else if (rawPhone === '79000000000' || phone === '+7 (900) 000-00-00') {
        showAuthError('Неверный логин или пароль');
      } else {
        showAuthError('Ошибка подключения к серверу авторизации');
      }
    } finally {
      loginSpinner.classList.add('hidden');
    }
  });

  function showAuthError(msg) {
    if (!msg) {
      authError.style.display = 'none';
      authError.textContent = '';
    } else {
      authError.style.display = 'block';
      authError.textContent = msg;
    }
  }

  function checkAuthSession() {
    const isLoggedIn = localStorage.getItem('isLoggedIn') === 'true';
    if (isLoggedIn) {
      authScreen.classList.add('hidden');
      appScreen.classList.remove('hidden');
      initApp();
    }
  }

  // Переключение темы
  themeToggle.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('theme', next);
    updateThemeIcons(next);
  });

  function updateThemeIcons(theme) {
    const sun = themeToggle.querySelector('.sun-icon');
    const moon = themeToggle.querySelector('.moon-icon');
    if (theme === 'dark') {
      sun.classList.add('hidden');
      moon.classList.remove('hidden');
    } else {
      sun.classList.remove('hidden');
      moon.classList.add('hidden');
    }
  }

  // Инициализация приложения
  function initApp() {
    localStorage.setItem('isLoggedIn', 'true');
    initClassSelect();
    renderScheduleView();
    filterAndRenderTeachers();
    startTimerAndStatusLoop();
    initYandexMap();
    checkCookieConsent();

    logoutBtn.addEventListener('click', () => {
      localStorage.removeItem('isLoggedIn');
      location.reload();
    });

    toggleTodayBtn.addEventListener('click', () => {
      currentScheduleView = 'today';
      toggleTodayBtn.classList.add('active');
      toggleWeekBtn.classList.remove('active');
      dayTabs.classList.remove('hidden');
      renderScheduleView();
    });

    toggleWeekBtn.addEventListener('click', () => {
      currentScheduleView = 'week';
      toggleWeekBtn.classList.add('active');
      toggleTodayBtn.classList.remove('active');
      dayTabs.classList.add('hidden');
      renderScheduleView();
    });

    dayTabs.addEventListener('click', (e) => {
      if (e.target.classList.contains('tab-btn')) {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        activeDay = parseInt(e.target.getAttribute('data-day'));
        if (currentScheduleView === 'today') renderScheduleView();
      }
    });

    teacherSearch.addEventListener('input', () => filterAndRenderTeachers());
    
    subjectFilters.addEventListener('click', (e) => {
      if (e.target.classList.contains('filter-chip')) {
        document.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
        e.target.classList.add('active');
        currentSubjectFilter = e.target.getAttribute('data-subject');
        filterAndRenderTeachers();
      }
    });
  }

  function initClassSelect() {
    classSelect.innerHTML = '';
    Object.keys(window.SCHOOL_DATA.classes).forEach(cls => {
      const opt = document.createElement('option');
      opt.value = cls;
      opt.textContent = `Класс ${cls}`;
      if (cls === currentSelectedClass) opt.selected = true;
      classSelect.appendChild(opt);
    });

    classSelect.addEventListener('change', (e) => {
      currentSelectedClass = e.target.value;
      localStorage.setItem('selectedClass', currentSelectedClass);
      document.getElementById('user-display-class').textContent = `Класс ${currentSelectedClass}`;
      renderScheduleView();
      startTimerAndStatusLoop();
    });
  }

  // ИСПРАВЛЕНИЕ 4: Компактное расписание уроков
  function renderScheduleView() {
    scheduleVerticalContainer.innerHTML = '';
    const classData = window.SCHOOL_DATA.classes[currentSelectedClass];

    if (!classData || !classData.schedule) {
      scheduleVerticalContainer.innerHTML = `<div style="padding:16px; text-align:center; color:var(--text-secondary); font-size:13px;">Расписание уточняется</div>`;
      return;
    }

    if (currentScheduleView === 'today') {
      document.querySelectorAll('.tab-btn').forEach(b => {
        if (parseInt(b.getAttribute('data-day')) === activeDay) b.classList.add('active');
        else b.classList.remove('active');
      });

      renderCompactDayLessons(classData.schedule[activeDay], scheduleVerticalContainer);
    } else {
      const dayNames = { 1: "Понедельник", 2: "Вторник", 3: "Среда", 4: "Четверг", 5: "Пятница" };
      for (let dayNum = 1; dayNum <= 5; dayNum++) {
        const dayBlock = document.createElement('div');
        dayBlock.className = 'schedule-day-block';

        const dayTitle = document.createElement('div');
        dayTitle.className = 'schedule-day-title';
        const lessonCount = classData.schedule[dayNum] ? classData.schedule[dayNum].length : 0;
        dayTitle.innerHTML = `<span>${dayNames[dayNum]}</span> <span style="font-size:11px; font-weight:600; color:var(--text-secondary)">${lessonCount} уроков</span>`;
        dayBlock.appendChild(dayTitle);

        const dayList = document.createElement('div');
        dayList.className = 'schedule-vertical-list';
        renderCompactDayLessons(classData.schedule[dayNum], dayList);

        dayBlock.appendChild(dayList);
        scheduleVerticalContainer.appendChild(dayBlock);
      }
    }
  }

  function renderCompactDayLessons(lessons, container) {
    if (!lessons || lessons.length === 0) {
      container.innerHTML += `<div style="padding:10px; text-align:center; color:var(--text-secondary); font-size:12px;">Уроков нет</div>`;
      return;
    }

    const bells = window.SCHOOL_DATA.bells;

    lessons.forEach((l, index) => {
      const bell = bells.find(b => b.num === l.num);
      const timeStr = bell ? `${bell.start}–${bell.end}` : '';

      const row = document.createElement('div');
      row.className = 'compact-lesson-row';
      row.setAttribute('data-num', l.num);

      row.innerHTML = `
        <div class="lesson-left">
          <div class="lesson-num-badge">${l.num}</div>
          <div class="lesson-main-info">
            <span class="compact-lesson-title">${l.subject}</span>
            <span class="compact-lesson-teacher">${l.teacher}</span>
          </div>
        </div>
        <div class="lesson-right">
          <span class="compact-lesson-time">${timeStr}</span>
          <span class="compact-lesson-room">Каб. ${l.room}</span>
        </div>
      `;
      container.appendChild(row);

      // Маленькая разделительная плашка перемены
      if (index < lessons.length - 1) {
        const nextBell = bells.find(b => b.num === lessons[index + 1].num);
        if (bell && nextBell) {
          const [eh, em] = bell.end.split(':').map(Number);
          const [sh, sm] = nextBell.start.split(':').map(Number);
          const breakMin = (sh * 60 + sm) - (eh * 60 + em);
          if (breakMin > 0) {
            const breakDiv = document.createElement('div');
            breakDiv.className = 'compact-break-divider';
            breakDiv.textContent = `перемена ${breakMin} мин`;
            container.appendChild(breakDiv);
          }
        }
      }
    });
  }

  // Фильтрация учителей
  function filterAndRenderTeachers() {
    const q = teacherSearch.value.trim().toLowerCase();
    const allTeachers = window.SCHOOL_DATA.teachers;

    const filtered = allTeachers.filter(t => {
      const matchesSearch = t.name.toLowerCase().includes(q) || 
                            t.role.toLowerCase().includes(q) || 
                            t.room.toLowerCase().includes(q);

      const matchesSubject = currentSubjectFilter === 'ALL' || 
                             (t.subjectCategory && t.subjectCategory.toLowerCase() === currentSubjectFilter.toLowerCase()) ||
                             t.role.toLowerCase().includes(currentSubjectFilter.toLowerCase());

      return matchesSearch && matchesSubject;
    });

    teachersCountInfo.textContent = `Преподавателей: ${filtered.length}`;
    teachersContainer.innerHTML = '';

    if (filtered.length === 0) {
      teachersContainer.innerHTML = `<div style="grid-column:1/-1; padding:16px; text-align:center; color:var(--text-secondary); font-size:13px;">Ничего не найдено</div>`;
      return;
    }

    filtered.forEach(t => {
      const card = document.createElement('div');
      card.className = 'teacher-card';
      card.innerHTML = `
        <div class="teacher-name">${t.name}</div>
        <div class="teacher-subject">${t.role}</div>
        <div class="teacher-room">Каб. ${t.room}</div>
      `;
      teachersContainer.appendChild(card);
    });
  }

  // ИСПРАВЛЕНИЯ 2 и 3: Автоматическая настоящая дата и динамический статус учебного дня
  function startTimerAndStatusLoop() {
    if (timerInterval) clearInterval(timerInterval);

    function tick() {
      const now = new Date();
      // Настоящая дата на русском языке для Asia/Novokuznetsk
      const dateOptions = { timeZone: window.SCHOOL_DATA.timezone, weekday: 'long', day: 'numeric', month: 'long' };
      const rawDateStr = now.toLocaleDateString('ru-RU', dateOptions);
      const formattedDateStr = rawDateStr.charAt(0).toUpperCase() + rawDateStr.slice(1);
      document.getElementById('current-date-str').textContent = formattedDateStr;

      // Часы и минуты для расчётов
      const timeOptions = { timeZone: window.SCHOOL_DATA.timezone, hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' };
      const timeStr = now.toLocaleTimeString('ru-RU', timeOptions);
      const [h, m, s] = timeStr.split(':').map(Number);
      const nowMin = h * 60 + m;

      const dayOfWeek = now.getDay(); // 0 = ВС, 6 = СБ, 1-5 = ПН-ПТ
      const classData = window.SCHOOL_DATA.classes[currentSelectedClass];
      const todayLessons = (classData && classData.schedule) ? classData.schedule[dayOfWeek] : null;

      const statusBadge = document.getElementById('day-status-badge');
      const timerLabel = document.getElementById('timer-state-label');
      const timerCountdown = document.getElementById('timer-countdown');
      const timerSubtext = document.getElementById('timer-subtext');
      const progressBar = document.getElementById('day-progress-fill');

      // Выходные дни (Суббота / Воскресенье)
      if (dayOfWeek === 0 || dayOfWeek === 6 || !todayLessons || todayLessons.length === 0) {
        statusBadge.textContent = "Выходной";
        statusBadge.className = "status-indicator weekend";
        timerLabel.textContent = "Учебных занятий нет";
        timerCountdown.textContent = "00:00:00";
        timerSubtext.textContent = "Отдыхайте! Занятия возобновятся в понедельник";
        progressBar.style.width = "0%";
        return;
      }

      const bells = window.SCHOOL_DATA.bells;
      const firstLessonNum = todayLessons[0].num;
      const lastLessonNum = todayLessons[todayLessons.length - 1].num;

      const firstBell = bells.find(b => b.num === firstLessonNum);
      const lastBell = bells.find(b => b.num === lastLessonNum);

      const [fSh, fSm] = firstBell.start.split(':').map(Number);
      const [lEh, lEm] = lastBell.end.split(':').map(Number);
      const dayStartMin = fSh * 60 + fSm;
      const dayEndMin = lEh * 60 + lEm;

      // 1. До начала первого урока
      if (nowMin < dayStartMin) {
        statusBadge.textContent = "Учебный день";
        statusBadge.className = "status-indicator";
        timerLabel.textContent = `До начала 1-го урока (${firstBell.start})`;
        const remSec = (dayStartMin - nowMin) * 60 - s;
        timerCountdown.textContent = formatSec(remSec);
        timerSubtext.textContent = `Первый предмет: ${todayLessons[0].subject}`;
        progressBar.style.width = "0%";
        return;
      }

      // 2. После последнего урока
      if (nowMin >= dayEndMin) {
        if (dayOfWeek === 5) { // Пятница после последнего урока
          statusBadge.textContent = "Выходные";
          statusBadge.className = "status-indicator weekend";
          timerLabel.textContent = "Учебная неделя завершена";
          timerCountdown.textContent = "00:00:00";
          timerSubtext.textContent = "Приятных выходных!";
        } else { // ПН-ЧТ после последнего урока
          statusBadge.textContent = "Учебный день завершён";
          statusBadge.className = "status-indicator ended";
          timerLabel.textContent = "Уроки на сегодня окончены";
          timerCountdown.textContent = "00:00:00";
          timerSubtext.textContent = "Хорошего вечера!";
        }
        progressBar.style.width = "100%";
        return;
      }

      // 3. Во время учебного дня (уроки и перемены)
      let currentLesson = null;
      let inBreak = false;
      let breakNextLesson = null;

      for (let i = 0; i < todayLessons.length; i++) {
        const l = todayLessons[i];
        const b = bells.find(x => x.num === l.num);
        const [sh, sm] = b.start.split(':').map(Number);
        const [eh, em] = b.end.split(':').map(Number);
        const startMin = sh * 60 + sm;
        const endMin = eh * 60 + em;

        if (nowMin >= startMin && nowMin < endMin) {
          currentLesson = { ...l, startMin, endMin, bell: b };
          break;
        }

        if (i < todayLessons.length - 1) {
          const nextL = todayLessons[i + 1];
          const nextB = bells.find(x => x.num === nextL.num);
          const [nSh, nSm] = nextB.start.split(':').map(Number);
          const nextStartMin = nSh * 60 + nSm;

          if (nowMin >= endMin && nowMin < nextStartMin) {
            inBreak = true;
            breakNextLesson = { ...nextL, nextStartMin, nextBell: nextB };
            break;
          }
        }
      }

      if (currentLesson) {
        statusBadge.textContent = "Учебный день";
        statusBadge.className = "status-indicator";
        timerLabel.textContent = `До конца ${currentLesson.num}-го урока (${currentLesson.subject})`;
        const remSec = (currentLesson.endMin - nowMin) * 60 - s;
        timerCountdown.textContent = formatSec(remSec);
        timerSubtext.textContent = `Кабинет ${currentLesson.room} • ${currentLesson.teacher}`;

        const pct = Math.min(100, Math.max(0, ((nowMin - dayStartMin) / (dayEndMin - dayStartMin)) * 100));
        progressBar.style.width = `${pct}%`;
      } else if (inBreak && breakNextLesson) {
        statusBadge.textContent = "Перемена";
        statusBadge.className = "status-indicator";
        timerLabel.textContent = `До начала ${breakNextLesson.num}-го урока осталось`;
        const remSec = (breakNextLesson.nextStartMin - nowMin) * 60 - s;
        timerCountdown.textContent = formatSec(remSec);
        timerSubtext.textContent = `Следующий предмет: ${breakNextLesson.subject} (каб. ${breakNextLesson.room})`;

        const pct = Math.min(100, Math.max(0, ((nowMin - dayStartMin) / (dayEndMin - dayStartMin)) * 100));
        progressBar.style.width = `${pct}%`;
      }
    }

    tick();
    timerInterval = setInterval(tick, 1000);
  }

  function formatSec(sec) {
    if (sec < 0) sec = 0;
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  // ИСПРАВЛЕНИЕ 5: Яндекс Карта строго на ул. Дузенко, 14А
  function initYandexMap() {
    if (typeof ymaps === 'undefined') return;
    ymaps.ready(() => {
      const schoolCoords = [53.795548, 87.345362];

      const map = new ymaps.Map('yandex-map', {
        center: schoolCoords,
        zoom: 16,
        controls: ['zoomControl']
      });

      const placemark = new ymaps.Placemark(schoolCoords, {
        balloonContentHeader: '<strong>МБОУ СОШ №60</strong>',
        balloonContentBody: 'Новокузнецк, Орджоникидзевский район<br>ул. Дузенко, 14А',
        hintContent: 'МБОУ СОШ №60 (ул. Дузенко, 14А)'
      }, {
        preset: 'islands#blueEducationIcon'
      });

      map.geoObjects.add(placemark);
    });
  }

  function checkCookieConsent() {
    if (!localStorage.getItem('cookieAccepted')) {
      cookieBanner.classList.remove('hidden');
      acceptCookieBtn.addEventListener('click', () => {
        localStorage.setItem('cookieAccepted', 'true');
        cookieBanner.classList.add('hidden');
      });
    }
  }
});
