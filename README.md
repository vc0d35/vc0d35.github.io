# vc0d35.github.io

A small security research site styled as a Vim buffer with the [Tokyo Night night palette](https://github.com/folke/tokyonight.nvim). GitHub Pages serves the checked-in files from `main` at [vicnicius.com](https://vicnicius.com).

The page uses [CodeMirror 6](https://codemirror.net/) and [@replit/codemirror-vim](https://github.com/replit/codemirror-vim) for multiline Vim editing. Edits are local to the visitor's browser; `:w` saves them in local storage and `:reset` restores the published text. A saved scratch line from the older site is imported when no newer local buffer exists.

Edit the source profile text in `index.html` and the Tokyo Night styling in `style.css`. To change editor behavior, edit `src/editor.js`, run `npm ci && npm run build`, and commit the generated `editor.js`. GitHub Pages needs no build step. Update the Immunefi figures when the profile changes.
