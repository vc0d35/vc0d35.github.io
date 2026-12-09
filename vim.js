(() => {
  const vim = document.querySelector('.vim');
  const lines = [...document.querySelectorAll('.line[data-line]')];
  const cursor = document.querySelector('.cursor');
  const scratch = document.querySelector('#scratch');
  const modeButton = document.querySelector('#mode-button');
  const position = document.querySelector('#position');
  const message = document.querySelector('#message');
  const commandForm = document.querySelector('#command-form');
  const commandPrefix = document.querySelector('#command-prefix');
  const commandInput = document.querySelector('#command-input');
  const commandActions = document.querySelector('#command-actions');
  const commandButton = document.querySelector('#command-button');
  const searchButton = document.querySelector('#search-button');
  const helpButton = document.querySelector('#help-button');
  const help = document.querySelector('#help');
  const closeHelp = document.querySelector('#close-help');
  const profiles = {
    immunefi: 'https://immunefi.com/profile/v_c0d35/',
    github: 'https://github.com/vc0d35',
    x: 'https://x.com/v_c0d35',
  };

  let current = lines.length - 1;
  let mode = 'normal';
  let pendingG = false;
  let search = '';
  let matches = [];

  try { scratch.value = localStorage.getItem('vc0d35-scratch') || ''; } catch { /* Storage can be disabled. */ }

  function setMode(next) {
    mode = next;
    vim.dataset.mode = next;
    modeButton.textContent = next.toUpperCase();
  }

  function say(text) { message.textContent = text; }

  function select(index) {
    const next = Math.max(0, Math.min(lines.length - 1, index));
    lines[current].classList.remove('line--current');
    current = next;
    const line = lines[current];
    line.classList.add('line--current');
    line.querySelector('.line__text').prepend(cursor);
    position.textContent = `${current + 1}:1`;
    line.scrollIntoView({ block: 'nearest' });
  }

  function openHelp() {
    if (mode === 'insert') leaveInsert();
    if (mode === 'command' || mode === 'search') closePrompt();
    help.showModal();
  }

  function startPrompt(kind) {
    if (mode === 'insert') leaveInsert();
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
    lines.forEach(line => line.classList.remove('line--match'));
    matches = query ? lines.flatMap((line, index) => {
      const content = line.querySelector('.line__text').textContent + (index === lines.length - 1 ? scratch.value : '');
      return content.toLowerCase().includes(query.toLowerCase()) ? [index] : [];
    }) : [];
    matches.forEach(index => lines[index].classList.add('line--match'));
    if (matches.length) {
      select(matches[0]);
      say(`/${query} [1/${matches.length}]`);
    } else {
      say(query ? `Pattern not found: ${query}` : 'Search cleared');
    }
  }

  function nextMatch(direction) {
    if (!matches.length) { say('No search matches'); return; }
    let index = matches.indexOf(current);
    index = index < 0 ? (direction > 0 ? -1 : 0) : index;
    index = (index + direction + matches.length) % matches.length;
    select(matches[index]);
    say(`/${search} [${index + 1}/${matches.length}]`);
  }

  function enterInsert() {
    select(lines.length - 1);
    setMode('insert');
    scratch.readOnly = false;
    scratch.tabIndex = 0;
    scratch.focus();
    scratch.setSelectionRange(scratch.value.length, scratch.value.length);
    say('Insert mode · local scratch line');
  }

  function leaveInsert() {
    scratch.blur();
    scratch.readOnly = true;
    scratch.tabIndex = -1;
    setMode('normal');
    say('Normal mode · :w saves the scratch line');
  }

  function openProfile(name) {
    const url = profiles[name];
    if (!url) { say(`Unknown profile: ${name}`); return; }
    window.open(url, '_blank', 'noopener,noreferrer');
    say(`Opened ${name}`);
  }

  function runCommand(raw) {
    const command = raw.trim().replace(/^:/, '');
    if (command === 'help' || command === 'h') { openHelp(); return; }
    if (command === 'noh' || command === 'nohlsearch') { runSearch(''); return; }
    if (command === 'w') {
      try {
        localStorage.setItem('vc0d35-scratch', scratch.value);
        say('Scratch line saved in this browser');
      } catch { say('Browser storage is unavailable'); }
      return;
    }
    if (command.startsWith('open ')) { openProfile(command.slice(5).trim().toLowerCase()); return; }
    say(command ? `E492: Not an editor command: ${command}` : '');
  }

  lines.forEach((line, index) => line.addEventListener('click', () => {
    if (mode === 'insert') leaveInsert();
    if (mode === 'normal') {
      if (index === lines.length - 1) enterInsert();
      else select(index);
    }
  }));
  modeButton.addEventListener('click', openHelp);
  commandButton.addEventListener('click', () => startPrompt('command'));
  searchButton.addEventListener('click', () => startPrompt('search'));
  helpButton.addEventListener('click', openHelp);
  closeHelp.addEventListener('click', () => help.close());
  commandForm.addEventListener('submit', event => {
    event.preventDefault();
    const kind = mode;
    const value = commandInput.value.trim();
    closePrompt();
    if (kind === 'search') runSearch(value);
    else runCommand(value);
  });
  scratch.addEventListener('keydown', event => {
    if (event.key === 'Enter') { event.preventDefault(); leaveInsert(); }
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      if (help.open) { help.close(); event.preventDefault(); }
      else if (mode === 'insert') { leaveInsert(); event.preventDefault(); }
      else if (mode !== 'normal') { closePrompt(); event.preventDefault(); }
      return;
    }
    if (help.open || mode !== 'normal' || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === 'Enter' && document.activeElement?.matches('a, button')) return;
    if (event.key !== 'g') pendingG = false;

    switch (event.key) {
      case 'j': case 'ArrowDown': select(current + 1); event.preventDefault(); break;
      case 'k': case 'ArrowUp': select(current - 1); event.preventDefault(); break;
      case 'G': select(lines.length - 1); event.preventDefault(); break;
      case 'g':
        if (pendingG) { select(0); pendingG = false; }
        else pendingG = true;
        event.preventDefault();
        break;
      case ':': startPrompt('command'); event.preventDefault(); break;
      case '/': startPrompt('search'); event.preventDefault(); break;
      case '?': openHelp(); event.preventDefault(); break;
      case 'n': nextMatch(1); event.preventDefault(); break;
      case 'N': nextMatch(-1); event.preventDefault(); break;
      case 'i': enterInsert(); event.preventDefault(); break;
      case 'Enter': {
        const link = lines[current].querySelector('a');
        if (link) { window.open(link.href, '_blank', 'noopener,noreferrer'); say(`Opened ${link.textContent}`); }
        event.preventDefault();
        break;
      }
    }
  });
})();
