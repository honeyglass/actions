# @honeyglass/actions

Sicherheit habe ich immer ernst genommen, aber die
[Shai-Hulud-Angriffe](https://blog.github.com/security/supply-chain-security/our-plan-for-a-more-secure-npm-supply-chain/)
vom September 2025 haben mich sie noch ernster nehmen lassen: Ein Wurm verbreitete sich über
gekaperte npm-Pakete, stahl die Tokens und Schlüssel der Entwickler, die sie installierten, und
veröffentlichte sich in deren weitere Pakete. Seitdem habe ich nach und nach die
Schutzmaßnahmen eingeführt, die dieses Repository enthält. Das Ziel ist, meine Organisation
honeyglass sicherer zu machen und anderen zu zeigen, wie sie ihre schützen.

Solche Angriffe treffen nicht nur npm, sondern jedes Paket-Ökosystem. Die Werkzeuge decken heute
npm und GitHub Actions ab; weitere ergänze ich nach und nach, und ein Issue oder ein Pull
Request, der dabei hilft, ist willkommen.

Vier Werkzeuge, die jeder nutzen kann: Drei schützen vor Supply-Chain-Angriffen, bei denen Code,
von dem ein Repository abhängt, durch den eines Angreifers ersetzt wird; das vierte prüft ein
Claude-Code-Plugin auf Fehler. Die Details stehen im eigenen README jedes Werkzeugs.

## Warum @honeyglass/actions?

- 🛡️ **[Stoppt ein gekapertes Paket, bevor es installiert wird](#stoppt-ein-gekapertes-paket-bevor-es-installiert-wird)**:
  supply-check läuft in CI vor und nach `pnpm install`.
- 🤖 **[Updates, die automatisch mergen, mit Bedacht](#updates-die-automatisch-mergen-mit-bedacht)**:
  Pull Requests von Dependabot mergen, sobald ihre Prüfung besteht.
- 🏛️ **[Ein Befehl für die ganze Organisation](#ein-befehl-für-die-ganze-organisation)**: `setup`
  schreibt die Sicherheitseinstellungen und setzt Änderungen von Hand zurück.
- 🔑 **[Secrets bleiben draußen](#secrets-bleiben-draußen)**: öffentliche Repositories blockieren
  einen Push, der eines bringt.
- 📌 **[Nichts verschiebt sich unter dir](#nichts-verschiebt-sich-unter-dir)**: GitHub führt nur
  Actions aus, die auf eine Commit-ID festgelegt sind.
- 🧩 **[Prüft auch Claude-Code-Plugins](#prüft-auch-claude-code-plugins)**: plugin-validate führt
  `claude plugin validate --strict` in CI aus.

## Funktionen

### Stoppt ein gekapertes Paket, bevor es installiert wird

[supply-check](supply-check/README.de.md) läuft vor `pnpm install` und danach mit `mode: links`.

- verweigert URLs, verschiebbare Git-Branches und Links außerhalb der versionierten Ordner
- lässt eine Git-Quelle nur von seiner Liste zu, festgelegt auf einen Commit ihres main-Branches
- verweigert eine Lockfile mit fremden Quellen, schwachen Hashes oder Pfaden außerhalb von
  `node_modules`
- verweigert pnpm-Einstellungen außerhalb der Vorlage und der genehmigten Ausnahmen
- verweigert jede pnpmfile und jede `.npmrc`, die einen Schlüssel setzt
- verweigert nach der Installation Symlinks, die ins Leere oder aus dem Checkout zeigen

### Updates, die automatisch mergen, mit Bedacht

[dependabot-auto-merge](dependabot-auto-merge/README.de.md) mergt, sobald die vorgeschriebenen
Checks bestehen und seine eigene Prüfung es zulässt.

- nur Patch und Minor mergen; 0.x-Minor, 0.0.x und Vorabversionen warten wie Major-Versionen
- prüft jede Version, die die Lockfile dazubekommt, auch Abhängigkeiten von Abhängigkeiten
- pnpm installiert keine Version, die jünger als 3 Tage ist; supply-check hält die Einstellung
- neuer Herausgeber, fehlende Provenance oder fremdes neues Paket: erst ab 14 Tagen, sonst wartet es
- ein Pull Request, der nicht von Dependabot stammt oder andere Dateien ändert, wartet auf dich
- npm-Sicherheits-Fixes kommen sofort, auch Major-Versionen, und mergen nach denselben Regeln
- fehlgeschlagene CI läuft nach 3 Tagen einmal neu; ein fehlgeschlagener Auto-Merge-Lauf wartet
  auf dich

### Ein Befehl für die ganze Organisation

Ein Organisations-Admin führt `setup` von [organization](organization/README.de.md) aus; jeder Lauf
schreibt diese Einstellungen und setzt Änderungen von Hand zurück.

- nur Admins ändern den Default-Branch oder Tags; die Merge-App nur über einen Pull Request
- nur Dependabot schreibt Branches unter `dependabot/`
- Workflow-Tokens schreiben nur, wo die Datei es verlangt, und öffnen oder genehmigen keinen Pull
  Request
- öffentliche Repositories bekommen Dependabot, Secret Scanning, Push Protection und private
  Meldungen von Schwachstellen
- neue private und interne Repositories bekommen Dependabot-Alerts und -Updates

### Secrets bleiben draußen

In jedem öffentlichen Repository, nach `setup`:

- Secret Scanning findet Tokens von Diensten, private Schlüssel und Verbindungs-Strings mit Passwort
- Push Protection blockiert einen solchen Push; wer Schreibrecht hat, kann sie mit einer Begründung
  umgehen, was einen Alert auslöst
- beim Einschalten wird die ganze Historie gescannt, und alte Secrets können gemeldet werden
- private Repositories werden nicht gescannt

### Nichts verschiebt sich unter dir

- nach `setup` verweigert GitHub Actions, die per Tag oder Branch festgelegt sind
- wiederverwendbare Workflows sind nicht abgedeckt; supply-check lässt jeden Job scheitern, der
  einen aufruft
- mit der `dependabot.yml` dieses Repositorys schlägt Dependabot neue Pins in derselben
  Major-Version vor
- supply-check lässt Vorlagen-Workflows nur als exakte Kopien zu

### Prüft auch Claude-Code-Plugins

[plugin-validate](claude/plugin-validate/README.de.md) führt `claude plugin validate --strict` für
jedes genannte Plugin aus, sobald Claude Code installiert ist.

- scheitert an jedem Fehler und an jeder Warnung außerhalb seiner Ignore-Liste

## Sicherheit

Die Regeln, denen jedes Repository von honeyglass gegen Supply-Chain-Angriffe folgt, und wie du
eine Schwachstelle meldest: [SECURITY.de.md](SECURITY.de.md). Die Details und Grenzen jeder Regel
stehen in [SECURITY-REFERENCE.de.md](SECURITY-REFERENCE.de.md).

## Die vier Werkzeuge

| Werkzeug                                                      | Wofür es da ist                                                                                                                                                               |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [supply-check](supply-check/README.de.md)                     | Prüft ein Repository in CI, bevor es seine Abhängigkeiten installiert, und hält lokale Links und unsichere pnpm-Einstellungen heraus.                                         |
| [dependabot-auto-merge](dependabot-auto-merge/README.de.md)   | Mergt die Pull Requests von Dependabot (GitHubs Bot, der Updates vorschlägt), wenn CI grün ist und die Pakete, die du nennst, nur eine Patch- oder Minor-Version weitergehen. |
| [organization](organization/README.de.md)                     | Schreibt die Einstellungen einer Organisation auf GitHub, etwa wer einen Default-Branch oder einen Tag ändern darf.                                                           |
| [claude/plugin-validate](claude/plugin-validate/README.de.md) | Führt in CI `claude plugin validate` auf einem Claude-Code-Plugin aus und schlägt bei dessen Fehlern fehl und bei den Warnungen, die das Plugin nicht als ignoriert listet.   |

Das README jedes Werkzeugs sagt, wie du es installierst und nutzt: als GitHub Action, also als
Step, den ein Workflow in CI ausführt, als Programm, das du selbst ausführst, oder als Paket.

## Entwicklung

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm run build       # schreibt dist/, das committet ist
pnpm run typecheck
pnpm test            # dist/ muss einem frischen Build gleichen, dann die API-Tests
pnpm run test:e2e    # das Programm in temporären Git-Repositorys
```

`dist/` ist committet, weil Node aus einer Datei in `node_modules` keine Typen entfernt.

## Lizenz

MIT, siehe [LICENSE](LICENSE).
