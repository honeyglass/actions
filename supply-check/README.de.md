# Supply-check

Der Supply-Check stoppt einen CI-Job vor `pnpm install`, wenn eine Abhängigkeitsdatei deines
Repositorys eine Form enthält, die Code hereinbringen könnte, den niemand freigegeben hat: einen
lokalen Link, eine Git-Quelle, die nicht auf der Liste steht, oder eine pnpm-Einstellung außerhalb
des Templates, also der pnpm-Einstellungen, die jedes Repository hält. Nach der Installation stoppt
er den Job, wenn ein Symlink ins Leere oder aus dem Checkout hinaus zeigt.

Er lässt nur durch, was die Listen erlauben, und lehnt alles andere ab.

## Voraussetzungen

- **pnpm**: Das Repository installiert mit pnpm und verfolgt eine `pnpm-workspace.yaml` in seinem
  Wurzelordner.
- **Die pnpm-Einstellungen des Templates**: Diese `pnpm-workspace.yaml` hält jede Einstellung des
  Templates ([Die pnpm-Einstellungen](REFERENCE.de.md#die-pnpm-einstellungen)).
- **Linux-Runner**: Jeder Job jedes Workflows läuft auf `ubuntu-latest`
  ([Die Runner](REFERENCE.de.md#die-runner)).
- **Ein Token zum Lesen**: das Token des Jobs mit `contents: read`, damit der Check GitHubs API
  fragen kann.

## Installation

Füge den Check zweimal in deinen CI-Job ein: vor der Installation und mit `mode: links` danach.
Pinne die Action auf einen vollen Commit-SHA:

```yaml
- uses: honeyglass/actions/supply-check@<40-character commit sha>
- run: pnpm install --frozen-lockfile
- uses: honeyglass/actions/supply-check@<40-character commit sha>
  with:
    mode: links
```

| Eingabe        | Standard                   | Was sie ist                                                                                                                                                    |
| :------------- | :------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mode`         | `check`                    | `check` vor der Installation, `links` danach; jeder andere Wert lässt den Schritt fehlschlagen                                                                 |
| `repository`   | `${{ github.repository }}` | das Repository, dessen freigegebene Ausnahmen und Git-Quellen gelten                                                                                           |
| `node-version` | `24`                       | die Node-Version für die Schritte nach der Action, `24` oder `26`; jeder andere Wert lässt den Schritt fehlschlagen ([Die Action](REFERENCE.de.md#die-action)) |

Um den Check außerhalb eines Workflows auszuführen, etwa in einem Commit-Werkzeug, installiere ihn
als Paket ([Als Paket](REFERENCE.de.md#als-paket)).

## Ein Beispiel

Deine `package.json` nennt eine lokale Kopie eines Pakets:

```json
{ "dependencies": { "left-pad": "file:../left-pad" } }
```

1. Der Check liest `package.json` vor der Installation.
2. `file:` ist keine Form, die die Liste erlaubt, also gibt er eine Zeile aus und lässt den Schritt
   fehlschlagen:

```text
package.json dependencies.left-pad "file:../left-pad" (neither a registry version or range, an npm: alias, workspace:, catalog:, a link: inside the repository nor a full commit of a git source)
```

3. Die Installation läuft nicht.

Mit `"left-pad": "^1.3.0"` gibt der Check nichts aus, und die Installation läuft.

## Was der Check prüft

Jede Zeile nennt einen Angriff auf deine Installation und was der Check stattdessen durchlässt.

| Wann                  | Was                                                                                        | Schützt vor                                                                                                                                                                               | Geht nur durch, wenn                                                                                                                                                 |
| :-------------------- | :----------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| vor der Installation  | [Werte der Abhängigkeiten](REFERENCE.de.md#die-werte-der-abhängigkeiten) in `package.json` | Code von außerhalb der Registry und des Repositorys: ein Ordner, den das Repository nicht verfolgt, eine URL oder ein Git-Branch, den jemand verschieben kann                             | eine Version oder ein Bereich aus der Registry, ein npm:-Alias, `workspace:`, `catalog:`, ein `link:` auf einen verfolgten Ordner oder eine Git-Quelle auf der Liste |
| vor der Installation  | [Git-Quellen](REFERENCE.de.md#die-werte-der-abhängigkeiten)                                | dem Commit eines Forks, den GitHub auch unter der URL des Original-Repositorys ausliefert                                                                                                 | die Liste nennt das Paket für dein Repository, und der gepinnte Commit liegt auf main                                                                                |
| vor der Installation  | [`pnpm-lock.yaml`](REFERENCE.de.md#das-lockfile)                                           | einem Lockfile, das so geändert ist, dass es von außerhalb der Registry und der gelisteten Git-Quellen lädt, einen Hash weglässt oder schwächt oder außerhalb von `node_modules` schreibt | jede Version, jeder Name und jeder Peer-Bereich hat eine erlaubte Form, und jeder Hash ist ein sha512                                                                |
| vor der Installation  | [`pnpm-workspace.yaml`](REFERENCE.de.md#die-pnpm-einstellungen)                            | Einstellungen, die die Installation schwächen: brandneue Versionen, laufende Build-Skripte, Git-Quellen tief im Baum                                                                      | sie hält jede Einstellung des Templates mit ihrem Wert                                                                                                               |
| vor der Installation  | [`packageManager`](REFERENCE.de.md#die-pnpm-einstellungen) in `package.json`               | einer `package.json`, die ein anderes pnpm als das Template nennt                                                                                                                         | es nennt das pnpm des Templates oder nichts                                                                                                                          |
| vor der Installation  | [andere Abhängigkeitsdateien](REFERENCE.de.md#was-nie-durchgeht)                           | Code bei jeder Installation (pnpmfile), einer anderen Registry (`.npmrc`), Dateien, die pnpm liest, der Check aber nicht                                                                  | nie: eine `.npmrc` mit Schlüssel, eine pnpmfile, ein Branch-Lockfile, `package.yaml`, eine Abhängigkeitsdatei als Symlink, eine Datei in `node_modules`              |
| vor der Installation  | [Dependabot-Workflows](REFERENCE.de.md#die-workflow-dateien)                               | einer geänderten Kopie, die das Auto-Merge mit anderen Schritten ausführt, oder den Actions bei einem Commit, der nicht auf main von honeyglass/actions liegt                             | sie sind genau die Workflow-Vorlagen von dependabot-auto-merge                                                                                                       |
| vor der Installation  | [die Form eines Workflows](REFERENCE.de.md#die-workflow-dateien)                           | einem Workflow, den GitHub anders liest als der Check                                                                                                                                     | er hat keine YAML-Anker, Aliase, Merge-Keys oder expliziten Tags                                                                                                     |
| vor der Installation  | [Runner der Workflows](REFERENCE.de.md#die-runner)                                         | keinem Angriff: hält CI auf Linux, da macOS-Minuten etwa zehnmal mehr kosten                                                                                                              | jeder Job läuft auf `ubuntu-latest`                                                                                                                                  |
| nach der Installation | [Symlinks](REFERENCE.de.md#nach-der-installation) im Checkout                              | einem Paket, das auf Dateien außerhalb des Checkouts verlinkt, etwa auf deinen Home-Ordner                                                                                                | jeder zeigt auf einen Pfad im Checkout                                                                                                                               |

## Der Ablauf

```text
 1 read             2 compare           3 ask               4 install           5 links

 the check    ──▶   the check     ──▶   the check     ──▶   your job      ──▶   the check
 reads the          compares each       asks GitHub         runs pnpm           follows every
 tracked files      value with          about pinned        install             symlink
                    the lists           commits
```

1. **Read** (lesen): Der Check liest jede verfolgte Abhängigkeitsdatei und jede Workflow-Datei.
2. **Compare** (vergleichen): Er vergleicht jeden Wert mit seinen Listen und mit dem Template.
3. **Ask** (fragen): Er fragt GitHub, ob jeder gepinnte Commit auf main liegt. Er liest außerdem
   die Workflow-Vorlagen von dependabot-auto-merge, wenn dein Repository es nutzt
   ([Die Workflow-Dateien](REFERENCE.de.md#die-workflow-dateien)).
4. **Install** (installieren): Dein Job führt `pnpm install` aus, nur wenn die Schritte 1 bis 3
   nichts gefunden haben.
5. **Links**: Mit `mode: links` lässt der Check den Job fehlschlagen, wenn ein Symlink ins Leere
   oder aus dem Checkout hinaus zeigt.

## Wenn etwas fehlschlägt

Ein Treffer ist eine Zeile: die Datei, das Feld, der Wert und in Klammern, warum er fehlschlägt.

| Du siehst                                                                                  | Tu das                                                                                                                           |
| :----------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------- |
| `(neither a registry version or range, …)`                                                 | Schreib den Wert in einer erlaubten Form ([Die Werte der Abhängigkeiten](REFERENCE.de.md#die-werte-der-abhängigkeiten)).         |
| `(a git source …)`                                                                         | Nimm eine Version aus der Registry, oder bitte die Person, die die Liste pflegt, die Quelle aufzunehmen.                         |
| `(a commit GitHub's API does not place on the main branch …)`                              | Pinne einen Commit des main-Branches der Quelle.                                                                                 |
| `(a pnpm setting the template does not hold)` oder `(a value the template does not allow)` | Setze den Wert wie das Template, oder bitte um eine Ausnahme ([Die pnpm-Einstellungen](REFERENCE.de.md#die-pnpm-einstellungen)). |
| `(a .npmrc key …)`                                                                         | Verschiebe die Einstellung in `pnpm-workspace.yaml` und lösche die `.npmrc`.                                                     |
| `(a runner not on …)`                                                                      | Lass den Job auf `ubuntu-latest` laufen ([Die Runner](REFERENCE.de.md#die-runner)).                                              |
| eine Zeile, die mit `Refused` beginnt                                                      | Tu, was ihre Zeile `Next:` sagt.                                                                                                 |

„The person“ in den Listen ist, wer sie in honeyglass/actions ändern darf: Nur diese Person nimmt
eine Git-Quelle, eine Ausnahme, einen Runner oder eine Node-Version auf.
