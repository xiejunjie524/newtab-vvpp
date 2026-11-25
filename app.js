(() => {
  'use strict';
  const KEY = 'newtab:v1';
  const $ = id => document.getElementById(id);
  const groups = {
    daily: { name: '日常常用', icon: 'compass' }, ai: { name: 'AI 助手', icon: 'sparkles' },
    create: { name: '灵感创作', icon: 'palette' }, dev: { name: '开发工具', icon: 'code-2' },
    read: { name: '阅读探索', icon: 'book-open' },
  };
  const views = { all: '全部网站', favorites: '我的收藏', ...Object.fromEntries(Object.entries(groups).map(([key, value]) => [key, value.name])) };
  const engines = {
    bing: ['https://www.bing.com/search', 'q'], google: ['https://www.google.com/search', 'q'],
    baidu: ['https://www.baidu.com/s', 'wd'], duck: ['https://duckduckgo.com/', 'q'],
  };
  const palette = [['#edf4ef', '#428263'], ['#f3eee7', '#a87b42'], ['#eceff7', '#6076a0'], ['#f8ecec', '#b26b6b'], ['#f3edf5', '#89649d']];
  const defaultLinks = [
    ['bilibili', 'https://www.bilibili.com/', 'daily', '发现有趣的世界', 'play', false],
    ['百度', 'https://www.baidu.com/', 'daily', '中文搜索', 'search', false],
    ['Google 翻译', 'https://translate.google.com/', 'daily', '跨越语言的边界', 'languages', false],
    ['高德地图', 'https://www.amap.com/', 'daily', '出发，去想去的地方', 'map-pinned', false],
    ['ChatGPT', 'https://chatgpt.com/', 'ai', '思考、写作与灵感', 'sparkles', true],
    ['Claude', 'https://claude.ai/', 'ai', '一起把想法写下来', 'asterisk', false],
    ['DeepSeek', 'https://chat.deepseek.com/', 'ai', '探索知识与答案', 'orbit', false],
    ['Gemini', 'https://gemini.google.com/', 'ai', '让创意多一种可能', 'sparkle', false],
    ['NewAI 提示词', 'https://newai.loc.cc/', 'create', '发现图像创作的灵感', 'image', true],
    ['NEO 配色', 'https://neo.abc.sd/', 'create', '找到刚刚好的颜色', 'palette', true],
    ['Figma', 'https://www.figma.com/', 'create', '设计你的下一个作品', 'figma', false],
    ['Unsplash', 'https://unsplash.com/', 'create', '从一张照片开始', 'camera', false],
    ['GitHub', 'https://github.com/', 'dev', '代码与开源的世界', 'github', true],
    ['MDN Web Docs', 'https://developer.mozilla.org/zh-CN/', 'dev', '查一查 Web 开发文档', 'braces', false],
    ['StackBlitz', 'https://stackblitz.com/', 'dev', '在浏览器里写代码', 'zap', false],
    ['Can I use', 'https://caniuse.com/', 'dev', '看看浏览器支持情况', 'circle-check', false],
    ['AI Notes', 'https://ainotes.loc.cc/', 'read', '读一篇实用 AI 笔记', 'notebook', true],
    ['知乎', 'https://www.zhihu.com/', 'read', '带着好奇，去找答案', 'message-circle', false],
    ['微信读书', 'https://weread.qq.com/', 'read', '留一些时间给阅读', 'book-open', false],
    ['少数派', 'https://sspai.com/', 'read', '让数字生活更从容', 'circle-dot', false],
  ].map(([name, url, group, description, icon, favorite], i) => ({ id: `default-${i}`, name, url, group, description, icon, favorite }));
  const defaults = () => ({ version: 1, links: defaultLinks.map(link => ({ ...link })), tasks: [], note: '', engine: 'bing', theme: 'light', cover: true, greeting: '' });
  let state = defaults();
  let view = 'all';
  let showCompleted = true;
  let toastTimeout;
  let pendingConfirmation;
  let noteDirty = false;
  document.querySelectorAll('[data-group]').forEach(button => { button.title = views[button.dataset.group]; button.ariaLabel = views[button.dataset.group]; });
  const icons = () => window.lucide?.createIcons({ attrs: { 'aria-hidden': 'true' } });
  const uid = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  function icon(name) {
    const element = document.createElement('i');
    element.setAttribute('data-lucide', name);
    element.setAttribute('aria-hidden', 'true');
    return element;
  }
  function toast(message) {
    clearTimeout(toastTimeout);
    $('toast').textContent = message;
    $('toast').hidden = false;
    toastTimeout = setTimeout(() => { $('toast').hidden = true; }, 4500);
  }
  function safeUrl(value) {
    const text = String(value).trim();
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`);
    if (!['http:', 'https:'].includes(url.protocol) || !url.hostname.includes('.') || url.username || url.password) throw new Error('请填写有效的 http 或 https 网址');
    return url.href;
  }
  function validate(data) {
    if (!data || data.version !== 1 || !Array.isArray(data.links) || !Array.isArray(data.tasks) || data.links.length > 1000 || data.tasks.length > 500 || typeof data.note !== 'string' || data.note.length > 10000) throw new Error('备份格式不正确，当前数据未更改');
    const ids = new Set();
    const links = data.links.map(link => {
      if (!link || typeof link.id !== 'string' || !link.id || link.id.length > 100 || ids.has(link.id) || typeof link.name !== 'string' || !link.name.trim() || link.name.length > 40 || !Object.hasOwn(groups, link.group) || typeof link.description !== 'string' || link.description.length > 60 || typeof link.url !== 'string' || link.url.length > 2048) throw new Error('备份中的网站数据不正确');
      ids.add(link.id);
      return { id: link.id, name: link.name.trim(), url: safeUrl(link.url), group: link.group, description: link.description, favorite: link.favorite === true, icon: defaultLinks.find(item => item.id === link.id)?.icon || '' };
    });
    const taskIds = new Set();
    const tasks = data.tasks.map(task => {
      if (!task || typeof task.id !== 'string' || !task.id || task.id.length > 100 || taskIds.has(task.id) || typeof task.text !== 'string' || !task.text.trim() || task.text.length > 120 || typeof task.done !== 'boolean') throw new Error('备份中的待办数据不正确');
      taskIds.add(task.id);
      return { id: task.id, text: task.text.trim(), done: task.done };
    });
    return { version: 1, links, tasks, note: data.note, engine: Object.hasOwn(engines, data.engine) ? data.engine : 'bing', theme: ['light', 'dark', 'system'].includes(data.theme) ? data.theme : 'light', cover: data.cover !== false, greeting: typeof data.greeting === 'string' ? data.greeting.slice(0, 50) : '' };
  }
  function save(next) {
    // Include an unsaved note draft when another action retries storage.
    const candidate = noteDirty ? { ...next, note: $('note').value } : next;
    try {
      localStorage.setItem(KEY, JSON.stringify(candidate));
      state = candidate;
      noteDirty = false;
      $('note-status').textContent = '已保存';
      return true;
    } catch {
      toast('浏览器未能保存数据，请先导出备份');
      return false;
    }
  }
  function confirmAction(message) {
    $('confirm-message').textContent = message;
    $('confirm-dialog').showModal();
    return new Promise(resolve => { pendingConfirmation = resolve; });
  }
  function finishConfirmation(result) {
    $('confirm-dialog').close();
    pendingConfirmation?.(result);
    pendingConfirmation = null;
  }
  $('confirm-ok').addEventListener('click', () => finishConfirmation(true));
  $('confirm-cancel').addEventListener('click', () => finishConfirmation(false));
  $('confirm-dialog').addEventListener('cancel', event => { event.preventDefault(); finishConfirmation(false); });
  document.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', () => button.closest('dialog').close()));

  function renderLinks() {
    const filter = $('filter-query').value.trim().toLocaleLowerCase();
    const selected = state.links.filter(link => (view === 'all' || (view === 'favorites' ? link.favorite : link.group === view)) && (!filter || `${link.name} ${link.url} ${link.description} ${groups[link.group].name}`.toLocaleLowerCase().includes(filter)));
    $('site-groups').replaceChildren();
    $('site-count').textContent = selected.length;
    $('all-count').textContent = state.links.length;
    $('favorite-count').textContent = state.links.filter(link => link.favorite).length;
    $('site-empty').hidden = selected.length !== 0;
    $('empty-copy').textContent = filter ? '换个关键词试试' : view === 'favorites' ? '点亮网站上的星标，放在这里' : '添加一个常去的地方吧';
    $('empty-add').hidden = !!filter || view === 'favorites';
    $('sites-heading').firstChild.textContent = `${views[view]} `;
    $('current-view').textContent = views[view];
    $('section-subtitle').textContent = view === 'favorites' ? '把喜欢的地方，放在手边' : '熟悉的地方，一步直达';
    for (const [key, group] of Object.entries(groups)) {
      const links = selected.filter(link => link.group === key);
      if (!links.length) continue;
      const section = document.createElement('section');
      const heading = document.createElement('div');
      heading.className = 'group-heading';
      const title = document.createElement('h2');
      title.textContent = group.name;
      const count = document.createElement('span');
      count.textContent = links.length;
      heading.append(icon(group.icon), title, count);
      const grid = document.createElement('div');
      grid.className = 'site-grid';
      for (const link of links) {
        const card = document.createElement('article');
        card.className = 'site-card';
        card.dataset.id = link.id;
        const anchor = document.createElement('a');
        anchor.className = 'site-link';
        anchor.href = link.url;
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
        anchor.title = `${link.name} · ${new URL(link.url).hostname}`;
        const logo = document.createElement('span');
        logo.className = 'site-logo';
        logo.setAttribute('aria-hidden', 'true');
        const colorIndex = [...link.name].reduce((n, char) => n + char.codePointAt(0), 0) % palette.length;
        logo.style.setProperty('--logo-bg', palette[colorIndex][0]);
        logo.style.setProperty('--logo-ink', palette[colorIndex][1]);
        if (link.icon) logo.append(icon(link.icon)); else logo.textContent = [...link.name][0].toUpperCase();
        const text = document.createElement('span');
        text.className = 'site-text';
        const name = document.createElement('span');
        name.className = 'site-name';
        name.textContent = link.name;
        const description = document.createElement('span');
        description.className = 'site-description';
        description.textContent = link.description || new URL(link.url).hostname;
        text.append(name, description);
        anchor.append(logo, text);
        const tools = document.createElement('div');
        tools.className = 'card-tools';
        const star = document.createElement('button');
        star.className = `icon-button${link.favorite ? ' saved' : ''}`;
        star.title = star.ariaLabel = `${link.favorite ? '取消收藏' : '收藏'} ${link.name}`;
        star.setAttribute('aria-pressed', String(link.favorite));
        star.append(icon('star'));
        star.addEventListener('click', () => {
          if (save({ ...state, links: state.links.map(item => item.id === link.id ? { ...item, favorite: !item.favorite } : item) })) {
            renderLinks();
            const updated = [...document.querySelectorAll('.site-card')].find(item => item.dataset.id === link.id);
            (updated?.querySelector('.card-tools button') || document.querySelector('[data-group="favorites"]')).focus();
          }
        });
        const edit = document.createElement('button');
        edit.className = 'icon-button';
        edit.title = edit.ariaLabel = `编辑 ${link.name}`;
        edit.append(icon('pencil'));
        edit.addEventListener('click', () => openSite(link));
        tools.append(star, edit);
        card.append(anchor, tools);
        grid.append(card);
      }
      section.append(heading, grid);
      $('site-groups').append(section);
    }
    icons();
  }
  function setView(next) {
    view = next;
    document.querySelectorAll('[data-group]').forEach(button => {
      const active = button.dataset.group === view;
      button.classList.toggle('active', active);
      if (active) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current');
    });
    renderLinks();
  }
  $('navigation').addEventListener('click', event => {
    const button = event.target.closest('[data-group]');
    if (button) setView(button.dataset.group);
  });
  $('toggle-filter').addEventListener('click', () => {
    $('site-filter').hidden = !$('site-filter').hidden;
    $('toggle-filter').setAttribute('aria-expanded', String(!$('site-filter').hidden));
    if (!$('site-filter').hidden) $('filter-query').focus();
    else { $('filter-query').value = ''; renderLinks(); }
  });
  $('filter-query').addEventListener('input', renderLinks);
  function openSite(link) {
    $('site-form').reset();
    $('site-id').value = link?.id || '';
    $('site-name').value = link?.name || '';
    $('site-url').value = link?.url || '';
    $('site-group').value = link?.group || (Object.hasOwn(groups, view) ? view : 'daily');
    $('site-description').value = link?.description || '';
    $('site-dialog-title').textContent = link ? '编辑网站' : '添加网站';
    $('delete-site').hidden = !link;
    $('site-error').textContent = '';
    $('site-dialog').showModal();
    $('site-name').focus();
  }
  $('add-site').addEventListener('click', () => openSite());
  $('empty-add').addEventListener('click', () => openSite());
  $('site-form').addEventListener('submit', event => {
    event.preventDefault();
    try {
      const previous = state.links.find(link => link.id === $('site-id').value);
      const name = $('site-name').value.trim();
      if (!name) throw new Error('请填写网站名称');
      if (!previous && state.links.length >= 1000) throw new Error('网站数量已达上限，请先整理现有网站');
      const link = { id: previous?.id || uid(), name, url: safeUrl($('site-url').value), group: $('site-group').value, description: $('site-description').value.trim(), favorite: previous?.favorite || view === 'favorites', icon: previous?.icon || '' };
      const links = previous ? state.links.map(item => item.id === previous.id ? link : item) : [...state.links, link];
      if (!save({ ...state, links })) return;
      $('site-dialog').close();
      $('filter-query').value = '';
      if (view !== 'all' && view !== 'favorites' && view !== link.group) setView(link.group); else renderLinks();
      toast(previous ? '网站已更新' : '网站已添加');
    } catch (error) { $('site-error').textContent = error.message; }
  });
  $('delete-site').addEventListener('click', async () => {
    const link = state.links.find(item => item.id === $('site-id').value);
    if (!link || !await confirmAction(`删除「${link.name}」？`)) return;
    if (save({ ...state, links: state.links.filter(item => item.id !== link.id) })) {
      $('site-dialog').close();
      renderLinks();
      toast('网站已删除');
    }
  });

  function renderTasks() {
    const completed = state.tasks.filter(task => task.done).length;
    $('task-count').textContent = `${completed}/${state.tasks.length}`;
    $('task-progress').style.width = `${state.tasks.length ? completed / state.tasks.length * 100 : 0}%`;
    $('task-list').replaceChildren();
    $('task-empty').hidden = state.tasks.length > 0;
    $('completed-toggle').hidden = completed === 0;
    $('completed-toggle').replaceChildren(document.createTextNode(showCompleted ? '收起已完成 ' : `查看已完成 ${completed} `), icon(showCompleted ? 'chevron-up' : 'chevron-down'));
    $('completed-toggle').setAttribute('aria-expanded', String(showCompleted));
    const ordered = [...state.tasks.filter(task => !task.done), ...state.tasks.filter(task => task.done)];
    for (const task of ordered) {
      if (!showCompleted && task.done) continue;
      const row = document.createElement('div');
      row.className = `task${task.done ? ' done' : ''}`;
      row.dataset.id = task.id;
      const label = document.createElement('label');
      const check = document.createElement('input');
      check.type = 'checkbox';
      check.checked = task.done;
      check.addEventListener('change', () => {
        if (save({ ...state, tasks: state.tasks.map(item => item.id === task.id ? { ...item, done: check.checked } : item) })) {
          renderTasks();
          const updated = [...document.querySelectorAll('.task')].find(item => item.dataset.id === task.id);
          (updated?.querySelector('input') || $('completed-toggle')).focus();
        } else check.checked = task.done;
      });
      const text = document.createElement('span');
      text.textContent = task.text;
      label.append(check, text);
      const remove = document.createElement('button');
      remove.className = 'icon-button';
      remove.title = remove.ariaLabel = `删除待办 ${task.text}`;
      remove.append(icon('x'));
      remove.addEventListener('click', () => {
        if (save({ ...state, tasks: state.tasks.filter(item => item.id !== task.id) })) renderTasks();
      });
      row.append(label, remove);
      $('task-list').append(row);
    }
    icons();
  }
  $('task-form').addEventListener('submit', event => {
    event.preventDefault();
    const text = $('task-input').value.trim();
    if (!text) return;
    if (state.tasks.length >= 500) return toast('待办数量已达上限，请先整理现有待办');
    if (save({ ...state, tasks: [...state.tasks, { id: uid(), text, done: false }] })) {
      $('task-input').value = '';
      renderTasks();
      $('task-input').focus();
    }
  });
  $('completed-toggle').addEventListener('click', () => { showCompleted = !showCompleted; renderTasks(); });
  $('note').addEventListener('input', () => {
    noteDirty = true;
    $('note-count').textContent = `${$('note').value.length} 字`;
    $('note-status').textContent = save({ ...state, note: $('note').value }) ? '已保存' : '未保存';
  });
  window.addEventListener('beforeunload', event => { if (noteDirty) { event.preventDefault(); event.returnValue = ''; } });

  function applyEngine() {
    const engine = engines[state.engine];
    $('engine').value = state.engine;
    $('search').action = engine[0];
    $('search-query').name = engine[1];
  }
  $('engine').addEventListener('change', () => {
    if (save({ ...state, engine: $('engine').value })) applyEngine(); else $('engine').value = state.engine;
  });
  $('search').addEventListener('submit', event => {
    const query = $('search-query').value.trim();
    if (!query) { event.preventDefault(); $('search-query').focus(); return; }
    $('search-query').value = query;
  });
  const scheme = matchMedia('(prefers-color-scheme: dark)');
  function appearance() {
    document.documentElement.dataset.theme = state.theme === 'system' ? (scheme.matches ? 'dark' : 'light') : state.theme;
    $('theme').value = state.theme;
    $('show-cover').checked = state.cover;
    $('custom-greeting').value = state.greeting;
    document.querySelector('.welcome').classList.toggle('no-cover', !state.cover);
    clock();
  }
  scheme.addEventListener('change', appearance);
  document.querySelectorAll('[data-action="settings"]').forEach(button => button.addEventListener('click', () => { appearance(); $('settings-dialog').showModal(); }));
  document.querySelector('[data-action="theme"]').addEventListener('click', () => {
    if (save({ ...state, theme: document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark' })) appearance();
  });
  $('theme').addEventListener('change', () => { save({ ...state, theme: $('theme').value }); appearance(); });
  $('show-cover').addEventListener('change', () => { save({ ...state, cover: $('show-cover').checked }); appearance(); });
  $('custom-greeting').addEventListener('input', () => {
    if (save({ ...state, greeting: $('custom-greeting').value.trim() })) clock();
  });
  $('export').addEventListener('click', () => {
    const backup = { ...state, note: $('note').value };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `newtab-${new Date().toLocaleDateString('sv-SE')}.json`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('备份已导出');
  });
  $('import').addEventListener('click', () => $('import-file').click());
  $('import-file').addEventListener('change', async () => {
    const file = $('import-file').files[0];
    $('import-file').value = '';
    if (!file) return;
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error('备份文件过大，请选择新页导出的 JSON 文件');
      const next = validate(JSON.parse(await file.text()));
      if (!await confirmAction(`导入 ${next.links.length} 个网站、${next.tasks.length} 条待办和便签？\n当前数据将被替换，建议先导出备份。`)) return;
      const previousDirty = noteDirty;
      noteDirty = false;
      if (!save(next)) { noteDirty = previousDirty; return; }
      hydrate();
      $('settings-dialog').close();
      toast('备份已恢复');
    } catch (error) { toast(error instanceof SyntaxError ? '文件不是有效的 JSON 备份' : error.message); }
  });
  function clock() {
    const now = new Date();
    $('clock').textContent = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    $('clock').dateTime = now.toISOString();
    $('seconds').textContent = String(now.getSeconds()).padStart(2, '0');
    const week = now.toLocaleDateString('zh-CN', { weekday: 'long' });
    $('date').textContent = `${now.getFullYear()} 年 ${now.getMonth() + 1} 月 ${now.getDate()} 日 · ${week}`;
    $('today-short').textContent = `${now.getMonth() + 1} 月 ${now.getDate()} 日，${week}`;
    $('day-number').textContent = String(now.getDate()).padStart(2, '0');
    $('day-week').textContent = week;
    $('day-month').textContent = `${now.getFullYear()} 年 ${now.getMonth() + 1} 月`;
    const hour = now.getHours();
    $('greeting').textContent = state.greeting || `${hour < 6 ? '夜深了，记得休息' : hour < 12 ? '早上好，开启新的一天' : hour < 18 ? '下午好，今天也有新发现' : '晚上好，留一点时间给自己'}`;
  }
  function hydrate() {
    $('note').value = state.note;
    $('note-count').textContent = `${state.note.length} 字`;
    $('note-status').textContent = '已保存';
    applyEngine();
    appearance();
    renderLinks();
    renderTasks();
  }
  let startupError;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) state = validate(JSON.parse(raw));
  } catch { startupError = '无法读取已保存的数据，已显示默认内容'; }
  hydrate();
  setInterval(clock, 1000);
  if (startupError) toast(startupError);
  window.addEventListener('storage', event => {
    if (event.key === KEY && event.newValue && !noteDirty) {
      try { state = validate(JSON.parse(event.newValue)); hydrate(); } catch { toast('另一标签页的数据无法读取'); }
    }
  });
})();
