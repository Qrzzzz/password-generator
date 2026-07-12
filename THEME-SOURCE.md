# Design token provenance

The application owns its CSS and does not load styles or scripts from the main Qrzzzz site. The
small, stable brand token set is copied deliberately so changes remain reviewable.

- Source repository: `Qrzzzz/Qrzzzz.github.io`
- Source file: `docs/.vitepress/theme/styles/tokens.css`
- Synchronized from commit: `307f5b4a867664782b4e26a2ca3738110454e2eb`
- Last synchronized: `2026-07-12`

Run `npm run check:theme-source` after editing `src/styles/tokens.css`. Before changing the source
commit recorded above, compare the main-site token file manually and review the visual result in
both themes. This repository intentionally does not use a submodule, a remote stylesheet, or an
online build-time dependency for design tokens.
