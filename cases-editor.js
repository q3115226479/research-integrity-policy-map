'use strict';

const caseCategories = [
  { key: 'data', label: '数据与图片造假', short: '数据与图片造假' },
  { key: 'review', label: '评审请托', short: '评审请托' },
  { key: 'trade', label: '论文买卖与代投', short: '买卖代投' },
  { key: 'ethics', label: '伦理违法', short: '伦理' },
  { key: 'inst', label: '申报材料与机构责任', short: '申报与机构' },
];

function buildCaseFields() {
  section('页面概览');
  const intro = entry(form, '标题、简介与收录口径', true);
  const title = $(page, 'header h1');
  field(intro, '浏览器标题', page.title, value => { page.title = value; }, { wide: true });
  nodeField(intro, '主标题', title, { own: true });
  nodeField(intro, '副标题', $(title, 'em'));
  nodeField(intro, '页面简介', $(page, '.lede'), { wide: true, multiline: true });
  const basis = $(page, '.basis');
  const basisText = () => ownText(basis).replace(/^[：:]\s*/, '');
  field(intro, '收录口径', basisText(), value => {
    for (const child of [...basis.childNodes]) {
      if (child.nodeType === Node.TEXT_NODE) child.remove();
    }
    basis.append('：' + value);
  }, { wide: true, multiline: true });
  nodeField(intro, '页脚说明', $(page, 'footer span:first-child'), { wide: true, multiline: true });

  const headings = entry(form, '各部分标题与说明');
  all(page, '.sec-head').forEach((heading, index) => {
    nodeField(headings, '第 ' + (index + 1) + ' 部分标题', $(heading, 'h2'));
    nodeField(headings, '右侧小标题', $(heading, '.en'));
    if (heading.nextElementSibling?.classList.contains('note')) {
      nodeField(headings, '导语', heading.nextElementSibling, { wide: true });
    }
  });

  nodeField(headings, '年度统计补充说明', $(page, '[data-year-comment]'), { optional: true, wide: true });

  section('案件档案');
  const list = el('div', { id: 'case-fields' });
  form.append(list);
  const archive = $(page, '.wrap > section');
  const addFields = article => {
    const title = $(article, 'h3');
    const item = entry(list, ownText(title) || '新案例');
    const group = caseCategories.find(category => article.classList.contains('t-' + category.key));
    field(item, '案例类别', group.key, key => { article.className = 'case t-' + key; }, { select: caseCategories });
    nodeField(item, '卡片类型标签', $(title, '.type'));
    const date = $(article, '.yr');
    const year = field(item, '通报年份（四位数字）', ownText(date), value => { setOwnText(date, value); });
    year.pattern = '[1-9][0-9]{3}';
    year.inputMode = 'numeric';
    nodeField(item, '月份或日期说明', $(date, 'small'), { optional: true });
    nodeField(item, '案例标题', title, { own: true, wide: true, summary: '新案例' });
    nodeField(item, '背景说明', $(article, '.who'), { wide: true, optional: true });
    const [facts, outcome, source] = all(article, 'dd');
    nodeField(item, '认定事实', facts, { wide: true, multiline: true });
    nodeField(item, '处理结果', outcome, { wide: true, multiline: true });
    caseLinkFields(item, source);
    removeButton(item, article, '#case-fields + .actions button', '案例');
    return item;
  };
  all(archive, '.case').forEach(addFields);
  addButton(form, '添加案例', () => {
    const article = el('article', { class: 'case t-data' });
    const date = el('div', { class: 'yr' });
    date.append(el('small'));
    const content = el('div');
    const title = el('h3');
    title.append(el('span', { class: 'type' }, caseCategories[0].label));
    const list = el('dl');
    list.append(
      el('dt', {}, '认定事实'), el('dd'),
      el('dt', {}, '处理结果'), el('dd'),
      el('dt', {}, '来源'), el('dd', { class: 'src' })
    );
    content.append(title, el('p', { class: 'who' }), list);
    article.prepend(date, content);
    archive.append(article);
    return addFields(article);
  });
}

function caseLinkFields(item, source) {
  const set = el('fieldset', { class: 'link-fields' });
  set.append(el('legend', {}, '案例来源'));
  item.fields.append(set);
  const rows = [];
  function sync() {
    source.replaceChildren();
    rows.forEach((row, index) => {
      if (index) source.append('；');
      if (row.description) source.append(row.description + ' · ');
      source.append(row.link);
    });
  }
  function add(link, text) {
    const box = el('div', { class: 'fields' });
    set.insertBefore(box, set.querySelector(':scope > button'));
    const row = { link, description: text, box };
    rows.push(row);
    const current = { fields: box };
    const description = field(current, '出处说明', text, value => { row.description = value; sync(); }, { optional: true, wide: true });
    field(current, '链接文字', link.textContent, value => { link.textContent = value; });
    field(current, '原文网址', link.getAttribute('href') || '', value => {
      try {
        const url = new URL(value);
        if (url.protocol === 'http:' || url.protocol === 'https:') link.setAttribute('href', url.href);
      } catch {
        // The form reports an invalid address before preview or download.
      }
    }, { url: true });
    const actions = el('div', { class: 'row-actions' });
    box.append(actions);
    row.remove = button(actions, '移除此链接', () => {
      if (rows.length === 1) return;
      rows.splice(rows.indexOf(row), 1);
      box.remove();
      sync();
      updateButtons();
      addLink.focus();
      dirty = true;
    }, { class: 'danger' });
    updateButtons();
    return description;
  }
  function updateButtons() {
    rows.forEach(row => { row.remove.disabled = rows.length === 1; });
  }
  const addLink = button(set, '添加来源链接', () => {
    add(el('a', { target: '_blank', rel: 'noopener' }, '原文'), '').focus();
    sync();
    dirty = true;
  });
  const links = all(source, 'a');
  links.forEach(link => {
    const text = link.previousSibling?.nodeType === Node.TEXT_NODE ? link.previousSibling.textContent : '';
    add(link, text.trim().replace(/^[；;]\s*/, '').replace(/\s*·$/, ''));
  });
  if (!links.length) {
    add(el('a', { target: '_blank', rel: 'noopener' }, '原文'), '');
    sync();
  }
}

function updateCaseCounts() {
  const articles = all(page, '.case');
  const years = new Map();
  const caseYear = article => Number(ownText($(article, '.yr')));
  articles.forEach(article => {
    const year = caseYear(article);
    years.set(year, (years.get(year) || 0) + 1);
  });

  const archive = $(page, '.case')?.parentNode || $(page, '.wrap > section');
  articles.sort((a, b) => caseYear(b) - caseYear(a)).forEach(article => archive.append(article));
  const ordered = [...years.entries()].sort((a, b) => a[0] - b[0]);
  const counts = caseCategories.map(({ key }) => articles.filter(article => article.classList.contains('t-' + key)).length);
  const total = articles.length;
  if (total !== 10) {
    const countText = [
      ['title', '十起官方通报案例', '官方通报案例'],
      ['header h1 em', '十起可以查证的案例', '可以查证的案例'],
      ['.wrap > section:nth-of-type(3) h2', '这十起案件', '这些案件'],
      ['.judge > div:last-child p', '十起案件里出现了', '这些案件里出现了'],
    ];
    countText.forEach(([selector, before, after]) => {
      const node = $(page, selector);
      if (node) node.textContent = node.textContent.replace(before, after);
    });
  }
  $(page, '[data-case-total]').textContent = total + ' 起';
  const firstYear = ordered[0]?.[0];
  const lastYear = ordered[ordered.length - 1]?.[0];
  $(page, '[data-case-range]').textContent = total === 0 ? '' : firstYear === lastYear ? String(firstYear) : firstYear + ' — ' + lastYear;
  $(page, '[data-year-total]').textContent = total;
  $(page, 'footer span:nth-child(2)').textContent = total + ' 起 · ' + counts.filter(Boolean).length + ' 类';
  const chart = $(page, '.bar');
  chart.hidden = total === 0;
  chart.setAttribute('aria-label', '案件类型：' + caseCategories.map(({ label }, i) => label + counts[i] + '起').join('、'));
  counts.forEach((count, i) => {
    const bar = $(chart, '.b' + (i + 1));
    bar.style.setProperty('--count', count);
    bar.hidden = count === 0;
    $(bar, '.bar-name').textContent = caseCategories[i].short + ' ' + count;
    $(bar, '.bar-count').textContent = count;
    all(page, '.legend-count')[i].textContent = count + ' 起';
  });
  const yearGrid = $(page, '.years');
  yearGrid.hidden = !ordered.length;
  yearGrid.replaceChildren();
  const max = Math.max(1, ...years.values());
  ordered.forEach(([year, count]) => {
    const cell = el('div', { class: 'yr-cell' });
    const track = el('div', { class: 'track' });
    const fill = el('div', { class: 'fill' });
    fill.style.width = count / max * 100 + '%';
    track.append(fill);
    cell.append(el('div', { class: 'v' }, count), el('div', { class: 'l' }, year), track);
    yearGrid.append(cell);
  });
}

