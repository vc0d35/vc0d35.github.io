import { EditorView, minimalSetup } from 'codemirror';
import { EditorState } from '@codemirror/state';
import { lineNumbers, highlightActiveLine, highlightActiveLineGutter } from '@codemirror/view';
import { syntaxHighlighting, HighlightStyle } from '@codemirror/language';
import { tags } from '@lezer/highlight';
import { markdown } from '@codemirror/lang-markdown';
import { vim, Vim, getCM } from '@replit/codemirror-vim';

const shell = document.querySelector('.vim');
const host = document.querySelector('#editor');
const source = document.querySelector('#source');
const canonical = source.value;
const modeButton = document.querySelector('#mode-button');
const position = document.querySelector('#position');
const modified = document.querySelector('#modified');
const message = document.querySelector('#message');
const help = document.querySelector('#help');
const storageKey = 'vc0d35-buffer-v2';
const legacyKey = 'vc0d35-scratch';
const profiles = {
  immunefi: 'https://immunefi.com/profile/v_c0d35/',
  github: 'https://github.com/vc0d35',
  x: 'https://x.com/v_c0d35',
};

let initial = canonical;
try {
  const saved = localStorage.getItem(storageKey);
  const legacy = localStorage.getItem(legacyKey);
  if (saved !== null) initial = saved;
  else if (legacy) initial += `\n\n## Scratch\n${legacy}`;
} catch { /* The editor still works without browser storage. */ }
let savedText = initial;
let view;

const colors = syntaxHighlighting(HighlightStyle.define([
  { tag: tags.heading, color: '#7aa2f7', fontWeight: '700' },
  { tag: tags.link, color: '#7dcfff', textDecoration: 'underline' },
  { tag: tags.url, color: '#7dcfff' },
  { tag: tags.strong, color: '#9ece6a' },
  { tag: tags.processingInstruction, color: '#737aa2' },
]));

function say(text) { message.textContent = text; }
function updateStatus() {
  const head = view.state.selection.main.head;
  const line = view.state.doc.lineAt(head);
  position.textContent = `${line.number}:${head - line.from + 1}`;
  modified.textContent = view.state.doc.toString() === savedText ? '' : '[+]';
}
function save() {
  try {
    savedText = view.state.doc.toString();
    localStorage.setItem(storageKey, savedText);
    localStorage.removeItem(legacyKey);
    updateStatus();
    say('Written to this browser');
  } catch { say('Browser storage is unavailable'); }
}
function reset() {
  try {
    localStorage.removeItem(storageKey);
    localStorage.removeItem(legacyKey);
  } catch { /* Reset the current buffer even if storage is disabled. */ }
  savedText = canonical;
  view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: canonical }, selection: { anchor: 0 } });
  updateStatus();
  say('Published text restored locally');
}
function openHelp() { if (!help.open) help.showModal(); }

Vim.defineEx('write', 'w', save);
Vim.defineEx('reset', 'reset', reset);
Vim.defineEx('help', 'help', openHelp);
Vim.defineEx('open', 'open', (_cm, params) => {
  const name = params.argString.trim().toLowerCase();
  if (!profiles[name]) { say(`Unknown profile: ${name}`); return; }
  window.open(profiles[name], '_blank', 'noopener,noreferrer');
  say(`Opened ${name}`);
});

view = new EditorView({
  state: EditorState.create({
    doc: initial,
    extensions: [
      vim(),
      minimalSetup,
      lineNumbers(),
      highlightActiveLineGutter(),
      highlightActiveLine(),
      EditorView.lineWrapping,
      markdown(),
      colors,
      EditorView.updateListener.of(update => {
        if (update.docChanged || update.selectionSet) updateStatus();
      }),
    ],
  }),
  parent: host,
});
source.remove();
const cm = getCM(view);
cm.on('vim-mode-change', ({ mode, subMode }) => {
  const current = mode === 'visual' && subMode === 'linewise' ? 'visual line' : mode;
  shell.dataset.mode = current;
  modeButton.textContent = current.toUpperCase();
});
modeButton.addEventListener('click', openHelp);
document.querySelector('#help-button').addEventListener('click', openHelp);
document.querySelector('#close-help').addEventListener('click', () => help.close());
help.addEventListener('close', () => view.focus());
updateStatus();
if (!matchMedia('(pointer: coarse)').matches) view.focus();
