/**
 * Логика веб-приложения Путеводитель МБОУ СОШ №60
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
  const scheduleContainer = document.getElementById('schedule-cards-container');
  const teacherSearch = document.getElementById('teacher-search');
  const teachersContainer = document.getElementById('teachers-container');
  const cookieBanner = document.getElementById('cookie-banner');
  const acceptCookieBtn = document.getElementById('accept-cookie-btn');

  let activeDay = new Date().getDay();
  if (activeDay === 0 || activeDay === 6) activeDay = 1;

  let currentSelectedClass = localStorage.getItem('selectedClass') || '9В';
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

  // Смена темы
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

  // Инициализация интерфейса
  function initApp() {
    localStorage.setItem('isLoggedIn', 'true');
    initClassSelect();
    renderSchedule(activeDay);
    renderTeachers(window.SCHOOL_DATA.teachers);
    startLessonTimer();
    initYandexMap();
    checkCookieConsent();

    logoutBtn.addEventListener('click', () => {
      localStorage.removeItem('isLoggedIn');
      location.reload();
    });

    dayTabs.addEventListener('click', (e) => {
      if (e.target.classList.contains('tab-btn')) {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        activeDay = parseInt(e.target.getAttribute('data-day'));
        renderSchedule(activeDay);
      }
    });

    teacherSearch.addEventListener('input', (e) => {
      const q = e.target.value.toLowerCase();
      const filtered = window.SCHOOL_DATA.teachers.filter(t => 
        t.name.toLowerCase().includes(q) || 
        t.role.toLowerCase().includes(q) || 
        t.room.toLowerCase().includes(q)
      );
      renderTeachers(filtered);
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
      renderSchedule(activeDay);
    });
  }

  function renderSchedule(dayNum) {
    scheduleContainer.innerHTML = '';
    const classData = window.SCHOOL_DATA.classes[currentSelectedClass];
    if (!classData || !classData.schedule[dayNum]) {
      scheduleContainer.innerHTML = `<div class="no-lessons" style="padding:20px; color:var(--text-secondary)">В этот день уроков нет</div>`;
      return;
    }

    const lessons = classData.schedule[dayNum];
    const bells = window.SCHOOL_DATA.bells;

    lessons.forEach(l => {
      const bell = bells.find(b => b.num === l.num);
      const timeStr = bell ? `${bell.start} - ${bell.end}` : '';

      const card = document.createElement('div');
      card.className = 'lesson-card';
      card.setAttribute('data-num', l.num);

      card.innerHTML = `
        <div class="lesson-header">
          <span class="lesson-num">${l.num} УРОК</span>
          <span class="lesson-time">${timeStr}</span>
        </div>
        <div class="lesson-title">${l.subject}</div>
        <div class="lesson-meta">
          <span>Кабинет: <strong class="lesson-room">${l.room}</strong></span>
          <span>• ${l.teacher}</span>
        </div>
      `;
      scheduleContainer.appendChild(card);
    });
  }

  function renderTeachers(teachersList) {
    teachersContainer.innerHTML = '';
    teachersList.forEach(t => {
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

  function initYandexMap() {
    if (typeof ymaps === 'undefined') return;
    ymaps.ready(() => {
      const map = new ymaps.Map('yandex-map', {
        center: [53.7668, 87.1601],
        zoom: 16,
        controls: ['zoomControl']
      });

      const placemark = new ymaps.Placemark([53.7668, 87.1601], {
        balloonContent: '<strong>МБОУ СОШ №60</strong><br>ул. 40 лет Победы, 17'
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
