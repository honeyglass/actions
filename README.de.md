# @honeyglass/actions

Vier Werkzeuge, die ein Repository auf GitHub schützen und die jeder nutzen kann. Drei davon
schützen vor Supply-Chain-Angriffen, bei denen Code, von dem ein Repository abhängt, durch den
eines Angreifers ersetzt wird. Das vierte prüft ein Claude-Code-Plugin auf Fehler.

Diese Seite sagt, wofür jedes da ist; die Details stehen im eigenen README jedes Werkzeugs.

## Warum @honeyglass/actions?

- 🛡️ **Stoppt ein gekapertes Paket, bevor es installiert wird**: supply-check läuft in CI vor
  `pnpm install`.
  - verweigert einen lokalen Link, eine URL oder einen Git-Branch, den jemand verschieben kann
  - verweigert eine Lockfile, die von woanders lädt oder einen Hash weglässt
  - verweigert pnpm-Einstellungen, die brandneue Versionen oder Build-Skripte hereinlassen
- 🤖 **Updates, die automatisch mergen, mit Bedacht**: dependabot-auto-merge mergt die Pull
  Requests von Dependabot.
  - nur wenn CI grün ist und es eine Patch- oder Minor-Version ist
  - keine Version, die jünger als 3 Tage ist, wird installiert
  - ein neuer Herausgeber, ein neuer Maintainer oder ein neues Release einer Action wartet 14 Tage
- 🏛️ **Ein Befehl für die ganze Organisation**: `setup` schreibt die Einstellungen, und jeder Lauf
  stellt wieder her, was jemand von Hand geändert hat.
  - nur ein Organisations-Admin ändert `main` oder einen Tag
  - Workflow-Tokens dürfen lesen, nicht schreiben
  - private Meldungen von Schwachstellen in jedem öffentlichen Repository
- 🔑 **Secrets bleiben draußen**: öffentliche Repositories verweigern einen Push, der eines bringt.
  - Tokens bekannter Dienste
  - private Schlüssel und Verbindungs-URLs mit Passwort
- 📌 **Nichts verschiebt sich unter dir**: jede Action ist auf eine volle Commit-ID festgelegt.
  - GitHub verweigert eine Action, die per Tag oder Branch festgelegt ist
  - Dependabot schlägt neue Pins vor, innerhalb derselben Major-Version
- 🧩 **Prüft auch Claude-Code-Plugins**: plugin-validate lässt CI an den Fehlern eines Plugins
  scheitern und an Warnungen, die es nicht als ignoriert listet.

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
