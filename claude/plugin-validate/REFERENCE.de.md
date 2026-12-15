# Claude/plugin-validate: Referenz

Die Details hinter dem [README](README.de.md). Lies zuerst das README. Jeder Abschnitt hier
beantwortet eine Frage und lässt sich allein lesen.

- [Was validate prüft](#was-validate-prüft)
- [Warum es die Ignore-Liste gibt](#warum-es-die-ignore-liste-gibt)
- [Die Ignore-Liste](#die-ignore-liste)
- [Welche Warnungen übergangen werden können](#welche-warnungen-übergangen-werden-können)
- [Die Action](#die-action)
- [Als Paket](#als-paket)

„The person“ steht für die Person, die die Ignore-Listen pflegt. Nur diese Person nimmt einen
Eintrag auf.

## Was validate prüft

Auf jedem Plugin-Wurzelordner führt der Check `claude plugin validate <target> --strict --json`
höchstens zweimal aus:

| Ziel                                                              | Deckt ab                                       |
| :---------------------------------------------------------------- | :--------------------------------------------- |
| `.claude-plugin/plugin.json`                                      | das Plugin-Manifest und jede Datei des Plugins |
| `.claude-plugin/marketplace.json`, wo der Wurzelordner eines hält | nur das Marketplace-Manifest                   |

Jeder Fehler schlägt fehl, und jede Warnung, die die Ignore-Liste nicht erlaubt. Das ist
`--strict` von validate, abzüglich der aufgeführten Dateien.

Der Exit von validate muss zu den Teilen seines Berichts passen, die der Check liest: dem Manifest
und jeder Datei. Ein Exit 1, dessen Teile weder einen Fehler noch eine Warnung halten, oder ein
Exit 0, dessen Teile eines davon halten, wird abgelehnt, da validate und der Check dann
Verschiedenes beurteilt haben. Andere Teile des Berichts, etwa die Befunde zum Ordner, entscheiden
nichts.

Der Check steht in [`ci/index.ts`](ci/index.ts) und [`core/verdict.ts`](core/verdict.ts).

## Warum es die Ignore-Liste gibt

`claude plugin validate` prüft die Typen des TypeScript eines Plugins, liest aber keine Datei über
1048576 Bytes (1 MiB). Claude Code schreibt seine eigenen API-Typen als `types/claude-code.d.ts`
in ein Plugin, und in 2.1.336 hat diese Datei 1.050.109 Bytes. validate überspringt sie dann und
warnt `not type-checked: … is over 1048576 bytes and was not read`, also schlägt `--strict` an der
eigenen Datei von Claude Code fehl. Der `code` der Warnung ist null, also bietet der Bericht keinen
stabilen Weg, genau diese eine Warnung anzunehmen.

Die Ignore-Liste lässt ein Plugin sie für die Datei annehmen, die sie nennt, und jede andere
Warnung schlägt weiter fehl. Sobald Claude Code die Grenze behebt, kann der Eintrag
`types/claude-code.d.ts` weg:
[anthropics/claude-code#114001](https://github.com/anthropics/claude-code/issues/114001).

## Die Ignore-Liste

Ein Plugin führt die Dateien, deren Warnungen der Check übergeht, in seiner `package.json` auf,
relativ zum Plugin-Wurzelordner:

```json
{
  "claude-plugin-validate": { "ignore": ["types/claude-code.d.ts"] }
}
```

Die Liste ist eine Allow-List und standardmäßig leer: Ohne den Schlüssel wird nichts übergangen.
Nur die Person nimmt einen Eintrag auf. Ein Eintrag geht nur durch, wenn:

- er ein einfacher relativer Pfad ist: kein führendes `/`, kein Segment `.` oder `..`, kein leeres
  Segment
- der Pfad, den er nennt, existiert und im Plugin-Wurzelordner liegt, auch nach jedem Symlink auf
  dem Weg
- `package.json` selbst ebenso im Plugin-Wurzelordner liegt

Eine Liste, die eine dieser Regeln bricht, lässt den Check fehlschlagen und übergeht nichts.

Die Liste steht in [`core/ignore.ts`](core/ignore.ts).

## Welche Warnungen übergangen werden können

Eine Warnung wird nur übergangen, wenn all das gilt:

- ihr `code` ist null
- ihr Text hat eine der genauen Formen unten, die eine Datei nennt
- diese Datei ist der Plugin-Wurzelordner, verbunden mit einem Eintrag der Liste

| Pfad der Warnung | Meldung                                                                 | Die Datei, die sie nennt                                           |
| :--------------- | :---------------------------------------------------------------------- | :----------------------------------------------------------------- |
| `modules.…`      | `not type-checked: <folder>: <file> is over <N> bytes and was not read` | `<file>`, absolut                                                  |
| `root`           | `<name> at the plugin root is not loaded as project context. <advice>`  | `<name>` im Wurzelordner, wenn validate sie als diese Datei meldet |

Beide Formen stammen aus Claude Code 2.1.336. Eine Warnung, die validate gekürzt hat
(`… [+N chars]`), oder eine in jeder anderen Form schlägt immer fehl. Die Formen stehen in
[`core/shapes.ts`](core/shapes.ts).

## Die Action

[`action.yml`](action.yml) führt den Check in deinem Job aus:

- **`targets`**: die Plugin-Wurzelordner, einer pro Zeile, relativ zum Checkout; leere Zeilen
  fallen weg.
- **Node**: Die Action richtet Node 24 ein und installiert ihre eigenen Abhängigkeiten, eingefroren,
  in ihrem eigenen Ordner, nie in deinem Checkout.
- **Kein Token**: Der Schritt, der den Check ausführt, bekommt kein Token. `actions/setup-node`
  behält seinen Standard und bekommt das Token des Jobs, um Node herunterzuladen.

Wie die Action installiert und läuft, steht in
[SECURITY-REFERENCE.de.md](../../SECURITY-REFERENCE.de.md#die-actions-supply-check-und-plugin-validate), wie
bei supply-check.

## Als Paket

Installiere `@honeyglass/actions`, wie es die
[Referenz von supply-check](../../supply-check/REFERENCE.de.md#als-paket) sagt.
`@honeyglass/actions/claude/plugin-validate` exportiert die Funktionen des Checks, aufgeführt in
[`index.ts`](index.ts). Das Programm `claude-plugin-validate` führt den Check als Prozess aus:

```sh
node_modules/.bin/claude-plugin-validate -- <plugin root>...
node_modules/.bin/claude-plugin-validate --claude <claude binary> --timeout-ms <ms> -- <plugin root>...
```

| Option         | Standard | Was sie ist                                 |
| :------------- | :------- | :------------------------------------------ |
| `--claude`     | `claude` | das Programm von Claude Code, das läuft     |
| `--timeout-ms` | `60000`  | wie lange ein Lauf von validate dauern darf |

Es gibt eine Zeile pro Befund auf stdout aus: jeden Fehler, jede fehlschlagende Warnung, jede
übergangene Warnung mit dem Eintrag, der sie erlaubte, und jedes Problem einer Ignore-Liste.

| Exit | Was er heißt                                                                                                                                                                                                             |
| :--- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0    | kein Fehler, und jede Warnung wurde übergangen                                                                                                                                                                           |
| 1    | ein Fehler, eine Warnung, die kein Eintrag erlaubt, oder eine Ignore-Liste, die der Check ablehnt                                                                                                                        |
| 2    | eine Ablehnung auf stderr: andere Argumente, ein validate, das nicht lief, über seine Grenze lief oder anders als mit 0 oder 1 endete, oder ein Bericht, den der Check nicht lesen kann oder dessen Exit er widerspricht |

> [!WARNING]
> Exit 1 ohne Zeile ist keine Antwort: Node ist gescheitert, bevor das Programm lief, etwa an einem
> fehlenden Modul. Behandle es als Ablehnung, nie als Bestehen.
