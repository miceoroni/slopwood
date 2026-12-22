# Updating from the `app` folder

[Back to the README](../README.md)

The guide used to be in `app/`; it is now at the top of the repository. Stop the guide, update, then run
`npm install` and `npm start` here.
- `xmltv.xml` and an uploaded logo left in `app/` are moved over at the first start. So are `config.json` and
  `messages.json` if they are still there; the ones they replace are kept as `*.before-move`.
- If `git pull` refuses because you changed `config.json` or `messages.json`, run `git stash`, `git pull`,
  `git stash pop`. Git carries your changes to the new place.
- **Docker:** move your data folder yourself before starting: `mv app/guide-data guide-data`
  (PowerShell: `Move-Item app/guide-data guide-data`). The container can't see the old one.
