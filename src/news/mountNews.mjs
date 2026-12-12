// The approved news layout mounts inside the React News route.
export function mountNews(root) {
  const lifecycle = new AbortController();
  const { signal } = lifecycle;
  const previousTitle = document.title;
  const intervals = [];
  const repeat = (callback, delay) => intervals.push(window.setInterval(callback, delay));
  const request = (path, options) => fetch(path, { ...options, signal });

  const pressSources = [
    {
      id: 'kbs', name: 'KBS', feed: '최신 기사', url: 'https://news.kbs.co.kr/',
    },
    {
      id: 'jtbc', name: 'JTBC', feed: '최신 기사', url: 'https://news.jtbc.co.kr/',
    },
    {
      id: 'joongang', name: '중앙일보', feed: '많이 본 기사', url: 'https://www.joongang.co.kr/',
    },
    {
      id: 'yna', name: '연합뉴스', feed: '최신 기사', url: 'https://www.yna.co.kr/',
    },
    {
      id: 'chosun', name: '조선일보', feed: '최신 기사', url: 'https://www.chosun.com/',
    },
    {
      id: 'donga', name: '동아일보', feed: '최신 기사', url: 'https://www.donga.com/',
    },
    {
      id: 'hani', name: '한겨레', feed: '최신 기사', url: 'https://www.hani.co.kr/',
    },
    {
      id: 'khan', name: '경향신문', feed: '최신 기사', url: 'https://www.khan.co.kr/',
    },
    {
      id: 'hankyung', name: '한국경제', feed: '최신 기사', url: 'https://www.hankyung.com/',
    },
    {
      id: 'mk', name: '매일경제', feed: '헤드라인', url: 'https://www.mk.co.kr/',
    },
    {
      id: 'sbs', name: 'SBS', feed: '주요 뉴스', url: 'https://news.sbs.co.kr/',
    },
    {
      id: 'nocut', name: '노컷뉴스', feed: '최신 기사', url: 'https://www.nocutnews.co.kr/',
    },
    {
      id: 'newsis', name: '뉴시스', feed: '최신 속보', url: 'https://www.newsis.com/',
    },
  ];

  const publisherDomains = [
    ...pressSources.map(({ name, url }) => [new URL(url).hostname.replace(/^(?:www|news)\./, ''), name]),
    ['mbc.co.kr', 'MBC'],
    ['seoul.co.kr', '서울신문'],
    ['ytn.co.kr', 'YTN'],
    ['hankookilbo.com', '한국일보'],
    ['xportsnews.com', '엑스포츠뉴스'],
  ];

  const newsProviders = ['naver', 'google'];
  const newsRetryTimers = new Map();
  signal.addEventListener('abort', () => {
    for (const timer of newsRetryTimers.values()) clearTimeout(timer);
  }, { once: true });
  const googlePublisherNames = new Map();
  const movementLabels = {
    up: ['▲', '계단 상승'],
    down: ['▼', '계단 하락'],
    same: ['—', '순위 유지'],
    new: ['NEW', '새로 진입'],
  };
  const trendList = root.querySelector('#trends');
  const keywordRank = root.querySelector('#keyword-rank');
  const keywordRankNumber = root.querySelector('#keyword-rank-number');
  const keywordValue = root.querySelector('#keyword-value');
  const chart = root.querySelector('#interest-chart');
  const chartSeries = root.querySelector('#chart-series');
  // 그래프가 화면에 들어올 때 data-visible을 붙여, 맨 오른쪽 막대가 그때 자라나게 한다.
  const chartObserver = 'IntersectionObserver' in window
    ? new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.dataset.visible = '';
        chartObserver.unobserve(entry.target);
      }
    }, { threshold: .4 })
    : null;

  function addElement(parent, tag, className, value) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (value !== undefined) element.textContent = value;
    parent.append(element);
    return element;
  }

  // 불러오는 동안 회색 막대(스켈레톤)를 보여 줍니다. 화면 읽기 프로그램에는 안내 문장을 읽어 줍니다.
  function showSkeleton(parent, count, label) {
    const list = addElement(parent, 'div', 'skeleton-list');
    list.setAttribute('aria-hidden', 'true');
    for (let index = 0; index < count; index += 1) {
      const row = addElement(list, 'span', 'skeleton-row');
      addElement(row, 'i');
      addElement(row, 'i');
    }
    if (label) addElement(parent, 'p', 'visually-hidden', label).setAttribute('role', 'status');
  }

  // 다시 시도 버튼: 둥근 화살표 아이콘, 누르면 돌면서 다시 불러옵니다.
  const retryIcon = root.querySelector('#naver-results .news-retry svg');
  function addRetryButton(parent, label, onRetry) {
    const button = addElement(parent, 'button', 'retry-spin');
    button.type = 'button';
    button.title = label;
    button.setAttribute('aria-label', label);
    button.append(retryIcon.cloneNode(true));
    button.addEventListener('click', () => {
      button.classList.add('is-spinning');
      button.setAttribute('aria-disabled', 'true');
      onRetry();
    }, { once: true });
    return button;
  }

  // 오류 안내: 카드 가운데에 문구와 다시 시도 버튼을 놓습니다.
  function addErrorState(parent, message, retryLabel, onRetry) {
    const box = addElement(parent, 'div', 'error-state');
    addElement(box, 'p', '', message).setAttribute('role', 'status');
    if (onRetry) addRetryButton(box, retryLabel, onRetry);
    return box;
  }

  async function renderInterest(query) {
    root.querySelector('#interest-query').textContent = '‘' + query + '’';
    const status = root.querySelector('#interest-status');
    status.hidden = false;
    status.classList.remove('error-state');
    status.dataset.state = 'loading';
    status.textContent = '검색 관심도를 불러오는 중…';
    chart.hidden = true;
    chartSeries.replaceChildren();
    status.classList.add('visually-hidden');
    chart.parentElement.querySelector('.skeleton-chart')?.remove();
    const chartSkeleton = addElement(chart.parentElement, 'div', 'skeleton-chart');
    chartSkeleton.setAttribute('aria-hidden', 'true');
    for (const height of [55, 80, 40, 65, 90, 50, 70]) addElement(chartSkeleton, 'i').style.height = height + '%';

    let result;
    let limited = false;
    try {
      const response = await request('/api/search-interest?' + new URLSearchParams({ q: query }));
      limited = response.status === 429;
      if (response.ok) result = await response.json();
    } catch {
      // Keep the interest failure inside its own section.
    }
    if (signal.aborted) return;
    chartSkeleton.remove();
    status.classList.remove('visually-hidden');
    status.dataset.state = result?.state ?? 'unavailable';
    // 안내 문구는 정해 둔 자리에서 줄을 나눈다(한 줄씩 span으로).
    const showLines = (...lines) => status.replaceChildren(...lines.map(line => {
      const span = document.createElement('span');
      span.className = 'status-line';
      span.textContent = line;
      return span;
    }));
    if (result?.state === 'unconfigured') {
      showLines('네이버 데이터랩 인증 정보가 설정되면', '관심도를 표시합니다.');
      return;
    }
    if (result?.state === 'empty') {
      showLines('최근 1주일간 이 검색어에 대한', '관심도 데이터가 없습니다.');
      return;
    }
    if (result?.state !== 'ok' || !Array.isArray(result.points) || !result.points.length) {
      showLines(limited ? '요청이 많습니다. 잠시 후 다시 확인해 주세요.' : '최근 검색 관심도를 불러오지 못했습니다.');
      status.classList.add('error-state');
      addRetryButton(status, '관심도 다시 시도', () => renderInterest(query));
      return;
    }

    const formatRatio = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 });
    chart.querySelector('.chart-line')?.remove();
    const columns = 7;
    const segments = [[]];
    result.points.forEach(({ ratio }, index) => {
      if (ratio === null) { segments.push([]); return; }
      segments.at(-1).push(((index + .5) / columns * 700).toFixed(1) + ',' + (100 - ratio).toFixed(1));
    });
    const svgNamespace = 'http://www.w3.org/2000/svg';
    const line = document.createElementNS(svgNamespace, 'svg');
    line.setAttribute('class', 'chart-line');
    line.setAttribute('viewBox', '0 0 700 100');
    line.setAttribute('preserveAspectRatio', 'none');
    line.setAttribute('aria-hidden', 'true');
    for (const segment of segments.filter(points => points.length > 1)) {
      const polyline = document.createElementNS(svgNamespace, 'polyline');
      polyline.setAttribute('points', segment.join(' '));
      line.append(polyline);
    }
    chart.append(line);
    // 값이 있는 가장 최근 날짜의 막대만 강조한다(오늘 값이 아직 없으면 그 전날).
    const latestIndex = result.points.findLastIndex(({ ratio }) => ratio !== null);
    for (const [index, { date, ratio }] of result.points.entries()) {
      const point = addElement(chartSeries, 'li', index === latestIndex ? 'chart-point is-latest' : 'chart-point');
      const track = addElement(point, 'span', 'chart-track');
      track.style.setProperty('--value', ratio ?? 0);
      if (ratio !== null) {
        addElement(track, 'span', 'chart-bar').setAttribute('aria-hidden', 'true');
        addElement(track, 'span', 'chart-dot').setAttribute('aria-hidden', 'true');
      }
      addElement(track, 'span', 'chart-value', ratio === null ? '—' : formatRatio.format(ratio));
      addElement(point, 'time', 'chart-date', date.slice(5).replace('-', '/')).dateTime = date;
    }
    status.hidden = true;
    chart.hidden = false;
    if (chartObserver) {
      delete chart.dataset.visible;
      chartObserver.unobserve(chart);
      chartObserver.observe(chart);
    } else {
      chart.dataset.visible = '';
    }
  }

  function publisherDisplayName(source) {
    const hostname = source.toLowerCase().replace(/\.$/, '');
    const publisher = publisherDomains.find(([domain]) => hostname === domain || hostname.endsWith('.' + domain));
    return publisher?.[1] ?? source;
  }

  const publisherDomain = (domain = '') => domain.toLowerCase().replace(/^(?:www|m)\./, '').replace(/\.$/, '');

  function rememberGooglePublishers(items) {
    googlePublisherNames.clear();
    for (const { domain, source } of items) {
      const key = publisherDomain(domain);
      const name = source?.trim();
      // A Google or Naver portal URL cannot identify the original publisher.
      if (!key || /(?:^|\.)(?:google|naver)\.com$/.test(key) || !/[가-힣]/.test(name ?? '')) continue;
      const previous = googlePublisherNames.get(key);
      googlePublisherNames.set(key, previous === undefined || previous === name ? name : null);
    }
    for (const label of root.querySelectorAll('#naver-results [data-publisher-domain]')) {
      label.textContent = googlePublisherNames.get(label.dataset.publisherDomain) ?? label.dataset.publisherFallback;
    }
  }

  function renderGroup({ id, status, items, retryAfter = 0 }) {
    const section = root.querySelector('#' + id + '-results');
    const provider = section.querySelector('h3').textContent;
    const message = section.querySelector('.news-message');
    const retry = section.querySelector('.news-retry');
    const retrying = status === 'loading' && !retry.hidden;
    retry.hidden = status !== 'failed' && !retrying;
    clearTimeout(newsRetryTimers.get(id));
    newsRetryTimers.delete(id);
    const cooling = status === 'failed' && Number.isFinite(retryAfter) && retryAfter > 0;
    const retryLabel = provider + ' 다시 시도';
    retry.setAttribute('aria-disabled', String(retrying || cooling));
    retry.title = retrying ? provider + ' 다시 불러오는 중' : cooling ? retryLabel + ' · 잠시 기다려 주세요' : retryLabel;
    retry.setAttribute('aria-label', retrying ? retry.title : retryLabel);
    if (cooling) {
      newsRetryTimers.set(id, setTimeout(() => {
        newsRetryTimers.delete(id);
        retry.setAttribute('aria-disabled', 'false');
        retry.title = retryLabel;
      }, Math.min(retryAfter, 30) * 1_000));
    }
    const list = section.querySelector('.articles');
    section.dataset.state = status;
    section.setAttribute('aria-busy', String(status === 'loading'));
    list.replaceChildren();

    if (status === 'loading') message.textContent = retrying ? '다시 불러오는 중…' : '불러오는 중…';
    else if (status === 'failed') message.textContent = '관련된 ' + provider + '를 받아오지 못했습니다. 다시 시도해주세요.';
    else if (status === 'unconfigured') message.textContent = '네이버 뉴스 검색 API 인증 정보가 설정되면 결과가 표시됩니다.';
    else message.textContent = '이 검색어와 관련된 기사가 없습니다.';
    message.hidden = items.length > 0;
    message.classList.toggle('visually-hidden', status === 'loading');
    retry.classList.toggle('is-spinning', retrying);
    if (status === 'loading') {
      for (let index = 0; index < 6; index += 1) {
        const row = addElement(list, 'li', 'skeleton-row');
        row.setAttribute('aria-hidden', 'true');
        addElement(row, 'i');
        addElement(row, 'i');
      }
    }

    for (const { title, source, domain, publishedAt, url } of items) {
      const sourceName = source?.trim() ?? '';
      const publisher = publisherDisplayName(sourceName);
      const headline = title;
      const item = addElement(list, 'li');
      const link = addElement(item, 'a', 'article-link');
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.setAttribute('aria-label', headline + ' 기사 열기 (새 탭)');
      const article = addElement(link, 'div');
      addElement(article, 'span', 'article-title', headline);
      const metadata = addElement(article, 'span', 'article-meta');
      if (publisher) {
        const label = addElement(metadata, 'span', '', publisher);
        const domainKey = publisherDomain(domain);
        if (id === 'naver' && domainKey && publisherDomain(publisher) === domainKey) {
          label.dataset.publisherDomain = domainKey;
          label.dataset.publisherFallback = publisher;
          label.textContent = googlePublisherNames.get(domainKey) ?? publisher;
        }
      }
      if (publishedAt) {
        const date = new Date(publishedAt);
        addElement(metadata, 'time', '', pressDate.format(date)).dateTime = publishedAt;
      }
      addElement(link, 'span', 'external').setAttribute('aria-hidden', 'true');
    }
  }

  async function loadRelatedNews(query, source = 'all') {
    const requested = source === 'all' ? newsProviders : [source];
    requested.forEach(id => renderGroup({ id, status: 'loading', items: [] }));
    let groups = [];
    try {
      const params = new URLSearchParams({ q: query, source });
      const response = await request('/api/news?' + params);
      if (!response.ok) throw new Error('News search unavailable');
      const payload = await response.json();
      if (Array.isArray(payload?.groups)) groups = payload.groups;
    } catch {
      // Each requested provider receives its own failure state.
    }
    if (signal.aborted) return;
    const findGroup = id => groups.find(group => group?.id === id && Array.isArray(group.items)
      && ['ok', 'failed', 'unconfigured'].includes(group.status));
    const google = findGroup('google');
    if (requested.includes('google') && google?.status === 'ok') rememberGooglePublishers(google.items);
    for (const id of requested) {
      const group = findGroup(id);
      const section = root.querySelector('#' + id + '-results');
      const wasRetrying = root.activeElement === section.querySelector('.news-retry');
      renderGroup(group ?? { id, status: 'failed', items: [] });
      if (wasRetrying && (group?.status === 'ok' || group?.status === 'unconfigured')) {
        section.querySelector('h3').focus({ preventScroll: true });
      }
    }
    const results = root.querySelector('#results');
    const count = results.querySelectorAll('.article-link').length;
    results.querySelector('#result-count').textContent = query + ' 관련 뉴스 · 결과 ' + count + '건';
  }

  function renderNews(query) {
    root.querySelector('#active-query').textContent = '‘' + query + '’';
    for (const id of newsProviders) {
      const section = root.querySelector('#' + id + '-results');
      section.querySelector('h3').tabIndex = -1;
      const retry = section.querySelector('.news-retry');
      retry.addEventListener('click', () => {
        if (section.dataset.state === 'failed' && retry.getAttribute('aria-disabled') !== 'true') {
          void loadRelatedNews(query, id);
        }
      });
    }
    void loadRelatedNews(query);
  }

  const previewParams = new URLSearchParams(location.search);
  const detailKeyword = previewParams.get('keyword')?.trim().slice(0, 120);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const hoverPointer = matchMedia('(hover: hover) and (pointer: fine)');
  const styles = getComputedStyle(root.host);
  const easeOut = styles.getPropertyValue('--ease-out').trim();
  const easeInOut = styles.getPropertyValue('--ease-in-out').trim();
  const perPage = 10;

  const trendBody = root.querySelector('#trend-body');
  const trendToggle = root.querySelector('#trend-toggle');
  const trendCompact = root.querySelector('#trend-compact');
  const ticker = root.querySelector('#trend-ticker');
  const pages = [root.querySelector('#first-trends'), root.querySelector('#second-trends')];
  const pagination = root.querySelector('#trend-pagination');
  const trendNotice = root.querySelector('#trend-notice');
  const trendRetry = root.querySelector('#trend-retry');
  trendRetry.addEventListener('click', async () => {
    trendRetry.disabled = true;
    trendRetry.classList.add('is-spinning');
    await refreshTrends(true);
    trendRetry.classList.remove('is-spinning');
    trendRetry.disabled = false;
  });
  const trendTime = root.querySelector('#trend-time');
  const trendSource = root.querySelector('#trend-source');
  const fetchedTime = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit',
  });

  function showSnapshotTime(element, value) {
    if (!value) { element.parentElement.hidden = true; return; }
    element.dateTime = value;
    // 날짜와 시각을 나눠 담는다. 좁은 화면의 인기 검색어 제목 옆에서는 날짜를 숨기고 시각만 보인다.
    const text = fetchedTime.format(new Date(value));
    const split = text.match(/^(.*일)\s(.+)$/);
    if (split) {
      const date = document.createElement('span');
      date.className = 'timestamp-date';
      date.textContent = split[1] + ' ';
      element.replaceChildren(date, split[2]);
    } else {
      element.textContent = text;
    }
    element.parentElement.hidden = false;
  }

  let trends = [];
  let currentPage = 0;
  let tickerIndex = 0;
  let trendsLoading = true;
  let disclosureAnimation;
  let pageAnimation;

  function showTrendNotice(message) {
    trendNotice.textContent = message;
    trendNotice.hidden = !message;
  }

  async function refreshTrends(retry = false) {
    try {
      const response = await request(retry ? '/api/trends?retry=1' : '/api/trends', { cache: 'no-store' });
      const snapshot = await response.json();
      if (signal.aborted) return;
      trendsLoading = false;
      if (!response.ok || !snapshot.items.length) throw new Error('Trends unavailable');

      const currentKeyword = trends[tickerIndex]?.keyword;
      const wasPageFocused = pagination.contains(root.activeElement);
      trends = snapshot.items;
      root.querySelector('#trends-heading').classList.toggle('is-fallback', snapshot.source === 'fallback');
      renderKeywordRank();
      currentPage = Math.min(currentPage, Math.ceil(trends.length / perPage) - 1);
      const nextIndex = trends.findIndex(({ keyword }) => keyword === currentKeyword);
      tickerIndex = nextIndex < perPage ? Math.max(0, nextIndex) : 0;
      renderTrendPage({ update: true });
      if (pagination.hidden && wasPageFocused) trendToggle.focus({ preventScroll: true });
      if (!trendCompact.hidden) {
        const restoreFocus = ticker.contains(root.activeElement);
        renderTicker();
        if (restoreFocus) ticker.querySelector('.trend-option')?.focus({ preventScroll: true });
      }

      trendSource.textContent = snapshot.source === 'fallback' ? '추천 검색어'
        : snapshot.source === 'web'
        ? 'Google Trends · 한국 · 최근 24시간'
        : 'Google Trends · 한국 RSS';
      showSnapshotTime(trendTime, snapshot.fetchedAt);
      const notice = snapshot.state === 'fallback' ? '인기 검색어를 불러오지 못해 추천 검색어를 표시합니다.'
        : snapshot.state === 'stale'
        ? '새 목록을 불러오지 못해 마지막으로 조회한 검색어를 표시합니다.'
        : snapshot.source === 'rss' ? '웹 목록을 불러오지 못해 공개 검색어를 표시합니다.' : '';
      showTrendNotice(notice);
      trendRetry.hidden = snapshot.state !== 'fallback' && snapshot.state !== 'stale';
    } catch {
      if (signal.aborted) return;
      trendsLoading = false;
      if (!trends.length) renderTrendPage();
      trendRetry.hidden = false;
      const notice = trends.length
        ? '새 목록을 불러오지 못해 마지막으로 조회한 검색어를 표시합니다.'
        : '인기 검색어를 불러오지 못했습니다.';
      showTrendNotice(notice);
      if (!trendCompact.hidden && !trends.length) renderTicker();
    }
  }

  function detailUrl(keyword) {
    const url = new URL(location.href);
    url.hash = 'news';
    url.searchParams.delete('trends');
    if (keyword) url.searchParams.set('keyword', keyword);
    else url.searchParams.delete('keyword');
    return url;
  }

  function initPortalPicker(onSelect) {
    const picker = root.querySelector('#keyword-portal-picker');
    const trigger = picker.querySelector('.keyword-portal-trigger');
    const list = picker.querySelector('.keyword-portal-options');
    // <details> 대신 버튼으로 목록을 여닫는다. iOS Safari는 <details> 밖으로 튀어나온 목록의 터치를 받지 못할 때가 있다.
    const setOpen = open => {
      picker.toggleAttribute('data-open', open);
      trigger.setAttribute('aria-expanded', String(open));
      list.hidden = !open;
    };
    trigger.addEventListener('click', () => setOpen(list.hidden));
    const triggerIcon = trigger.querySelector('img');
    const triggerName = trigger.querySelector('.keyword-portal-name');
    // 포털 선택 버튼 너비를 위 '실시간 인기 검색어' 제목 너비와 같게 맞춘다(글자가 더 길면 내용만큼).
    const trendTitle = root.querySelector('#trends-heading');
    // 검색창 글자('검색어를 입력해 주세요.')는 위 인기 검색어 이름(예: 김미애)과 같은 위치에서 시작한다.
    // 검색창 칸의 왼쪽 여백을 늘려 아이콘과 글자를 함께 옮긴다.
    const searchBox = picker.parentElement.querySelector('.search-box');
    const searchText = searchBox.querySelector('input, .keyword-selection');
    const trendTicker = root.querySelector('#trend-ticker');
    // 휴대폰 너비에서는 캡슐을 아이콘 크기(CSS)로 두고, 제목 너비·순위 글자에 맞추지 않는다.
    // (인기 검색어를 펼치면 제목에 '실시간'이 붙어 넓어지면서 캡슐이 길어지고 검색창이 좁아졌다.)
    const narrowScreen = window.matchMedia('(max-width: 620px)');
    const alignSearchText = () => {
      const term = trendTicker.querySelector('.trend-option:not(.leaving) .term');
      searchBox.style.paddingInlineStart = '';
      if (narrowScreen.matches) return;
      if (!term || !term.getBoundingClientRect().width) return;
      const boxPadding = parseFloat(getComputedStyle(searchBox).paddingInlineStart) || 0;
      const textStart = searchText.getBoundingClientRect().left + (parseFloat(getComputedStyle(searchText).paddingInlineStart) || 0);
      const shift = term.getBoundingClientRect().left - textStart;
      if (shift > 0) searchBox.style.paddingInlineStart = boxPadding + shift + 'px';
    };
    const syncPickerWidth = () => {
      const width = trendTitle.getBoundingClientRect().width;
      if (narrowScreen.matches) picker.style.width = '';
      else if (width) picker.style.width = width + 'px';
      alignSearchText();
    };
    const pickerWidthObserver = new ResizeObserver(syncPickerWidth);
    pickerWidthObserver.observe(trendTitle);
    pickerWidthObserver.observe(trendTicker);
    pickerWidthObserver.observe(searchBox);
    // 순위가 처음 채워질 때 한 번 맞춘다(넘어갈 때마다 다시 재지 않도록 첫 내용이 생기면 멈춤).
    const tickerFillObserver = new MutationObserver(() => {
      if (!trendTicker.querySelector('.term')) return;
      tickerFillObserver.disconnect();
      alignSearchText();
    });
    tickerFillObserver.observe(trendTicker, { childList: true, subtree: true });
    signal.addEventListener('abort', () => {
      pickerWidthObserver.disconnect();
      tickerFillObserver.disconnect();
    });
    const options = [...picker.querySelectorAll('button[data-url]')];
    const storageKey = 'won-news-search-portal';

    function selectPortal(option) {
      const { name } = option.dataset;
      options.forEach(item => {
        item.parentElement.hidden = item === option;
      });
      triggerIcon.src = option.querySelector('img').src;
      triggerName.textContent = option.querySelector('span').textContent; // 목록과 같은 영어 이름(NAVER·Daum·Google)
      trigger.setAttribute('aria-label', '검색 포털 선택 · ' + name);
      onSelect(option.dataset);
    }

    let savedPortal;
    try {
      savedPortal = localStorage.getItem(storageKey);
    } catch {
      // Use the default if browser storage is unavailable.
    }
    const initialPortal = options.find(option => option.value === savedPortal)
      ?? options.find(option => option.parentElement.hidden);
    selectPortal(initialPortal);
    options.forEach(option => option.addEventListener('click', () => {
      selectPortal(option);
      try {
        localStorage.setItem(storageKey, option.value);
      } catch {
        // The selection still applies on this page.
      }
      setOpen(false);
      trigger.focus();
    }));
    picker.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || list.hidden) return;
      event.preventDefault();
      setOpen(false);
      trigger.focus();
    });
    const dismissPicker = event => {
      if (!list.hidden && !event.composedPath().includes(picker)) setOpen(false);
    };
    document.addEventListener('click', dismissPicker, { signal });
    document.addEventListener('focusin', dismissPicker, { signal });
  }

  function initKeywordSearch(query) {
    const search = root.querySelector('#keyword-search-submit');
    const picker = root.querySelector('#keyword-portal-picker');
    search.closest('.keyword-tools').prepend(picker);
    for (const provider of ['naver', 'google']) {
      const headingIcon = root.querySelector(`#${provider}-heading img`);
      headingIcon.src = picker.querySelector(`button[value="${provider}"] img`).src;
    }
    initPortalPicker(({ name, url, param }) => {
      const destination = new URL(url);
      destination.searchParams.set(param, query);
      search.href = destination.href;
      search.setAttribute('aria-label', name + '에서 ' + query + ' 검색 (새 탭)');
    });
  }

  function initOverviewSearch() {
    const form = root.querySelector('#overview-search');
    const input = form.querySelector('input');
    const submit = form.querySelector('button[type="submit"]');
    initPortalPicker(({ name, url, param }) => {
      form.action = url;
      input.name = param;
      submit.setAttribute('aria-label', name + '에서 검색 (새 탭)');
    });
    // 글자가 있을 때만 '모두 지우기' 버튼을 보인다.
    const clear = form.querySelector('#search-clear');
    const syncClear = () => { clear.hidden = !input.value; };
    input.addEventListener('input', syncClear);
    clear.addEventListener('click', () => {
      input.value = '';
      syncClear();
      input.focus();
    });
    syncClear();
    form.addEventListener('submit', event => {
      input.value = input.value.trim();
      if (input.value) return;
      event.preventDefault();
      input.reportValidity();
    });
  }

  function renderKeywordRank() {
    if (!detailKeyword) return;
    const rank = trends.find(({ keyword }) => keyword === detailKeyword)?.rank ?? 0;
    keywordRank.hidden = rank === 0;
    keywordRankNumber.textContent = rank ? String(rank) : '';
  }

  // 검색어를 검색창에 한 글자씩 입력하듯 보여 준다. 화면 읽기 프로그램에는 전체 글자를 바로 알려 준다.
  let keywordTyping = 0;
  signal.addEventListener('abort', () => clearInterval(keywordTyping));
  function typeKeyword(query) {
    clearInterval(keywordTyping);
    const full = document.createElement('span');
    full.className = 'visually-hidden';
    full.textContent = query;
    const shown = document.createElement('span');
    shown.setAttribute('aria-hidden', 'true');
    keywordValue.replaceChildren(full, shown);
    const characters = [...query];
    if (reducedMotion.matches || characters.length < 2) {
      shown.textContent = query;
      delete keywordRank.dataset.typing;
      return;
    }
    const caret = document.createElement('span');
    caret.className = 'keyword-caret';
    caret.setAttribute('aria-hidden', 'true');
    keywordValue.append(caret);
    keywordRank.dataset.typing = '';
    let typed = 0;
    keywordTyping = setInterval(() => {
      typed += 1;
      shown.textContent = characters.slice(0, typed).join('');
      if (typed < characters.length) return;
      clearInterval(keywordTyping);
      delete keywordRank.dataset.typing;
      keywordTyping = setTimeout(() => caret.remove(), 900);
    }, 180);
  }

  function renderQuery(query) {
    document.title = query + ' 관련 뉴스 · WOW';
    typeKeyword(query);
    renderKeywordRank();
    queueMicrotask(() => {
      if (!signal.aborted) void renderInterest(query);
    });
    void renderNews(query);
  }

  function createTrendLink(parent, entry, rank) {
    const { keyword, movement, difference } = entry;
    const option = addElement(parent, 'a', 'trend-option');
    option.href = detailUrl(keyword).href;
    option.draggable = false;
    option.dataset.keyword = keyword;
    const rankLabel = addElement(option, 'span', 'rank', entry.rank ? String(rank) : '');
    if (entry.rank && rank <= 3) rankLabel.dataset.top = '';
    addElement(option, 'span', 'term', keyword);
    if (movement) {
      const [symbol, description] = movementLabels[movement];
      const badge = addElement(option, 'span', 'movement', symbol + (difference ?? ''));
      badge.dataset.type = movement;
      badge.setAttribute('aria-hidden', 'true');
      addElement(option, 'span', 'visually-hidden', (difference ?? '') + description);
    }
    addElement(option, 'span', 'visually-hidden', ' 검색어 자세히 보기');
    return option;
  }

  function appendTrendRows(list, page) {
    const offset = page * perPage;
    return trends.slice(offset, offset + perPage).map((entry, index) =>
      createTrendLink(addElement(list, 'li'), entry, offset + index + 1));
  }

  function renderTrendPage({ update = false, direction = 0 } = {}) {
    resetTrendSwipe();
    const previousRows = Array.from(trendList.querySelectorAll('.trend-option'));
    const focusedKeyword = previousRows.find(row => row === root.activeElement)?.dataset.keyword;
    const animateUpdate = update && !reducedMotion.matches && !trendBody.inert && previousRows.length;
    const positions = animateUpdate
      ? new Map(previousRows.map(row => [row.dataset.keyword, row.getBoundingClientRect().top]))
      : null;

    pageAnimation?.cancel();
    pagination.hidden = trends.length <= perPage;
    pages[0].setAttribute('aria-pressed', String(currentPage === 0));
    pages[1].setAttribute('aria-pressed', String(currentPage === 1));
    trendList.classList.toggle('swipeable', !pagination.hidden);
    trendList.replaceChildren();

    const rows = appendTrendRows(trendList, currentPage);
    if (!trends.length && trendsLoading) {
      for (let index = 0; index < perPage; index += 1) {
        const row = addElement(trendList, 'li', 'skeleton-row');
        row.setAttribute('aria-hidden', 'true');
        addElement(row, 'i');
      }
    }

    if (focusedKeyword) {
      const focused = rows.find(row => row.dataset.keyword === focusedKeyword);
      (focused ?? (pagination.hidden ? trendToggle : pages[currentPage])).focus({ preventScroll: true });
    }

    if (positions) {
      const moves = rows.map(row => [row, positions.has(row.dataset.keyword)
        ? positions.get(row.dataset.keyword) - row.getBoundingClientRect().top
        : null]);
      for (const [row, delta] of moves) {
        if (row === root.activeElement) continue;
        const term = row.querySelector('.term');
        if (delta === null) {
          term.animate([{ opacity: .35, transform: 'translateY(65%)' }, { opacity: 1, transform: 'none' }],
            { duration: 180, easing: easeOut });
        } else if (delta) {
          term.animate([{ transform: 'translateY(' + delta + 'px)' }, { transform: 'none' }],
            { duration: 225, easing: easeInOut });
        }
      }
    } else if (direction && !reducedMotion.matches) {
      pageAnimation = trendList.animate([
        { opacity: .45, transform: 'translateX(' + (direction * 12) + 'px)' },
        { opacity: 1, transform: 'none' },
      ], { duration: 180, easing: easeOut });
    }
  }

  function renderTicker(animate = false) {
    const previous = ticker.querySelector('.trend-option');
    const entry = trends[tickerIndex];
    if (!animate && previous && previous === root.activeElement
      && previous?.dataset.keyword === entry?.keyword
      && previous.querySelector('.rank').textContent === String(tickerIndex + 1)) return;
    ticker.replaceChildren();
    if (!entry) {
      if (trendsLoading) addElement(ticker, 'i', 'skeleton-bar ticker-skeleton').setAttribute('aria-hidden', 'true');
      else addElement(ticker, 'span', 'term', trendNotice.textContent);
      return;
    }
    const next = createTrendLink(ticker, entry, tickerIndex + 1);
    if (!animate || !previous || reducedMotion.matches) return;
    previous.classList.add('leaving');
    previous.setAttribute('aria-hidden', 'true');
    previous.tabIndex = -1;
    ticker.append(previous);
    const exit = previous.animate([{ transform: 'none', opacity: 1 },
      { transform: 'translateY(-100%)', opacity: 0 }], { duration: 200, easing: easeOut });
    exit.onfinish = () => previous.remove();
    next.animate([{ transform: 'translateY(100%)', opacity: 0 },
      { transform: 'none', opacity: 1 }], { duration: 200, easing: easeOut });
  }

  function setTrendExpanded(expanded, animate) {
    if (!expanded) resetTrendSwipe();
    const startHeight = trendBody.getBoundingClientRect().height;
    const opacity = getComputedStyle(trendBody).opacity;
    disclosureAnimation?.cancel();
    trendToggle.setAttribute('aria-expanded', String(expanded));
    root.querySelector('#trend-toggle-label').textContent = expanded ? '인기 검색어 접기' : '인기 검색어 펼치기';
    trendCompact.hidden = expanded;
    trendBody.inert = !expanded;
    if (!expanded) renderTicker();

    if (!animate || reducedMotion.matches) {
      trendBody.style.removeProperty('overflow');
      trendBody.hidden = !expanded;
      return;
    }

    trendBody.hidden = false;
    trendBody.style.overflow = 'hidden';
    const endHeight = expanded ? trendBody.scrollHeight : 0;
    const motion = trendBody.animate([
      { height: startHeight + 'px', opacity: startHeight ? Number(opacity) : 0 },
      { height: endHeight + 'px', opacity: expanded ? 1 : 0 },
    ], { duration: 200, easing: easeOut, fill: 'both' });
    disclosureAnimation = motion;
    motion.onfinish = () => {
      if (motion !== disclosureAnimation) return;
      trendBody.hidden = !expanded;
      trendBody.style.removeProperty('overflow');
      motion.cancel();
    };
  }

  function showTrendPage(index, direction) {
    if (index === currentPage || index < 0 || index * perPage >= trends.length) return;
    currentPage = index;
    renderTrendPage({ direction });
  }

  function initTrendSwipe() {
    let swipe;
    let suppressClick = false;
    let wheelDistance = 0;
    let lastWheelAt = -Infinity;

    function reset() {
      const active = swipe;
      swipe = undefined;
      active?.animation?.cancel();
      active?.preview?.remove();
      trendList.style.removeProperty('transform');
    }

    function finish(changePage) {
      const active = swipe;
      active.id = null;
      const end = changePage ? active.direction * active.width : 0;
      const commit = () => {
        if (swipe !== active) return;
        if (changePage) showTrendPage(active.page, 0);
        else reset();
      };
      if (reducedMotion.matches || active.distance === end) {
        commit();
        return;
      }
      const options = { duration: 160, easing: easeOut, fill: 'forwards' };
      active.animation = trendList.animate([
        { transform: 'translateX(' + active.distance + 'px)' },
        { transform: 'translateX(' + end + 'px)' },
      ], options);
      active.preview.animate([
        { transform: 'translateX(' + (active.distance - active.direction * active.width) + 'px)' },
        { transform: 'translateX(' + (end - active.direction * active.width) + 'px)' },
      ], options);
      active.animation.onfinish = commit;
    }

    trendList.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      reset();
      suppressClick = false;
      if (pagination.hidden) return;
      swipe = {
        id: event.pointerId, x: event.clientX, y: event.clientY,
        width: trendList.clientWidth, direction: currentPage === 0 ? -1 : 1,
        page: currentPage === 0 ? 1 : 0, distance: 0,
      };
    });
    function moveTrendSwipe(x, y) {
      const horizontal = (x - swipe.x) * swipe.direction;
      const vertical = Math.abs(y - swipe.y);
      if (!suppressClick) {
        if (Math.max(Math.abs(horizontal), vertical) < 10) return;
        if (vertical >= Math.abs(horizontal)) {
          reset();
          return;
        }
        suppressClick = true;
      }
      if (!swipe.preview && horizontal > 0) {
        pageAnimation?.cancel();
        swipe.preview = document.createElement('ol');
        swipe.preview.className = 'trend-list trend-list-preview';
        swipe.preview.setAttribute('aria-hidden', 'true');
        swipe.preview.inert = true;
        appendTrendRows(swipe.preview, swipe.page);
        trendList.after(swipe.preview);
      }
      if (!swipe.preview) return;
      swipe.distance = swipe.direction * Math.min(swipe.width, Math.max(0, horizontal));
      trendList.style.transform = 'translateX(' + swipe.distance + 'px)';
      swipe.preview.style.transform = 'translateX(' + (swipe.distance - swipe.direction * swipe.width) + 'px)';
    }
    window.addEventListener('pointermove', event => {
      if (swipe?.id !== event.pointerId) return;
      if (event.pointerType === 'mouse' && !(event.buttons & 1)) return reset();
      moveTrendSwipe(event.clientX, event.clientY);
      if (event.pointerType === 'mouse' && suppressClick) event.preventDefault();
    }, { capture: true, signal });
    window.addEventListener('pointerup', event => {
      if (swipe?.id !== event.pointerId) return;
      if (event.pointerType === 'mouse') moveTrendSwipe(event.clientX, event.clientY);
      if (!swipe?.preview) return reset();
      const threshold = Math.min(64, Math.max(32, swipe.width * .12));
      finish(Math.abs(swipe.distance) >= threshold);
    }, { capture: true, signal });
    window.addEventListener('pointercancel', event => {
      if (swipe?.id === event.pointerId) reset();
    }, { signal });
    trendList.addEventListener('wheel', event => {
      if (pagination.hidden || event.ctrlKey || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      const offset = event.deltaX * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? trendList.clientWidth : 1);
      const step = offset > 0 ? 1 : -1;
      if (currentPage + step < 0 || currentPage + step >= pages.length) return;
      event.preventDefault();
      if (event.timeStamp - lastWheelAt > 160 || Math.sign(wheelDistance) !== Math.sign(offset)) wheelDistance = 0;
      lastWheelAt = event.timeStamp;
      wheelDistance += offset;
      if (Math.abs(wheelDistance) < 36) return;
      wheelDistance = 0;
      showTrendPage(currentPage + step, step);
    }, { passive: false });
    trendList.addEventListener('click', event => {
      if (!suppressClick || !event.detail) return;
      event.preventDefault();
      event.stopPropagation();
    }, { capture: true });
    return reset;
  }

  function initTrendControls() {
    trendToggle.addEventListener('click', event =>
      setTrendExpanded(trendToggle.getAttribute('aria-expanded') === 'false', event.detail > 0));
    pages.forEach((button, index) => button.addEventListener('click', event =>
      showTrendPage(index, event.detail > 0 ? index - currentPage : 0)));
    repeat(() => {
      if (trendCompact.hidden || document.hidden || reducedMotion.matches
        || trendCompact.contains(root.activeElement) || (hoverPointer.matches && ticker.matches(':hover'))) return;
      const count = Math.min(perPage, trends.length);
      if (count < 2) return;
      tickerIndex = (tickerIndex + 1) % count;
      renderTicker(true);
    }, 3000);
  }

  const pressTabs = root.querySelector('#press-tabs');
  const pressScrollPrev = root.querySelector('#press-scroll-prev');
  const pressScrollNext = root.querySelector('#press-scroll-next');
  const pressPanel = root.querySelector('#press-panel');
  const categoryFilters = root.querySelector('#category-filters');
  const categoryPanel = root.querySelector('#category-panel');
  const categorySources = root.querySelector('#category-sources');
  const newsCategories = {
    all: '전체', politics: '정치', economy: '경제', society: '사회', world: '국제',
    culture: '문화', entertainment: '연예', sports: '스포츠', tech: 'IT·과학',
  };
  let activeNewsCategory = 'all';
  let categoryRequest = 0;
  let pressRequest = 0;
  const pressOrderStorageKey = 'won-news.publisher-order';
  let hiddenPressIds = new Set();
  let pressOptions = pressSources.slice().sort((first, second) =>
    first.name.localeCompare(second.name, 'ko'));
  const pressDate = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  });

  const hotList = root.querySelector('#hot-issues');
  const hotContext = root.querySelector('#hot-context');
  const hotTime = root.querySelector('#hot-time');
  const hotStatus = root.querySelector('#hot-status');
  const publishersById = new Map(pressOptions.map(source => [source.id, source]));
  const publisherNames = Array.from(publishersById.values(), source => source.name);
  const publisherCount = publisherNames.length + '개 언론사';
  hotContext.textContent = publisherCount + '에서 많이 다룬 뉴스 순으로 보여줍니다.';
  categorySources.textContent = publisherCount + '의 분야별 뉴스를 최신순으로 보여줍니다.';
  try {
    const saved = JSON.parse(localStorage.getItem(pressOrderStorageKey));
    const savedOrder = Array.isArray(saved) ? saved : saved?.order;
    if (Array.isArray(saved?.hidden)) {
      hiddenPressIds = new Set(saved.hidden.filter(id => publishersById.has(id)));
    }
    const order = Array.isArray(savedOrder) ? savedOrder : [];
    const ids = new Set([...order, ...publishersById.keys()]);
    pressOptions = Array.from(ids)
      .filter(id => !hiddenPressIds.has(id))
      .map(id => publishersById.get(id))
      .filter(Boolean);
  } catch {
    // Use the default order when storage is unavailable.
  }
  if (!pressOptions.length) {
    const first = publishersById.values().next().value;
    hiddenPressIds.delete(first.id);
    pressOptions = [first];
  }
  // Public favicons from the publishers' own sites, embedded for offline preview.
  const publisherIcons = {
    "jtbc": "data:image/png;base64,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",
    "kbs": "data:image/x-icon;base64,AAABAAEAEBAAAAEACABoBQAAFgAAACgAAAAQAAAAIAAAAAEACAAAAAAAQAUAAAAAAAAAAAAAAAEAAAABAAAAAAAA89zCAOm8iwDjqWoA5KtuAOvClgD57N4A9N3DAOGkYADemEwA3JREAN+cUQDdl0kA3plNAN+cUwDtyaEA79CtAOCeVgDgoFkA4KBaAOCfWADfnlUA25A9APHVtgDclEUA3JVFAOOnZgDhpGEA4aRfAN+dVQDYhSoA2YozAPDSsADdlUYA4aJdAOKkYQDkrXEA5a5yAOSsbwDipmQA35tRANuQPADbjzwA4KJcAOKmYwDkq20A5rB3AOe1fwDouIQA5a5xAOOqawDlsHUA78+sAOi5hgDYhSsA7smiAOq+jwDjqGcA5bF2AOq9jQDsxZsA78ynAOvDlgDqwJIA8dS1APTfxwD+/fwA/vz6APDQrQDlr3MA5rF4AOKkYADpu4gA9eLNAPz48wD///8A/fn2APvz6wDms3wA+e3gAP78+wD9+PQA/v79AP369gD35tMA6r+PAO3HnQDZizQA7MSZAP359QD2484A89i8AOzEmADrwZMA786qAO3InwDqvo4A5rN6AOKnZQDipWMA5KtsANiGLQDYhisA8NKxAOayeQDkrG4A57aAAOayegDjqmoA4qViAN6bUADtyKAA3ZZJAOOoaADho18A5a90AOGjXgDdmEsA+/LpAPfl0gDbkD4A4aJcAOChWgDdl0oA9uTQANuPOwDfm1IA4J9XAN6aTwDrwZQA4J9ZAN6ZTgDemEoA3JNBAN+eVgDx07MA7sukAPHVtwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAgMEBQYAAAAAAAAAAAcICQoLDA0ODwAAAAAAABAREg4TEhQVFhYKFwAAAAcYGRIaGxwIHRERHh8gAAAOISIjAyQlJggnKB4eKQABKissLS4vMDEyMzQ1HzY3OCg5Ojs8PT4/QEFCQ0QfRUZHSElKS0tLTENLS0tNLRROFE9LS0tQUVJLS1NUVTkVVldYWUtaW1xdXl9gYWJjZEFlZiZnaDJpakhrbG0cbm8AFB4ecHFybHMkMmN0KHV2AHd4Hih5DnliGxp6eww0AAAAfA59Fn5/EhMOEYCBAAAAAAAAF4KDhIUKCYaHAAAAAAAAAABNiGtxNYkAAAAAAPgf///gD///wAP//4AB//+AAf//AAD//wAA//8AAP//AAD//wAA//8AAP//gAD//4AB///AA///8Af///gf//8=",
    "joongang": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAMAAABEpIrGAAAABGdBTUEAALGPC/xhBQAAACBjSFJNAAB6JgAAgIQAAPoAAACA6AAAdTAAAOpgAAA6mAAAF3CculE8AAAA3lBMVEX////+7uv6loH6i3T6jXb6mIP+8O3+7Oj5bE72Nw/2LQP2LwX2MAb2OBD5cFP+8/H9yL36gmn2OhP2Mgn2Mwr2PBX6hW39ysD/9PL+6OT3Tir2MQj3UzD+7On+6eX3Tyv2MQf3VDH+7er3UzH+6eT3Tiv4VjT+7+z+4Nr3RyL2Mgj4Z0n/9/b8vbD2MAf/9vT5c1f3Sib929P6l4P2OxT7rZ3/+vn+39j8uqz5cVT2Ng73SCP7rJz/+/r4Wjn2LgT3TCj6hGz91s7//v77q5r6jnf7oI38v7L+5N///PyRD0SYAAAAAWJLR0QAiAUdSAAAAAd0SU1FB+UIDQkwJz3aC5oAAACYSURBVDjLY2AYVICRiZkFAphZ2bApYOfg5OLm4eHh5uLlY8RqBL+AoJCwiLComLgELlskpaRFpGVkcTtDTl5aREFRaVQBnRQo41GgogpUoKaOW4GGppYIj7YObgW6nCIieky45fUN9ESkDY1wyxtzikibmOKQNTO3sLRS4LG2scXlQztpeysHRydnXObburi6uXt4MgxGAACgZRZOaIegbwAAACV0RVh0ZGF0ZTpjcmVhdGUAMjAyMS0wOC0xM1QwOTo0ODozOSswMDowMIP3G6gAAAAldEVYdGRhdGU6bW9kaWZ5ADIwMjEtMDgtMTNUMDk6NDg6MzkrMDA6MDDyqqMUAAAAV3pUWHRSYXcgcHJvZmlsZSB0eXBlIGlwdGMAAHic4/IMCHFWKCjKT8vMSeVSAAMjCy5jCxMjE0uTFAMTIESANMNkAyOzVCDL2NTIxMzEHMQHy4BIoEouAOoXEXTyQjWVAAAAAElFTkSuQmCC",
    "yna": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAACXBIWXMAAAsTAAALEwEAmpwYAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAPtSURBVHgBrVdNUtswFH6yU5JMF8AJ6m47HRJOQHoC0hOQLjqEYUF6AswJgEUHWBFO0HACwglImE63DSeArvgJlvresyNLiWxn0n4zIcGW9L73o+9JAv4ndm43AFQTpArAgwCUqOP/fRCiCye1C9cUAYti99c7/Vu+BiBlBw0NoCKP4Wj9Qb9rD/fxb4hEunBa/7I4gc7NCjx6WyDQQ/JMwIqxyhGU5YFl2ET79goJNEBBB85qx+YrD+Yx3B6cw5N3z4ZANLRxBWhQfsLwfpuZt/2zpqMkKAKMcHpYPoHt4R56/RtXaDnejqD0pg6+v4wEr5hge6iSkANUx3cgX3qwe7sJ5WiYEFmBrzf1+QjQQuSxGWrTuPKbEL2EEKkeRyVFyMQpHcp74PdP3p5+W/JqxQR04ThAYSfj3ms3IzLkaSf+VgNNKp0fQC6BneEWZBmfLEbGeYtlIuD8c43kwybQvsG9q8LM0ZQSvb8L8PK86kyfwPRlEgCBoRcBuDECSblPwlsEn4yjIE0jMwXkfVZOY3Qxp0luoQWnNcGfilzFVUfxENySk+en630A21hCoMNbe4aA8DaybaOcsjcCPxgFU1afxKGOWgUG+jkZcaWK0kKClqBkGGlmCqPvHcXbDUxRiQtWYTR4Oho3lXDsU19wryeUJmbWQOAejd5HspkYebC8Nws23XIxJnPcDBqzBDIrW/R1bYgkCgTeriJIxym72ymRQyB1trgXUPPRv4mMNtAyRo2SokvJuRV0BkYEMkTDjMyrjDWddwx2t3RQ356ToyWZBESxasHbRER839Jz8JdC/XsmNQ6odLcYKZjyIg+RMuslhO8f7tJl5vF+ohs2gevCeePyMn+ntRCi6Bzo9/N4z1ZFb5ZABXpWHfC2SpkyonGLv0/WkKx8bxkv6iMmyvJylgCJCJ94EihkOV0XJKPkZezpvr1qbh8xF+maglWy3tGB8tHr8BZSeMBkwTDUjJ9jT6BIlZbSOojPDy0oxsgqWJjWAWJWmohO9AfDPHIuQ2MmhUdHrvzzAxgO2AULWeK/MzwEhXkSvsK89vVz8lzIz1p06OAJUX9O0bELNoFbCRUKjsLDJhUbtV7FEhxClQovMc518G/GCSXncN+/x9tNvHDcfFKdpzb77O1zQRbdKrhWKF1rl1lD3ATeRNdxn08Mk1FqrxLl9xEjUuQ1pwp3VHXqluRAtg/bgx9Y6R1dNLHnm5iOBmYusHsBA49rpB0oUlV5UWS4mABfNCUeQpeaVuXyFU2coxqmXdJx5ZoX+Vmk/c2HULrhsigF9iUEvVWoG2cfh7Agii+nfOwibdAhH+GsHm9T8wywIP4C2USdqPDOL6AAAAAASUVORK5CYII=",
    "chosun": "data:image/png;base64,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",
    "donga": "data:image/x-icon;base64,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",
    "hani": "data:image/x-icon;base64,AAABAAYAMDAAAAEAIACoJQAAZgAAACgoAAABACAAaBoAAA4mAAAgIAAAAQAgAKgQAAB2QAAAGBgAAAEAIACICQAAHlEAABQUAAABACAAuAYAAKZaAAAQEAAAAQAgAGgEAABeYQAAKAAAADAAAABgAAAAAQAgAAAAAAAAJAAAEgsAABILAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAALRqAAS0agActGoAY7RqALS0agDgtGoA/rRqAP20agDRtGoApbRqAFS0agAMtGoAAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC0agAAtGoABrRqAFq0agDhtGoA+LRqAPy0agD+tGoA/7RqAP+0agD9tGoA+7RqAPa0agDEtGoAPbRqAAS0agAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC0agAGtGoAkrRqAPi0agD+tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD9tGoA97RqAFi0agAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAALRqAAm0agCStGoA+7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAPi0agBatGoABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAALRqAEu0agDztGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP60agDhtGoAHQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAALRqAMu0agD9tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD5tGoAgQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC0agACtGoAMbRqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD+tGoA8LRqAAK0agAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC0agAFtGoAebRqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/rRqAC20agACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC0agAHtGoAl7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAEu0agADAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC0agAItGoAtrRqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAHm0agAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC0agAHtGoAprRqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAFy0agAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC0agAFtGoAfbRqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAD+0agADAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC0agADtGoAO7RqAP60agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD+tGoA7AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC0agAAtGoAA7RqAN20agD+tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD6tGoAoQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAALRqAGy0agD5tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP60agDotGoALgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAALRqAAa0agCXtGoA+LRqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAPO0agBftGoABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAALRqAAG0agAbtGoAs7RqAPq0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD+tGoA+LRqAHu0agAJtGoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAALRqAAC0agABtGoACLRqAIq0agD6tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP60agDqtGoAXrRqAAW0agAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAALRqAAG0agAitGoAhbRqANe0agDztGoA9LRqAPS0agDytGoAurRqAGi0agATtGoAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAALRqAAC0agABtGoABrRqAAm0agALtGoAC7RqAAu0agALtGoACLRqAAW0agABtGoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACF8QQAhfEFAIXxBQCF8QUAhfEFAIXxBQCF8QUAhfEFAIXxBQCF8QUAhfEFAIXxBQCF8QUAhfEFAIXxBQCF8QUAhfEFAIXxBQCF8QUAhfEFAIXxBQCF8QUAhfEFAIXxBQCF8QUAhfEFAIXxBQCF8QUAhfEFAIXxBQCF8QUAhfEFAIXxBQCF8QUAhfEFAIXxBQCF8QUAhfEFAIXxBQCF8QUAhfEFAIXxAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACF8V0AhfF5AIXxewCF8XsAhfF7AIXxewCF8XsAhfF7AIXxewCF8XsAhfF7AIXxewCF8XsAhfF7AIXxewCF8XsAhfF7AIXxewCF8XsAhfF7AIXxewCF8XsAhfF7AIXxewCF8XsAhfF7AIXxewCF8XsAhfF7AIXxewCF8XsAhfF7AIXxewCF8XsAhfF7AIXxewCF8XsAhfF7AIXxewCF8XsAhfF3AIXxIgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACF8cIAhfH8AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH3AIXxSAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACF8cIAhfH8AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH3AIXxSAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACF8cIAhfH8AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH3AIXxSAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACF8cIAhfH8AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH3AIXxSAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACF8cIAhfH8AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH3AIXxSAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACF8cIAhfH8AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH3AIXxSAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACF8bwAhfH0AIXx9wCF8fcAhfH3AIXx9wCF8fcAhfH3AIXx9wCF8fcAhfH3AIXx9wCF8fcAhfH3AIXx9wCF8fcAhfH3AIXx9wCF8fcAhfH3AIXx9wCF8fcAhfH3AIXx9wCF8fcAhfH3AIXx9wCF8fcAhfH3AIXx9wCF8fcAhfH3AIXx9wCF8fcAhfH3AIXx9wCF8fcAhfH3AIXx9wCF8fcAhfHvAIXxRgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACF8TUAhfFFAIXxRQCF8UUAhfFFAIXxRQCF8UUAhfFFAIXxRQCF8UUAhfFFAIXxRQCF8UUAhfFFAIXxRQCF8UUAhfFFAIXxRQCF8UUAhfFFAIXxRQCF8UUAhfFFAIXxRQCF8UUAhfFFAIXxRQCF8UUAhfFFAIXxRQCF8UUAhfFFAIXxRQCF8UUAhfFFAIXxRQCF8UUAhfFFAIXxRQCF8UUAhfFDAIXxEwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACF8QIAhfEDAIXxAwCF8QMAhfEDAIXxAwCF8QMAhfEDAIXxAwCF8QMAhfEDAIXxAwCF8QMAhfEDAIXxAwCF8QMAhfEDAIXxAwCF8QMAhfEDAIXxAwCF8QMAhfEDAIXxAwCF8QMAhfEDAIXxAwCF8QMAhfEDAIXxAwCF8QMAhfEDAIXxAwCF8QMAhfEDAIXxAwCF8QMAhfEDAIXxAwCF8QMAhfEDAIXxAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAKasAAOmrAADpqwAA6asAAOmrAADpqwAA6asAAOmrAADpqwAA6asAAOmrAADpqwAAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAKasAD2mrAA9pqwAPaasAD2mrAA9pqwAPaasAD2mrAA9pqwAPaasAD2mrAA9pqwALwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAKasAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrAD8pqwAwgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAKasAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrAD8pqwAwgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAKasAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrAD8pqwAwgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAKasAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrAD8pqwAwgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAKasAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrAD8pqwAwgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAKasAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrAD8pqwAwgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAKasAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrAD8pqwAwgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAKasAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrAD8pqwAwgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAKasAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrAD8pqwAwgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAKasAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrAD8pqwAwgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAKasAPqmrAD6pqwA+qasAPqmrAD6pqwA+qasAPqmrAD6pqwA+qasAPqmrAD3pqwAvgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAKasAIWmrACFpqwAhaasAIWmrACFpqwAhaasAIWmrACFpqwAhaasAIWmrACEpqwAZQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//wAP//wAA//8AAP//AAD//wAA//8AAP/+AAB//wAA//4AAH//AAD//gAAf/8AAP/4AAAf/wAA//gAAB//AAD/+AAAH/8AAP/4AAAf/wAA//gAAB//AAD/+AAAH/8AAP/4AAB//wAA//gAAH//AAD//gAAf/8AAP/+AAB//wAA//4AAH//AAD//gAA//8AAP//wAP//wAA///AA///AAD///////8AAP///////wAA4AAAAAAHAADgAAAAAAcAAOAAAAAABwAA4AAAAAAHAADgAAAAAAcAAOAAAAAABwAA4AAAAAAHAADgAAAAAAcAAOAAAAAABwAA4AAAAAAHAADgAAAAAAcAAP///////wAA///AA///AAD//8AD//8AAP//wAP//wAA///AA///AAD//8AD//8AAP//wAP//wAA///AA///AAD//8AD//8AAP//wAP//wAA///AA///AAD//8AD//8AAP//wAP//wAA///AA///AAD//8AD//8AACgAAAAoAAAAUAAAAAEAIAAAAAAAABkAABILAAASCwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC0agAUtGoATLRqAJu0agDXtGoA+7RqAPi0agDKtGoAjrRqADu0agAMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC0agAstGoAnLRqAPi0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agDqtGoAh7RqABsAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC0agAwtGoAuLRqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agCZtGoAGwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC0agAVtGoAn7RqAPm0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA9LRqAIC0agAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAtGoAXLRqAOe0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agDNtGoANwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAtGoAFLRqAJ60agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA+7RqAH20agADAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAALRqAC60agDFtGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agCdtGoAFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC0agA6tGoA17RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoAs7RqACMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAtGoAPLRqANq0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqALW0agAkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAALRqAC20agDDtGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agCitGoAFwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC0agAStGoAl7RqAP20agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD1tGoAcQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAALRqAFq0agDmtGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD+tGoAzbRqADoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC0agAYtGoAmrRqAPe0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA8LRqAHW0agAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAALRqACq0agC8tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAJO0agAVAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC0agACtGoAG7RqAKe0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA9rRqAIO0agASAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC0agAEtGoAObRqAJi0agDMtGoA1LRqANS0agDDtGoAfrRqACi0agACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAhfEoAIXxYgCF8WsAhfFrAIXxawCF8WsAhfFrAIXxawCF8WsAhfFrAIXxawCF8WsAhfFrAIXxawCF8WsAhfFrAIXxawCF8WsAhfFrAIXxawCF8WsAhfFrAIXxawCF8WsAhfFrAIXxawCF8WsAhfFrAIXxawCF8WsAhfFrAIXxawCF8WsAhfFrAIXxUACF8Q0AAAAAAAAAAAAAAAAAAAAAAIXxXwCF8eoAhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8b8AhfEgAAAAAAAAAAAAAAAAAAAAAACF8V8AhfHqAIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfG/AIXxIAAAAAAAAAAAAAAAAAAAAAAAhfFfAIXx6gCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXxvwCF8SAAAAAAAAAAAAAAAAAAAAAAAIXxXwCF8eoAhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8b8AhfEgAAAAAAAAAAAAAAAAAAAAAACF8V8AhfHqAIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfG/AIXxIAAAAAAAAAAAAAAAAAAAAAAAhfFUAIXxzACF8d8AhfHfAIXx3wCF8d8AhfHfAIXx3wCF8d8AhfHfAIXx3wCF8d8AhfHfAIXx3wCF8d8AhfHfAIXx3wCF8d8AhfHfAIXx3wCF8d8AhfHfAIXx3wCF8d8AhfHfAIXx3wCF8d8AhfHfAIXx3wCF8d8AhfHfAIXx3wCF8d8AhfHfAIXxpwCF8RwAAAAAAAAAAAAAAAAAAAAAAIXxEACF8ScAhfErAIXxKwCF8SsAhfErAIXxKwCF8SsAhfErAIXxKwCF8SsAhfErAIXxKwCF8SsAhfErAIXxKwCF8SsAhfErAIXxKwCF8SsAhfErAIXxKwCF8SsAhfErAIXxKwCF8SsAhfErAIXxKwCF8SsAhfErAIXxKwCF8SsAhfErAIXxKwCF8SAAhfEFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAKasADWmrAA1pqwANaasADWmrAA1pqwANaasADWmrAA1pqwANaasACoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACmrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrADKAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAApqwA/6asAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrAD/pqwAygAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAKasAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asAMoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACmrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrADKAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAApqwA/6asAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrAD/pqwAygAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAKasAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asAMoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACmrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrADKAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAApqwA/6asAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrAD/pqwAygAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAKasAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asAMoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACmrACVpqwAlaasAJWmrACVpqwAlaasAJWmrACVpqwAlaasAJWmrAB2AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//4Af/8AAAD//AA//wAAAP/4AB//AAAA//AAD/8AAAD/8AAP/wAAAP/gAAf/AAAA/+AAB/8AAAD/4AAH/wAAAP/gAAf/AAAA/+AAB/8AAAD/4AAP/wAAAP/wAA//AAAA//AAD/8AAAD/+AAf/wAAAP/4AD//AAAA//4Af/8AAAD//////wAAAP//////AAAA//////8AAADAAAAAAwAAAMAAAAADAAAAwAAAAAMAAADAAAAAAwAAAMAAAAADAAAAwAAAAAMAAADAAAAAAwAAAMAAAAADAAAA//////8AAAD//////wAAAP/+AH//AAAA//4Af/8AAAD//gB//wAAAP/+AH//AAAA//4Af/8AAAD//gB//wAAAP/+AH//AAAA//4Af/8AAAD//gB//wAAAP/+AH//AAAA//4Af/8AAAAoAAAAIAAAAEAAAAABACAAAAAAAAAQAAASCwAAEgsAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAtGoAMLRqAIG0agDUtGoA+LRqAPS0agDKtGoAc7RqACIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAALRqAEe0agDWtGoA/bRqAP+0agD/tGoA/7RqAP+0agD6tGoAzLRqACsAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC0agBKtGoA5rRqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA1rRqADAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAALRqAL+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD9tGoAkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC0agAytGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD4tGoACwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAALRqAGO0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agAuAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAtGoAfLRqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAE4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC0agBgtGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoAMgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAALRqABy0agD4tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAOMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAALRqALG0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD7tGoAgwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAtGoAJbRqAMG0agD/tGoA/7RqAP+0agD/tGoA/7RqAP+0agD/tGoA/7RqAKO0agAVAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC0agACtGoALLRqAMe0agD/tGoA/7RqAP+0agD/tGoA/7RqAPu0agCutGoAHAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAtGoAB7RqAEe0agCctGoAqrRqAKq0agCOtGoANbRqAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAhfFHAIXxVQCF8VUAhfFVAIXxVQCF8VUAhfFVAIXxVQCF8VUAhfFVAIXxVQCF8VUAhfFVAIXxVQCF8VUAhfFVAIXxVQCF8VUAhfFVAIXxVQCF8VUAhfFVAIXxVQCF8VUAhfFVAIXxVQCF8VUAhfErAAAAAAAAAAAAAAAAAAAAAACF8dQAhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8YAAAAAAAAAAAAAAAAAAAAAAAIXx1ACF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXxgAAAAAAAAAAAAAAAAAAAAAAAhfHUAIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfGAAAAAAAAAAAAAAAAAAAAAAACF8dQAhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8f8AhfH/AIXx/wCF8YAAAAAAAAAAAAAAAAAAAAAAAIXxnwCF8b8AhfG/AIXxvwCF8b8AhfG/AIXxvwCF8b8AhfG/AIXxvwCF8b8AhfG/AIXxvwCF8b8AhfG/AIXxvwCF8b8AhfG/AIXxvwCF8b8AhfG/AIXxvwCF8b8AhfG/AIXxvwCF8b8AhfG/AIXxYAAAAAAAAAAAAAAAAAAAAAAAhfESAIXxFQCF8RUAhfEVAIXxFQCF8RUAhfEVAIXxFQCF8RUAhfEVAIXxFQCF8RUAhfEVAIXxFQCF8RUAhfEVAIXxFQCF8RUAhfEVAIXxFQCF8RUAhfEVAIXxFQCF8RUAhfEVAIXxFQCF8RUAhfELAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAKasACumrAArpqwAK6asACumrAArpqwAK6asACumrAAkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAApqwA/6asAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asANQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACmrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrAD/pqwA1AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAKasAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrADUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAApqwA/6asAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asANQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACmrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrAD/pqwA1AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAKasAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asAP+mrADUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAApqwA/6asAP+mrAD/pqwA/6asAP+mrAD/pqwA/6asANQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACmrACqpqwAqqasAKqmrACqpqwAqqasAKqmrACqpqwAjgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/wD///4Af//8AD///AA///gAH//4AB//+AAf//gAH//4AD///AA///wAP//8AH///wD////////////8AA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",
    "khan": "data:image/x-icon;base64,AAABAAEAEBAAAAEAGABoAwAAFgAAACgAAAAQAAAAIAAAAAEAGAAAAAAAAAMAABILAAASCwAAAAAAAAAAAAA3EwFQGwdoJQRyJwdxKgh1KAdxKgVxKgVxKAhwKQhwJwdxKgVyKghxKQdvKglqJgk6FAJdIgJ6LgR/MwOEMwaDNAmBNQWDNQqDMAOBLwB6KwB+LwSEMwaFNAeDNQd4MAY5FABlJQd+LwSJNweIOgWLOwaHPQeGMwB3HQV2JiWDP0BvCweBKQSGOAOKPAeEOAhDHwdkJgKEMgiROwWQQwWSQAaCMABlAQCrnZ7k5ubo6urX19eMVlWHKACQQwSLPgWJOSCDPhZ2JgGKLwKQQACdSgBtAAWwoaX5+fn+/f/q7+7//f7h5OKOQDqcQAWUSQWbQCGcRAifUjd9PTxYAgKHFwBWCQbt3d76+/91V1ZjGhzh3dz//v+6m5icRgScUwOrUCObPgD8/v7//v//+/y6kpcQEhPu3N3+/PyLaWlnDAjb3d38/Py8kJGkTwWsXgSzXiC4ZRerTQSrWj/n1db+/f+3uLSytbP//v/7+vz4/Pb//f/t7O6aPT6zWQC4YwC/aiLKgTHPkzPNixujMgDr3d/7//r///72+vX//v///v7///79+fj24ePOiEK6bALJdx7PiiPTkSjWlCPFawDfuLb////s6uqiX2T4+Pj89PWyPwK/YgDHbgDJfADKewLWgR7TfQHkq1bZnFjNb1LUm6P////9//+wDwHPZALNdALWiADYkAPckALckgTXiQDcjR7bewD9//////7////9/////v39///dggLdkQPilgDkmADlngHnmgTmnADckwHsmh3rlwLurkLupEbtoEPqo0Lrp0TyszPvsCDxqiTomQLrogTqogDspQHtpgLpnAbznx33qyn4sSHysx3xsx/1tBz2syD1tyv1uzT2vjvznQ/vngH0owTupgLypwDzngL6phj2riT7tyj3uS/6uS74uiz7tzD4uiz4ujL5tzD6sCj3kQP7mAD4nQD5oQD5ngD+phL/qhr9rh//riD9ryD/rR/9ryD+ryD9rh/+sB39ryD/lAr9iQD8kQD/kAD/kgEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
    "hankyung": "data:image/x-icon;base64,AAABAAEAkJAAAAEACABoYAAAFgAAACgAAACQAAAAIAEAAAEACAAAAAAAAFEAAAAAAAAAAAAAAAEAAAABAABnLBQAeUUwAKiGeAB3QiwAbTUeAKWDdQCXb18AajAZAM+9tQD///8AjGBNAHZBKwD6+PcA2crEAHM8JgDr498AjF9NAP38/AC8o5gAbzcgAO3m4wCac2MA/v7+AGgtFQDbzccAjWBOAP39/ABnLRUA1sfAAJFmVQD+/f0AaS8YAOPY0wCnhXcAdUAqAPf08wCeeGkAdkEsAPn39gDf084Au6CVAH5MNwD//v4AbzchAPTw7wBoLhYA597aANjJwwDMuLAAxK2jAMCongDAp50A6uHeAOXb1wDp4N0A4tbSAOTa1gD+/v0AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCTY3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3NzgJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCRkXFxcXFxcXFxcXFxcXFxcXFxcXFxcXFxcXFxcXFxcXFxcXFxcXFyUJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAALQkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAKQkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAKAkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAJwkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACQkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAiCQkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB8gCQkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB0eCQkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABoJCQkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFQkJCQkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACQkJCQkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAcJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsJCQkJCQkJCQkJCQkJCQkJCQkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
    "mk": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAAGXRFWHRTb2Z0d2FyZQBBZG9iZSBJbWFnZVJlYWR5ccllPAAAAydpVFh0WE1MOmNvbS5hZG9iZS54bXAAAAAAADw/eHBhY2tldCBiZWdpbj0i77u/IiBpZD0iVzVNME1wQ2VoaUh6cmVTek5UY3prYzlkIj8+IDx4OnhtcG1ldGEgeG1sbnM6eD0iYWRvYmU6bnM6bWV0YS8iIHg6eG1wdGs9IkFkb2JlIFhNUCBDb3JlIDkuMS1jMDAzIDc5Ljk2OTBhODdmYywgMjAyNS8wMy8wNi0yMDo1MDoxNiAgICAgICAgIj4gPHJkZjpSREYgeG1sbnM6cmRmPSJodHRwOi8vd3d3LnczLm9yZy8xOTk5LzAyLzIyLXJkZi1zeW50YXgtbnMjIj4gPHJkZjpEZXNjcmlwdGlvbiByZGY6YWJvdXQ9IiIgeG1sbnM6eG1wTU09Imh0dHA6Ly9ucy5hZG9iZS5jb20veGFwLzEuMC9tbS8iIHhtbG5zOnN0UmVmPSJodHRwOi8vbnMuYWRvYmUuY29tL3hhcC8xLjAvc1R5cGUvUmVzb3VyY2VSZWYjIiB4bWxuczp4bXA9Imh0dHA6Ly9ucy5hZG9iZS5jb20veGFwLzEuMC8iIHhtcE1NOkRvY3VtZW50SUQ9InhtcC5kaWQ6N0NBMDNCN0I0RTg0MTFGMTk4QTNDOTdCMjg1NjY4QzkiIHhtcE1NOkluc3RhbmNlSUQ9InhtcC5paWQ6N0NBMDNCN0E0RTg0MTFGMTk4QTNDOTdCMjg1NjY4QzkiIHhtcDpDcmVhdG9yVG9vbD0iQWRvYmUgUGhvdG9zaG9wIDI2LjExIChXaW5kb3dzKSI+IDx4bXBNTTpEZXJpdmVkRnJvbSBzdFJlZjppbnN0YW5jZUlEPSJ4bXAuaWlkOkZCREMyNTA3NEU4MjExRjFBOUI1QTk1NzVEMzkwODE5IiBzdFJlZjpkb2N1bWVudElEPSJ4bXAuZGlkOkZCREMyNTA4NEU4MjExRjFBOUI1QTk1NzVEMzkwODE5Ii8+IDwvcmRmOkRlc2NyaXB0aW9uPiA8L3JkZjpSREY+IDwveDp4bXBtZXRhPiA8P3hwYWNrZXQgZW5kPSJyIj8+naPAFwAAAblJREFUeNpi/P//PwMtARMDjcGoBSPAAhY0/u86DVY2BgbkpMvBx+BUxGAcga71zDKG/RMYfnxCiDAy/P7FwNp0A58FX+7dFBTAcMbmagZhRQYFc4TI/eMMm6oY3j1E1/6BQRB/EH37zvDxI4YFb+4xzAtneHYZyn16EcTFMB2oEaidQBwwMTJ8/cbw6TOGHUDj5oQwvL7N8PImiPH+MZo8UAtQI1A7gTgAhSQjw5cvIKU8vKiR8eoWw+wghr9/GF7fQdXA8OUzSAsjIxGRDLfj82cGRiYGbm5UO55dwVDK8PUrWDEjqcmUkeHTJ4YfDLwMjAx41Pz4zwtUhkcNvnwALGd/yjv/1/LGrp+R4b+O/09FF/zFMT4LgL7+x8rDED2HQdURi7S6C2PU7H8s3IyMlOTkPz8Z+SQYYuYzSOuhiMsagQR5RYEKKC4q/v9jEJJnSFwOymsQIKoK4grIgKSoVhZJaDEkrWDgEmLgEQWZLqZGZlmED8ibMSSvYmBmZZAzJr+wIwDUnYdaffD/x2cKFaAHEZuG9b9PbxDSUuoE9Eup/315H+FePhH0zDTaLhq1YNQCBoAAAwAVCIjiPY/P9wAAAABJRU5ErkJggg==",
    "sbs": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAACXBIWXMAAAsTAAALEwEAmpwYAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAI2SURBVHgB7VYxSFtRFD0pHXRo1C5NFUPcErCDQwWxS7GLGdrqpAW1dKm0ZunQVtuOTairv6CLoII6RR2MiyKCIigYQcFsSiSaTU0G3fSeG39AHN6HDIr8A5/89979755777mXeJ4G/1ziDvEIdwyXgEvAJeASeGwy+PH1NT53NyF9dIqz3AWmZ7fQ/LIOnW0N2Ell4a+uxKGcdfVNoj7ogxVt1+94tps6xq/YQmkEOsRRhbcMkY9x7OxldY8EiG51+hwTVic63jfgVWOd2nZFJpFYTMEJjCWYmk3q7/jQB/hrKm+cMTO98hQyk0RiaU/3mYX6kA9OYCQwaC3j3/9ldT439unWxenMCc7yF/BK5MPj6+gbiKPiSRlW4l8QbgmarncmQpLg5SQR/dla3B9RhzM39qdmtpUEYcXajXcbNfC3v1UiKpfIn+na6y0HMqfXZ2GNlriEB99FsP6aKtUBwdKUTCDcEirWnhdG+uNa+8JZIcVU/O9YQgk1NwaKtiydCZ57/4fEjp5p5VMraz72uw077faZ0y4wZiC5+A3vekal9wM0R/hNSObBsQ4fDh62HodRrdSerUjN0I42JFLyIGKLWdE2zC+lkLsWFYW2trGvLUiNvBAitDvMBHRu+KurlNygAw0YS0AxDUgUHMn2mm22tnkgJA7UeVq6YlXee3uadAKSBJ0PCXETjBnI5c9lpmfxVsqgtc37NCMEZwCdkQiJ2Tqw25HfmXD/u8Al4BJwCTx4AldF7OMf7xnjegAAAABJRU5ErkJggg==",
    "nocut": "data:image/x-icon;base64,AAABAAEAEBAAAAEACABoBQAAFgAAACgAAAAQAAAAIAAAAAEACAAAAAAAAAEAAAAAAAAAAAAAAAEAAAAAAABreugAZnbjABUt3QAFHs4AIDjnAAYezgAbNOIAMUbgABEp2AACGskATV/jAPHy/QCFkekACCDRAB025QATK9sAFCvbAB425QAOJ9YABBzMAA8n1gAvRN4A0tf4ANPX+ACYo/AAHDTjAAIaygAsQtwADCXUAAMaygAXMN4ADSXUAFNm6QDi5foAe4jrAAQczQAPJ9cAGjLhAAoj0gALI9IAs7rxAHmG6QAcNOQAFzDfAA4l1QAYMN8ACSHQAOLl+wB3hOcAGjLiABsy4gALI9MAFi7dAAwj0wAgOecABh/OABcu3QAHH84APFDfADJH4ABZaeIAGDDgAAkh0QATLNsAFCzbAKmx9AAhOegAESrZABIq2QBDV+UAT2DkAGZ14gAeN+YABB3NAB835gAFHc0ADyjXABEo1wBGWegAGzPhANPY+QDw8fwAmaTxAKSt8AAIH9AAEiraAAIbywAdNeQADSbVAAMbywAYL9QAHjXkABgx3wAOJtUAGTHfAFts5AAQKNgAABnJABsz4gABGckAHDPiAAwk0wAXL90AU2XoAB015QAeNeUADibWABkx4AAJItEACiLRACA22gBRY+YA////ABsz4wCJlewAFi/eAAwk1AAXL94ACCDPABIr2QAzSOEA4eT6ABkx4QAULdwACiLSABUt3AAfOOYAIDjmAAYezQBjc+sAiZXtAAcg0AAIINAABBzLAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEERgTCxlJj6EOYAjhVYJYX1ARAgUXXR8bIQ5A0lZGmM0ew9DCBRYdCc+djcDE1kddTQ7gnJfEiwwDEd2OUsTWT0teHBweU0bcHBwWoMFSxMlXh5QcHAVKXBwcAE+VAVLcSVcUnBwIhZwcHAoJi52BRliJUVwcC9wcHBwUTN8PnZbGWIlL3BwcHAWcHA8ZW0NEVcZYkFwcHAhAHBwUx8zbUoRVxmBcHBwGAdwcHldHDV/ShFXGQtwcG8CF3BwOmp0QgRKEWhOIGctODtGCm4kXUI2f0oRV2RPeitzAkB3CExCQjZ+SA4qBjJ6LWZ9P1UIQkJCNn5KaVdiMWstOH0PRAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
    "newsis": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAHIAAAByCAYAAACP3YV9AAAAGXRFWHRTb2Z0d2FyZQBBZG9iZSBJbWFnZVJlYWR5ccllPAAAA3NpVFh0WE1MOmNvbS5hZG9iZS54bXAAAAAAADw/eHBhY2tldCBiZWdpbj0i77u/IiBpZD0iVzVNME1wQ2VoaUh6cmVTek5UY3prYzlkIj8+IDx4OnhtcG1ldGEgeG1sbnM6eD0iYWRvYmU6bnM6bWV0YS8iIHg6eG1wdGs9IkFkb2JlIFhNUCBDb3JlIDYuMC1jMDAyIDc5LjE2NDQ2MCwgMjAyMC8wNS8xMi0xNjowNDoxNyAgICAgICAgIj4gPHJkZjpSREYgeG1sbnM6cmRmPSJodHRwOi8vd3d3LnczLm9yZy8xOTk5LzAyLzIyLXJkZi1zeW50YXgtbnMjIj4gPHJkZjpEZXNjcmlwdGlvbiByZGY6YWJvdXQ9IiIgeG1sbnM6eG1wTU09Imh0dHA6Ly9ucy5hZG9iZS5jb20veGFwLzEuMC9tbS8iIHhtbG5zOnN0UmVmPSJodHRwOi8vbnMuYWRvYmUuY29tL3hhcC8xLjAvc1R5cGUvUmVzb3VyY2VSZWYjIiB4bWxuczp4bXA9Imh0dHA6Ly9ucy5hZG9iZS5jb20veGFwLzEuMC8iIHhtcE1NOk9yaWdpbmFsRG9jdW1lbnRJRD0ieG1wLmRpZDpmYTgyYjRmMi0zZjIzLWM5NGMtYmI0My1hNjFjNzEyODFkZGYiIHhtcE1NOkRvY3VtZW50SUQ9InhtcC5kaWQ6RDk4NjEyOTY0N0M5MTFFRjlERjZEQzBERkI0QjgzRjQiIHhtcE1NOkluc3RhbmNlSUQ9InhtcC5paWQ6RDk4NjEyOTU0N0M5MTFFRjlERjZEQzBERkI0QjgzRjQiIHhtcDpDcmVhdG9yVG9vbD0iQWRvYmUgUGhvdG9zaG9wIDIxLjIgKFdpbmRvd3MpIj4gPHhtcE1NOkRlcml2ZWRGcm9tIHN0UmVmOmluc3RhbmNlSUQ9InhtcC5paWQ6ZmE4MmI0ZjItM2YyMy1jOTRjLWJiNDMtYTYxYzcxMjgxZGRmIiBzdFJlZjpkb2N1bWVudElEPSJ4bXAuZGlkOmZhODJiNGYyLTNmMjMtYzk0Yy1iYjQzLWE2MWM3MTI4MWRkZiIvPiA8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"
  };

  function linkToArticle(parent, label, url) {
    const link = addElement(parent, 'a', '', label);
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    return link;
  }

  const hotDialog = root.querySelector('#hot-dialog');
  const hotDialogArticles = root.querySelector('#hot-dialog-articles');
  const hotDialogPublishers = root.querySelector('#hot-dialog-publishers');

  function addPublisherIcon(parent, publisher, showName = false) {
    const icon = addElement(parent, 'img', 'publisher-icon');
    icon.src = publisherIcons[publisher];
    icon.alt = '';
    icon.width = 22;
    icon.height = 22;
    if (showName) icon.title = publishersById.get(publisher).name;
    return icon;
  }

  function openHotIssue(issue) {
    const publishers = new Set(issue.articles.map(article => article.publisher));
    root.querySelector('#hot-dialog-title').textContent = publishers.size + '개 언론사 보도';
    hotDialogPublishers.replaceChildren();
    for (const publisher of publishers) addPublisherIcon(hotDialogPublishers, publisher, true);
    hotDialogArticles.replaceChildren();
    for (const article of issue.articles) {
      const link = linkToArticle(addElement(hotDialogArticles, 'li'), '', article.url);
      link.className = 'article-link';
      const content = addElement(link, 'div');
      addElement(content, 'span', 'article-title', article.title);
      const metadata = addElement(content, 'span', 'article-meta');
      const publisher = addElement(metadata, 'span', 'hot-dialog-article-publisher');
      addPublisherIcon(publisher, article.publisher);
      addElement(publisher, 'span', '', publishersById.get(article.publisher).name);
      if (article.publishedAt) {
        const date = new Date(article.publishedAt);
        addElement(metadata, 'time', '', pressDate.format(date)).dateTime = date.toISOString();
      }
      addElement(link, 'span', 'external').setAttribute('aria-hidden', 'true');
    }
    hotDialog.showModal();
  }

  hotDialog.addEventListener('click', event => {
    if (event.target !== hotDialog) return;
    const { left, right, top, bottom } = hotDialog.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) {
      hotDialog.close();
    }
  });

  // HOT 이슈 순위가 바뀌면 1위부터 차례로 위에서 내려오듯 나타납니다(화면에 보일 때 한 번).
  let hotOrder = '';
  let hotObserver;
  function animateHotRows() {
    hotObserver?.disconnect();
    if (reducedMotion.matches) return;
    const rows = [...hotList.children];
    for (const row of rows) row.style.opacity = '0';
    hotObserver = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      hotObserver.disconnect();
      rows.forEach((row, index) => {
        row.style.removeProperty('opacity');
        row.animate([
          { opacity: 0, transform: 'translateY(-10px)' },
          { opacity: 1, transform: 'none' },
        ], { duration: 260, delay: index * 60, easing: easeOut, fill: 'backwards' });
      });
    });
    hotObserver.observe(hotList);
  }

  // 실시간 검색어처럼 1위부터 차례로 한 줄씩 짚으며 제목이 아래에서 올라옵니다(약 1.5초마다, 계속 반복).
  // 목록이 화면에 보이고, 마우스·키보드가 목록 위에 없을 때만 움직입니다.
  let hotTick = -1;
  let hotInView = false;
  const hotTickObserver = new IntersectionObserver(entries => {
    hotInView = entries.some(entry => entry.isIntersecting);
  });
  hotTickObserver.observe(hotList);
  function tickHotIssues() {
    const rows = [...hotList.children];
    const paused = reducedMotion.matches || document.hidden || !hotInView
      || hotList.matches(':hover, :focus-within') || hotDialog.open;
    if (!rows.length || paused) return;
    hotTick = (hotTick + 1) % rows.length;
    const row = rows[hotTick];
    const button = row.querySelector('.press-issue-button');
    if (!button) return;
    const frames = [{ transform: 'translateY(' + button.clientHeight + 'px)', opacity: 0 }, { transform: 'none', opacity: 1 }];
    const timing = { duration: 200, easing: easeOut };
    button.animate(frames, { ...timing, pseudoElement: '::before' });
    for (const part of button.querySelectorAll('.press-issue-title, .press-issue-meta')) part.animate(frames, timing);
  }
  repeat(tickHotIssues, 2000);

  function renderHotIssues(issues) {
    hotTick = -1;
    const order = issues.map(issue => issue.title).join('\n');
    const changed = order !== hotOrder;
    hotOrder = order;
    hotList.replaceChildren();
    for (const issue of issues) {
      const card = addElement(hotList, 'li', 'press-issue');
      const button = addElement(card, 'button', 'press-issue-button');
      button.type = 'button';
      button.setAttribute('aria-haspopup', 'dialog');
      const meta = addElement(button, 'span', 'press-issue-meta');
      const publishers = [...new Set(issue.articles.map(article => article.publisher))];
      const coverage = addElement(meta, 'span', 'press-coverage', '+' + publishers.length);
      coverage.setAttribute('aria-label', publishers.length + '개 언론사 보도');
      const icons = addElement(meta, 'span', 'press-issue-icons');
      // 보도한 언론사 아이콘을 모두 보여 준다('+숫자'와 개수가 같게). 최대 13개라 한 줄에 들어간다.
      for (const publisher of publishers) {
        addPublisherIcon(addElement(icons, 'span'), publisher, true);
      }
      addElement(button, 'span', 'press-issue-title', issue.title);
      button.addEventListener('click', () => openHotIssue(issue));
    }
    if (changed) animateHotRows();
  }

  function showHotStatus(message) {
    hotStatus.textContent = message;
    hotStatus.hidden = !message;
  }

  let hotSkeleton;
  let hotError;
  async function refreshHotIssues() {
    hotError?.remove();
    hotError = undefined;
    if (!hotList.childElementCount && !hotSkeleton) {
      hotSkeleton = document.createElement('div');
      hotList.before(hotSkeleton);
      showSkeleton(hotSkeleton, 8, '최근 이슈를 불러오는 중입니다.');
    }
    try {
      const response = await request('/api/hot-issues', { cache: 'no-store' });
      if (!response.ok) throw new Error('Issues unavailable');
      const snapshot = await response.json();
      if (signal.aborted) return;
      showSnapshotTime(hotTime, snapshot.fetchedAt);
      if (!hotList.childElementCount || hotList.dataset.fetchedAt !== snapshot.fetchedAt) {
        renderHotIssues(snapshot.issues);
        hotList.dataset.fetchedAt = snapshot.fetchedAt;
      }
      showHotStatus(snapshot.state === 'stale' ? '새 목록을 확인하지 못해 마지막으로 조회한 이슈를 표시합니다.'
        : snapshot.issues.length ? '' : '두 곳 이상이 함께 보도한 이슈를 찾지 못했습니다.');
    } catch {
      if (signal.aborted) return;
      if (hotList.childElementCount) {
        showHotStatus('새 목록을 확인하지 못해 마지막으로 조회한 이슈를 표시합니다.');
      } else {
        showHotStatus('');
        hotError = document.createElement('div');
        hotList.before(hotError);
        addErrorState(hotError, '최근 이슈를 불러오지 못했습니다.', '최근 HOT 이슈 다시 시도', () => refreshHotIssues());
      }
    } finally {
      hotSkeleton?.remove();
      hotSkeleton = undefined;
    }
  }

  function renderPublisher(source, { articles, label, state }) {
    pressPanel.replaceChildren();
    pressPanel.setAttribute('aria-busy', 'false');
    const unavailable = state === 'unavailable';
    const heading = addElement(pressPanel, 'h3', 'press-list-heading');
    addPublisherIcon(heading, source.id);
    addElement(heading, 'span', '', unavailable ? source.name : source.name + ' ' + label);

    if (unavailable) {
      addErrorState(pressPanel, '기사 목록을 불러오지 못했습니다.', source.name + ' 기사 다시 시도', () => loadPublisher(source));
      return;
    }

    if (state === 'stale') {
      const message = addElement(pressPanel, 'p', 'press-status', '마지막으로 조회한 기사 목록입니다.');
      message.setAttribute('role', 'status');
    }

    appendNewsArticles(pressPanel, articles.map(article => ({ ...article, publisher: source.id })),
      { showPublisher: false, limit: 10 });
  }

  // limit이 있으면 앞에서부터 그 개수만큼만 보여 줍니다(분야별 8개, 언론사별 10개).
  function appendNewsArticles(panel, articles, { showPublisher = true, limit = Infinity } = {}) {
    const list = addElement(panel, 'ul', 'articles press-articles');
    for (const article of articles.slice(0, limit)) {
      const source = publishersById.get(article.publisher);
      const item = addElement(list, 'li');
      const link = addElement(item, 'a', 'article-link');
      link.href = article.url ?? source.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.setAttribute('aria-label', article.title + ' · ' + source.name
        + (article.url ? ' 원문 (새 탭)' : ' 홈페이지 (새 탭)'));
      const content = addElement(link, 'div');
      addElement(content, 'span', 'article-title', article.title);
      if (showPublisher || article.publishedAt) {
        const metadata = addElement(content, 'span', 'article-meta');
        if (showPublisher) addElement(metadata, 'span', '', source.name);
        if (article.publishedAt) {
          const date = new Date(article.publishedAt);
          addElement(metadata, 'time', '', pressDate.format(date)).dateTime = date.toISOString();
        }
      }
      addElement(link, 'span', 'external').setAttribute('aria-hidden', 'true');
    }
  }

  async function loadPublisher(source) {
    const version = ++pressRequest;
    // 불러오는 동안 목록이 잠깐 짧아지면 페이지 길이가 줄어 화면이 위로 밀린다. 이전 높이를 잠시 유지한다.
    pressPanel.style.minHeight = pressPanel.offsetHeight + 'px';
    pressPanel.replaceChildren();
    showSkeleton(pressPanel, 6, source.name + ' 기사를 불러오는 중입니다.');
    pressPanel.setAttribute('aria-busy', 'true');
    let data;
    try {
      const response = await request('/api/press/' + source.id);
      if (!response.ok) throw new Error('Publisher unavailable');
      data = await response.json();
    } catch {
      data = { state: 'unavailable' };
    }
    if (!signal.aborted && version === pressRequest) {
      renderPublisher(source, data);
      pressPanel.style.minHeight = '';
    }
  }

  function selectPressTab(option) {
    const tabId = 'press-tab-' + option.id;
    for (const button of pressTabButtons.values()) {
      const selected = button.id === tabId;
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
    }
    pressPanel.setAttribute('aria-labelledby', tabId);
    void loadPublisher(option);
  }

  function renderCategoryNews(data) {
    categoryPanel.replaceChildren();
    categoryPanel.setAttribute('aria-busy', 'false');
    const { state, articles } = data;
    if (state === 'unavailable') {
      addErrorState(categoryPanel, '분야별 기사를 불러오지 못했습니다.', '분야별 기사 다시 시도', () => loadCategoryNews(activeNewsCategory));
      return;
    }

    if (state === 'stale') {
      addElement(categoryPanel, 'p', 'press-status', '일부 언론사의 마지막 조회 기사를 포함합니다.')
        .setAttribute('role', 'status');
    }
    if (articles.length) appendNewsArticles(categoryPanel, articles, { limit: 8 });
    else addElement(categoryPanel, 'p', 'press-status', '선택한 분야의 최신 기사가 없습니다.').setAttribute('role', 'status');
  }

  async function loadCategoryNews(category) {
    const version = ++categoryRequest;
    // 언론사별 뉴스와 같은 이유로, 불러오는 동안 이전 높이를 잠시 유지한다.
    categoryPanel.style.minHeight = categoryPanel.offsetHeight + 'px';
    categoryPanel.replaceChildren();
    showSkeleton(categoryPanel, 8, '분야별 기사를 불러오는 중입니다.');
    categoryPanel.setAttribute('aria-busy', 'true');
    let data;
    try {
      const response = await request('/api/category-news?category=' + category);
      if (!response.ok) throw new Error('Category news unavailable');
      data = await response.json();
    } catch {
      data = { state: 'unavailable' };
    }
    if (!signal.aborted && version === categoryRequest) {
      renderCategoryNews(data);
      categoryPanel.style.minHeight = '';
    }
  }

  Object.entries(newsCategories).forEach(([category, label]) => {
    const button = addElement(categoryFilters, 'button', 'press-filter', label);
    button.type = 'button';
    button.setAttribute('aria-controls', 'category-panel');
    button.setAttribute('aria-pressed', String(category === activeNewsCategory));
    button.addEventListener('click', () => {
      if (category === activeNewsCategory) return;
      activeNewsCategory = category;
      categoryFilters.querySelector('[aria-pressed="true"]').setAttribute('aria-pressed', 'false');
      button.setAttribute('aria-pressed', 'true');
      void loadCategoryNews(category);
    });
  });

  const pressTabButtons = new Map();
  for (const option of publishersById.values()) {
    const button = document.createElement('button');
    button.className = 'press-tab';
    addPublisherIcon(button, option.id).draggable = false;
    addElement(button, 'span', '', option.name);
    button.type = 'button';
    button.id = 'press-tab-' + option.id;
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-controls', 'press-panel');
    button.addEventListener('click', () => selectPressTab(option));
    pressTabButtons.set(option.id, button);
  }

  function renderPressTabs() {
    const selected = pressTabs.querySelector('[aria-selected="true"]');
    pressTabs.replaceChildren(...pressOptions.map(option => pressTabButtons.get(option.id)));
    if (pressTabs.contains(selected)) {
      selected.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    } else {
      selectPressTab(pressOptions[0]);
      pressTabs.scrollLeft = 0;
    }
    updatePressScrollButtons();
  }

  // 가로로 넘기는 줄(언론사 버튼·분야 필터): 넘칠 때만 좌우 버튼을 보이고, 마우스로 끌어 넘길 수 있다.
  function updateStripButtons(track, prev, next) {
    const viewport = track.getBoundingClientRect();
    const firstLeft = track.firstElementChild?.getBoundingClientRect().left ?? viewport.left;
    const lastRight = track.lastElementChild?.getBoundingClientRect().right ?? viewport.right;
    const edgeTolerance = 1;
    const hasOverflow = lastRight - firstLeft > track.parentElement.getBoundingClientRect().width + edgeTolerance;
    prev.disabled = !hasOverflow || firstLeft >= viewport.left - edgeTolerance;
    next.disabled = !hasOverflow || lastRight <= viewport.right + edgeTolerance;
  }

  function updatePressScrollButtons() {
    updateStripButtons(pressTabs, pressScrollPrev, pressScrollNext);
  }

  function bindSwipeStrip(track, prev, next) {
    const update = () => updateStripButtons(track, prev, next);
    function scrollToEdge(towardEnd) {
      // Allow space for the opposite button before measuring the scroll limit.
      (towardEnd ? prev : next).disabled = false;
      track.scrollTo({
        left: towardEnd ? track.scrollWidth : 0,
        behavior: reducedMotion.matches ? 'instant' : 'smooth',
      });
    }
    prev.addEventListener('click', () => scrollToEdge(false));
    next.addEventListener('click', () => scrollToEdge(true));
    let frame;
    function scheduleUpdate() {
      if (frame !== undefined) return;
      frame = requestAnimationFrame(() => {
        frame = undefined;
        update();
      });
    }
    track.addEventListener('scroll', scheduleUpdate, { passive: true });
    const stripObserver = new ResizeObserver(scheduleUpdate);
    stripObserver.observe(track);
    signal.addEventListener('abort', () => {
      stripObserver.disconnect();
      if (frame !== undefined) cancelAnimationFrame(frame);
    });

    let drag;
    let dragging = false;
    track.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      dragging = false;
      if (event.pointerType === 'mouse' && track.scrollWidth > track.clientWidth) {
        drag = { id: event.pointerId, x: event.clientX, left: track.scrollLeft };
      }
    });
    function moveDrag(x) {
      const distance = x - drag.x;
      if (!dragging) {
        if (Math.abs(distance) < 6) return;
        dragging = true;
        track.classList.add('is-dragging');
      }
      track.scrollLeft = drag.left - distance;
    }
    function endDrag() {
      drag = undefined;
      track.classList.remove('is-dragging');
    }
    window.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId) return;
      if (!(event.buttons & 1)) return endDrag();
      moveDrag(event.clientX);
      if (dragging) event.preventDefault();
    }, { capture: true, signal });
    for (const type of ['pointerup', 'pointercancel']) {
      window.addEventListener(type, event => {
        if (drag?.id !== event.pointerId) return;
        if (type === 'pointerup') moveDrag(event.clientX);
        endDrag();
      }, { capture: true, signal });
    }
    track.addEventListener('click', event => {
      if (!dragging || !event.detail) return;
      event.preventDefault();
      event.stopPropagation();
    }, { capture: true });
  }

  bindSwipeStrip(pressTabs, pressScrollPrev, pressScrollNext);
  bindSwipeStrip(
    categoryFilters,
    root.querySelector('#category-scroll-prev'),
    root.querySelector('#category-scroll-next'),
  );

  const pressOrderDialog = root.querySelector('#press-order-dialog');
  const pressOrderContent = root.querySelector('#press-order-content');
  const pressOrderList = root.querySelector('#press-order-list');
  const pressHiddenList = root.querySelector('#press-hidden-list');
  const pressHiddenSection = root.querySelector('#press-hidden-section');
  const pressOrderStatus = root.querySelector('#press-order-status');

  function updatePressOrderControls() {
    const atMinimum = pressOrderList.childElementCount === 1;
    pressHiddenSection.hidden = !pressHiddenList.childElementCount;

    for (const button of pressOrderList.querySelectorAll('[data-action="hide"]')) {
      button.disabled = atMinimum;
    }
  }

  function appendPressOrderRow(list, option) {
    const row = addElement(list, 'li');
    row.dataset.publisher = option.id;
    const publisher = addElement(row, 'span', 'press-order-publisher');
    if (list === pressOrderList) {
      const grip = addElement(publisher, 'button', 'press-order-grip');
      grip.type = 'button';
      grip.title = '끌어서 순서 변경';
      grip.setAttribute('aria-label', option.name + ' 순서 이동');
      grip.setAttribute('aria-describedby', 'press-order-instructions');
    }
    addPublisherIcon(publisher, option.id);
    addElement(publisher, 'span', '', option.name);
    const actions = addElement(row, 'span', 'press-order-buttons');
    const [action, symbol, label] = list === pressOrderList ? ['hide', '−', '숨기기'] : ['show', '+', '추가'];
    const button = addElement(actions, 'button', 'news-dialog-action', symbol);
    button.type = 'button';
    button.dataset.action = action;
    button.setAttribute('aria-label', option.name + ' ' + label);
    return row;
  }

  root.querySelector('#press-edit').addEventListener('click', () => {
    pressOrderList.replaceChildren();
    pressHiddenList.replaceChildren();
    pressOrderStatus.textContent = '';
    for (const option of pressOptions) appendPressOrderRow(pressOrderList, option);
    for (const id of hiddenPressIds) appendPressOrderRow(pressHiddenList, publishersById.get(id));
    updatePressOrderControls();
    pressOrderDialog.showModal();
    pressOrderContent.scrollTop = 0;
  });

  function announcePressOrderPosition(row) {
    const name = publishersById.get(row.dataset.publisher).name;
    const position = Array.from(pressOrderList.children).indexOf(row) + 1;
    pressOrderStatus.textContent = name + ', ' + position + '번째';
  }

  const pressOrderActions = pressOrderDialog.querySelector('form');
  let orderDrag;
  const pressOrderSlides = new WeakMap();

  function slidePressOrderRow(row, offset) {
    pressOrderSlides.get(row)?.cancel();
    if (Math.abs(offset) < .5 || reducedMotion.matches || !pressOrderDialog.open) return;
    const animation = row.animate([
      { transform: 'translateY(' + offset + 'px)' },
      { transform: 'none' },
    ], { duration: 165, easing: easeOut });
    pressOrderSlides.set(row, animation);
  }

  function placePressOrderRow(row, next) {
    if (row.nextElementSibling === next) return;

    const before = reducedMotion.matches || !pressOrderDialog.open ? []
      : Array.from(pressOrderList.children).filter(item => item !== row)
        .map(item => ({ item, layoutTop: item.offsetTop, visualTop: item.getBoundingClientRect().top }));
    pressOrderList.insertBefore(row, next);

    const listTop = pressOrderList.getBoundingClientRect().top;
    for (const { item, layoutTop, visualTop } of before) {
      const newTop = item.offsetTop;
      if (newTop !== layoutTop) slidePressOrderRow(item, visualTop - listTop - newTop);
    }
  }

  function movePressOrderRow() {
    const { row, y, gripOffset } = orderDrag;
    const targetTop = y - pressOrderList.getBoundingClientRect().top - gripOffset;
    const center = targetTop + row.offsetHeight / 2;
    const next = Array.from(pressOrderList.children).find(candidate =>
      candidate !== row && center < candidate.offsetTop + candidate.offsetHeight / 2);
    placePressOrderRow(row, next ?? null);

    const visualTop = Math.max(0, Math.min(pressOrderList.clientHeight - row.offsetHeight, targetTop));
    row.style.transform = 'translateY(' + (visualTop - row.offsetTop) + 'px)';
  }

  function scrollDuringPressOrderDrag() {
    const { top, bottom } = pressOrderContent.getBoundingClientRect();
    const edge = Math.min(38, (bottom - top) / 4);
    const { y } = orderDrag;
    const distance = Math.min(0, y - top - edge) + Math.max(0, y - bottom + edge);
    if (!distance) return;

    const previous = pressOrderContent.scrollTop;
    pressOrderContent.scrollTop += Math.max(-12, Math.min(12, distance / 3));
    if (pressOrderContent.scrollTop === previous) return;
    movePressOrderRow();
    orderDrag.frame = requestAnimationFrame(scrollDuringPressOrderDrag);
  }

  function finishPressOrderDrag(cancelled) {
    const { row, originalNext, frame, moved } = orderDrag;
    cancelAnimationFrame(frame);
    orderDrag = undefined;
    if (!moved) return;
    const visualTop = row.getBoundingClientRect().top;
    if (cancelled) placePressOrderRow(row, originalNext);
    row.style.removeProperty('transform');
    row.classList.remove('is-reordering');
    slidePressOrderRow(row, visualTop - row.getBoundingClientRect().top);
    if (!cancelled) announcePressOrderPosition(row);
  }

  pressOrderList.addEventListener('pointerdown', event => {
    const handle = event.target.closest('.press-order-grip');
    if (!handle || !event.isPrimary || event.button !== 0 || orderDrag) return;

    const row = handle.closest('li');
    orderDrag = {
      id: event.pointerId, row, originalNext: row.nextElementSibling,
      gripOffset: event.clientY - row.getBoundingClientRect().top,
      startY: event.clientY, y: event.clientY, moved: false, frame: 0,
    };
    pressOrderList.setPointerCapture(event.pointerId);
    event.preventDefault();
  });

  pressOrderList.addEventListener('pointermove', event => {
    if (orderDrag?.id !== event.pointerId) return;
    if (!orderDrag.moved && Math.abs(event.clientY - orderDrag.startY) < 5) return;

    if (!orderDrag.moved) {
      pressOrderSlides.get(orderDrag.row)?.cancel();
      orderDrag.moved = true;
      orderDrag.row.classList.add('is-reordering');
    }
    orderDrag.y = event.clientY;
    movePressOrderRow();
    cancelAnimationFrame(orderDrag.frame);
    orderDrag.frame = requestAnimationFrame(scrollDuringPressOrderDrag);
  });

  pressOrderList.addEventListener('touchmove', event => {
    if (orderDrag && event.cancelable) event.preventDefault();
  }, { passive: false });

  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    pressOrderList.addEventListener(type, event => {
      if (orderDrag?.id === event.pointerId) finishPressOrderDrag(type !== 'pointerup');
    });
  }
  pressOrderDialog.addEventListener('close', () => {
    if (orderDrag) finishPressOrderDrag(true);
  });

  pressOrderList.addEventListener('keydown', event => {
    const grip = event.target.closest('.press-order-grip');
    if (!grip || orderDrag || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
    event.preventDefault();

    const row = grip.closest('li');
    const neighbor = event.key === 'ArrowUp' ? row.previousElementSibling : row.nextElementSibling;
    if (!neighbor) return;

    pressOrderSlides.get(row)?.cancel();
    if (event.key === 'ArrowUp') neighbor.before(row);
    else neighbor.after(row);
    grip.focus();
    grip.scrollIntoView({ block: 'nearest' });
    announcePressOrderPosition(row);
  });

  pressOrderDialog.addEventListener('click', event => {
    const button = event.target.closest('[data-action]');
    if (!button || orderDrag) return;
    const row = button.closest('li');
    const option = publishersById.get(row.dataset.publisher);
    const action = button.dataset.action;
    const hide = action === 'hide';
    const neighbor = row.nextElementSibling ?? row.previousElementSibling;
    const destination = hide ? pressHiddenList : pressOrderList;
    const moved = appendPressOrderRow(destination, option);
    if (hide) destination.prepend(moved);
    row.remove();
    updatePressOrderControls();
    const neighborButton = neighbor?.querySelector('[data-action="' + action + '"]');
    const focusTarget = neighborButton?.disabled ? neighbor.querySelector('.press-order-grip')
      : neighborButton ?? moved.querySelector('.press-order-grip, [data-action="show"]');
    focusTarget.focus();
    pressOrderStatus.textContent = option.name + (hide ? ' 숨김' : ' 추가됨');
  });

  pressOrderActions.addEventListener('submit', event => {
    if (event.submitter.value !== 'save') return;
    const order = Array.from(pressOrderList.children, row => row.dataset.publisher);
    const hidden = Array.from(pressHiddenList.children, row => row.dataset.publisher);
    pressOptions = order.map(id => publishersById.get(id));
    hiddenPressIds = new Set(hidden);
    renderPressTabs();
    try {
      localStorage.setItem(pressOrderStorageKey, JSON.stringify({ order, hidden }));
    } catch {
      // The new settings still apply during this visit.
    }
  });

  document.addEventListener('click', event => {
    for (const info of root.querySelectorAll('.section-info[open]')) {
      if (!event.composedPath().includes(info)) info.open = false;
    }
  }, { signal });
  for (const info of root.querySelectorAll('.section-info')) {
    const summary = info.querySelector('summary');
    let openedByHover = false;
    let closing;

    info.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'mouse') return;
      if (closing) {
        // 사라지는 중에 다시 올리면 그대로 다시 보여 줍니다.
        closing.cancel();
        closing = undefined;
        openedByHover = true;
        return;
      }
      if (info.open) return;
      info.open = true;
      openedByHover = true;
    });
    info.addEventListener('pointerleave', () => {
      if (!openedByHover) return;
      openedByHover = false;
      const panel = info.querySelector('p');
      if (reducedMotion.matches || !panel) {
        info.open = false;
        return;
      }
      // 마우스를 내리면 서서히 사라진 뒤 닫습니다(Fade).
      const fade = panel.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: 'ease-in', fill: 'forwards' });
      closing = fade;
      fade.onfinish = () => {
        if (closing !== fade) return;
        info.open = false;
        fade.cancel();
        closing = undefined;
      };
    });
    summary.addEventListener('click', event => {
      if (!openedByHover || !info.open) return;
      event.preventDefault();
      openedByHover = false;
    });
    info.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !info.open) return;
      info.open = false;
      openedByHover = false;
      summary.focus();
    });
  }

  pressTabs.addEventListener('keydown', (event) => {
    const index = Array.from(pressTabs.children).indexOf(event.target);
    if (index === -1) return;
    const last = pressOptions.length - 1;
    let next;
    switch (event.key) {
      case 'ArrowLeft': next = index === 0 ? last : index - 1; break;
      case 'ArrowRight': next = index === last ? 0 : index + 1; break;
      case 'Home': next = 0; break;
      case 'End': next = last; break;
      default: return;
    }
    event.preventDefault();
    selectPressTab(pressOptions[next]);
    pressTabs.children[next].focus();
  });

  const resetTrendSwipe = initTrendSwipe();
  initTrendControls();
  renderTrendPage();
  renderTicker();
  void refreshTrends();
  repeat(refreshTrends, 600_000);

  if (detailKeyword) {
    root.querySelector('#news-page').classList.add('keyword-window');
    // 제목 옆 해 캐릭터 대신 '<' 버튼을 보여 주고, 누르면 키워드 없는 News 첫 화면으로 갑니다.
    const back = root.querySelector('#page-back');
    back.href = detailUrl('').href;
    back.hidden = false;
    root.querySelector('.page-character').style.display = 'none';
    root.querySelector('#news-overview').hidden = true;
    root.querySelector('#keyword-detail').hidden = false;
    initKeywordSearch(detailKeyword);
    renderQuery(detailKeyword);
  } else {
    initOverviewSearch();
    renderPressTabs();
    void loadCategoryNews(activeNewsCategory);
    void refreshHotIssues();
    repeat(refreshHotIssues, 600_000);
  }

  return () => {
    lifecycle.abort();
    intervals.forEach(id => window.clearInterval(id));
    hotObserver?.disconnect();
    hotTickObserver.disconnect();
    if (orderDrag) cancelAnimationFrame(orderDrag.frame);
    root.replaceChildren();
    document.title = previousTitle;
  };
}
