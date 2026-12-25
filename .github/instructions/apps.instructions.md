---
applyTo: "apps/**"
---
# Rules for files in apps/

- Follow the app contract in `.github/copilot-instructions.md`.
- Use plain HTML, CSS and classic JavaScript. Do not use a framework or `type="module"`.
- Do not load any external resource. Do not call other servers.
- Do not edit `sw.js` except when the request needs a new cached file.
- Do not add icons. The build generates them.
