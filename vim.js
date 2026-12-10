(() => {
  const vim = document.querySelector('.vim');
  const lines = [...document.querySelectorAll('.line[data-line]')];
  const scratchIndex = lines.length - 1;
  const cursor = document.querySelector('.cursor');
  const scratch = document.querySelector('#scratch');
  const modeButton = document.querySelector('#mode-button');
  const position = document.querySelector('#position');
  const message = document.querySelector('#message');
  const commandForm = document.querySelector('#command-form');
  const commandPrefix = document.querySelector('#command-prefix');
  const commandInput = document.querySelector('#command-input');
  const commandActions = document.querySelector('#command-actions');
  const help = document.querySelector('#help');
  const profiles = {
    immunefi: 'https://immunefi.com/profile/v_c0d35/',
    github: 'https://github.com/vc0d35',
    x: 'https://x.com/v_c0d35',
  };

  let current = scratchIndex;
  let column = 0;
  let mode = 'normal';
  let pending = '';
  let operatorCount = 1;
  let countText = '';
  let numberMode = 'absolute';
  let visualAnchor = null;
  let register = '';
  let search = '';
  let matches = [];
  let insertStart = null;
  const undoStack = [];
  const redoStack = [];

  try { scratch.value = localStorage.getItem('vc0d35-scratch') || ''; } catch { /* Storage may be disabled. */ }
  cursor.textContent = '';

  const content = index => lines[index].querySelector('.line__text');
  const lineText = index => index === scratchIndex ? scratch.value : content(index).textContent.replaceAll('\u00a0', '');
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const say = text => { message.textContent = text; };
  const count = () => { const result = Math.min(Number(countText) || 1, 999); countText = ''; return result; };

  function setMode(next) {
    mode = next;
    vim.dataset.mode = next;
    modeButton.textContent = next === 'visual' ? 'VISUAL LINE' : next.toUpperCase();
  }

  function renderNumbers() {
    lines.forEach((line, index) => {
      const number = line.querySelector('.line__number');
      number.textContent = numberMode === 'none' ? '' :
        numberMode === 'relative' && index !== current ? Math.abs(index - current) : index + 1;
    });
  }

  function renderVisual() {
    lines.forEach((line, index) => {
      line.classList.toggle('line--visual', mode === 'visual' && index >= Math.min(visualAnchor, current) && index <= Math.max(visualAnchor, current));
    });
  }

  function renderCursor() {
    const area = content(current);
    area.append(cursor);
    if (mode === 'insert') return;
    if (current === scratchIndex) {
      cursor.style.left = `${column}ch`;
      cursor.style.top = '0.08em';
      return;
    }

    const walker = document.createTreeWalker(area, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) if (!cursor.contains(walker.currentNode)) nodes.push(walker.currentNode);
    if (!nodes.length) {
      cursor.style.left = '0';
      cursor.style.top = '0.08em';
      return;
    }
    let offset = column;
    let node = nodes.at(-1);
    let local = node.length;
    for (const candidate of nodes) {
      if (offset <= candidate.length) { node = candidate; local = offset; break; }
      offset -= candidate.length;
    }
    const range = document.createRange();
    range.setStart(node, local);
    range.collapse(true);
    const rect = range.getBoundingClientRect();
    const base = area.getBoundingClientRect();
    cursor.style.left = `${Math.max(0, rect.left - base.left)}px`;
    cursor.style.top = `${Math.max(0, rect.top - base.top)}px`;
  }

  function setPosition(index, col = column) {
    lines[current].classList.remove('line--current');
    current = clamp(index, 0, scratchIndex);
    column = clamp(col, 0, lineText(current).length);
    lines[current].classList.add('line--current');
    position.textContent = `${current + 1}:${column + 1}`;
    if (/^(?:\d+|g|d|y)$/.test(message.textContent)) say('');
    renderNumbers();
    renderVisual();
    renderCursor();
    lines[current].scrollIntoView({ block: 'nearest' });
  }

  function leaveVisual() {
    visualAnchor = null;
    setMode('normal');
    renderVisual();
  }

  function openHelp() {
    if (mode === 'insert') leaveInsert();
    if (mode === 'visual') leaveVisual();
    if (mode === 'command' || mode === 'search') closePrompt();
    help.showModal();
  }

  function startPrompt(kind) {
    if (mode === 'insert') leaveInsert();
    if (mode === 'visual') leaveVisual();
    pending = '';
    countText = '';
    setMode(kind);
    commandPrefix.textContent = kind === 'search' ? '/' : ':';
    commandInput.value = kind === 'search' ? search : '';
    commandInput.setAttribute('aria-label', kind === 'search' ? 'Search page' : 'Vim command');
    commandForm.hidden = false;
    message.hidden = true;
    commandActions.hidden = true;
    commandInput.focus();
    commandInput.select();
  }

  function closePrompt() {
    commandForm.hidden = true;
    message.hidden = false;
    commandActions.hidden = false;
    setMode('normal');
    commandInput.blur();
  }

  function runSearch(query) {
    search = query;
    matches = [];
    lines.forEach((line, index) => {
      const hit = query && lineText(index).toLowerCase().includes(query.toLowerCase());
      line.classList.toggle('line--match', Boolean(hit));
      if (hit) matches.push(index);
    });
    if (matches.length) {
      const index = matches[0];
      setPosition(index, lineText(index).toLowerCase().indexOf(query.toLowerCase()));
      say(`/${query} [1/${matches.length}]`);
    } else say(query ? `Pattern not found: ${query}` : 'Search cleared');
  }

  function nextMatch(direction) {
    if (!matches.length) { say('No search matches'); return; }
    let index = matches.indexOf(current);
    index = index < 0 ? (direction > 0 ? -1 : 0) : index;
    index = (index + direction + matches.length) % matches.length;
    const target = matches[index];
    setPosition(target, lineText(target).toLowerCase().indexOf(search.toLowerCase()));
    say(`/${search} [${index + 1}/${matches.length}]`);
  }

  function enterInsert(after = false, end = false) {
    if (mode === 'visual') leaveVisual();
    if (current !== scratchIndex) setPosition(scratchIndex, scratch.value.length);
    else if (end) setPosition(scratchIndex, scratch.value.length);
    else if (after) setPosition(scratchIndex, column + 1);
    insertStart = { value: scratch.value, column };
    setMode('insert');
    scratch.readOnly = false;
    scratch.tabIndex = 0;
    scratch.focus();
    scratch.setSelectionRange(column, column);
    say('Insert mode · local scratch line');
  }

  function leaveInsert() {
    const at = scratch.selectionStart ?? column;
    if (insertStart && scratch.value !== insertStart.value) {
      undoStack.push(insertStart);
      redoStack.length = 0;
    }
    insertStart = null;
    scratch.blur();
    scratch.readOnly = true;
    scratch.tabIndex = -1;
    setMode('normal');
    setPosition(scratchIndex, at);
    say('Normal mode · :w saves the scratch line');
  }

  function changeScratch(value, at, result) {
    if (current !== scratchIndex) { say('E21: Published profile is read-only'); return; }
    if (value === scratch.value) { say('Nothing to delete'); return; }
    undoStack.push({ value: scratch.value, column });
    if (undoStack.length > 100) undoStack.shift();
    redoStack.length = 0;
    scratch.value = value;
    setPosition(scratchIndex, at);
    say(result);
  }

  function undo() {
    if (current !== scratchIndex) { say('E21: Published profile is read-only'); return; }
    if (!undoStack.length) { say('Already at oldest change'); return; }
    redoStack.push({ value: scratch.value, column });
    const previous = undoStack.pop();
    scratch.value = previous.value;
    setPosition(scratchIndex, previous.column);
    say('Undo');
  }

  function redo() {
    if (current !== scratchIndex) { say('E21: Published profile is read-only'); return; }
    if (!redoStack.length) { say('Already at newest change'); return; }
    undoStack.push({ value: scratch.value, column });
    const next = redoStack.pop();
    scratch.value = next.value;
    setPosition(scratchIndex, next.column);
    say('Redo');
  }

  function wordStarts(text) { return [...text.matchAll(/\w+|[^\s\w]+/g)].map(match => match.index); }

  function moveWord(direction, steps) {
    let index = current;
    let col = column;
    for (let step = 0; step < steps; step++) {
      const starts = wordStarts(lineText(index));
      const next = direction > 0 ? starts.find(start => start > col) : starts.filter(start => start < col).at(-1);
      if (next !== undefined) { col = next; continue; }
      let found = false;
      for (let line = index + direction; line >= 0 && line <= scratchIndex; line += direction) {
        const other = wordStarts(lineText(line));
        if (other.length) {
          index = line;
          col = direction > 0 ? other[0] : other.at(-1);
          found = true;
          break;
        }
      }
      if (!found) { col = direction > 0 ? lineText(index).length : 0; break; }
    }
    setPosition(index, col);
  }

  function deleteWord(steps) {
    if (current !== scratchIndex) { say('E21: Published profile is read-only'); return; }
    const starts = wordStarts(scratch.value);
    let end = column;
    for (let step = 0; step < steps; step++) end = starts.find(start => start > end) ?? scratch.value.length;
    changeScratch(scratch.value.slice(0, column) + scratch.value.slice(end), column, `${steps} word${steps === 1 ? '' : 's'} deleted`);
  }

  function yank(start, end) {
    register = lines.slice(start, end + 1).map((_, offset) => lineText(start + offset)).join('\n');
    say(`${end - start + 1} line${end === start ? '' : 's'} yanked`);
  }

  function runCommand(raw) {
    const command = raw.trim().replace(/^:/, '');
    if (command === 'help' || command === 'h') { openHelp(); return; }
    if (command === 'undo') { undo(); return; }
    if (command === 'redo') { redo(); return; }
    if (command === 'noh' || command === 'nohlsearch') { runSearch(''); return; }
    if (command === 'w') {
      try { localStorage.setItem('vc0d35-scratch', scratch.value); say('Scratch line saved in this browser'); }
      catch { say('Browser storage is unavailable'); }
      return;
    }
    if (/^\d+$/.test(command)) { setPosition(Number(command) - 1, 0); return; }
    if (command.startsWith('open ')) {
      const name = command.slice(5).trim().toLowerCase();
      if (profiles[name]) { window.open(profiles[name], '_blank', 'noopener,noreferrer'); say(`Opened ${name}`); }
      else say(`Unknown profile: ${name}`);
      return;
    }
    if (command.startsWith('set ')) {
      const option = command.slice(4).trim();
      const modes = { number: 'absolute', nu: 'absolute', nonumber: 'none', nonu: 'none', relativenumber: 'relative', rnu: 'relative', norelativenumber: 'absolute', nornu: 'absolute' };
      if (modes[option]) { numberMode = modes[option]; renderNumbers(); say(`set ${option}`); return; }
    }
    say(command ? `E492: Not an editor command: ${command}` : '');
  }

  function handlePending(key) {
    const operator = pending;
    pending = '';
    const amount = operatorCount * count();
    if (operator === 'g' && key === 'g') { setPosition(amount - 1, 0); return true; }
    if (operator === 'd') {
      if (key === 'd') { changeScratch('', 0, 'Scratch line deleted'); return true; }
      if (key === 'w') { deleteWord(amount); return true; }
      if (key === '$') { changeScratch(scratch.value.slice(0, column), column, 'Deleted to end of line'); return true; }
    }
    if (operator === 'y' && key === 'y') { yank(current, clamp(current + amount - 1, 0, scratchIndex)); return true; }
    say(`Unknown command: ${operator}${key}`);
    return true;
  }

  lines.forEach((line, index) => line.addEventListener('click', event => {
    if (mode === 'insert' && event.target === scratch) return;
    if (mode === 'insert') leaveInsert();
    if (mode === 'visual') leaveVisual();
    if (mode === 'normal') {
      if (index === scratchIndex) enterInsert();
      else setPosition(index, 0);
    }
  }));
  modeButton.addEventListener('click', openHelp);
  document.querySelector('#command-button').addEventListener('click', () => startPrompt('command'));
  document.querySelector('#search-button').addEventListener('click', () => startPrompt('search'));
  document.querySelector('#help-button').addEventListener('click', openHelp);
  document.querySelector('#close-help').addEventListener('click', () => help.close());
  commandForm.addEventListener('submit', event => {
    event.preventDefault();
    const kind = mode;
    const value = commandInput.value.trim();
    closePrompt();
    if (kind === 'search') runSearch(value);
    else runCommand(value);
  });
  const updateInsertPosition = () => {
    if (mode === 'insert') {
      column = scratch.selectionStart ?? scratch.value.length;
      position.textContent = `${scratchIndex + 1}:${column + 1}`;
    }
  };
  scratch.addEventListener('input', updateInsertPosition);
  scratch.addEventListener('keyup', updateInsertPosition);
  scratch.addEventListener('click', updateInsertPosition);
  scratch.addEventListener('keydown', event => {
    if (event.key === 'Enter') { event.preventDefault(); leaveInsert(); }
  });
  window.addEventListener('resize', renderCursor);

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      if (help.open) help.close();
      else if (mode === 'insert') leaveInsert();
      else if (mode === 'visual') leaveVisual();
      else if (mode !== 'normal') closePrompt();
      pending = '';
      countText = '';
      event.preventDefault();
      return;
    }
    if (help.open || mode === 'insert' || mode === 'command' || mode === 'search') return;
    if (event.ctrlKey && event.key.toLowerCase() === 'r') { redo(); event.preventDefault(); return; }
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === 'Enter' && document.activeElement?.matches('a, button')) return;

    const key = event.key;
    if (/^[1-9]$/.test(key) || (key === '0' && countText)) {
      countText += key;
      say(countText);
      event.preventDefault();
      return;
    }
    if (pending) { handlePending(key); event.preventDefault(); return; }
    if (mode === 'visual' && (key === 'y' || key === 'd' || key === 'x')) {
      const start = Math.min(visualAnchor, current);
      const end = Math.max(visualAnchor, current);
      leaveVisual();
      if (key === 'y') yank(start, end);
      else if (start === scratchIndex) changeScratch('', 0, 'Scratch line deleted');
      else say('E21: Published profile is read-only');
      event.preventDefault();
      return;
    }

    switch (key) {
      case 'h': case 'ArrowLeft': setPosition(current, column - count()); break;
      case 'l': case 'ArrowRight': setPosition(current, column + count()); break;
      case 'j': case 'ArrowDown': setPosition(current + count(), column); break;
      case 'k': case 'ArrowUp': setPosition(current - count(), column); break;
      case 'w': moveWord(1, count()); break;
      case 'b': moveWord(-1, count()); break;
      case '0': case 'Home': setPosition(current, 0); break;
      case '^': setPosition(current, Math.max(0, lineText(current).search(/\S/))); break;
      case '$': case 'End': setPosition(current, lineText(current).length); break;
      case 'G': setPosition(countText ? Number(countText) - 1 : scratchIndex, 0); countText = ''; break;
      case 'g': pending = 'g'; operatorCount = count(); say('g'); break;
      case 'd': pending = 'd'; operatorCount = count(); say('d'); break;
      case 'y': pending = 'y'; operatorCount = count(); say('y'); break;
      case 'x': case 'Delete': {
        const amount = count();
        changeScratch(scratch.value.slice(0, column) + scratch.value.slice(column + amount), column, `${amount} character${amount === 1 ? '' : 's'} deleted`);
        break;
      }
      case 'D': changeScratch(scratch.value.slice(0, column), column, 'Deleted to end of line'); break;
      case 'u': if (mode === 'visual') leaveVisual(); undo(); break;
      case 'p': {
        if (mode === 'visual') leaveVisual();
        const amount = count();
        if (!register) say('Nothing yanked');
        else {
          const text = register.split('\n').filter(Boolean).join(' ').repeat(amount);
          changeScratch(scratch.value.slice(0, column) + text + scratch.value.slice(column), column + text.length, 'Pasted from register');
        }
        break;
      }
      case 'V':
        if (mode === 'visual') leaveVisual();
        else { visualAnchor = current; setMode('visual'); renderVisual(); say('Visual Line mode'); }
        break;
      case 'i': enterInsert(); break;
      case 'a': enterInsert(true); break;
      case 'A': enterInsert(false, true); break;
      case ':': startPrompt('command'); break;
      case '/': startPrompt('search'); break;
      case '?': openHelp(); break;
      case 'n': nextMatch(1); break;
      case 'N': nextMatch(-1); break;
      case 'Enter': {
        const link = lines[current].querySelector('a');
        if (link) { window.open(link.href, '_blank', 'noopener,noreferrer'); say(`Opened ${link.textContent}`); }
        break;
      }
      default: return;
    }
    event.preventDefault();
  });

  setPosition(scratchIndex, 0);
})();
