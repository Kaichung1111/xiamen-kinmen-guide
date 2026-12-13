(function () {
  'use strict';

  const DATA = window.TRIP_DATA;
  const STORAGE = {
    SENIOR: 'xm_senior_mode',
    DONE: 'xm_done_stops',
    NOTES: 'xm_day_notes',
    RETURN_FLIGHT: 'xm_return_flight',
    WEATHER_PREFIX: 'xm_weather_',
    GEMINI_KEY: 'xm_user_gemini_key',
    CHECKLIST: 'xm_checklist_done',
    FX_RATE: 'xm_fx_rate',
    PRIVATE_CONTACTS: 'xm_private_contacts',
    SPEECH_RATE: 'xm_speech_rate'
  };

  const state = {
    tab: 'itinerary',
    toolsSubTab: 'checklist',
    foodCity: '全部',
    day: 1,
    transitDir: 'outbound',
    seniorMode: localStorage.getItem(STORAGE.SENIOR) === '1',
    doneStops: new Set(JSON.parse(localStorage.getItem(STORAGE.DONE) || '[]')),
    checklistDone: new Set(JSON.parse(localStorage.getItem(STORAGE.CHECKLIST) || '[]')),
    dayNotes: JSON.parse(localStorage.getItem(STORAGE.NOTES) || '{}'),
    returnFlight: JSON.parse(localStorage.getItem(STORAGE.RETURN_FLIGHT) || 'null'),
    privateContacts: JSON.parse(localStorage.getItem(STORAGE.PRIVATE_CONTACTS) || '{"driverName":"","driverPhone":"","guideName":"","guidePhone":"","familyNote":""}'),
    fxRate: Number(localStorage.getItem(STORAGE.FX_RATE) || '4.5') || 4.5,
    rmbInput: '100',
    twdInput: '450',
    expandedStories: new Set(),
    speakingStopId: null,
    speechRate: Number(localStorage.getItem(STORAGE.SPEECH_RATE) || '0.95') || 0.95,
    weatherCityId: DATA.weatherCities[0].id,
    weatherInfo: null,
    weatherLoading: false,
    weatherError: '',
    mapDayFilter: null,
    focusedStopId: 'd1_s4',
    guideImages: {},
    guideLoading: {},
    guideErrors: {},
    deferredInstallPrompt: null,
    online: navigator.onLine
  };

  let leafletMap = null;
  let toastTimer = null;

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
  }

  function allStops() {
    return DATA.days.flatMap((d) => d.stops.map((s) => ({ ...s, dayNumber: d.day })));
  }

  function getFocusedStop() {
    const stops = allStops();
    return stops.find((s) => s.id === state.focusedStopId) || stops[0];
  }

  // IndexedDB offline storage for Guide Card images
  function openCardDb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('xiamen_guide_cards_db', 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('cards')) {
          db.createObjectStore('cards');
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function loadCachedGuideImages() {
    try {
      const db = await openCardDb();
      const tx = db.transaction('cards', 'readonly');
      const store = tx.objectStore('cards');
      for (let d = 1; d <= 6; d++) {
        await new Promise((res) => {
          const r = store.get('day_' + d);
          r.onsuccess = () => {
            if (r.result) state.guideImages[d] = r.result;
            res();
          };
          r.onerror = () => res();
        });
      }
      if (state.tab === 'guide') render();
    } catch (_) {
      // Ignore if IndexedDB restricted
    }
  }

  async function saveGuideImage(dayNumber, dataUrl) {
    state.guideImages[dayNumber] = dataUrl;
    try {
      const db = await openCardDb();
      const tx = db.transaction('cards', 'readwrite');
      tx.objectStore('cards').put(dataUrl, 'day_' + dayNumber);
    } catch (_) {
      // Ignore storage quota error
    }
  }

  async function deleteGuideImage(dayNumber) {
    delete state.guideImages[dayNumber];
    try {
      const db = await openCardDb();
      const tx = db.transaction('cards', 'readwrite');
      tx.objectStore('cards').delete('day_' + dayNumber);
    } catch (_) {
      // Ignore storage error
    }
  }

  function applySeniorMode() {
    document.body.classList.toggle('senior-mode', state.seniorMode);
    const label = document.getElementById('seniorToggleLabel');
    if (label) {
      label.textContent = state.seniorMode ? '長輩模式中' : '長輩模式';
    }
  }

  function toggleSeniorMode() {
    state.seniorMode = !state.seniorMode;
    localStorage.setItem(STORAGE.SENIOR, state.seniorMode ? '1' : '0');
    applySeniorMode();
    showToast(
      state.seniorMode
        ? '已開啟長輩友善模式（放大字體＋高對比＋大按鈕）'
        : '已切換回標準清爽模式'
    );
    render();
  }

  function updateOnlineBanner() {
    state.online = navigator.onLine;
    const banner = document.getElementById('offlineBanner');
    banner.classList.toggle('hidden', state.online);
  }

  function mapWmoText(code) {
    if (code === 0) return '晴朗無雲';
    if (code === 1) return '大致晴朗';
    if (code === 2) return '多雲時晴';
    if (code === 3) return '陰天多雲';
    if (code === 45 || code === 48) return '海面薄霧';
    if ([51, 53, 55].includes(code)) return '細微毛毛雨';
    if ([61, 63].includes(code)) return '陣雨';
    if (code === 65) return '較大雨勢';
    if ([80, 81, 82].includes(code)) return '短暫陣雨';
    if ([95, 96, 99].includes(code)) return '雷陣雨';
    return '多雲天氣';
  }

  function buildElderAdvice(tempC, windKmh, rainChance, code) {
    let base = '氣候宜人舒爽，薄長袖搭配輕便防風外套最適合散步。';
    if (tempC < 13) base = '氣溫偏冷，請長輩務必穿保暖羽絨衣、戴圍巾與保暖帽。';
    else if (tempC < 18) base = '海邊微涼舒適，建議採洋蔥式穿搭：長袖配防風夾克或薄羽絨背心。';
    else if (tempC >= 24) base = '氣溫較暖，穿著透氣衣物並隨時提醒長輩補充水分。';

    const wind = windKmh >= 18 ? ' 碼頭與海邊風勢較強，建議配戴擋風外套。' : '';
    const rain = (rainChance >= 40 || [51, 53, 55, 61, 63, 65, 80, 81, 82, 95].includes(code))
      ? ' 建議隨身攜帶折疊傘並穿防滑好走的鞋子。'
      : '';
    return base + wind + rain;
  }

  async function fetchWeather(cityId) {
    const city = DATA.weatherCities.find((c) => c.id === cityId) || DATA.weatherCities[0];
    state.weatherCityId = city.id;
    state.weatherError = '';

    const cachedRaw = localStorage.getItem(STORAGE.WEATHER_PREFIX + city.id);
    const cached = cachedRaw ? JSON.parse(cachedRaw) : null;

    if (!navigator.onLine) {
      if (cached) {
        state.weatherInfo = { ...cached, fromCache: true };
        state.weatherLoading = false;
      } else {
        state.weatherInfo = null;
        state.weatherLoading = false;
        state.weatherError = '目前處於離線狀態，且尚無「' + city.name + '」天氣快取。連網後將自動下載保存。';
      }
      if (state.tab === 'map' || state.tab === 'itinerary') render();
      return;
    }

    if (cached) {
      state.weatherInfo = { ...cached, fromCache: true };
    } else {
      state.weatherLoading = true;
    }
    if (state.tab === 'map' || state.tab === 'itinerary') render();

    try {
      const url =
        'https://api.open-meteo.com/v1/forecast?latitude=' +
        city.lat +
        '&longitude=' +
        city.lng +
        '&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m' +
        '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max' +
        '&timezone=Asia%2FShanghai&forecast_days=5';

      const resp = await fetch(url);
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      const json = await resp.json();
      const cur = json.current;
      const daily = json.daily;

      const forecast = (daily.time || []).map((t, i) => {
        const parts = t.split('-');
        const label = i === 0 ? '今天' : i === 1 ? '明天' : parseInt(parts[1], 10) + '/' + parseInt(parts[2], 10);
        const code = daily.weather_code[i] || 0;
        return {
          label,
          code,
          text: mapWmoText(code),
          max: Math.round(daily.temperature_2m_max[i]),
          min: Math.round(daily.temperature_2m_min[i]),
          rain: daily.precipitation_probability_max[i] || 0
        };
      });

      const now = new Date();
      const updated =
        String(now.getMonth() + 1).padStart(2, '0') +
        '/' +
        String(now.getDate()).padStart(2, '0') +
        ' ' +
        String(now.getHours()).padStart(2, '0') +
        ':' +
        String(now.getMinutes()).padStart(2, '0');

      const info = {
        cityId: city.id,
        cityName: city.name,
        temp: Math.round(cur.temperature_2m),
        apparent: Math.round(cur.apparent_temperature),
        humidity: cur.relative_humidity_2m,
        wind: Math.round(cur.wind_speed_10m),
        code: cur.weather_code,
        text: mapWmoText(cur.weather_code),
        advice: buildElderAdvice(cur.temperature_2m, cur.wind_speed_10m, forecast[0]?.rain || 0, cur.weather_code),
        updated,
        fromCache: false,
        forecast
      };

      localStorage.setItem(STORAGE.WEATHER_PREFIX + city.id, JSON.stringify(info));
      state.weatherInfo = info;
      state.weatherLoading = false;
    } catch (err) {
      state.weatherLoading = false;
      if (cached) {
        state.weatherInfo = { ...cached, fromCache: true };
      } else {
        state.weatherError = '無法更新天氣：' + (err.message || '請確認網路連線');
      }
    }

    if (state.tab === 'map' || state.tab === 'itinerary') render();
  }

  async function generateGuideCardWithGemini(dayNumber) {
    const dayObj = DATA.days.find((d) => d.day === dayNumber);
    if (!dayObj) return;
    if (!navigator.onLine) {
      showToast('目前為離線狀態，需連網才能呼叫 Nano Banana 繪圖');
      return;
    }

    const apiKey = (localStorage.getItem(STORAGE.GEMINI_KEY) || '').trim();
    if (!apiKey) {
      openGeminiKeyModal(dayNumber);
      return;
    }

    state.guideLoading[dayNumber] = true;
    state.guideErrors[dayNumber] = '';
    render();

    try {
      const endpoint =
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent?key=' +
        encodeURIComponent(apiKey);
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: dayObj.aiPrompt }] }],
          generationConfig: { responseModalities: ['IMAGE'] }
        })
      });
      const json = await resp.json();
      if (!resp.ok) {
        throw new Error(json?.error?.message || 'HTTP ' + resp.status);
      }
      const parts = json?.candidates?.[0]?.content?.parts || [];
      const imgPart = parts.find((p) => p.inlineData && p.inlineData.data);
      if (!imgPart) {
        throw new Error('模型未回傳圖片，請確認金鑰權限或稍後重試。');
      }
      const mime = imgPart.inlineData.mimeType || 'image/png';
      const dataUrl = 'data:' + mime + ';base64,' + imgPart.inlineData.data;
      await saveGuideImage(dayNumber, dataUrl);
      showToast('Day ' + dayNumber + ' 導覽卡已繪製並離線快取！');
    } catch (err) {
      state.guideErrors[dayNumber] = '生成失敗：' + (err.message || '請檢查網路或 API Key');
    } finally {
      state.guideLoading[dayNumber] = false;
      render();
    }
  }

  function openModal(html, onBind) {
    const backdrop = document.getElementById('modalBackdrop');
    const content = document.getElementById('modalContent');
    content.innerHTML = html;
    backdrop.classList.remove('hidden');
    if (onBind) onBind(content);
  }

  function closeModal() {
    document.getElementById('modalBackdrop').classList.add('hidden');
  }

  function openDayNoteModal(dayNumber) {
    const existing = state.dayNotes[dayNumber] || '';
    openModal(
      '<h3>Day ' + dayNumber + ' 家庭備忘錄</h3>' +
      '<p class="muted" style="margin:6px 0 10px">可記下包車司機電話、房號或長輩飲食備註，離線也能查看。</p>' +
      '<textarea id="noteInput" class="input" rows="4" placeholder="例如：司機王師傅、集合時間 08:45">' + esc(existing) + '</textarea>' +
      '<div class="row-gap" style="margin-top:14px">' +
      '<button id="cancelModalBtn" class="btn btn-outline flex-1" type="button">取消</button>' +
      '<button id="saveNoteBtn" class="btn btn-primary flex-1" type="button">儲存備忘</button>' +
      '</div>',
      (box) => {
        box.querySelector('#cancelModalBtn').onclick = closeModal;
        box.querySelector('#saveNoteBtn').onclick = () => {
          const val = box.querySelector('#noteInput').value.trim();
          if (val) state.dayNotes[dayNumber] = val;
          else delete state.dayNotes[dayNumber];
          localStorage.setItem(STORAGE.NOTES, JSON.stringify(state.dayNotes));
          closeModal();
          showToast('家庭備忘已離線保存');
          render();
        };
      }
    );
  }

  function openReturnFlightModal() {
    const rf = state.returnFlight || {
      airline: '立榮航空 UNI Air',
      flightNo: 'B7-',
      pnr: '',
      departTime: '16:15',
      arriveTime: '17:15',
      note: ''
    };
    openModal(
      '<h3>補登 1/27 回程航班（金門 → 台中）</h3>' +
      '<label>航空公司<input id="rfAirline" class="input" value="' + esc(rf.airline) + '" /></label>' +
      '<label style="display:block;margin-top:8px">班機號碼<input id="rfNo" class="input" value="' + esc(rf.flightNo) + '" placeholder="B7-8962" /></label>' +
      '<label style="display:block;margin-top:8px">訂位代號<input id="rfPnr" class="input" value="' + esc(rf.pnr) + '" placeholder="例如 5XXXXX" /></label>' +
      '<div class="row-gap" style="margin-top:8px">' +
      '<label class="flex-1">金門起飛<input id="rfDep" class="input" value="' + esc(rf.departTime) + '" /></label>' +
      '<label class="flex-1">台中抵達<input id="rfArr" class="input" value="' + esc(rf.arriveTime) + '" /></label>' +
      '</div>' +
      '<label style="display:block;margin-top:8px">備註<input id="rfNote" class="input" value="' + esc(rf.note) + '" placeholder="第二組代號或提醒" /></label>' +
      '<div class="row-gap" style="margin-top:16px">' +
      '<button id="cancelRf" class="btn btn-outline flex-1" type="button">取消</button>' +
      '<button id="saveRf" class="btn btn-primary flex-1" type="button">儲存離線備份</button>' +
      '</div>',
      (box) => {
        box.querySelector('#cancelRf').onclick = closeModal;
        box.querySelector('#saveRf').onclick = () => {
          state.returnFlight = {
            airline: box.querySelector('#rfAirline').value.trim(),
            flightNo: box.querySelector('#rfNo').value.trim(),
            pnr: box.querySelector('#rfPnr').value.trim().toUpperCase(),
            departTime: box.querySelector('#rfDep').value.trim(),
            arriveTime: box.querySelector('#rfArr').value.trim(),
            note: box.querySelector('#rfNote').value.trim()
          };
          localStorage.setItem(STORAGE.RETURN_FLIGHT, JSON.stringify(state.returnFlight));
          closeModal();
          showToast('回程班機資訊已離線儲存');
          render();
        };
      }
    );
  }

  function openGeminiKeyModal(dayToGenerateAfter) {
    const existing = localStorage.getItem(STORAGE.GEMINI_KEY) || '';
    openModal(
      '<h3>設定 Nano Banana (Gemini) 金鑰</h3>' +
      '<p class="muted" style="margin:6px 0 10px">為了保障 GitHub 公開網頁的安全性，金鑰只會儲存在您自己手機的瀏覽器本機（localStorage），絕不上傳至 GitHub。您也可以不填金鑰，直接從手機相簿匯入導覽圖。</p>' +
      '<input id="geminiKeyInput" class="input" type="password" value="' + esc(existing) + '" placeholder="貼上您的 Gemini API Key" />' +
      '<div class="row-gap" style="margin-top:14px">' +
      '<button id="cancelKeyBtn" class="btn btn-outline flex-1" type="button">關閉</button>' +
      '<button id="saveKeyBtn" class="btn btn-primary flex-1" type="button">儲存並繼續</button>' +
      '</div>',
      (box) => {
        box.querySelector('#cancelKeyBtn').onclick = closeModal;
        box.querySelector('#saveKeyBtn').onclick = () => {
          const val = box.querySelector('#geminiKeyInput').value.trim();
          if (val) localStorage.setItem(STORAGE.GEMINI_KEY, val);
          else localStorage.removeItem(STORAGE.GEMINI_KEY);
          closeModal();
          if (val && dayToGenerateAfter) {
            generateGuideCardWithGemini(dayToGenerateAfter);
          } else {
            showToast('金鑰設定已更新');
            render();
          }
        };
      }
    );
  }

  function openZoomModal(dayObj, imgSrc) {
    openModal(
      '<div class="row-between" style="margin-bottom:10px">' +
      '<h3 style="margin:0">Day ' + dayObj.day + '・' + esc(dayObj.title) + '</h3>' +
      '<button id="closeZoomBtn" class="btn btn-outline" style="min-height:40px;padding:4px 12px" type="button">✕</button>' +
      '</div>' +
      '<img src="' + imgSrc + '" alt="導覽圖放大" style="width:100%;border-radius:14px;display:block" />' +
      '<p style="margin:12px 0 6px">' + esc(dayObj.summary) + '</p>' +
      '<p style="margin:0;color:var(--primary);font-weight:700">長輩叮嚀：' + esc(dayObj.elderNote) + '</p>',
      (box) => {
        box.querySelector('#closeZoomBtn').onclick = closeModal;
      }
    );
  }

  async function copyText(label, code) {
    try {
      await navigator.clipboard.writeText(code);
      showToast('已複製' + label + '：' + code);
    } catch (_) {
      showToast(label + '：' + code);
    }
  }

  function renderItinerary(root) {
    const dayObj = DATA.days.find((d) => d.day === state.day) || DATA.days[0];
    const doneCount = dayObj.stops.filter((s) => state.doneStops.has(s.id)).length;
    const note = state.dayNotes[dayObj.day] || '';
    const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.navigator.standalone;

    let html = '';

    // Hero Card
    html += '<section class="card">';
    html += '<div class="hero-wrap"><img src="./assets/hero.jpg" alt="金門廈門鼓浪嶼插畫" />';
    html += '<div class="hero-overlay"><span class="badge-dark">✓ PWA 離線可用</span>';
    html += '<div class="hero-title-group"><div class="hero-sub">2027/01/22 – 01/27・全家 6 人・純玩訂制</div>';
    html += '<h2>金門・廈門・詔安・泉州 6 日伴遊</h2></div></div></div>';
    html += '<div class="card-body"><div class="row-gap">';
    html += '<button id="heroSeniorBtn" class="btn ' + (state.seniorMode ? 'btn-secondary' : 'btn-soft') + ' flex-1" type="button">' +
      (state.seniorMode ? '👁️ 長輩高對比大字：開' : '👁️ 開啟長輩友善模式') + '</button>';
    html += '<button id="heroTransitBtn" class="btn btn-outline" type="button">⛴️ 查船班機票</button>';
    html += '</div>';

    // 5-night Hotels Overview Strip
    if (DATA.hotelsSummary && DATA.hotelsSummary.length) {
      html += '<div class="note-box" style="margin-top:10px;background:var(--primary-container);color:var(--on-primary-container)">';
      html += '<div style="font-weight:800;margin-bottom:4px">🏨 五晚住宿總覽</div>';
      DATA.hotelsSummary.forEach((h) => {
        html += '<div style="font-size:0.9rem;line-height:1.5"><strong>' + esc(h.nights) + '：</strong>' + esc(h.name) + ' <span class="muted">(' + esc(h.city) + ')</span></div>';
      });
      html += '</div>';
    }

    if (state.deferredInstallPrompt) {
      html += '<button id="installPwaBtn" class="btn btn-primary btn-full" style="margin-top:10px" type="button">📲 一鍵安裝「廈門伴遊」到手機桌面</button>';
    } else if (isIos) {
      html += '<div class="tip-box" style="margin-top:10px">📲 <strong>iPhone 加入桌面：</strong>點擊 Safari 下方「分享」按鈕 → 選擇「加入主畫面」，搭飛機或搭船無網路也能直接開啟！</div>';
    }
    html += '</div></section>';

    // Day Selector Pills
    html += '<div class="pill-strip">';
    DATA.days.forEach((d) => {
      html += '<button class="day-pill ' + (d.day === state.day ? 'active' : '') + '" data-day="' + d.day + '" type="button">';
      html += 'Day ' + d.day + '<small>' + esc(d.date) + ' ' + esc(d.weekday) + '</small></button>';
    });
    html += '</div>';

    // Compact Daily Weather Bar (No API Key - Open-Meteo, just like UK trip)
    const dayCity = DATA.weatherCities.find((c) => c.id === dayObj.weatherCityId) || DATA.weatherCities[0];
    html += '<section class="card" style="border-color:var(--primary)"><div class="card-body" style="padding:12px 14px">';
    html += '<div class="row-between" style="gap:8px">';
    html += '<div style="font-weight:800;color:var(--primary)">🌦️ 今日目的地天氣・' + esc(dayCity.name) + '</div>';
    html += '<button id="gotoWeatherBtn" class="btn btn-outline" style="min-height:34px;padding:4px 10px;font-size:0.84rem;white-space:nowrap;flex-shrink:0" type="button">5日預報 / 地圖</button>';
    html += '</div>';
    if (state.weatherInfo && state.weatherInfo.cityId === dayCity.id) {
      const w = state.weatherInfo;
      html += '<div class="row-gap wrap" style="margin-top:6px;align-items:center">';
      html += '<span class="tag tag-primary">' + w.temp + '°C ' + esc(w.text) + '</span>';
      html += '<span class="tag tag-success">體感 ' + w.apparent + '°C</span>';
      html += '<span class="muted" style="font-size:0.84rem">💧 濕度 ' + w.humidity + '%・💨 風速 ' + w.wind + ' km/h（免 API Key）</span>';
      html += '</div>';
    } else if (state.weatherLoading) {
      html += '<div class="muted" style="margin-top:6px;font-size:0.88rem">正在從 Open-Meteo 免費查詢即時天氣…</div>';
    } else {
      html += '<div class="muted" style="margin-top:6px;font-size:0.88rem">資料來源：Open-Meteo 公開天氣（免 API Key），點右側可查看完整預報。</div>';
    }
    html += '</div></section>';

    // Day Summary Card
    html += '<section class="card"><div class="card-body">';
    html += '<div class="row-between"><span class="tag tag-primary">Day ' + dayObj.day + '・' + esc(dayObj.region) + '</span>';
    html += '<span style="color:var(--primary);font-weight:800">進度 ' + doneCount + ' / ' + dayObj.stops.length + '</span></div>';
    html += '<h3 style="margin:10px 0 6px">' + esc(dayObj.title) + '</h3>';
    html += '<p class="muted" style="margin:0">' + esc(dayObj.summary) + '</p>';

    // Daily Hotel Box
    if (dayObj.hotel) {
      const h = dayObj.hotel;
      const hotelGmaps = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(h.q);
      html += '<div class="note-box" style="margin-top:10px;border-left:4px solid var(--secondary)">';
      html += '<div class="row-between" style="gap:8px;align-items:flex-start">';
      html += '<div><div style="font-weight:800;color:var(--secondary)">🏨 今晚住宿：' + esc(h.name) + '</div>';
      html += '<div class="muted" style="font-size:0.86rem;margin-top:2px">' + esc(h.area) + '</div></div>';
      html += '<a class="btn btn-outline" style="min-height:36px;padding:4px 10px;font-size:0.84rem;white-space:nowrap;flex-shrink:0" href="' + hotelGmaps + '" target="_blank" rel="noopener">📍 導航</a>';
      html += '</div>';
      html += '<div style="margin-top:6px;font-size:0.9rem">' + esc(h.note) + '</div>';
      html += '</div>';
    } else {
      html += '<div class="note-box" style="margin-top:10px"><strong>🏠 今晚住宿：</strong>溫暖的家（今日搭小三通與班機返抵台中）</div>';
    }

    html += '<div class="tip-box"><strong>💡 長輩貼心提醒：</strong>' + esc(dayObj.elderNote) + '</div>';
    if (note) {
      html += '<div class="note-box"><strong>📝 家庭備忘（已離線儲存）：</strong><br/>' + esc(note).replace(/\n/g, '<br/>') + '</div>';
    }
    html += '<button id="editNoteBtn" class="btn btn-outline btn-full" style="margin-top:12px" type="button">' +
      (note ? '✏️ 編輯今日家庭備忘' : '📝 新增今日家庭備忘（離線保存）') + '</button>';
    html += '</div></section>';

    // Timeline Stops
    dayObj.stops.forEach((stop) => {
      const done = state.doneStops.has(stop.id);
      const storyOpen = state.expandedStories.has(stop.id);
      const isSpeaking = state.speakingStopId === stop.id;
      html += '<article class="card ' + (done ? 'stop-done' : '') + '"><div class="card-body">';
      html += '<div class="row-between">';
      html += '<div class="row-gap wrap"><span class="time-badge">' + esc(stop.time) + '</span><span class="tag tag-success">' + esc(stop.pace) + '</span></div>';
      html += '<button class="btn ' + (done ? 'btn-primary' : 'btn-outline') + '" style="min-height:44px;padding:6px 12px" data-toggle-stop="' + stop.id + '" type="button">' +
        (done ? '✓ 已完成' : '○ 標記') + '</button>';
      html += '</div>';
      html += '<h3 class="stop-title" style="margin:10px 0 4px">' + esc(stop.title) + '</h3>';
      html += '<p class="muted" style="margin:0">' + esc(stop.sub) + '</p>';
      html += '<hr class="divider" />';
      html += '<p style="margin:0 0 10px"><strong>貼心叮嚀：</strong>' + esc(stop.tip) + '</p>';

      if (stop.story && storyOpen) {
        html += '<div class="story-box">';
        html += '<div class="row-between" style="margin-bottom:6px;gap:8px">';
        html += '<strong>📖 景點小故事</strong>';
        html += '<button class="btn btn-outline" style="min-height:34px;padding:2px 10px;font-size:0.8rem;white-space:nowrap" data-speech-rate="1" type="button">' +
          (state.speechRate < 0.85 ? '🐢 長輩慢速' : '🔊 正常語速') + '</button>';
        html += '</div>';
        html += '<div>' + esc(stop.story) + '</div>';
        html += '</div>';
      }

      html += '<div class="row-gap wrap">';
      if (stop.story) {
        html += '<button class="btn btn-soft flex-1" style="min-height:44px;padding:6px 10px;white-space:nowrap" data-story-stop="' + stop.id + '" type="button">' +
          (storyOpen ? '📖 收合故事' : '📖 景點故事') + '</button>';
        html += '<button class="btn ' + (isSpeaking ? 'btn-secondary' : 'btn-outline') + '" style="min-height:44px;padding:6px 12px;white-space:nowrap" data-speak-stop="' + stop.id + '" type="button">' +
          (isSpeaking ? '⏹️ 停止' : '🔊 朗讀') + '</button>';
      }
      html += '<button class="btn btn-outline flex-1" style="min-height:44px;padding:6px 10px;white-space:nowrap" data-map-stop="' + stop.id + '" type="button">🗺️ 地圖位置</button>';
      html += '</div>';
      html += '</div></article>';
    });

    // Prev / Next Day buttons
    html += '<div class="row-gap" style="margin-top:8px">';
    html += '<button id="prevDayBtn" class="btn btn-outline flex-1" ' + (state.day <= 1 ? 'disabled' : '') + ' type="button">← 上一天</button>';
    html += '<button id="nextDayBtn" class="btn btn-primary flex-1" ' + (state.day >= 6 ? 'disabled' : '') + ' type="button">下一天 →</button>';
    html += '</div>';

    root.innerHTML = html;

    root.querySelector('#heroSeniorBtn').onclick = toggleSeniorMode;
    root.querySelector('#heroTransitBtn').onclick = () => switchTab('transit');
    const installBtn = root.querySelector('#installPwaBtn');
    if (installBtn) {
      installBtn.onclick = async () => {
        if (!state.deferredInstallPrompt) return;
        state.deferredInstallPrompt.prompt();
        await state.deferredInstallPrompt.userChoice;
        state.deferredInstallPrompt = null;
        render();
      };
    }
    const gotoWeatherBtn = root.querySelector('#gotoWeatherBtn');
    if (gotoWeatherBtn) {
      gotoWeatherBtn.onclick = () => {
        state.weatherCityId = dayCity.id;
        state.mapDayFilter = dayObj.day;
        switchTab('map');
        fetchWeather(dayCity.id);
      };
    }
    root.querySelectorAll('[data-day]').forEach((btn) => {
      btn.onclick = () => {
        state.day = Number(btn.dataset.day);
        const nextDay = DATA.days.find((d) => d.day === state.day);
        render();
        if (nextDay && nextDay.weatherCityId && state.weatherCityId !== nextDay.weatherCityId) {
          fetchWeather(nextDay.weatherCityId);
        }
      };
    });
    root.querySelector('#editNoteBtn').onclick = () => openDayNoteModal(dayObj.day);
    root.querySelectorAll('[data-toggle-stop]').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.dataset.toggleStop;
        if (state.doneStops.has(id)) state.doneStops.delete(id);
        else state.doneStops.add(id);
        localStorage.setItem(STORAGE.DONE, JSON.stringify(Array.from(state.doneStops)));
        render();
      };
    });
    root.querySelectorAll('[data-story-stop]').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.dataset.storyStop;
        if (state.expandedStories.has(id)) state.expandedStories.delete(id);
        else state.expandedStories.add(id);
        render();
      };
    });
    root.querySelectorAll('[data-speak-stop]').forEach((btn) => {
      btn.onclick = () => toggleSpeakStop(btn.dataset.speakStop);
    });
    root.querySelectorAll('[data-speech-rate]').forEach((btn) => {
      btn.onclick = () => {
        state.speechRate = state.speechRate < 0.85 ? 0.95 : 0.72;
        localStorage.setItem(STORAGE.SPEECH_RATE, String(state.speechRate));
        showToast(state.speechRate < 0.85 ? '已切換為「長輩慢速語音」' : '已切換為「正常語速」');
        if (state.speakingStopId) {
          const curId = state.speakingStopId;
          stopSpeech(false);
          toggleSpeakStop(curId);
        } else {
          render();
        }
      };
    });
    root.querySelectorAll('[data-map-stop]').forEach((btn) => {
      btn.onclick = () => {
        state.focusedStopId = btn.dataset.mapStop;
        state.mapDayFilter = dayObj.day;
        switchTab('map');
      };
    });
    root.querySelector('#prevDayBtn').onclick = () => {
      if (state.day > 1) {
        state.day--;
        const nextDay = DATA.days.find((d) => d.day === state.day);
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        if (nextDay && nextDay.weatherCityId && state.weatherCityId !== nextDay.weatherCityId) {
          fetchWeather(nextDay.weatherCityId);
        }
      }
    };
    root.querySelector('#nextDayBtn').onclick = () => {
      if (state.day < 6) {
        state.day++;
        const nextDay = DATA.days.find((d) => d.day === state.day);
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        if (nextDay && nextDay.weatherCityId && state.weatherCityId !== nextDay.weatherCityId) {
          fetchWeather(nextDay.weatherCityId);
        }
      }
    };
  }

  function renderGuideCards(root) {
    let html = '<section class="card"><div class="card-body">';
    html += '<div class="row-between"><h2 style="margin:0">✨ 每日景點視覺導覽卡</h2><span class="tag tag-success" style="white-space:nowrap">✓ 6/6 已內建</span></div>';
    html += '<p class="muted" style="margin:8px 0 0">已預先以 Nano Banana 繪製全 6 天專屬水彩導覽插畫並內建離線快取，免 API Key、斷網也能大圖欣賞！您也可點選「替換照片」換成旅途中拍的全家福。</p>';
    html += '</div></section>';

    DATA.days.forEach((d) => {
      const customImg = state.guideImages[d.day];
      const img = customImg || d.guideImage;

      html += '<article class="card">';
      html += '<div class="guide-img-box">';
      html += '<img src="' + img + '" alt="Day ' + d.day + ' 視覺導覽圖" data-zoom-day="' + d.day + '" />';
      html += '<span class="badge-dark" style="position:absolute;top:10px;left:10px">' + (customImg ? '📷 自訂照片（離線）' : '✓ Nano Banana 插畫') + '</span>';
      html += '<span class="badge-dark" style="position:absolute;bottom:10px;right:10px;color:#fff">🔍 點圖放大</span>';
      html += '</div>';

      html += '<div class="card-body">';
      html += '<div class="row-between"><span class="time-badge">Day ' + d.day + '・' + esc(d.date) + ' (' + esc(d.weekday) + ')</span><span style="color:var(--secondary);font-weight:700">' + esc(d.region) + '</span></div>';
      html += '<h3 style="margin:10px 0 8px">' + esc(d.title) + '</h3>';
      d.highlights.forEach((h, i) => {
        html += '<div style="margin:4px 0"><span class="tag tag-primary" style="margin-right:6px">' + (i + 1) + '</span>' + esc(h) + '</div>';
      });
      if (d.hotel) {
        html += '<div style="margin:8px 0 0;color:var(--secondary);font-weight:700">🏨 住宿：' + esc(d.hotel.name) + '（' + esc(d.hotel.area) + '）</div>';
      }
      html += '<hr class="divider" />';
      html += '<p style="margin:0 0 10px"><strong>🍜 餐食提醒：</strong>' + esc(d.mustEat) + '</p>';
      html += '<div class="row-gap">';
      html += '<button class="btn btn-primary flex-1" data-zoom-btn="' + d.day + '" type="button">🔍 大圖賞析</button>';
      html += '<label class="btn btn-outline" style="cursor:pointer;white-space:nowrap">📷 替換照片<input type="file" accept="image/*" data-upload-day="' + d.day + '" style="display:none" /></label>';
      if (customImg) {
        html += '<button class="btn btn-outline" style="white-space:nowrap" data-reset-day="' + d.day + '" type="button">↩️ 恢復插畫</button>';
      }
      html += '</div>';
      html += '</div></article>';
    });

    root.innerHTML = html;

    const openDayZoom = (dNum) => {
      const dayObj = DATA.days.find((d) => d.day === dNum);
      if (dayObj) openZoomModal(dayObj, state.guideImages[dNum] || dayObj.guideImage);
    };
    root.querySelectorAll('[data-zoom-day]').forEach((imgEl) => {
      imgEl.onclick = () => openDayZoom(Number(imgEl.dataset.zoomDay));
    });
    root.querySelectorAll('[data-zoom-btn]').forEach((btn) => {
      btn.onclick = () => openDayZoom(Number(btn.dataset.zoomBtn));
    });
    root.querySelectorAll('[data-reset-day]').forEach((btn) => {
      btn.onclick = async () => {
        const dNum = Number(btn.dataset.resetDay);
        await deleteGuideImage(dNum);
        showToast('已恢復 Day ' + dNum + ' 預設水彩插畫');
        render();
      };
    });
    root.querySelectorAll('[data-upload-day]').forEach((input) => {
      input.onchange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const dNum = Number(input.dataset.uploadDay);
        const reader = new FileReader();
        reader.onload = async () => {
          await saveGuideImage(dNum, reader.result);
          showToast('Day ' + dNum + ' 導覽圖片已離線儲存！');
          render();
        };
        reader.readAsDataURL(file);
      };
    });
  }

  function renderMapWeather(root) {
    const city = DATA.weatherCities.find((c) => c.id === state.weatherCityId) || DATA.weatherCities[0];
    const focused = getFocusedStop();
    const stops = state.mapDayFilter
      ? allStops().filter((s) => s.dayNumber === state.mapDayFilter)
      : allStops();

    let html = '<div class="row-between" style="margin-bottom:6px;gap:8px"><div><h2 style="margin:0">🌤️ 即時天氣與穿衣建議</h2><div class="muted" style="font-size:0.8rem">✓ 免 API Key・Open-Meteo 公開天氣預報</div></div>';
    html += '<button id="refreshWeatherBtn" class="btn btn-outline" style="min-height:42px;padding:6px 14px;white-space:nowrap;flex-shrink:0" type="button">🔄 更新</button></div>';

    html += '<div class="pill-strip">';
    DATA.weatherCities.forEach((c) => {
      html += '<button class="chip ' + (c.id === city.id ? 'active' : '') + '" data-city="' + c.id + '" type="button">' + esc(c.name) + '</button>';
    });
    html += '</div>';

    // Weather Card
    html += '<section class="card">';
    html += '<div class="hero-wrap" style="height:130px"><img src="./assets/weather-coast.jpg" alt="廈門環島路海景" />';
    html += '<div class="hero-overlay"><span></span><div class="hero-title-group"><h2 style="margin:0">' + esc(city.name) + '・' + esc(city.subtitle) + '</h2>';
    if (state.weatherInfo) {
      html += '<div class="hero-sub">' + (state.weatherInfo.fromCache ? '📦 離線快取・更新於 ' : '即時更新於 ') + esc(state.weatherInfo.updated) + '</div>';
    }
    html += '</div></div></div><div class="card-body">';

    if (state.weatherLoading && !state.weatherInfo) {
      html += '<p style="text-align:center;margin:16px 0">正在載入即時天氣…</p>';
    } else if (state.weatherError && !state.weatherInfo) {
      html += '<div class="alert-box">' + esc(state.weatherError) + '</div>';
    } else if (state.weatherInfo) {
      const w = state.weatherInfo;
      html += '<div class="row-between">';
      html += '<div><div style="font-size:2.2rem;font-weight:900;line-height:1.1">' + w.temp + '°C</div>';
      html += '<div class="muted" style="font-weight:700">' + esc(w.text) + '・體感 ' + w.apparent + '°C</div></div>';
      html += '<div style="text-align:right"><div>💧 濕度 ' + w.humidity + '%</div><div>💨 風速 ' + w.wind + ' km/h</div></div>';
      html += '</div>';
      html += '<div class="tip-box"><strong>🧥 長輩穿衣建議：</strong>' + esc(w.advice) + '</div>';
      html += '<h4 style="margin:14px 0 6px">未來 5 日預報</h4><div class="forecast-strip">';
      w.forecast.forEach((f) => {
        html += '<div class="forecast-day"><strong>' + esc(f.label) + '</strong><div class="muted" style="font-size:0.78rem">' + esc(f.text) + '</div>';
        html += '<div style="color:var(--primary);font-weight:800;margin-top:4px">' + f.max + '° / ' + f.min + '°</div>';
        html += '<div style="color:var(--secondary);font-size:0.76rem">降雨 ' + f.rain + '%</div></div>';
      });
      html += '</div>';
    }
    html += '</div></section>';

    // Interactive Map Card
    html += '<section class="card"><div class="card-body">';
    html += '<h2 style="margin:0 0 4px">📍 廈門・詔安・泉州・金門景點地圖</h2>';
    html += '<div class="muted" style="font-size:0.82rem;margin-bottom:8px">✓ 免 API Key・OpenStreetMap 互動地圖＋每日路線串聯</div>';
    html += '<div class="pill-strip">';
    html += '<button class="chip ' + (state.mapDayFilter === null ? 'active' : '') + '" data-map-day="all" type="button">全部 6 天</button>';
    for (let d = 1; d <= 6; d++) {
      html += '<button class="chip ' + (state.mapDayFilter === d ? 'active' : '') + '" data-map-day="' + d + '" type="button">Day ' + d + '</button>';
    }
    html += '</div>';

    if (state.online && window.L) {
      html += '<div id="leafletMapBox" class="map-frame"></div>';
    } else {
      html += '<div class="tip-box" style="text-align:center;margin:8px 0">☁️ 離線模式暫停載入線上圖磚，下方仍可點選景點查看長輩叮嚀或開啟手機內建地圖導航。</div>';
    }

    html += '<div style="font-weight:700;margin-top:10px">點選景點快速定位：</div>';
    html += '<div class="pill-strip">';
    stops.forEach((s) => {
      html += '<button class="chip ' + (s.id === focused.id ? 'active' : '') + '" data-focus-stop="' + s.id + '" type="button">D' + s.dayNumber + ' ' + esc(s.title) + '</button>';
    });
    html += '</div>';

    const gmapsUrl = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(focused.lat + ',' + focused.lng);
    const appleMapsUrl = 'https://maps.apple.com/?q=' + encodeURIComponent(focused.q) + '&ll=' + focused.lat + ',' + focused.lng;

    html += '<div class="note-box" style="background:var(--primary-container);color:var(--on-primary-container)">';
    html += '<strong>Day ' + focused.dayNumber + '・' + esc(focused.time) + '｜' + esc(focused.title) + '</strong>';
    html += '<p style="margin:6px 0 10px">' + esc(focused.tip) + '</p>';
    html += '<div class="row-gap">';
    html += '<a class="btn btn-primary flex-1" href="' + gmapsUrl + '" target="_blank" rel="noopener">Google 地圖導航</a>';
    html += '<a class="btn btn-outline flex-1" href="' + appleMapsUrl + '" target="_blank" rel="noopener">Apple 地圖</a>';
    html += '</div></div>';
    html += '</div></section>';

    root.innerHTML = html;

    root.querySelector('#refreshWeatherBtn').onclick = () => fetchWeather(state.weatherCityId);
    root.querySelectorAll('[data-city]').forEach((btn) => {
      btn.onclick = () => fetchWeather(btn.dataset.city);
    });
    root.querySelectorAll('[data-map-day]').forEach((btn) => {
      btn.onclick = () => {
        const val = btn.dataset.mapDay;
        state.mapDayFilter = val === 'all' ? null : Number(val);
        if (state.mapDayFilter) {
          const first = allStops().find((s) => s.dayNumber === state.mapDayFilter);
          if (first) state.focusedStopId = first.id;
        }
        render();
      };
    });
    root.querySelectorAll('[data-focus-stop]').forEach((btn) => {
      btn.onclick = () => {
        state.focusedStopId = btn.dataset.focusStop;
        render();
      };
    });

    if (state.online && window.L) {
      initLeafletMap(stops, focused);
    }
  }

  function initLeafletMap(stops, focused) {
    const mapEl = document.getElementById('leafletMapBox');
    if (!mapEl) return;
    if (leafletMap) {
      leafletMap.remove();
      leafletMap = null;
    }
    leafletMap = window.L.map(mapEl).setView([focused.lat, focused.lng], 13);
    window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(leafletMap);

    const points = [];
    stops.forEach((s) => {
      points.push([s.lat, s.lng]);
      const isFocused = s.id === focused.id;
      const bg = isFocused ? '#C85A3A' : '#0F6B6E';
      const sz = isFocused ? 34 : 28;
      const icon = window.L.divIcon({
        className: 'xm-pin',
        html: '<div style="background:' + bg + ';color:#fff;font-weight:800;font-size:12px;width:' + sz + 'px;height:' + sz + 'px;border-radius:50%;border:2px solid #fff;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,.35)">D' + s.dayNumber + '</div>',
        iconSize: [sz, sz],
        iconAnchor: [sz / 2, sz / 2]
      });
      const marker = window.L.marker([s.lat, s.lng], { icon }).addTo(leafletMap);
      marker.bindPopup('<strong>Day ' + s.dayNumber + ' ' + esc(s.time) + '</strong><br/>' + esc(s.title));
      if (isFocused) marker.openPopup();
    });

    if (state.mapDayFilter !== null && points.length > 1) {
      window.L.polyline(points, { color: '#0F6B6E', weight: 3, opacity: 0.72, dashArray: '7 8' }).addTo(leafletMap);
      leafletMap.fitBounds(points, { padding: [36, 36], maxZoom: 14 });
    }
  }

  function renderFerryCardHtml(ferry, dirLabel) {
    let html = '<article class="card" style="border-color:var(--primary)"><div class="card-body">';
    html += '<div class="row-between"><div><div style="color:var(--primary);font-weight:800">船名：' + esc(ferry.vessel) + '（' + esc(ferry.cabin) + '）</div>';
    html += '<div class="muted" style="font-size:0.86rem">' + esc(ferry.date) + '・狀態：已訂位</div></div>';
    html += '<div class="pnr-box ferry"><div style="font-size:0.74rem">訂位代號</div><div class="pnr-code">' + esc(ferry.code) + '</div></div></div>';
    html += '<div class="route-box"><div><div class="route-time">' + esc(ferry.departTime) + '</div><div>' + esc(ferry.departPort) + '</div></div>';
    html += '<div style="text-align:center">⛴️<div class="muted" style="font-size:0.78rem">約 30 分</div></div>';
    html += '<div style="text-align:right"><div class="route-time">' + esc(ferry.arriveTime) + '</div><div>' + esc(ferry.arrivePort) + '</div></div></div>';
    html += '<div style="font-weight:800;margin-bottom:6px">全員名單與台胞證號（全票 3 位・敬老票 3 位）</div>';
    DATA.ferryPassengers.forEach((p) => {
      html += '<div class="pax-row"><div><strong>' + p.idx + '. ' + esc(p.name) + '</strong> ';
      html += '<span class="tag ' + (p.senior ? 'tag-amber' : 'tag-success') + '">' + esc(p.type) + '</span></div>';
      html += '<span class="muted" style="font-size:0.88rem">台胞證 ' + esc(p.permit) + '</span></div>';
    });
    html += '<button class="btn btn-primary btn-full" style="margin-top:12px" data-copy-label="' + esc(dirLabel) + '船班代號" data-copy-code="' + esc(ferry.code) + '" type="button">📋 複製船班訂位代號 ' + esc(ferry.code) + '</button>';
    html += '</div></article>';
    return html;
  }

  function renderTransit(root) {
    let html = '<div class="row-between"><div><h2 style="margin:0">機票與小三通船班總覽</h2>';
    html += '<div class="muted" style="font-size:0.85rem">✓ 全部 6 位旅客票號已離線保存</div></div>';
    html += '<button id="transitSeniorBtn" class="btn btn-outline" style="padding:6px 12px;white-space:nowrap;flex-shrink:0" type="button">' + (state.seniorMode ? '👁️ 高對比大字中' : '👁️ 長輩模式') + '</button></div>';

    html += '<div class="segmented">';
    html += '<button class="' + (state.transitDir === 'outbound' ? 'active' : '') + '" data-dir="outbound" type="button">去程・1/22 (五)</button>';
    html += '<button class="' + (state.transitDir === 'return' ? 'active' : '') + '" data-dir="return" type="button">回程・1/27 (三)</button>';
    html += '</div>';

    if (state.transitDir === 'outbound') {
      html += '<div class="tag tag-secondary" style="display:block;padding:10px 14px;border-radius:12px;margin-bottom:10px">✈️ 去程第 1 段｜國內線飛機（共 2 組訂位・6 人同班機）</div>';

      DATA.outboundFlights.forEach((f) => {
        html += '<article class="card"><div class="card-body">';
        html += '<div class="row-between"><div><div style="color:var(--secondary);font-weight:800">' + esc(f.airline) + '・' + esc(f.flightNo) + '</div>';
        html += '<div class="muted" style="font-size:0.86rem">' + esc(f.date) + '・機型 ' + esc(f.aircraft) + '</div></div>';
        html += '<div class="pnr-box"><div style="font-size:0.74rem">訂位代號</div><div class="pnr-code">' + esc(f.pnr) + '</div></div></div>';
        html += '<div class="route-box"><div><div class="route-time">' + esc(f.departTime) + '</div><div>' + esc(f.departCity) + '</div></div>';
        html += '<div style="text-align:center">✈️<div class="muted" style="font-size:0.78rem">' + esc(f.duration) + '</div></div>';
        html += '<div style="text-align:right"><div class="route-time">' + esc(f.arriveTime) + '</div><div>' + esc(f.arriveCity) + '</div></div></div>';
        html += '<div style="font-weight:800;margin-bottom:6px">同組旅客與電子機票號碼（' + f.passengers.length + ' 位）</div>';
        f.passengers.forEach((p) => {
          html += '<div class="pax-row"><div><strong>' + esc(p.name) + '</strong> ' + (p.senior ? '<span class="tag tag-amber">長輩</span>' : '') + '</div>';
          html += '<span class="muted" style="font-size:0.88rem">' + esc(p.ticket) + '</span></div>';
        });
        html += '<button class="btn btn-primary btn-full" style="margin-top:12px" data-copy-label="機票訂位代號" data-copy-code="' + esc(f.pnr) + '" type="button">📋 複製訂位代號 ' + esc(f.pnr) + '</button>';
        html += '</div></article>';
      });

      html += '<div class="tip-box" style="margin:0 0 14px">🚐 <strong>金門轉乘接駁：尚義機場 → 水頭碼頭</strong><br/>15:30 落地後領行李搭車約 15 分鐘抵達碼頭，17:00 開船前時間充裕。</div>';
      html += '<div class="tag tag-primary" style="display:block;padding:10px 14px;border-radius:12px;margin-bottom:10px">⛴️ 去程第 2 段｜小三通客輪（6 人同船）</div>';
      html += renderFerryCardHtml(DATA.outboundFerry, '去程');
      html += '<div class="alert-box"><strong>⚠️ 出發前姓名核對小提醒：</strong><br/>立榮機票（5GSZ2U）旅客 4 顯示「廖德昭」，小三通船票（P0TQ38）旅客 4 顯示「廖昭德」，建議出發前再次確認與身分證及台胞證完全一致。</div>';
    } else {
      html += '<div class="tag tag-primary" style="display:block;padding:10px 14px;border-radius:12px;margin-bottom:10px">⛴️ 回程第 1 段｜小三通客輪（6 人同船）</div>';
      html += renderFerryCardHtml(DATA.returnFerry, '回程');
      html += '<div class="tip-box" style="margin:0 0 14px">🚐 <strong>金門轉乘接駁：水頭碼頭 → 尚義機場</strong><br/>12:30 廈門五通開船，約 13:00 抵水頭碼頭；通關後車程約 15 分鐘到尚義機場。</div>';
      html += '<div class="tag tag-secondary" style="display:block;padding:10px 14px;border-radius:12px;margin-bottom:10px">✈️ 回程第 2 段｜金門 → 台中班機</div>';

      const rf = state.returnFlight;
      html += '<article class="card"><div class="card-body">';
      if (!rf || !rf.flightNo) {
        html += '<h3 style="margin:0 0 6px">尚待補登回程班機（金門 KNH → 台中 RMQ）</h3>';
        html += '<p class="muted" style="margin:0 0 14px">訂好 1/27 回程機票後，點下方按鈕輸入班機號碼、起飛時間與訂位代號，系統會離線保存。</p>';
        html += '<button id="editRfBtn" class="btn btn-primary btn-full" type="button">✏️ 補登／修改回程航班</button>';
      } else {
        html += '<div class="row-between"><div><div style="color:var(--secondary);font-weight:800">' + esc(rf.airline) + '・' + esc(rf.flightNo) + '</div>';
        html += '<div class="muted" style="font-size:0.86rem">2027 / 01 / 27 (三) 金門 KNH → 台中 RMQ</div></div>';
        if (rf.pnr) html += '<div class="pnr-box"><div style="font-size:0.74rem">訂位代號</div><div class="pnr-code">' + esc(rf.pnr) + '</div></div>';
        html += '</div>';
        html += '<div class="route-box"><div><div class="route-time">' + esc(rf.departTime || '--:--') + '</div><div>金門 (KNH)</div></div>';
        html += '<div>✈️</div>';
        html += '<div style="text-align:right"><div class="route-time">' + esc(rf.arriveTime || '--:--') + '</div><div>台中 (RMQ)</div></div></div>';
        if (rf.note) html += '<p class="muted" style="margin:0 0 12px">備註：' + esc(rf.note) + '</p>';
        html += '<div class="row-gap">';
        if (rf.pnr) html += '<button class="btn btn-primary flex-1" data-copy-label="回程機票代號" data-copy-code="' + esc(rf.pnr) + '" type="button">📋 複製代號</button>';
        html += '<button id="editRfBtn" class="btn btn-outline flex-1" type="button">✏️ 修改航班</button>';
        html += '</div>';
      }
      html += '</div></article>';
    }

    root.innerHTML = html;

    root.querySelector('#transitSeniorBtn').onclick = toggleSeniorMode;
    root.querySelectorAll('[data-dir]').forEach((btn) => {
      btn.onclick = () => {
        state.transitDir = btn.dataset.dir;
        render();
      };
    });
    root.querySelectorAll('[data-copy-code]').forEach((btn) => {
      btn.onclick = () => copyText(btn.dataset.copyLabel, btn.dataset.copyCode);
    });
    const editRf = root.querySelector('#editRfBtn');
    if (editRf) editRf.onclick = openReturnFlightModal;
  }

  function stopSpeech(shouldRender) {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    state.speakingStopId = null;
    if (shouldRender) render();
  }

  function toggleSpeakStop(stopId) {
    if (!('speechSynthesis' in window)) {
      showToast('此瀏覽器不支援語音朗讀，請直接展開文字閱讀');
      return;
    }
    if (state.speakingStopId === stopId) {
      stopSpeech(true);
      return;
    }
    const stop = allStops().find((s) => s.id === stopId);
    if (!stop) return;
    state.expandedStories.add(stopId);
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(stop.title + '。' + (stop.story || stop.tip));
    utter.lang = 'zh-TW';
    utter.rate = state.speechRate;
    utter.onend = () => {
      if (state.speakingStopId === stopId) {
        state.speakingStopId = null;
        render();
      }
    };
    utter.onerror = () => {
      state.speakingStopId = null;
      render();
    };
    state.speakingStopId = stopId;
    render();
    window.speechSynthesis.speak(utter);
  }

  function openTaxiCardModal(hotelCard) {
    openModal(
      '<div class="taxi-big-modal">' +
      '<div class="tag tag-primary">🚕 出示給司機看（超大字）</div>' +
      '<div class="taxi-big-name">' + esc(hotelCard.name) + '</div>' +
      '<div class="taxi-big-addr">' + esc(hotelCard.address) + '</div>' +
      '<div class="tip-box" style="text-align:left;font-size:1.08rem">' + esc(hotelCard.note) + '</div>' +
      '<button id="closeTaxiBtn" class="btn btn-primary btn-full" style="margin-top:16px" type="button">關閉</button>' +
      '</div>',
      (box) => {
        box.querySelector('#closeTaxiBtn').onclick = closeModal;
      }
    );
  }

  function renderTools(root) {
    let html = '<div class="row-between" style="margin-bottom:8px"><div><h2 style="margin:0">🧳 家庭實用工具箱</h2>';
    html += '<div class="muted" style="font-size:0.84rem">✓ 免網路、免 API Key，行前到當地皆可用</div></div></div>';

    html += '<div class="segmented">';
    html += '<button class="' + (state.toolsSubTab === 'checklist' ? 'active' : '') + '" style="white-space:nowrap;font-size:0.86rem" data-tool-sub="checklist" type="button">✅ 行前清單</button>';
    html += '<button class="' + (state.toolsSubTab === 'food' ? 'active' : '') + '" style="white-space:nowrap;font-size:0.86rem" data-tool-sub="food" type="button">🍜 美食伴手</button>';
    html += '<button class="' + (state.toolsSubTab === 'emergency' ? 'active' : '') + '" style="white-space:nowrap;font-size:0.86rem" data-tool-sub="emergency" type="button">🆘 聯絡/匯率</button>';
    html += '</div>';

    if (state.toolsSubTab === 'checklist') {
      const totalItems = DATA.packingChecklist.reduce((acc, g) => acc + g.items.length, 0);
      const checkedCount = DATA.packingChecklist.reduce((acc, g) => acc + g.items.filter((it) => state.checklistDone.has(it.id)).length, 0);

      html += '<section class="card"><div class="card-body">';
      html += '<div class="row-between"><h3 style="margin:0">行前打包檢查進度</h3><span class="tag tag-success">' + checkedCount + ' / ' + totalItems + '</span></div>';
      html += '<p class="muted" style="margin:6px 0 0;font-size:0.88rem">勾選進度會自動儲存在您的手機裡，不怕遺漏台胞證或常備藥。</p>';
      html += '</div></section>';

      DATA.packingChecklist.forEach((grp) => {
        html += '<section class="card"><div class="card-body">';
        html += '<h3 style="margin:0 0 8px;color:var(--primary)">' + esc(grp.group) + '</h3>';
        grp.items.forEach((it) => {
          const isChecked = state.checklistDone.has(it.id);
          html += '<label class="check-row ' + (isChecked ? 'checked' : '') + '">';
          html += '<input type="checkbox" data-check-item="' + it.id + '" ' + (isChecked ? 'checked' : '') + ' />';
          html += '<div><div class="check-title" style="font-weight:700">' + esc(it.title) + '</div>';
          html += '<div class="muted" style="font-size:0.85rem;margin-top:2px">' + esc(it.note) + '</div></div>';
          html += '</label>';
        });
        html += '</div></section>';
      });

      html += '<button id="resetChecklistBtn" class="btn btn-outline btn-full" type="button">↺ 重置全部勾選</button>';
    } else if (state.toolsSubTab === 'food') {
      const cities = ['全部', ...DATA.foodGuide.map((g) => g.city)];
      html += '<div class="pill-strip">';
      cities.forEach((c) => {
        html += '<button class="chip ' + (state.foodCity === c ? 'active' : '') + '" data-food-city="' + esc(c) + '" type="button">' + esc(c) + '</button>';
      });
      html += '</div>';

      html += '<div class="alert-box" style="margin-bottom:12px"><strong>⚠️ 返台海關小叮嚀：</strong>所有<strong>肉類製品</strong>（含肉鬆餅、肉乾、火腿腸、肉粽）皆不可帶回金門與台灣；茶葉、南普陀素餅、貢糖、一條根可安心攜帶！</div>';

      DATA.foodGuide
        .filter((g) => state.foodCity === '全部' || g.city === state.foodCity)
        .forEach((grp) => {
          html += '<section class="card"><div class="card-body">';
          html += '<h3 style="margin:0 0 10px;color:var(--primary)">📍 ' + esc(grp.city) + '</h3>';
          grp.items.forEach((item, idx) => {
            if (idx > 0) html += '<hr class="divider" />';
            const isOk = item.okReturn.startsWith('✓');
            html += '<div class="row-between wrap" style="gap:6px">';
            html += '<strong style="font-size:1.04rem">' + esc(item.name) + '</strong>';
            html += '<span class="tag ' + (isOk ? 'tag-success' : 'tag-amber') + '">' + esc(item.okReturn) + '</span>';
            html += '</div>';
            html += '<div style="margin:4px 0"><span class="tag tag-primary">' + esc(item.tag) + '</span></div>';
            html += '<p class="muted" style="margin:4px 0 0;font-size:0.92rem">' + esc(item.desc) + '</p>';
          });
          html += '</div></section>';
        });
    } else {
      // Currency Converter
      html += '<section class="card"><div class="card-body">';
      html += '<div class="row-between" style="margin-bottom:8px"><h3 style="margin:0">💱 人民幣 ↔ 台幣快速換算</h3>';
      html += '<span class="tag tag-primary">1 RMB ≈ <span id="fxRateLabel">' + state.fxRate + '</span> TWD</span></div>';
      html += '<div class="row-gap">';
      html += '<label class="flex-1">人民幣 (¥)<input id="rmbInput" class="input" type="number" inputmode="decimal" value="' + esc(state.rmbInput) + '" /></label>';
      html += '<label class="flex-1">新台幣 (NT$)<input id="twdInput" class="input" type="number" inputmode="decimal" value="' + esc(state.twdInput) + '" /></label>';
      html += '</div>';
      html += '<div class="row-gap wrap" style="margin-top:10px">';
      [20, 50, 100, 200, 500].forEach((amt) => {
        html += '<button class="chip" style="padding:6px 10px;font-size:0.82rem" data-quick-rmb="' + amt + '" type="button">¥' + amt + ' ≈ NT$' + Math.round(amt * state.fxRate) + '</button>';
      });
      html += '</div>';
      html += '<label class="muted" style="display:block;font-size:0.84rem;margin-top:6px">調整匯率：<input id="fxRateInput" class="input" style="width:110px;display:inline-block;padding:6px 10px;margin-left:6px" type="number" step="0.05" value="' + state.fxRate + '" /></label>';
      html += '</div></section>';

      // Hotel Big Address Cards
      html += '<section class="card"><div class="card-body">';
      html += '<h3 style="margin:0 0 8px">🚕 飯店大字地址卡（搭車秀給司機）</h3>';
      DATA.emergencyInfo.hotelCards.forEach((hc, idx) => {
        html += '<div class="taxi-card">';
        html += '<div class="tag tag-primary">' + esc(hc.nights) + '</div>';
        html += '<div style="font-size:1.18rem;font-weight:900;margin:6px 0 4px">' + esc(hc.name) + '</div>';
        html += '<div class="muted" style="font-size:0.9rem;margin-bottom:8px">' + esc(hc.address) + '</div>';
        html += '<button class="btn btn-primary btn-full" data-taxi-idx="' + idx + '" type="button">🔍 放大全螢幕給司機看</button>';
        html += '</div>';
      });
      html += '</div></section>';

      // Public Emergency Numbers
      html += '<section class="card"><div class="card-body">';
      html += '<h3 style="margin:0 0 8px">🆘 急難與公開諮詢電話</h3>';
      DATA.emergencyInfo.publicNumbers.forEach((em, idx) => {
        if (idx > 0) html += '<hr class="divider" />';
        html += '<div class="row-between" style="gap:8px">';
        html += '<div><div style="font-weight:800">' + esc(em.label) + '</div><div class="muted" style="font-size:0.84rem">' + esc(em.desc) + '</div></div>';
        html += '<a class="btn btn-outline" style="white-space:nowrap;flex-shrink:0" href="tel:' + esc(em.number) + '">📞 ' + esc(em.display || em.number) + '</a>';
        html += '</div>';
      });
      html += '</div></section>';

      // Private Contacts (localStorage only)
      const pc = state.privateContacts;
      html += '<section class="card"><div class="card-body">';
      html += '<h3 style="margin:0 0 4px">📱 私人司機／導遊聯絡（僅存自己手機）</h3>';
      html += '<p class="muted" style="margin:0 0 10px;font-size:0.84rem">為保護隱私，以下資料僅存在這支手機的瀏覽器本機，不會上傳至公開 GitHub。</p>';
      html += '<div class="row-gap">';
      html += '<label class="flex-1">包車司機<input id="pcDriverName" class="input" placeholder="例如：王師傅" value="' + esc(pc.driverName) + '" /></label>';
      html += '<label class="flex-1">司機電話<input id="pcDriverPhone" class="input" type="tel" placeholder="138xxxx" value="' + esc(pc.driverPhone) + '" /></label>';
      html += '</div>';
      html += '<div class="row-gap" style="margin-top:8px">';
      html += '<label class="flex-1">導遊／聯繫人<input id="pcGuideName" class="input" placeholder="姓名" value="' + esc(pc.guideName) + '" /></label>';
      html += '<label class="flex-1">聯繫電話<input id="pcGuidePhone" class="input" type="tel" placeholder="電話號碼" value="' + esc(pc.guidePhone) + '" /></label>';
      html += '</div>';
      html += '<label style="display:block;margin-top:8px">緊急備註<input id="pcFamilyNote" class="input" placeholder="例如：集合地點、緊急家人電話" value="' + esc(pc.familyNote) + '" /></label>';
      html += '<div class="row-gap" style="margin-top:12px">';
      html += '<button id="savePrivateContactsBtn" class="btn btn-primary flex-1" type="button">💾 儲存在本機</button>';
      if (pc.driverPhone) {
        html += '<a class="btn btn-outline" style="white-space:nowrap" href="tel:' + esc(pc.driverPhone) + '">📞 撥給司機</a>';
      }
      html += '</div>';
      html += '</div></section>';
    }

    root.innerHTML = html;

    root.querySelectorAll('[data-tool-sub]').forEach((btn) => {
      btn.onclick = () => {
        state.toolsSubTab = btn.dataset.toolSub;
        render();
      };
    });

    if (state.toolsSubTab === 'checklist') {
      root.querySelectorAll('[data-check-item]').forEach((cb) => {
        cb.onchange = () => {
          const id = cb.dataset.checkItem;
          if (cb.checked) state.checklistDone.add(id);
          else state.checklistDone.delete(id);
          localStorage.setItem(STORAGE.CHECKLIST, JSON.stringify(Array.from(state.checklistDone)));
          render();
        };
      });
      const resetBtn = root.querySelector('#resetChecklistBtn');
      if (resetBtn) {
        resetBtn.onclick = () => {
          state.checklistDone.clear();
          localStorage.setItem(STORAGE.CHECKLIST, '[]');
          showToast('已重置行前檢查清單');
          render();
        };
      }
    } else if (state.toolsSubTab === 'food') {
      root.querySelectorAll('[data-food-city]').forEach((btn) => {
        btn.onclick = () => {
          state.foodCity = btn.dataset.foodCity;
          render();
        };
      });
    } else {
      const rmbEl = root.querySelector('#rmbInput');
      const twdEl = root.querySelector('#twdInput');
      const fxEl = root.querySelector('#fxRateInput');
      if (rmbEl && twdEl) {
        rmbEl.oninput = () => {
          state.rmbInput = rmbEl.value;
          const v = parseFloat(rmbEl.value);
          state.twdInput = Number.isFinite(v) ? String(Math.round(v * state.fxRate)) : '';
          twdEl.value = state.twdInput;
        };
        twdEl.oninput = () => {
          state.twdInput = twdEl.value;
          const v = parseFloat(twdEl.value);
          state.rmbInput = Number.isFinite(v) ? (v / state.fxRate).toFixed(1) : '';
          rmbEl.value = state.rmbInput;
        };
      }
      if (fxEl) {
        fxEl.onchange = () => {
          const r = parseFloat(fxEl.value);
          if (r > 0) {
            state.fxRate = r;
            localStorage.setItem(STORAGE.FX_RATE, String(r));
            const v = parseFloat(state.rmbInput);
            if (Number.isFinite(v)) state.twdInput = String(Math.round(v * state.fxRate));
            render();
          }
        };
      }
      root.querySelectorAll('[data-quick-rmb]').forEach((btn) => {
        btn.onclick = () => {
          const amt = Number(btn.dataset.quickRmb);
          state.rmbInput = String(amt);
          state.twdInput = String(Math.round(amt * state.fxRate));
          render();
        };
      });
      root.querySelectorAll('[data-taxi-idx]').forEach((btn) => {
        btn.onclick = () => openTaxiCardModal(DATA.emergencyInfo.hotelCards[Number(btn.dataset.taxiIdx)]);
      });
      const savePcBtn = root.querySelector('#savePrivateContactsBtn');
      if (savePcBtn) {
        savePcBtn.onclick = () => {
          state.privateContacts = {
            driverName: root.querySelector('#pcDriverName').value.trim(),
            driverPhone: root.querySelector('#pcDriverPhone').value.trim(),
            guideName: root.querySelector('#pcGuideName').value.trim(),
            guidePhone: root.querySelector('#pcGuidePhone').value.trim(),
            familyNote: root.querySelector('#pcFamilyNote').value.trim()
          };
          localStorage.setItem(STORAGE.PRIVATE_CONTACTS, JSON.stringify(state.privateContacts));
          showToast('私人聯絡電話已儲存於本機');
          render();
        };
      }
    }
  }

  function switchTab(tab) {
    state.tab = tab;
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    render();
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (tab === 'map' && !state.weatherInfo && !state.weatherLoading) {
      fetchWeather(state.weatherCityId);
    }
  }

  function render() {
    const root = document.getElementById('appRoot');
    if (state.tab === 'itinerary') renderItinerary(root);
    else if (state.tab === 'guide') renderGuideCards(root);
    else if (state.tab === 'map') renderMapWeather(root);
    else if (state.tab === 'transit') renderTransit(root);
    else renderTools(root);
  }

  // Event wiring
  document.getElementById('seniorToggleBtn').onclick = toggleSeniorMode;
  document.getElementById('modalBackdrop').onclick = (e) => {
    if (e.target.id === 'modalBackdrop') closeModal();
  };
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.onclick = () => switchTab(btn.dataset.tab);
  });

  window.addEventListener('online', () => {
    updateOnlineBanner();
    showToast('已恢復網路連線');
    if (state.tab === 'map') fetchWeather(state.weatherCityId);
    render();
  });
  window.addEventListener('offline', () => {
    updateOnlineBanner();
    showToast('已切換為離線快取模式');
    render();
  });
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    state.deferredInstallPrompt = e;
    if (state.tab === 'itinerary') render();
  });

  // Register Service Worker for full offline PWA support
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  applySeniorMode();
  updateOnlineBanner();
  loadCachedGuideImages();
  fetchWeather(DATA.days[0].weatherCityId);
  render();
})();
