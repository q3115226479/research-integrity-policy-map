'use strict';

const $ = (root, selector) => root.querySelector(selector);
const all = (root, selector) => [...root.querySelectorAll(selector)];
const form = $(document, '#content-editor');
const notice = $(document, '#notice');
const preview = $(document, '#preview');
const previewButton = $(document, '#preview-button');
const downloadButton = $(document, '#download');
const isCases = document.body.dataset.editor === 'cases';
const pageFile = isCases ? 'cases.html' : 'index.html';
const categories = [
  { label: '战略纲领层', short: '战略纲领', key: 's' },
  { label: '法律层', short: '法律层', key: 'l' },
  { label: '科研诚信专门制度', short: '诚信专门制度', key: 'c' },
  { label: '科技伦理与评价改革', short: '伦理与评价', key: 'e' },
];
let page;
let dirty = false;

function el(tag, attrs = {}, text) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  if (text !== undefined) node.textContent = text;
  return node;
}

function status(message, error = false) {
  notice.textContent = message;
  notice.classList.toggle('error', error);
}

function section(title, root = form) {
  root.append(el(root === form ? 'h2' : 'h3', {}, title));
}

function entry(root, title, expanded = false) {
  const details = el('details');
  const summary = el('summary', {}, title);
  const fields = el('div', { class: 'fields' });
  details.open = expanded;
  details.append(summary, fields);
  root.append(details);
  return { details, summary, fields };
}

function field(entry, label, value, write, options = {}) {
  const wrapper = el('label', { class: options.wide ? 'wide' : '' }, label);
  const input = el(options.multiline ? 'textarea' : options.select ? 'select' : 'input');
  if (options.url) input.type = 'url';
  input.required = !options.optional;
  if (options.select) {
    for (const item of options.select) input.append(el('option', { value: item.key }, item.label));
  }
  input.value = value;
  input.addEventListener('input', () => {
    const next = input.value.trim();
    input.setCustomValidity(!next && input.required ? '请填写此项。' : '');
    if (options.url && next) checkUrl(input, next);
    write(next);
  });
  wrapper.append(input);
  entry.fields.append(wrapper);
  return input;
}

function checkUrl(input, value) {
  try {
    const { protocol } = new URL(value);
    if (protocol !== 'https:' && protocol !== 'http:') throw new Error();
    input.setCustomValidity('');
  } catch {
    input.setCustomValidity('请输入以 https:// 或 http:// 开头的完整链接。');
  }
}

function button(root, text, action, attrs = {}) {
  const node = el('button', { type: 'button', ...attrs }, text);
  node.addEventListener('click', action);
  root.append(node);
  return node;
}

function addButton(root, text, add) {
  const actions = el('div', { class: 'actions' });
  root.append(actions);
  button(actions, text, () => {
    const item = add();
    dirty = true;
    item.details.open = true;
    $(item.fields, 'input, textarea, select').focus();
  });
}

function removeButton(item, target, fallback, label) {
  const actions = el('div', { class: 'row-actions' });
  item.fields.append(actions);
  button(actions, '移除这条', () => {
    if (!window.confirm('移除“' + (item.summary.textContent || label) + '”？')) return;
    target.remove();
    item.details.remove();
    dirty = true;
    $('body', fallback)?.focus();
  }, { class: 'danger', 'aria-label': '移除' + label });
}

function ownText(node) {
  return [...node.childNodes].filter(child => child.nodeType === Node.TEXT_NODE)
    .map(child => child.textContent).join('').trim();
}

function setOwnText(node, value) {
  const firstElement = node.firstElementChild;
  for (const child of [...node.childNodes]) {
    if (child.nodeType === Node.TEXT_NODE) child.remove();
  }
  if (firstElement?.tagName === 'I') firstElement.after(document.createTextNode(value + ' '));
  else node.prepend(document.createTextNode(value));
}

function setText(node, value) {
  node.textContent = value;
}

function nodeField(item, label, node, options = {}) {
  field(item, label, options.own ? ownText(node) : node.textContent, value => {
    if (options.own) setOwnText(node, value);
    else setText(node, value);
    if (options.summary) item.summary.textContent = value || options.summary;
  }, options);
}

function overview() {
  section('页面概览');
  const item = entry(form, '标题、简介与整理日期', true);
  const title = $(page, 'header h1');
  field(item, '浏览器标题', page.title, value => { page.title = value; }, { wide: true });
  nodeField(item, '主标题', title, { own: true });
  nodeField(item, '副标题', $(title, 'em'));
  nodeField(item, '页眉说明', $(page, '.kicker span:nth-child(2)'));
  nodeField(item, '整理日期', $(page, '.kicker span:nth-child(3)'));
  nodeField(item, '页面简介', $(page, '.lede'), { multiline: true, wide: true });
  nodeField(item, '页脚说明', $(page, 'footer span:first-child'), { multiline: true, wide: true });

  const headings = entry(form, '各部分标题与说明');
  all(page, '.sec-head').forEach((heading, index) => {
    nodeField(headings, '第 ' + (index + 1) + ' 部分标题', $(heading, 'h2'));
    nodeField(headings, '右侧小标题', $(heading, '.en'));
    if (heading.nextElementSibling?.classList.contains('note')) {
      nodeField(headings, '导语', heading.nextElementSibling, { wide: true });
    }
  });

  section('制度体系');
  all(page, '.layers .layer').forEach((layer, index) => {
    const item = entry(form, categories[index].label);
    nodeField(item, '标题', $(layer, 'h3'), { wide: true });
    nodeField(item, '说明', $(layer, 'p'), { multiline: true, wide: true });
  });
}

function timeline() {
  section('时间轴');
  const list = el('div', { id: 'timeline-fields' });
  form.append(list);
  const timeline = $(page, '.timeline');
  function addFields(row) {
    const title = $(row, 'h4');
    const item = entry(list, title.textContent || '新时间节点');
    const current = categories.find(category => row.classList.contains(category.key));
    field(item, '类别', current.key, key => {
      row.className = 'tl-row ' + key;
      $(row, '.tl-dot').className = 'tl-dot ' + key;
    }, { select: categories });
    nodeField(item, '时间', $(row, '.tl-time'));
    nodeField(item, '标题', title, { wide: true, summary: '新时间节点' });
    nodeField(item, '说明', $(row, '.tl-body p'), { multiline: true, wide: true });
    removeButton(item, row, '#timeline-fields + .actions button', '时间节点');
    return item;
  }
  all(timeline, '.tl-row').forEach(addFields);
  addButton(form, '添加时间节点', () => {
    const row = el('div', { class: 'tl-row s' });
    const axis = el('div', { class: 'tl-axis' });
    const body = el('div', { class: 'tl-body' });
    axis.append(el('span', { class: 'tl-dot s' }));
    body.append(el('h4'), el('p'));
    row.append(el('div', { class: 'tl-time' }), axis, body);
    timeline.append(row);
    return addFields(row);
  });
}

function documents() {
  section('文件清单');
  categories.forEach((category, index) => {
    const group = $(page, '.group.g' + (index + 1));
    const groupFields = el('div');
    const list = el('div');
    const tbody = $(group, 'tbody');
    form.append(groupFields);
    section(category.label, groupFields);
    groupFields.append(list);
    function addFields(row) {
      const [name, issuer, date, summary] = row.cells;
      const item = entry(list, ownText(name) || '新文件');
      nodeField(item, '文件名称', name, { own: true, wide: true, summary: '新文件' });
      for (const [className, label] of [['docno', '文号'], ['tag-now', '状态标记']]) {
        field(item, label, $(name, '.' + className)?.textContent || '', value => {
          let badge = $(name, '.' + className);
          if (!value) {
            badge?.remove();
            return;
          }
          if (!badge) {
            badge = el('span', { class: className });
            if (className === 'docno') name.insertBefore(badge, $(name, '.tag-now'));
            else name.append(badge);
          }
          badge.textContent = value;
        }, { optional: true });
      }
      nodeField(item, '发文机关', issuer);
      const dateText = [...date.childNodes].map(n => n.nodeName === 'BR' ? '\n' : n.textContent).join('');
      field(item, '时间（可换行）', dateText, value => {
        date.replaceChildren();
        value.split('\n').forEach((line, number) => {
          if (number) date.append(el('br'));
          date.append(document.createTextNode(line));
        });
      }, { multiline: true });
      nodeField(item, '定位与要点', summary, { multiline: true, wide: true });
      const actions = el('div', { class: 'row-actions' });
      item.fields.append(actions);
      button(actions, '移除这份文件', () => {
        if (!window.confirm('移除“' + item.summary.textContent + '”？')) return;
        row.remove();
        item.details.remove();
        dirty = true;
        $(groupFields, '.actions button').focus();
      }, { class: 'danger' });
      return item;
    }
    [...tbody.rows].forEach(addFields);
    addButton(groupFields, '添加' + category.short + '文件', () => {
      const row = tbody.insertRow();
      row.insertCell().className = 'name';
      row.insertCell();
      row.insertCell().className = 'year';
      row.insertCell();
      return addFields(row);
    });
  });
}

function takeaways() {
  section('结论');
  all(page, '.judge > div').forEach(card => {
    const title = $(card, 'h3');
    const item = entry(form, title.textContent);
    nodeField(item, '标题', title, { wide: true, summary: '结论' });
    nodeField(item, '正文', $(card, 'p'), { multiline: true, wide: true });
  });
}

function sources() {
  section('原文出处');
  const list = el('div', { id: 'source-fields' });
  form.append(list);
  const sourceList = $(page, '.sources');
  function addFields(p) {
    const link = $(p, 'a');
    const name = ownText(p).replace(/[：:]$/, '');
    const item = entry(list, name || '新出处');
    field(item, '出处名称', name, value => {
      setOwnText(p, value + '：');
      item.summary.textContent = value || '新出处';
    }, { wide: true });
    field(item, '原文链接', link.getAttribute('href') || '', value => {
      try {
        const url = new URL(value);
        if (!['http:', 'https:'].includes(url.protocol)) return;
        link.href = url.href;
        link.textContent = url.hostname.replace(/^www\./, '');
      } catch {
        // The form shows the validation message before preview or download.
      }
    }, { wide: true, url: true });
    removeButton(item, p, '#source-fields + .actions button', '原文出处');
    return item;
  }
  all(sourceList, 'p').forEach(addFields);
  addButton(form, '添加原文出处', () => {
    const p = el('p');
    p.append(el('a', { target: '_blank', rel: 'noopener' }));
    sourceList.append(p);
    return addFields(p);
  });
}

function updateCounts() {
  const counts = categories.map((_, index) => all(page, '.group.g' + (index + 1) + ' tbody tr').length);
  const total = counts.reduce((sum, count) => sum + count, 0);
  $(page, '.kicker span:last-child').textContent = '共 ' + total + ' 件';
  $(page, 'footer span:nth-child(2)').textContent = '共 ' + total + ' 件 · ' + categories.length + ' 类';
  $(page, '.bar').setAttribute('aria-label', '文件构成：' + categories.map((c, i) => c.short + counts[i] + '件').join('、'));
  counts.forEach((count, i) => {
    const bar = $(page, '.bar .b' + (i + 1));
    bar.style.setProperty('--count', count);
    bar.hidden = count === 0;
    $(bar, '.bar-name').textContent = categories[i].short + ' ' + count;
    $(bar, '.bar-count').textContent = count;
    all(page, '.legend-count')[i].textContent = count + ' 件';
    $(page, '.layer.l' + (i + 1) + ' .count').textContent = String(count).padStart(2, '0');
    $(page, '.group.g' + (i + 1) + ' .group-title span').textContent = count + ' 件';
  });
}

function exportPage() {
  const invalid = $(form, ':invalid:not(form)');
  if (invalid) {
    invalid.closest('details').open = true;
    invalid.reportValidity();
    status('请先补齐必填项或更正链接。', true);
    return null;
  }
  if (isCases) updateCaseCounts();
  else updateCounts();
  return '<!DOCTYPE html>\n' + page.documentElement.outerHTML + '\n';
}

previewButton.addEventListener('click', () => {
  const html = exportPage();
  if (!html) return;
  preview.hidden = false;
  $(preview, 'iframe').srcdoc = html;
  $(preview, 'h2').focus();
  status('预览已生成。');
});

$(document, '#close-preview').addEventListener('click', () => {
  preview.hidden = true;
  $(preview, 'iframe').removeAttribute('srcdoc');
  previewButton.focus();
});

downloadButton.addEventListener('click', () => {
  const html = exportPage();
  if (!html) return;
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
  const link = el('a', { href: url, download: pageFile });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  dirty = false;
  status('已准备下载 ' + pageFile + '。上传并提交后，修改会更新到公开网页。');
});

form.addEventListener('input', () => { dirty = true; });
form.addEventListener('submit', event => event.preventDefault());
window.addEventListener('beforeunload', event => {
  if (!dirty) return;
  event.preventDefault();
  event.returnValue = true;
});

async function load() {
  try {
    const response = await fetch(pageFile, { cache: 'no-store' });
    if (!response.ok) throw new Error();
    page = new DOMParser().parseFromString(await response.text(), 'text/html');
    if (isCases) buildCaseFields();
    else {
      overview();
      timeline();
      documents();
    }
    takeaways();
    sources();
    previewButton.disabled = false;
    downloadButton.disabled = false;
    status('');
  } catch {
    form.replaceChildren();
    status('暂时无法加载页面内容，请刷新后重试。', true);
  }
}
load();

