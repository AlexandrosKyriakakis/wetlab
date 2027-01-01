import './library.css';
import {
  createElement, LibraryBig, X, Search, ChevronDown, ChevronLeft, ChevronRight,
  ArrowUpRight, ArrowLeft, Expand, FileText, BookOpen, Image, Database, Link2,
  Box, Layers, PanelTop, ScanLine, Files, RefreshCw, FolderOpen,
} from 'lucide';

const topics = {
  rooms: 'Lab interiors', casework: 'Lab furniture', cabinets: 'Storage & incubation',
  robot: 'Robotic arm', optics: 'Optics', water: 'Water', glass: 'Glassware',
  instruments: 'Instruments', office: 'Observation room', materials: 'Surface materials',
  evidence: 'Discovery evidence', oncology:'Colorectal cancer study', primer:'Medicine illustrations', atlas:'Anatomy and tissue images', guide: 'Lab concepts', carousel:'Carousel', visuals:'Equipment photos', polarizing:'Polarizing microscope',audio:'Room sounds',
};
const media = { image: Image, audio: Files, photo: Image, drawing: ScanLine, manual: BookOpen, catalogue: PanelTop,
  data: Database, article: FileText, texture: Layers, model: Box };
const types = { image:'Illustrations', audio:'Sound recordings', photo: 'Photos', drawing: 'Drawings', manual: 'Manuals',
  catalogue: 'Catalogues', data: 'Data', article: 'Articles', texture: 'Textures', model: '3D models' };
const imageExt = /\.(avif|gif|jpe?g|png|webp|svg)(\?.*)?$/i;
const titleCase = text => String(text).replace(/[-_]/g,' ').replace(/^./, c => c.toUpperCase());
const icon = (shape, size = 17) => createElement(shape, {
  width: size, height: size, 'stroke-width': 1.7, 'aria-hidden': 'true',
});
const fold = text => text.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase();
function bytes(n) {
  if (!Number.isFinite(n) || !n) return '';
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return Math.ceil(n / 1024) + ' KB';
  return (n / 1024 / 1024).toFixed(1) + ' MB';
}
function linkURL(url, local = false) {
  if (!url || typeof url !== 'string') return '';
  try {
    const target = new URL(url, location.origin);
    if (!/^https?:$/.test(target.protocol)) return '';
    if (local && target.origin !== location.origin) return '';
    return target.href;
  } catch { return ''; }
}
function node(tag, name = '', text) {
  const element = document.createElement(tag);
  if (name) element.className = 'lib-' + name;
  if (text != null) element.textContent = text;
  return element;
}
function button(label, shape, handler, className = 'icon') {
  const b = node('button',className);
  b.type = 'button';
  b.title = label;
  b.setAttribute('aria-label', label);
  if (shape) b.append(icon(shape));
  b.onclick = handler;
  return b;
}
function link(label, url, shape, primary) {
  const a = node('a', primary ? 'primary' : 'link');
  a.href = url;
  a.rel = 'noopener noreferrer';
  a.target = '_blank';
  a.append(icon(shape), label);
  return a;
}
function field(name, reset, change) {
  const wrap = node('label','select');
  const select = node('select');
  select.setAttribute('aria-label', name);
  select.add(new Option(reset,''));
  select.onchange = change;
  wrap.append(select, icon(ChevronDown,14));
  return { wrap, select };
}
function decorate(source) {
  const href = linkURL(source.href, true);
  const photo = imageExt.test(href);
  const thumbnail = linkURL(source.thumbnail, true);
  const cover = photo ? href : thumbnail;
  const ext = (source.local || href).split('.').pop().split(/[?#]/)[0].toUpperCase();
  const topic = topics[source.category] || titleCase(source.category);
  const text = fold([source.id, source.title, source.publisher, source.note, source.locator,
    source.type, source.category, topic, source.local, source.snapshot?.file, source.url, source.pageUrl, source.rights, ext].join(' '));
  return { ...source, href, cover, thumbnail, ext, topic, text, photo,
    url: linkURL(source.url), pageUrl: linkURL(source.pageUrl) };
}

/** A local evidence viewer. Optional ids scope the initial view to an exhibit or a result. */
export function library(ids = []) {
  document.getElementById('library')?.close?.();
  const focusBefore = document.activeElement;
  const controller = new AbortController();
  const { signal } = controller;
  const order = Array.isArray(ids) ? [...new Set(ids)] : [ids];
  let scoped = Boolean(order.length), records = [], results = [], active, zoom;
  let previous, next, scrollToActive;
  const root = node('div');
  root.id = 'library';
  root.setAttribute('role','dialog');
  root.setAttribute('aria-modal','true');
  root.setAttribute('aria-label','Source library');
  root.dataset.page = scoped ? 'detail' : 'list';
  const frame = node('div','frame');
  const head = node('div','header');
  const heading = node('h1','title','Source library');
  const close = button('Close library', X, dismiss, 'close');
  head.append(icon(LibraryBig,25), heading, close);
  const sidebar = node('div','sidebar');
  const controls = node('div','controls');
  const search = node('label','search');
  const input = node('input');
  input.type = 'search';
  input.placeholder = 'Search references';
  input.setAttribute('aria-label', input.placeholder);
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.oninput = () => filter();
  const clear = button('Clear search', X, () => { input.value = ''; input.focus(); filter(); });
  search.append(icon(Search,18), input, clear);
  const topic = field('Topic','All topics',() => filter());
  const type = field('Source type','All types',() => filter());
  const filters = node('div','filters');
  filters.append(topic.wrap,type.wrap);
  const count = node('div','count');
  count.setAttribute('role','status');
  const resultsList = node('div','results');
  resultsList.setAttribute('aria-label','References');
  controls.append(search,filters,count);
  sidebar.append(controls,resultsList);
  const detail = node('div','detail');
  const nav = node('div','nav');
  const body = node('div','body');
  body.setAttribute('role','region');
  body.setAttribute('aria-label','Reference details');
  detail.append(nav,body);
  frame.append(head,sidebar,detail);
  root.append(frame);
  document.body.append(root);
  root.close = dismiss;
  root.addEventListener('pointerdown', e => e.stopPropagation());
  root.addEventListener('click', e => e.stopPropagation());
  root.addEventListener('wheel', e => e.stopPropagation(), { passive: true });
  window.addEventListener('keydown', onKey, {capture:true, signal});
  close.focus({preventScroll:true});
  load();
  return root;

  function dismiss() {
    controller.abort();
    body.querySelector('audio')?.pause();
    root.remove();
    if (focusBefore?.isConnected) focusBefore.focus({preventScroll:true});
  }
  async function load() {
    root.dataset.loading = 'true';
    body.replaceChildren(node('div','loading','Opening local archive…'));
    nav.replaceChildren();
    try {
      const response = await fetch('/api/sources',{signal});
      if (!response.ok) throw new Error('Source index unavailable');
      const data = await response.json();
      if (signal.aborted) return;
      if (!Array.isArray(data) || !data.length) throw new Error('Empty library');
      const priority = Object.keys(topics);
      const index = c => priority.includes(c) ? priority.indexOf(c) : priority.length;
      records = data.map(decorate).sort((a,b) => index(a.category) - index(b.category)
        || String(a.id).localeCompare(String(b.id), 'en', {numeric:true}));
      for (const [component, prop, names] of [[topic,'category',topics],[type,'type',types]]) {
        const choices = [...new Set(records.map(r => r[prop]))].filter(Boolean);
        component.select.length = 1;
        for (const key of choices) component.select.add(new Option(names[key] || titleCase(key), key));
      }
      active = scoped ? null : records.find(r => r.id === 'rooms-14');
      root.dataset.loading = 'false';
      filter();
    } catch (e) {
      if (signal.aborted) return;
      const message = node('div','loading');
      const retry = button('Try again', RefreshCw, load, 'link');
      retry.append('Try again');
      message.append(node('h2','subtitle','Couldn’t open the local archive'),
        node('p','muted','Check that the lab server is running.'),retry);
      body.replaceChildren(message);
    }
  }
  function showAll() {
    input.value = ''; topic.select.value = ''; type.select.value = '';
    scoped = false;
    filter();
    root.dataset.page = 'list';
    input.focus({preventScroll:true});
  }
  function filter() {
    const category = topic.select.value, selectedType = type.select.value;
    const tokens = fold(input.value).trim().split(/\s+/).filter(Boolean);
    const filtered = tokens.length || category || selectedType;
    clear.hidden = !input.value;
    const all = scoped ? order.map(id => records.find(r => r.id === id)).filter(Boolean) : records;
    for (const [select,prop] of [[topic.select,'category'],[type.select,'type']]) {
      for (const option of select.options) {
        option.disabled = Boolean(option.value && !all.some(r => r[prop] === option.value));
      }
    }
    results = all.filter(r => (!category || category === r.category)
      && (!selectedType || selectedType === r.type) && tokens.every(term => r.text.includes(term)));
    // Other records can mention the requested citation in their notes.
    const exact = tokens.length === 1 && results.find(r => r.id === tokens[0]);
    if (exact) results = [exact];
    const n = results.length;
    const amount = scoped ? (n === 1 ? 'cited source' : 'cited sources') : (n === 1 ? 'reference' : 'references');
    count.replaceChildren(node('span','eyebrow',n + ' ' + amount));
    if (scoped || filtered) {
      const show = button('Show all sources', null, showAll, 'text');
      show.append('Show all');
      count.append(show);
    }
    const rows = document.createDocumentFragment();
    resultsList.scrollTop = 0;
    for (const record of results) {
      const row = button(record.title,null, () => {
        select(record,true);
        if (!sidebar.offsetWidth) close.focus({preventScroll:true});
      },'row');
      const thumbnail = node('span','thumbnail');
      const fallback = icon(media[record.type] || Files,21);
      thumbnail.append(fallback);
      if (record.cover) {
        const img = node('img');
        img.alt = '';
        img.loading = 'lazy';
        img.decoding = 'async';
        img.onerror = () => img.remove();
        img.src = record.thumbnail || record.cover;
        thumbnail.append(img);
      }
      const words = node('span','words');
      words.append(node('span','name',record.title),node('span','publisher',record.publisher));
      row.append(thumbnail,words);
      rows.append(row);
    }
    resultsList.replaceChildren(rows);
    root.classList.toggle('lib-empty-results',!n);
    if (!n) {
      const missing = scoped && !all.length;
      const message = node('div','empty');
      message.append(icon(Search,24), node('strong','name', missing ? 'Citation unavailable' : 'No matches'),
        node('p','muted', missing ? 'Browse the full source index.' : 'Try a different search or remove a filter.'));
      resultsList.append(message.cloneNode(true));
      nav.replaceChildren();
      const restore = button('Show all sources', LibraryBig, showAll, 'link');
      restore.append('Show all sources');
      message.append(restore);
      body.replaceChildren(message);
      root.dataset.page = 'list';
      active = null;
      return;
    }
    select(results.includes(active) ? active : results[0], false);
  }
  function select(record, open) {
    body.querySelector('audio')?.pause();
    active = record;
    if (open) root.dataset.page = 'detail';
    const idx = results.indexOf(record);
    for (const [i,row] of Array.from(resultsList.children).entries()) {
      if (i === idx) row.setAttribute('aria-current','true');
      else row.removeAttribute('aria-current');
    }
    scrollToActive = () => resultsList.children[idx]?.scrollIntoView({block:'nearest'});
    scrollToActive();
    const back = button('Back to references', ArrowLeft, () => {
      root.dataset.page = 'list';
      scrollToActive();
      resultsList.children[idx]?.focus({preventScroll:true});
    },'back');
    const label = node('span','eyebrow');
    label.append(node('span','kind', titleCase(record.type || 'reference') + ' / '),
      node('span','id', record.id));
    previous = button('Previous reference', ChevronLeft,() => step(-1));
    next = button('Next reference', ChevronRight,() => step(1));
    previous.disabled = idx === 0;
    next.disabled = idx === results.length - 1;
    const position = node('span','position',(idx + 1) + ' / ' + results.length);
    nav.replaceChildren(back,label,previous,position,next);
    const metadata = node('div','metadata');
    const imprint = node('div','imprint');
    imprint.append(node('span','publisher',record.publisher));
    if (record.href) imprint.append(node('span','size',[record.ext, bytes(record.bytes)].filter(Boolean).join(' · ')));
    else imprint.append(node('span','size','Web source'));
    const title = node('h2','subtitle',record.title);
    title.setAttribute('aria-live','polite');
    const links = node('div','links');
    if (record.href) {
      const action = record.photo ? 'Open image' : ['PDF','JSON','CSV'].includes(record.ext)
        ? 'Open ' + record.ext : 'Open local file';
      links.append(link(action,record.href,FolderOpen,true));
    }
    if (record.url) links.append(link(record.href ? 'Original source' : 'View source',
      record.url,ArrowUpRight,!record.href));
    if (record.pageUrl && record.pageUrl !== record.url) {
      links.append(link('Publisher page',record.pageUrl,Link2,false));
    }
    metadata.append(imprint,title);
    if (record.note) metadata.append(node('p','note',record.note));
    if (record.type==='audio' && record.href && record.ext==='WAV') {
      const player = node('audio');
      player.controls=true;
      player.preload='none';
      player.style.maxWidth='100%';
      player.setAttribute('aria-label',record.title);
      player.src=record.href;
      metadata.append(player);
    }
    metadata.append(links);
    const fields = node('dl','fields');
    for (const [name,text] of [['Location',record.locator],['Usage',record.rights]]) {
      if (text) fields.append(node('dt','eyebrow',name),node('dd','field',text));
    }
    metadata.append(fields);
    body.replaceChildren();
    body.classList.toggle('lib-no-cover',!record.cover);
    if (record.cover) {
      const cover = button('Enlarge preview',null,() => enlarge(record, cover),'cover');
      const image = node('img');
      image.alt = record.title;
      image.onerror = () => { cover.remove(); metadata.parentElement?.classList.add('lib-no-cover'); };
      image.src = record.cover;
      const expand = node('span','expand');
      expand.append(icon(Expand,17));
      cover.append(image,expand);
      body.append(cover);
    }
    body.append(metadata);
    body.scrollTop = 0;
  }
  function step(by) {
    const target = results[results.indexOf(active) + by];
    if (!target) return;
    const focusRow = resultsList.contains(document.activeElement);
    const focusNav = nav.contains(document.activeElement);
    select(target,true);
    if (focusRow && sidebar.offsetWidth) resultsList.children[results.indexOf(target)].focus({preventScroll:true});
    if (focusNav) {
      const targetBtn = by < 0 ? previous : next;
      (targetBtn.disabled ? (by < 0 ? next : previous) : targetBtn).focus({preventScroll:true});
    }
  }
  function enlarge(record, trigger) {
    const panel = node('div','zoom');
    const picture = node('img');
    picture.src = record.cover;
    picture.alt = record.title;
    const collapse = button('Close preview',X,() => {
      panel.remove();
      zoom = null;
      trigger.focus({preventScroll:true});
    },'close');
    panel.append(picture,collapse);
    panel.onclick = e => { if (!collapse.contains(e.target)) collapse.click(); };
    root.append(panel);
    zoom = collapse;
    collapse.focus({preventScroll:true});
  }
  function onKey(e) {
    e.stopPropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      if (zoom) zoom.click(); else dismiss();
      return;
    }
    if (zoom) {
      if (e.key === 'Tab') e.preventDefault();
      return;
    }
    if (e.key === 'Tab') {
      const targets = [...root.querySelectorAll('input,button:not([disabled]),a,select')].filter(el => el.offsetWidth);
      if (e.shiftKey && e.target === targets[0]) { e.preventDefault(); targets.at(-1)?.focus(); }
      else if (!e.shiftKey && e.target === targets.at(-1)) { e.preventDefault(); targets[0]?.focus(); }
      return;
    }
    if (e.target === input && e.key === 'Enter' && results.length) {
      e.preventDefault();
      select(active,true);
      (sidebar.offsetWidth ? resultsList.children[results.indexOf(active)] : close)?.focus({preventScroll:true});
      return;
    }
    if (['INPUT','SELECT'].includes(e.target?.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
    const vertical = resultsList.contains(e.target);
    if (e.key === 'ArrowLeft' || (vertical && e.key === 'ArrowUp')) { e.preventDefault(); step(-1); }
    if (e.key === 'ArrowRight' || (vertical && e.key === 'ArrowDown')) { e.preventDefault(); step(1); }
    if (e.key === '/' && sidebar.offsetWidth) { e.preventDefault(); input.focus(); }
  }
}
