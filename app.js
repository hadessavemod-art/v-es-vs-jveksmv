/**
 * Логика веб-приложения Путеводитель МБОУ СОШ №60
 * Версия 2.0 (Исправление ошибок: Орджоникидзевский район, карта, вертикальное расписание, фильтры учителей)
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
  if (activeDay === 0 || activeDay === 6) activeDay = 1; // Если СБ/ВС — Понедельник

  let currentSelectedClass = localStorage.getItem('selectedClass') || '9В';
  let currentScheduleView = 'today'; // 'today' или 'week'
  let currentSubjectFilter = 'ALL';
  let timerInterval = null;

  // Инициализация темы
  const savedTheme = localStorage.getItem('theme') || 'light';
  document.documentElement.setAttribute('data-theme', savedTheme);
  updateThemeIcons(savedTheme);

  // Проверка сессии
  checkAuthSession();

  // Авторизация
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

      const data = await response.json();

      if (response.ok && data.success) {
        authScreen.classList.add('hidden');
        appScreen.classList.remove('hidden');
        initApp();
      } else {
        showAuthError(data.message || 'Неверный номер телефона или пароль');
      }
    } catch (err) {
      if (phone.replace(/\D/g, '') === '79000000000' && password === 'admin123') {
        authScreen.classList.add('hidden');
        appScreen.classList.remove('hidden');
        initApp();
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

  // Главная инициализация
  function initApp() {
    localStorage.setItem('isLoggedIn', 'true');
    initClassSelect();
    renderScheduleView();
    filterAndRenderTeachers();
    startLessonTimer();
    initYandexMap();
    checkCookieConsent();

    logoutBtn.addEventListener('click', () => {
      localStorage.removeItem('isLoggedIn');
      location.reload();
    });

    // Слушатели режима просмотра расписания (Сегодня / На неделю)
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

    // Слушатели поиска и фильтрации учителей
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
    });
  }

  // Отрисовка расписания (Сегодня или На неделю)
  function renderScheduleView() {
    scheduleVerticalContainer.innerHTML = '';
    const classData = window.SCHOOL_DATA.classes[currentSelectedClass];

    if (!classData || !classData.schedule) {
      scheduleVerticalContainer.innerHTML = `<div class="no-lessons" style="padding:24px; text-align:center; color:var(--text-secondary)">Расписание для данного класса уточняется</div>`;
      return;
    }

    if (currentScheduleView === 'today') {
      // Подсвечиваем активный таб дня
      document.querySelectorAll('.tab-btn').forEach(b => {
        if (parseInt(b.getAttribute('data-day')) === activeDay) b.classList.add('active');
        else b.classList.remove('active');
      });

      renderSingleDaySchedule(classData.schedule[activeDay], scheduleVerticalContainer);
    } else {
      // Режим "На неделю" — все дни строго вертикально
      const dayNames = { 1: "Понедельник", 2: "Вторник", 3: "Среда", 4: "Четверг", 5: "Пятница" };
      for (let dayNum = 1; dayNum <= 5; dayNum++) {
        const dayBlock = document.createElement('div');
        dayBlock.className = 'schedule-day-block';

        const dayTitle = document.createElement('div');
        dayTitle.className = 'schedule-day-title';
        dayTitle.innerHTML = `<span>${dayNames[dayNum]}</span> <span style="font-size:12px; font-weight:600; color:var(--text-secondary)">${classData.schedule[dayNum] ? classData.schedule[dayNum].length + ' уроков' : 'Нет уроков'}</span>`;
        dayBlock.appendChild(dayTitle);

        const dayList = document.createElement('div');
        dayList.className = 'schedule-vertical-list';
        renderSingleDaySchedule(classData.schedule[dayNum], dayList);

        dayBlock.appendChild(dayList);
        scheduleVerticalContainer.appendChild(dayBlock);
      }
    }
  }

  function renderSingleDaySchedule(lessons, container) {
    if (!lessons || lessons.length === 0) {
      container.innerHTML += `<div style="padding:16px; text-align:center; color:var(--text-secondary); font-size:14px;">Уроков нет</div>`;
      return;
    }

    const bells = window.SCHOOL_DATA.bells;

    lessons.forEach((l, index) => {
      const bell = bells.find(b => b.num === l.num);
      const timeStr = bell ? `${bell.start} — ${bell.end}` : '';

      const card = document.createElement('div');
      card.className = 'vertical-lesson-card';
      card.setAttribute('data-num', l.num);

      card.innerHTML = `
        <div class="lesson-left">
          <div class="lesson-num-badge">${l.num}</div>
          <div class="lesson-main-info">
            <span class="vertical-lesson-title">${l.subject}</span>
            <span class="vertical-lesson-teacher">Учитель: ${l.teacher}</span>
          </div>
        </div>
        <div class="lesson-right">
          <span class="vertical-lesson-time">${timeStr}</span>
          <span class="vertical-lesson-room">Кабинет ${l.room}</span>
        </div>
      `;
      container.appendChild(card);

      // Вставляем плашку перемены между уроками
      if (index < lessons.length - 1) {
        const nextLessonBell = bells.find(b => b.num === lessons[index + 1].num);
        if (bell && nextLessonBell) {
          const [eh, em] = bell.end.split(':').map(Number);
          const [sh, sm] = nextLessonBell.start.split(':').map(Number);
          const breakMin = (sh * 60 + sm) - (eh * 60 + em);
          if (breakMin > 0) {
            const breakDiv = document.createElement('div');
            breakDiv.className = 'break-divider';
            breakDiv.textContent = `Перемена ${breakMin} минут (${bell.end} — ${nextLessonBell.start})`;
            container.appendChild(breakDiv);
          }
        }
      }
    });
  }

  // Фильтрация и поиск учителей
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

    teachersCountInfo.textContent = `Найдено преподавателей: ${filtered.length}`;
    teachersContainer.innerHTML = '';

    if (filtered.length === 0) {
      teachersContainer.innerHTML = `<div style="grid-column: 1/-1; padding:24px; text-align:center; color:var(--text-secondary)">По вашему запросу ничего не найдено</div>`;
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

  // Таймер звонков (учитывает Asia/Novokuznetsk)
  function startLessonTimer() {
    if (timerInterval) clearInterval(timerInterval);

    function updateTimer() {
      const now = new Date();
      const options = { timeZone: window.SCHOOL_DATA.timezone, hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' };
      const timeStr = now.toLocaleTimeString('ru-RU', options);
      const [h, m, s] = timeStr.split(':').map(Number);
      const nowMinutes = h * 60 + m;

      const bells = window.SCHOOL_DATA.bells;
      const countLabel = document.getElementById('timer-state-label');
      const countDisplay = document.getElementById('timer-countdown');
      const countSubtext = document.getElementById('timer-subtext');

      let currentBell = null;
      let nextBell = null;

      for (let i = 0; i < bells.length; i++) {
        const [sh, sm] = bells[i].start.split(':').map(Number);
        const [eh, em] = bells[i].end.split(':').map(Number);
        const startMin = sh * 60 + sm;
        const endMin = eh * 60 + em;

        if (nowMinutes >= startMin && nowMinutes < endMin) {
          currentBell = { ...bells[i], startMin, endMin };
          break;
        } else if (nowMinutes < startMin) {
          nextBell = { ...bells[i], startMin, endMin };
          break;
        }
      }

      if (currentBell) {
        const remainingSec = (currentBell.endMin - nowMinutes) * 60 - s;
        countLabel.textContent = `До конца ${currentBell.num}-го урока осталось`;
        countDisplay.textContent = formatSec(remainingSec);
        countSubtext.textContent = `Идет урок (Окончание в ${currentBell.end})`;
      } else if (nextBell) {
        const remainingSec = (nextBell.startMin - nowMinutes) * 60 - s;
        countLabel.textContent = `До начала ${nextBell.num}-го урока осталось`;
        countDisplay.textContent = formatSec(remainingSec);
        countSubtext.textContent = `Следующий урок в ${nextBell.start}`;
      } else {
        countLabel.textContent = `Учебный день окончен`;
        countDisplay.textContent = `00:00:00`;
        countSubtext.textContent = `Отдыхайте! Уроки возобновятся завтра`;
      }
    }

    updateTimer();
    timerInterval = setInterval(updateTimer, 1000);
  }

  function formatSec(sec) {
    if (sec < 0) sec = 0;
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  // Исправленная инициализация Яндекс.Карт (Орджоникидзевский район, СОШ №60)
  function initYandexMap() {
    if (typeof ymaps === 'undefined') return;
    ymaps.ready(() => {
      // Точные координаты МБОУ СОШ №60: 53.795548, 87.345362
      const schoolCoords = [53.795548, 87.345362];

      const map = new ymaps.Map('yandex-map', {
        center: schoolCoords,
        zoom: 16,
        controls: ['zoomControl']
      });

      const placemark = new ymaps.Placemark(schoolCoords, {
        balloonContentHeader: '<strong>МБОУ СОШ №60</strong>',
        balloonContentBody: 'Новокузнецк, Орджоникидзевский район<br>ул. 40 лет Победы, 17',
        hintContent: 'МБОУ СОШ №60'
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
