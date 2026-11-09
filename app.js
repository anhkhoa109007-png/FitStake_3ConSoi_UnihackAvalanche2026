(() => {
  const STORAGE_KEY = 'fitstake.demo.v1';
  const DAY_MS = 24 * 60 * 60 * 1000;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const localDay = (date = new Date()) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const dateAtLocalDayOffset = (offset, hour = 18) => {
    const date = new Date();
    date.setHours(hour, 0, 0, 0);
    date.setDate(date.getDate() + offset);
    return date;
  };

  function makeSeedState() {
    const now = new Date();
    const startDate = dateAtLocalDayOffset(-4, 0);
    const endDate = new Date(startDate.getTime() + 7 * DAY_MS);
    const commitmentId = 'demo-commitment-001';
    const checkins = [-3, -2, -1].map((offset, index) => {
      const verifiedAt = dateAtLocalDayOffset(offset, 18 + index);
      return {
        id: `demo-checkin-${index + 1}`,
        commitmentId,
        staffId: 'demo-staff-001',
        verifiedAt: verifiedAt.toISOString(),
        localDay: localDay(verifiedAt),
        status: 'confirmed',
        demo: true,
      };
    });

    return {
      member: { id: 'demo-member-001', alias: 'An Nguyễn' },
      points: 120,
      commitments: [{
        id: commitmentId,
        gymId: 'demo-gym-001',
        target: 5,
        startsAt: startDate.toISOString(),
        endsAt: endDate.toISOString(),
        status: 'active',
        createdAt: startDate.toISOString(),
      }],
      checkins,
      activeCode: null,
    };
  }

  function loadState() {
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (stored && Array.isArray(stored.commitments) && Array.isArray(stored.checkins)) {
        return { ...makeSeedState(), ...stored };
      }
    } catch (error) {
      console.warn('FitStake demo data could not be loaded.', error);
    }
    return makeSeedState();
  }

  let state = loadState();
  let toastTimeout;
  let activeView = 'home';
  let selectedTarget = 5;
  let scannerStatusTimer;

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function activeCommitment() {
    return state.commitments.find((item) => item.status === 'active') || null;
  }

  function currentCommitment() {
    return activeCommitment() || state.commitments
      .filter((item) => item.status === 'completed')
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0] || null;
  }

  function checkinsForCommitment(commitment) {
    if (!commitment) return [];
    return state.checkins.filter((checkin) => checkin.commitmentId === commitment.id && checkin.status === 'confirmed');
  }

  function formatDate(date, options = { day: '2-digit', month: 'short' }) {
    return new Intl.DateTimeFormat('vi-VN', options).format(date);
  }

  function formatDateRange(startValue, endValue) {
    const start = new Date(startValue);
    const end = new Date(endValue);
    const year = new Intl.DateTimeFormat('vi-VN', { year: 'numeric' }).format(end);
    const startText = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit' }).format(start).replaceAll('/', '.');
    const endText = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit' }).format(end).replaceAll('/', '.');
    return `${startText} — ${endText}, ${year}`.toUpperCase();
  }

  function relativeDate(dateValue) {
    const date = new Date(dateValue);
    const delta = Math.round((new Date(localDay()).getTime() - new Date(localDay(date)).getTime()) / DAY_MS);
    if (delta === 0) return 'Hôm nay';
    if (delta === 1) return 'Hôm qua';
    if (delta > 1 && delta < 7) return `${delta} ngày trước`;
    return formatDate(date);
  }

  function getStreak() {
    const days = new Set(state.checkins.filter((entry) => entry.status === 'confirmed').map((entry) => entry.localDay));
    let cursor = new Date();
    cursor.setHours(0, 0, 0, 0);
    if (!days.has(localDay(cursor))) cursor.setDate(cursor.getDate() - 1);
    let count = 0;
    while (days.has(localDay(cursor))) {
      count += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return count;
  }

  function showToast(message) {
    $('#toast-message').textContent = message;
    const toast = $('#toast');
    toast.classList.add('is-shown');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => toast.classList.remove('is-shown'), 2900);
  }

  function setView(view) {
    if (!['home', 'commitment', 'gym'].includes(view)) return;
    activeView = view;
    $$('.view').forEach((section) => section.classList.toggle('is-visible', section.id === `view-${view}`));
    $$('[data-view]').forEach((button) => button.classList.toggle('is-active', button.dataset.view === view));
    const names = { home: 'Tổng quan', commitment: 'Cam kết của tôi', gym: 'Quầy lễ tân' };
    $('#breadcrumb-current').textContent = names[view];
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderHeaderDate() {
    const dateText = new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
    const eyebrow = $('.heading-home .eyebrow');
    if (eyebrow) eyebrow.innerHTML = `<span class="eyebrow-line"></span> ${dateText.toLocaleUpperCase('vi-VN')}`;
  }

  function renderWeekChart() {
    const container = $('#week-chart');
    const labels = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
    const now = new Date();
    const startOfWeek = new Date(now);
    startOfWeek.setHours(0, 0, 0, 0);
    const weekday = (startOfWeek.getDay() + 6) % 7;
    startOfWeek.setDate(startOfWeek.getDate() - weekday);
    const commitment = currentCommitment();
    const completedDays = new Set(checkinsForCommitment(commitment).map((entry) => entry.localDay));

    container.innerHTML = labels.map((label, index) => {
      const date = new Date(startOfWeek);
      date.setDate(date.getDate() + index);
      const dayKey = localDay(date);
      const completed = completedDays.has(dayKey);
      const isToday = dayKey === localDay();
      const isFuture = date > new Date(localDay());
      const barHeight = completed ? 52 + ((index * 11) % 14) : isFuture ? 9 : 14 + ((index * 7) % 13);
      return `<div class="week-day${isToday ? ' is-today' : ''}" title="${formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}${completed ? ' · Đã tập' : ''}"><div class="week-bar-area"><span class="week-bar${completed ? ' done' : ''}${isToday ? ' today' : ''}" style="height:${barHeight}px"></span></div><span>${label}</span></div>`;
    }).join('');
  }

  function renderActivity() {
    const commitment = currentCommitment();
    const recent = checkinsForCommitment(commitment)
      .sort((a, b) => new Date(b.verifiedAt) - new Date(a.verifiedAt))
      .slice(0, 3);
    const container = $('#activity-list');
    if (!recent.length) {
      container.innerHTML = '<div class="empty-state">Hoạt động mới của bạn sẽ xuất hiện ở đây.</div>';
      return;
    }
    container.innerHTML = recent.map((entry) => {
      const at = new Date(entry.verifiedAt);
      const time = new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' }).format(at);
      return `<div class="activity-row"><span class="activity-badge"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 12 4 4L18 8"/><circle cx="12" cy="12" r="9"/></svg></span><span><strong>Check-in tại The Grove</strong><small>${relativeDate(entry.verifiedAt)} · ${time}</small></span><span class="activity-score">+20 pts</span></div>`;
    }).join('');
  }

  function renderCommitmentCard() {
    const slot = $('#commitment-card-slot');
    const commitment = currentCommitment();
    const count = checkinsForCommitment(commitment).length;
    $('#active-count').textContent = activeCommitment() ? '01' : '00';
    if (!commitment) {
      slot.innerHTML = '<div class="empty-commitment"><strong>Sẵn sàng cho một khởi đầu mới?</strong><p>Chọn mục tiêu nhỏ đầu tiên và bắt đầu xây dựng thói quen của bạn.</p><button class="button button-dark" data-action="new-commitment">Tạo cam kết đầu tiên <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14m-7-7h14"/></svg></button></div>';
      return;
    }
    const percent = Math.min(100, Math.round(count / commitment.target * 100));
    const completed = commitment.status === 'completed';
    $('.section-label > span:first-child').textContent = completed ? 'CAM KẾT GẦN NHẤT' : 'ĐANG THỰC HIỆN';
    slot.innerHTML = `<article class="commitment-card"><div class="commitment-card-top"><span class="gym-chip"><i></i> The Grove Fitness</span><span class="commitment-status">${completed ? 'HOÀN THÀNH' : 'ĐANG THỰC HIỆN'}</span></div><h2>${commitment.target} buổi · 7 ngày</h2><p class="commitment-sub">Đặt mục tiêu theo cách phù hợp với lịch của bạn.</p><div class="commitment-count-row"><div class="commitment-big-count"><span>${count}</span><small>/ ${commitment.target} buổi</small></div><span class="commitment-percent">${percent}% hoàn thành</span></div><div class="commitment-progress" role="progressbar" aria-valuenow="${percent}" aria-valuemin="0" aria-valuemax="100" aria-label="Tiến độ cam kết"><span style="width:${percent}%"></span></div><div class="commitment-card-foot"><span><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg> ${formatDateRange(commitment.startsAt, commitment.endsAt)}</span><span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M3 12h18"/><circle cx="12" cy="12" r="9"/></svg> ${commitment.target - count > 0 ? `${commitment.target - count} buổi còn lại` : 'Đã đạt mục tiêu'}</span></div>${!completed ? '<button class="button button-green commitment-action" data-action="checkin"><span>Tạo mã check-in</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></button>' : ''}</article>`;
  }

  function renderGymRows() {
    const body = $('#gym-recent-rows');
    const todayEntries = state.checkins
      .filter((entry) => entry.status === 'confirmed')
      .sort((a, b) => new Date(b.verifiedAt) - new Date(a.verifiedAt))
      .slice(0, 6);
    $('#today-checkins').textContent = String(state.checkins.filter((entry) => entry.status === 'confirmed' && entry.localDay === localDay()).length);
    $('#gym-empty').hidden = todayEntries.length > 0;
    body.innerHTML = todayEntries.map((entry) => {
      const time = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(entry.verifiedAt));
      const commitment = state.commitments.find((item) => item.id === entry.commitmentId);
      const target = commitment ? `${commitment.target} buổi / 7 ngày` : 'Cam kết đã lưu';
      return `<tr><td><span class="gym-member"><span class="avatar avatar-green">A</span><strong>An Nguyễn</strong></span></td><td>${time}</td><td>${target}</td><td><span class="status-confirmed">ĐÃ GHI NHẬN</span></td></tr>`;
    }).join('');
  }

  function render() {
    const commitment = currentCommitment();
    const completedCount = checkinsForCommitment(commitment).length;
    const target = commitment?.target || 0;
    const percent = target ? Math.min(100, Math.round(completedCount / target * 100)) : 0;
    $('#hero-count').textContent = String(completedCount);
    $('#hero-target').textContent = String(target || '—');
    $('#progress-percent').innerHTML = `${percent}<span>%</span>`;
    $('#progress-ring').style.background = `conic-gradient(#b7ef87 0 ${percent}%, rgba(223, 238, 208, .13) ${percent}% 100%)`;
    $('#progress-ring').setAttribute('aria-label', `Tiến độ cam kết ${percent} phần trăm`);
    $('#week-summary').textContent = `${completedCount} / ${target || '—'} mục tiêu`;
    $('#streak-count').textContent = String(getStreak());
    $('#point-count').textContent = String(state.points);
    if (commitment) $('#commitment-dates').textContent = formatDateRange(commitment.startsAt, commitment.endsAt);
    else $('#commitment-dates').textContent = 'CHƯA CÓ CAM KẾT';
    renderHeaderDate();
    renderWeekChart();
    renderActivity();
    renderCommitmentCard();
    renderGymRows();
  }

  function createCommitment(target) {
    const now = new Date();
    const previous = activeCommitment();
    if (previous) previous.status = 'adjusted';
    const endDate = new Date(now.getTime() + 7 * DAY_MS);
    state.commitments.push({
      id: crypto.randomUUID ? crypto.randomUUID() : `commitment-${Date.now()}`,
      gymId: 'demo-gym-001',
      target,
      startsAt: now.toISOString(),
      endsAt: endDate.toISOString(),
      status: 'active',
      createdAt: now.toISOString(),
    });
    state.activeCode = null;
    saveState();
    render();
    $('#commitment-modal').close();
    setView('commitment');
    showToast(previous ? 'Đã cập nhật cam kết mới. Lịch sử cũ vẫn được lưu.' : 'Cam kết mới đã sẵn sàng. Bắt đầu theo nhịp của bạn.');
  }

  function generateCheckinCode() {
    const commitment = activeCommitment();
    if (!commitment) {
      showToast('Tạo cam kết trước khi check-in.');
      setView('commitment');
      return;
    }
    if (checkinsForCommitment(commitment).length >= commitment.target) {
      showToast('Bạn đã hoàn thành cam kết này rồi.');
      return;
    }
    if (commitment.endsAt && new Date(commitment.endsAt) < new Date()) {
      showToast('Cam kết này đã hết thời gian. Tạo cam kết mới để tiếp tục.');
      return;
    }
    const existingToday = checkinsForCommitment(commitment).some((entry) => entry.localDay === localDay());
    if (existingToday) {
      showToast('Lượt tập hôm nay đã được ghi nhận rồi.');
      return;
    }
    const random = crypto.getRandomValues(new Uint32Array(1))[0] % 1000000;
    const code = String(random).padStart(6, '0');
    state.activeCode = { code, commitmentId: commitment.id, expiresAt: Date.now() + 120000 };
    saveState();
    $('#checkin-code-display').textContent = code;
    renderQr(`FS${code}`);
    $('#checkin-modal').showModal();
    startCodeCountdown();
  }

  function startCodeCountdown() {
    const timer = $('#code-countdown');
    const draw = () => {
      if (!state.activeCode) {
        timer.textContent = '00:00';
        return false;
      }
      const remaining = Math.max(0, Math.ceil((state.activeCode.expiresAt - Date.now()) / 1000));
      timer.textContent = `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}`;
      if (remaining === 0) {
        state.activeCode = null;
        saveState();
        return false;
      }
      return true;
    };
    draw();
    const interval = setInterval(() => { if (!draw()) clearInterval(interval); }, 500);
  }

  function getGfTables() {
    const exp = new Uint8Array(512);
    const log = new Uint8Array(256);
    let value = 1;
    for (let i = 0; i < 255; i += 1) {
      exp[i] = value;
      log[value] = i;
      value <<= 1;
      if (value & 0x100) value ^= 0x11d;
    }
    for (let i = 255; i < exp.length; i += 1) exp[i] = exp[i - 255];
    return { exp, log };
  }

  function gfMultiply(left, right, tables) {
    if (left === 0 || right === 0) return 0;
    return tables.exp[tables.log[left] + tables.log[right]];
  }

  function qrCodewords(text) {
    const bytes = [...new TextEncoder().encode(text)];
    const bits = [0, 1, 0, 0];
    const pushBits = (value, length) => {
      for (let i = length - 1; i >= 0; i -= 1) bits.push((value >>> i) & 1);
    };
    pushBits(bytes.length, 8);
    bytes.forEach((byte) => pushBits(byte, 8));
    const maxDataBits = 19 * 8;
    for (let i = 0; i < Math.min(4, maxDataBits - bits.length); i += 1) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);
    const data = [];
    for (let i = 0; i < bits.length; i += 8) {
      data.push(bits.slice(i, i + 8).reduce((sum, bit) => (sum << 1) | bit, 0));
    }
    for (let pad = 0; data.length < 19; pad += 1) data.push(pad % 2 === 0 ? 0xec : 0x11);

    const { exp, log } = getGfTables();
    const tables = { exp, log };
    let generator = [1];
    for (let i = 0; i < 7; i += 1) {
      const next = new Array(generator.length + 1).fill(0);
      generator.forEach((coefficient, index) => {
        next[index] ^= coefficient;
        next[index + 1] ^= gfMultiply(coefficient, exp[i], tables);
      });
      generator = next;
    }
    const message = [...data, ...new Array(7).fill(0)];
    for (let i = 0; i < data.length; i += 1) {
      const factor = message[i];
      if (!factor) continue;
      generator.forEach((coefficient, index) => { message[i + index] ^= gfMultiply(coefficient, factor, tables); });
    }
    return [...data, ...message.slice(data.length)].flatMap((word) => Array.from({ length: 8 }, (_, bit) => (word >>> (7 - bit)) & 1));
  }

  function renderQr(value) {
    const size = 21;
    const matrix = Array.from({ length: size }, () => Array(size).fill(false));
    const reserved = Array.from({ length: size }, () => Array(size).fill(false));
    const setFixed = (row, col, dark) => {
      if (row >= 0 && row < size && col >= 0 && col < size) {
        matrix[row][col] = dark;
        reserved[row][col] = true;
      }
    };

    [[3, 3], [3, 17], [17, 3]].forEach(([centerRow, centerCol]) => {
      for (let dy = -4; dy <= 4; dy += 1) {
        for (let dx = -4; dx <= 4; dx += 1) {
          const distance = Math.max(Math.abs(dx), Math.abs(dy));
          setFixed(centerRow + dy, centerCol + dx, distance !== 2 && distance !== 4);
        }
      }
    });
    for (let i = 8; i < 13; i += 1) {
      setFixed(6, i, i % 2 === 0);
      setFixed(i, 6, i % 2 === 0);
    }

    const dataBits = qrCodewords(value);
    let bitIndex = 0;
    let upward = true;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right -= 1;
      for (let vertical = 0; vertical < size; vertical += 1) {
        const row = upward ? size - 1 - vertical : vertical;
        for (let offset = 0; offset < 2; offset += 1) {
          const col = right - offset;
          if (reserved[row][col]) continue;
          const bit = bitIndex < dataBits.length ? dataBits[bitIndex] : 0;
          bitIndex += 1;
          matrix[row][col] = Boolean(bit ^ ((row + col) % 2 === 0 ? 1 : 0));
        }
      }
      upward = !upward;
    }

    const formatData = 1 << 3;
    let remainder = formatData;
    for (let i = 0; i < 10; i += 1) remainder = (remainder << 1) ^ (((remainder >>> 9) & 1) * 0x537);
    const formatBits = ((formatData << 10) | remainder) ^ 0x5412;
    const formatBit = (index) => ((formatBits >>> index) & 1) === 1;
    for (let i = 0; i <= 5; i += 1) setFixed(i, 8, formatBit(i));
    setFixed(7, 8, formatBit(6));
    setFixed(8, 8, formatBit(7));
    setFixed(8, 7, formatBit(8));
    for (let i = 9; i < 15; i += 1) setFixed(8, 14 - i, formatBit(i));
    for (let i = 0; i < 8; i += 1) setFixed(8, size - 1 - i, formatBit(i));
    for (let i = 8; i < 15; i += 1) setFixed(size - 15 + i, 8, formatBit(i));
    setFixed(size - 8, 8, true);

    const grid = $('#qr-grid');
    grid.innerHTML = matrix.flat().map((dark) => `<span class="${dark ? 'is-dark' : 'is-light'}"></span>`).join('');
  }

  function setScannerMessage(type, title, message) {
    const status = $('#scanner-status');
    status.classList.toggle('is-success', type === 'success');
    status.classList.toggle('is-error', type === 'error');
    const icon = type === 'success'
      ? '<path d="m5 12 4 4L19 6"/><circle cx="12" cy="12" r="9"/>'
      : type === 'error'
        ? '<path d="m8 8 8 8m0-8-8 8"/><circle cx="12" cy="12" r="9"/>'
        : '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>';
    $('.scanner-status-icon', status).innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>`;
    $('strong', status).textContent = title;
    $('span:last-child', status).textContent = message;
  }

  function verifyCheckin(code) {
    const commitment = activeCommitment();
    if (!/^[0-9]{6}$/.test(code)) return { error: 'Mã check-in gồm 6 chữ số.' };
    if (!state.activeCode || state.activeCode.code !== code) return { error: 'Mã không hợp lệ hoặc đã được dùng.' };
    if (Date.now() > state.activeCode.expiresAt) {
      state.activeCode = null;
      saveState();
      return { error: 'Mã đã hết hạn. Hội viên hãy tạo mã mới.' };
    }
    if (!commitment || state.activeCode.commitmentId !== commitment.id) return { error: 'Không tìm thấy cam kết đang hoạt động.' };
    if (new Date(commitment.endsAt) < new Date()) return { error: 'Cam kết đã hết thời gian.' };
    if (checkinsForCommitment(commitment).some((entry) => entry.localDay === localDay())) return { error: 'Lượt tập hôm nay đã được ghi nhận.' };

    const now = new Date();
    state.checkins.push({
      id: crypto.randomUUID ? crypto.randomUUID() : `checkin-${Date.now()}`,
      commitmentId: commitment.id,
      staffId: 'demo-staff-001',
      verifiedAt: now.toISOString(),
      localDay: localDay(now),
      status: 'confirmed',
      demo: true,
    });
    state.points += 20;
    if (checkinsForCommitment(commitment).length >= commitment.target) commitment.status = 'completed';
    state.activeCode = null;
    saveState();
    render();
    return { success: true };
  }

  document.addEventListener('click', (event) => {
    const viewButton = event.target.closest('[data-view]');
    if (viewButton) setView(viewButton.dataset.view);

    const actionButton = event.target.closest('[data-action]');
    if (actionButton?.dataset.action === 'checkin') generateCheckinCode();
    if (actionButton?.dataset.action === 'new-commitment') {
      selectedTarget = 5;
      $$('#target-selector button').forEach((button) => button.classList.toggle('is-picked', button.dataset.target === '5'));
      $('#target-count').value = '5';
      $('#commitment-modal').showModal();
    }
    if (event.target.closest('.banner-close')) $('.demo-banner').remove();
  });

  $$('#target-selector button').forEach((button) => button.addEventListener('click', () => {
    selectedTarget = Number(button.dataset.target);
    $('#target-count').value = String(selectedTarget);
    $$('#target-selector button').forEach((option) => option.classList.toggle('is-picked', option === button));
  }));

  $('#new-commitment-form').addEventListener('submit', (event) => {
    event.preventDefault();
    createCommitment(selectedTarget);
  });

  $('#gym-checkin-form').addEventListener('submit', (event) => {
    event.preventDefault();
    clearTimeout(scannerStatusTimer);
    const code = $('#checkin-code').value.trim();
    const result = verifyCheckin(code);
    if (result.error) {
      setScannerMessage('error', 'Chưa xác nhận được', result.error);
      return;
    }
    $('#checkin-code').value = '';
    setScannerMessage('success', 'Đã xác nhận · Bản demo', 'Lượt tập và 20 Fit Points đã được ghi nhận trên thiết bị này.');
    if ($('#checkin-modal').open) $('#checkin-modal').close();
    showToast('Check-in hoàn tất. Bạn vừa nhận 20 Fit Points.');
    scannerStatusTimer = setTimeout(() => setScannerMessage('idle', 'Sẵn sàng xác nhận', 'Yêu cầu hội viên mở mã trên ứng dụng FitStake.'), 9000);
  });

  $('#demo-code-button').addEventListener('click', () => {
    if (state.activeCode && Date.now() <= state.activeCode.expiresAt) {
      $('#checkin-code').value = state.activeCode.code;
      $('#checkin-code').focus();
    } else {
      setScannerMessage('error', 'Chưa có mã đang hoạt động', 'Mở Tổng quan và tạo mã check-in mới cho hội viên.');
    }
  });

  $('#checkin-code').addEventListener('input', (event) => {
    event.target.value = event.target.value.replace(/\D/g, '').slice(0, 6);
  });

  $$('.scan-tab').forEach((tab) => tab.addEventListener('click', () => {
    if (tab.dataset.scanTab === 'camera') {
      showToast('Quét camera sẽ được bổ sung sau. Hãy nhập mã 6 chữ số để thử.');
      return;
    }
    $$('.scan-tab').forEach((item) => item.classList.toggle('is-selected', item === tab));
  }));

  $('.notification-button').addEventListener('click', () => showToast('Bạn đã cập nhật các thông báo mới nhất.'));
  $('.hero-more').addEventListener('click', () => setView('commitment'));
  $('.period-select').addEventListener('click', () => showToast('Đang hiển thị hoạt động trong tuần này.'));

  saveState();
  render();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
  }
})();
