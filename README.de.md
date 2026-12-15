# @honeyglass/actions

Vier Werkzeuge, die ein Repository auf GitHub schützen und die jeder nutzen kann. Drei davon
schützen vor Supply-Chain-Angriffen, bei denen Code, von dem ein Repository abhängt, durch den
eines Angreifers ersetzt wird. Das vierte prüft ein Claude-Code-Plugin auf Fehler.

Diese Seite sagt, wofür jedes da ist; die Details stehen im eigenen README jedes Werkzeugs.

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
