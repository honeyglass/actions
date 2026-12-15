# Claude/plugin-validate

Der Check führt in CI `claude plugin validate --strict` auf jedem deiner Claude-Code-Plugins aus und
schlägt bei jedem Fehler und jeder Warnung fehl. Ein Plugin kann Dateien aufführen, deren
Warnungen der Check übergeht, für eine Warnung in bekannter Form zu dieser Datei, etwa die, die Claude Code mit seiner eigenen
Typen-Datei verursacht.

## Voraussetzungen

- **Claude Code im Job**: Ein Schritt vor dem Check installiert Claude Code, sodass `claude` auf
  dem `PATH` liegt.
- **Ein Plugin-Wurzelordner**: Jeder Ordner, den du prüfst, hält `.claude-plugin/plugin.json`.

## Installation

Füge den Check nach dem Schritt ein, der Claude Code installiert. Pinne die Action auf einen vollen
Commit-SHA:

```yaml
- uses: honeyglass/actions/claude/plugin-validate@<40-character commit sha>
  with:
    targets: |
      plugins/compactor
      plugins/todo
```

| Eingabe   | Standard | Was sie ist                                                    |
| :-------- | :------- | :------------------------------------------------------------- |
| `targets` | `.`      | die Plugin-Wurzelordner, einer pro Zeile, relativ zum Checkout |

Um den Check außerhalb eines Workflows auszuführen, installiere ihn als Paket
([Als Paket](REFERENCE.de.md#als-paket)).

## Ein Beispiel

Dein Plugin hält `types/claude-code.d.ts`, die API-Typen, die Claude Code in ein Plugin schreibt.
In Claude Code 2.1.336 ist diese Datei größer, als validate liest, also warnt validate davor. Die Grenze ist
bei Claude Code als [anthropics/claude-code#114001](https://github.com/anthropics/claude-code/issues/114001) gemeldet; sobald sie behoben ist, kann
der Eintrag unten weg.

1. Ohne Ignore-Liste gibt der Check die Warnung aus und lässt den Schritt fehlschlagen.
2. Mit diesem Eintrag in der `package.json` des Plugins gibt der Check die Warnung als übergangen
   aus, nennt den Eintrag und besteht:

```json
{ "claude-plugin-validate": { "ignore": ["types/claude-code.d.ts"] } }
```

Jede andere Warnung schlägt weiter fehl ([Die Ignore-Liste](REFERENCE.de.md#die-ignore-liste)).

## Was der Check prüft

| Was                                                  | Schützt vor                                                                                                                | Geht nur durch, wenn                                                                                                                |
| :--------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------- |
| Fehler von validate                                  | einem kaputten Plugin-Manifest oder einer kaputten Plugin-Datei                                                            | nie: jeder Fehler schlägt fehl                                                                                                      |
| Warnungen von validate                               | einem Plugin, das mit einem Problem lädt, das niemand angesehen hat                                                        | die Warnung nennt eine Datei der Ignore-Liste, in einer [bekannten Form](REFERENCE.de.md#welche-warnungen-übergangen-werden-können) |
| die [Ignore-Liste](REFERENCE.de.md#die-ignore-liste) | einer Liste, die Warnungen zu Dateien außerhalb des Plugins verdeckt                                                       | jeder Eintrag ist ein einfacher relativer Pfad, der im Plugin existiert                                                             |
| validate selbst                                      | einem validate, das abstürzte, hing oder dessen Exit etwas anderes sagt als die Teile seines Berichts, die der Check liest | es endet rechtzeitig mit 0 oder 1, und die Teile Manifest und Dateien seines Berichts passen zu diesem Exit                         |
| `marketplace.json`                                   | einem kaputten Marketplace-Manifest, wo der Wurzelordner eines hält                                                        | es hat keinen Fehler und keine Warnung, die die Ignore-Liste nicht erlaubt                                                          |

## Wenn etwas fehlschlägt

Jeder Befund ist eine Zeile: die Datei, die validate prüfte, die Art, die Stelle und die Meldung.

| Du siehst                             | Tu das                                                                                                                                                                                        |
| :------------------------------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `error at …`                          | Repariere das Plugin, wie die Meldung sagt.                                                                                                                                                   |
| `warning at …`                        | Repariere das Plugin. Bei einer Warnung in bekannter Form, die du bewusst annimmst, etwa zur Typen-Datei von Claude Code, bitte die Person, die Datei in die Ignore-Liste aufzunehmen.        |
| `ignored warning at …`                | Nichts: Die Ignore-Liste erlaubt sie.                                                                                                                                                         |
| eine Zeile zur Ignore-Liste           | Korrigiere, was die Zeile nennt: Ein Eintrag ist ein einfacher relativer Pfad, der im Plugin existiert, der Schlüssel hat die Form `{ "ignore": [...] }`, und `package.json` liegt im Plugin. |
| eine Zeile, die mit `Refused` beginnt | Tu, was ihre Zeile `Next:` sagt.                                                                                                                                                              |

„The person“ ist, wer die Ignore-Listen pflegt: Nur diese Person nimmt einen Eintrag auf.
