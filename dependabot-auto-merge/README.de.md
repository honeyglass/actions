# Dependabot-auto-merge

Mergt Dependabots Pull Requests für dich, wenn CI grün ist und jedes Paket, das du in
`package.json` nennst, nur eine Patch- oder Minor-Version weitergeht. Ein größerer Schritt eines
solchen Pakets, etwa eine Major-Version, bleibt offen, bis du ihn selbst mergst.

Eine Patch- oder Minor-Version verspricht, nichts zu brechen, was du nutzt. Eine Major-Version
darf das, deshalb liest du, was sie ändert, bevor du sie mergst.

## Voraussetzungen

- ein Repository, das mit pnpm installiert, also eine `package.json` und eine `pnpm-lock.yaml`
  hat
- ein CI-Job, der den [Supply-Check](../supply-check/README.de.md) ausführt
- die Einstellungen der Organisation und ihre Merge-App, wie es das
  [README von organization](../organization/README.de.md) sagt
- das Token eines Organisations-Admins, für Schritt 2 unten

## Installation

Du richtest ein Repository einmal ein, in vier Schritten:

1. **Merge-App**: Installiere die Merge-App auf dem Repository und füge das Repository ihren zwei
   Secrets hinzu
   ([Von dir im Browser erledigt](../organization/REFERENCE.de.md#von-dir-im-browser-erledigt)).
2. **Pflicht-Checks**: Führe `setup` einmal aus und nenne die CI-Jobs, die grün sein müssen,
   darunter den Job, der den Supply-Check ausführt
   ([Die Einstellungen des Repositorys](REFERENCE.de.md#die-einstellungen-des-repositorys)).
3. **Workflow-Dateien**: Kopiere die Vorlagen für die Sichtbarkeit deines Repositorys, öffentlich
   oder privat, nach `.github/workflows/` und ersetze jedes `<commit>` durch einen Commit von
   honeyglass/actions, dessen CI grün war
   ([Die Workflow-Dateien](REFERENCE.de.md#die-workflow-dateien)).
4. **Dependabot**: Kopiere die [`.github/dependabot.yml`](../.github/dependabot.yml) dieses
   Repositorys und nenne darin deine eigenen Ordner. Sie schlägt npm-Updates wöchentlich nach
   3 Tagen vor, Updates von Actions monatlich nach 14 Tagen, und keine Major-Version.

Um den Code stattdessen aus einem Werkzeug aufzurufen, installiere `@honeyglass/actions` so, wie
es das [README von supply-check](../supply-check/REFERENCE.de.md#als-paket) sagt:

```ts
import { verdictOf, rulesetsOf, rerunsOf } from '@honeyglass/actions/dependabot-auto-merge';
```

## Ein Beispiel

Dependabot öffnet einen Pull Request, der `zod` von 4.6.4 auf 4.6.5 hebt.

1. Der Check liest die Änderung: eine Patch-Version. Das ist erlaubt.
2. CI läuft und ist grün.
3. Der Pull Request wird gemergt. Niemand hat etwas geklickt.

Ein Pull Request, der `zod` von 4.6.5 auf 5.0.0 hebt, ist eine Major-Version. Der Check sagt das,
und der Pull Request wartet auf dich.

## Wann Dependabot einen Pull Request öffnet

Dependabot schlägt Updates nach Plan vor, und für npm-Pakete auch sofort, wenn eine Schwachstelle
bekannt ist. Alle werden nach denselben Regeln beurteilt.

| Update             | npm, nach Plan      | Actions, nach Plan  | npm, Sicherheitsupdate                                 |
| ------------------ | ------------------- | ------------------- | ------------------------------------------------------ |
| Wann               | einmal pro Woche    | einmal im Monat     | sofort, wenn GitHub eine Schwachstelle meldet          |
| Welche Versionen   | nur Patch und Minor | nur Patch und Minor | die erste, die sie behebt, auch eine Major             |
| Alter der Version  | mindestens 3 Tage   | mindestens 14 Tage  | beliebig, auch eine Stunde                             |
| Typisches Ergebnis | wird gemergt        | siehe Tabelle unten | wird gemergt, oder wartet 3 Tage, oder wartet auf dich |

Der Plan steht in `.github/dependabot.yml` des Repositorys; die Tabelle zeigt den dieses
Repositorys. Sicherheitsupdates sind eine Einstellung der Organisation und kommen nur für
npm-Pakete.

## Die zwei Wartezeiten

| Zeit    | Gilt für                                                                                                                                                     |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 3 Tage  | jede Version, bevor pnpm sie installiert (`minimumReleaseAge`)                                                                                               |
| 14 Tage | Neues, das der Check nicht einordnen kann: ein neues Paket anderer Maintainer, eine Version von einem neuen Publisher, ein neues Release einer GitHub Action |

Der Grund für beide: Ein kompromittiertes Release wird meist innerhalb von Stunden gefunden und
zurückgezogen. Deshalb schlägt ein Sicherheitsupdate, das jünger als 3 Tage ist, zuerst in CI
fehl. Ein täglicher Workflow startet CI nach 3 Tagen noch einmal, ein einziges Mal
([Der tägliche Re-Run](REFERENCE.de.md#der-tägliche-re-run)). Nichts beurteilt eine Version neu,
wenn sie 14 Tage alt wird: Sie wartet auf dich oder auf Dependabots nächsten Pull Request.

## Was von selbst gemergt wird

| Dependabots Pull Request …                                                                                                 | Ergebnis        |
| -------------------------------------------------------------------------------------------------------------------------- | --------------- |
| hebt ein Paket, das du in `package.json` nennst, um Patch oder Minor (1.2.3 auf 1.2.4 oder 1.3.0)                          | wird gemergt    |
| hebt die Version einer erlaubten Action in einer `action.yml` um Patch oder Minor                                          | wird gemergt    |
| hebt ein Paket, das du in `package.json` nennst, um eine Major, eine 0.x-Minor (0.3.1 auf 0.4.0) oder auf einen Prerelease | wartet auf dich |
| hebt die Version einer Action in einer Workflow-Datei in `.github/workflows/`                                              | wartet auf dich |

Zu den zwei Zeilen über Actions: Dependabot aktualisiert auch GitHub Actions wie
`actions/checkout`. Nur ein Repository, das selbst Actions anbietet, wie dieses, hat eine
`action.yml`. Jedes Repository hat Workflow-Dateien, und deren Updates mergst du selbst.

Die Zahl der Pakete, die ein Pull Request ändert, entscheidet nicht. Ein wöchentlicher Pull
Request kann zwanzig Pakete auf einmal heben. Es zählt der Schritt jedes einzelnen Pakets: Ist
jeder Schritt erlaubt, wird gemergt. Ist ein einziger es nicht, wartet der ganze Pull Request,
und die Ausgabe des Checks nennt ihn.

Der Check beurteilt jede Version, die neu ins Lockfile kommt, auch die der Pakete, von denen
deine Pakete abhängen. Ein Paket, das nur mit einem anderen mitkommt, darf einen größeren Schritt
machen oder neu sein, nach den sechs Fällen in der Referenz. Ein Pull Request, den nicht
Dependabot geöffnet hat oder der andere Dateien ändert, wartet immer auf dich. Alle Regeln stehen
in der [Referenz](REFERENCE.de.md), die Grenzen dessen, was der Check liest, in
[SECURITY.md](../SECURITY.md).

## Der Ablauf

```text
 1 öffnen           2 entscheiden       3 warten            4 mergen

 Dependabot   ──▶   Check-Job     ──▶   Check-Job     ──▶   Merge-Job
 öffnet einen       „darf das           wartet, bis         mergt und
 Pull Request       gemergt werden?"    CI grün ist         löscht den Branch
```

1. **Öffnen**: Dependabot öffnet einen Pull Request.
2. **Entscheiden**: Der Check-Job liest, was der Pull Request ändert, und gibt eine Zeile aus.
   Entweder `merge once the required checks pass: …` oder `no merge, left to the person: …` mit
   dem Grund. „The person" bist du.
3. **Warten**: Der Check-Job wartet, bis CI grün ist, höchstens 30 Minuten.
4. **Mergen**: Ein zweiter Job mergt den Pull Request und löscht seinen Branch. Er mergt genau
   den Commit, den der Check beurteilt hat.

## Wenn etwas fehlschlägt

Ein Run ist eine Ausführung eines Workflows auf GitHub. Du siehst ihn im Tab „Actions" des
Repositorys und am Pull Request.

| Du siehst …                                          | Tu das                                                                                                                             |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `no merge, left to the person` und einen Grund       | Der Grund sagt, warum. Merge oder schließe selbst. Nach einem fehlgeschlagenen Pflicht-Check kann der tägliche Re-Run noch mergen. |
| der Check schlug beim Lesen von npm oder GitHub fehl | Starte den Job neu. Kein Workflow tut das für dich.                                                                                |
| das Warten auf CI lief ab                            | Starte den Job neu, sobald CI fertig ist.                                                                                          |
| „no ruleset requires a check"                        | Führe `setup` aus.                                                                                                                 |
| `rerun-active` oder das tägliche `find` schlug fehl  | Tu, was die Meldung nennt: ein `gh workflow enable`, oder Workflow-Dateien kopieren oder löschen.                                  |

Weitere Fälle: [Wenn ein Run fehlschlägt](REFERENCE.de.md#wenn-ein-run-fehlschlägt).
