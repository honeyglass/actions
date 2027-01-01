# Supply-check: Referenz

Die Details hinter dem [README](README.de.md). Lies zuerst das README. Jeder Abschnitt hier
beantwortet eine Frage und lässt sich allein lesen.

- [Die Werte der Abhängigkeiten](#die-werte-der-abhängigkeiten)
- [Das Lockfile](#das-lockfile)
- [Die pnpm-Einstellungen](#die-pnpm-einstellungen)
- [Was nie durchgeht](#was-nie-durchgeht)
- [Die Workflow-Dateien](#die-workflow-dateien)
- [Die Runner](#die-runner)
- [Nach der Installation](#nach-der-installation)
- [Die Action](#die-action)
- [Als Paket](#als-paket)

„The person“ steht für die Person, die die Listen in honeyglass/actions pflegt. Nur diese Person
nimmt etwas in eine Liste auf: eine Git-Quelle, eine Ausnahme, einen Runner oder eine Node-Version.

## Die Werte der Abhängigkeiten

Der Wert einer Abhängigkeit ist, was `package.json` neben einem Paket nennt, etwa `^1.3.0`. Der
Check liest jede verfolgte `package.json` und lässt einen Wert nur in diesen Formen durch:

| Form                                                  | Beispiel                                     |
| :---------------------------------------------------- | :------------------------------------------- |
| eine Version oder ein Bereich aus der Registry        | `1.3.0`, `^1.3.0`, `>=1 <2`                  |
| ein npm:-Alias mit Bereich                            | `npm:string-width@^4`                        |
| `workspace:` mit `^`, `~` oder einem Bereich          | `workspace:^`                                |
| `catalog:` mit einem Namen                            | `catalog:`, `catalog:react`                  |
| `link:` auf einen Ordner, den das Repository verfolgt | `link:../shared`                             |
| ein voller Commit einer Git-Quelle auf der Liste      | `github:honeyglass/utils#<40-character sha>` |

Jeder andere Wert schlägt fehl, etwa `latest`, `file:../x`, `github:a/b`, `git+https://…`, eine
Tarball-URL, `jsr:`, ein absolutes `link:` oder ein `link:` auf eine Datei.

**Git-Quellen**: `GIT_SOURCES` in [`core/grammar.ts`](core/grammar.ts) nennt pro Repository jeden
Paketnamen und das eine Repository, das es unter diesem Namen pinnen darf. In honeyglass, als
Beispiel:

| Repository          | Paketname                              | Darf pinnen                      |
| :------------------ | :------------------------------------- | :------------------------------- |
| honeyglass/oriko    | `@honeyglass/utils`, `@honeyglass/adx` | honeyglass/utils, honeyglass/adx |
| honeyglass/adx      | `@honeyglass/utils`                    | honeyglass/utils                 |
| honeyglass/actions  | `@honeyglass/utils`                    | honeyglass/utils                 |
| honeyglass/speclint | `@honeyglass/utils`                    | honeyglass/utils                 |

Ein Repository, das die Liste nicht nennt, darf keine Git-Quelle nutzen. Ein gepinnter Commit geht
nur durch, wenn GitHubs API ihn auf den main-Branch des Repositorys legt, das er pinnt; der Commit
eines Forks schlägt also fehl. Ein Check lässt pro gepinntem Repository einen Commit durch.

## Das Lockfile

`pnpm-lock.yaml` hält die genaue Version jedes Pakets fest, das pnpm installiert. Der Check liest
jedes verfolgte und lässt durch:

- jede Version als Version aus der Registry, als `link:` auf einen Ordner, den das Repository verfolgt, oder als Git-Quelle auf der Liste bei dem Commit, den
  ihr Schlüssel nennt
- jeden Paketnamen als npm-Paketnamen, von dem kein Teil mit einem Punkt beginnt
- jeden Peer-Bereich als Bereiche und Dist-Tags der Registry, einen npm:-Alias oder eine
  Git-Quelle auf der Liste
- jede Integrity als `sha512`-Hash, mit dem pnpm die heruntergeladenen Bytes prüft

Ein Lockfile mit anderem Namen, etwa `pnpm-lock.<branch>.yaml`, schlägt fehl
([Was nie durchgeht](#was-nie-durchgeht)).

## Die pnpm-Einstellungen

Das Template ist der Satz von pnpm-Einstellungen, den jedes Repository hält. Jede verfolgte
`pnpm-workspace.yaml` hält jede Einstellung des Templates, mit dem Wert des Templates:

| Einstellung          | Wert           | Was sie tut                                                                               |
| :------------------- | :------------- | :---------------------------------------------------------------------------------------- |
| `minimumReleaseAge`  | `4320`         | pnpm installiert keine Version, die jünger als 3 Tage ist                                 |
| `allowBuilds`        | `{}`           | pnpm führt kein Build-Skript eines Pakets aus                                             |
| `strictDepBuilds`    | `true`         | ein Paket mit Build-Skript, das nicht aufgeführt ist, lässt die Installation fehlschlagen |
| `blockExoticSubdeps` | `true`         | keine Git-Quelle tief im Baum                                                             |
| `trustPolicy`        | `no-downgrade` | pnpm lehnt eine Version mit schwächeren Prüfungen beim Veröffentlichen ab als die vorige  |
| `ignorePnpmfile`     | `true`         | pnpm lädt keine pnpmfile, deren Code bei jeder Installation liefe                         |

`package.json` nennt das `packageManager` des Templates, `pnpm@12.31.0` mit seinem sha512, oder
keines; eine in einem Ordner `templates/repo` nennt es. Jeder Schlüssel eines Felds `pnpm` in `package.json` schlägt fehl: pnpm-Einstellungen
gehören in `pnpm-workspace.yaml`.

**Ausnahmen**: `EXCEPTIONS` in [`core/template.ts`](core/template.ts) erweitert eine Einstellung
für ein Repository. In honeyglass darf honeyglass/blog die Build-Skripte von `esbuild`, `sharp` und
`workerd` ausführen und hebt `cookie` an. Nur die Person nimmt eine Ausnahme auf.

Ein Eintrag `false` in `allowBuilds`, der pnpm sagt, das Build-Skript dieses Pakets nie
auszuführen, geht in jedem Repository durch. Nur eine Datei in einem Ordner `templates/repo` hält
das Template genau, ohne Ausnahmen und ohne solche Einträge.

Das Template steht in [`core/template.ts`](core/template.ts).

## Was nie durchgeht

| Datei                                                  | Warum                                                                                                                                 |
| :----------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------ |
| eine pnpmfile, etwa `.pnpmfile.cjs`                    | ihr Code läuft bei jeder Installation                                                                                                 |
| eine `.npmrc` mit einem Schlüssel                      | sie kann die Installation an eine andere Registry schicken; ein Treffer zeigt den Schlüssel, nie seinen Wert, der ein Token sein kann |
| `pnpm-lock.<branch>.yaml`                              | nur die abgelehnte Einstellung `gitBranchLockfile` schreibt sie                                                                       |
| `package.yaml` oder `package.json5`                    | pnpm liest sie anstelle von `package.json`, der Check nicht                                                                           |
| eine Abhängigkeitsdatei, die als Symlink verfolgt wird | der Check liest ihr Ziel nicht                                                                                                        |
| jede verfolgte Datei in einem Ordner `node_modules`    | sie schlägt über ihren Pfad fehl, ungelesen                                                                                           |

Eine `.npmrc` nur aus Kommentaren und Leerzeilen geht durch. Verschiebe eine Einstellung aus der
`.npmrc` in `pnpm-workspace.yaml`.

## Die Workflow-Dateien

Der Check liest jede Workflow-Datei direkt in `.github/workflows/`, die auf `.yml` oder `.yaml`
endet. Ein Dependabot-Workflow ist einer, der eine Action unter
`honeyglass/actions/dependabot-auto-merge/` nennt, oder einer unter dem Namen einer
Workflow-Vorlage.

Hat dein Repository einen Dependabot-Workflow, müssen seine Dependabot-Workflows genau die
Workflow-Vorlagen von [dependabot-auto-merge](../dependabot-auto-merge/README.de.md) sein, Byte für
Byte:

| Dein Repository | Workflow-Vorlagen                                                                  |
| :-------------- | :--------------------------------------------------------------------------------- |
| öffentlich      | `dependabot-auto-merge.yml`, `dependabot-rerun-active.yml`, `dependabot-rerun.yml` |
| privat          | `dependabot-auto-merge.yml`, `dependabot-rerun.yml`                                |

Jedes `<commit>` darin ist derselbe volle Commit von honeyglass/actions, auf dessen main-Branch.
Eine fehlende Vorlage, eine geänderte oder ein Dependabot-Workflow unter einem anderen Namen
schlägt fehl, ebenso eine Workflow-Datei, die als Symlink verfolgt wird, in jedem Repository.

> [!WARNING]
> Schreib jeden Workflow ohne YAML-Anker, Aliase, Merge-Keys und explizite Tags. Der Check kann sie
> nicht lesen, also schlägt eine solche Datei in jedem Repository fehl.

Was der Check nicht sieht: einen Workflow, der die Actions ausführt, ohne sie zu nennen, über eine
Action deines Repositorys oder einen wiederverwendbaren Workflow. Die Actions selbst laufen in
keinem Workflow außer ihrer Vorlage
([Referenz von dependabot-auto-merge](../dependabot-auto-merge/REFERENCE.de.md#die-workflow-dateien)).

## Die Runner

Jeder Job jeder Workflow-Datei läuft auf einem Runner aus `ALLOWED_RUNNERS` in
[`core/runners.ts`](core/runners.ts), das nur `ubuntu-latest` hält. CI läuft nur auf Linux;
macOS-Läufe bleiben auf deinem Rechner. Ein Job geht in zwei Formen durch:

```yaml
runs-on: ubuntu-latest
```

```yaml
runs-on: ${{ matrix.os }}
strategy:
  matrix:
    os: [ubuntu-latest]
```

Jede andere Form schlägt fehl, in jedem Repository: ein anderes Label wie `macos-latest`, eine
Liste, ein Objekt `group` oder `labels`, ein anderer Ausdruck, ein fehlendes `runs-on`, ein
`include`, das `os` setzt, und ein Job, der einen wiederverwendbaren Workflow aufruft, dessen Runner
der Check nicht sieht. Eine Workflow-Datei, die nicht ein YAML-Dokument mit einer Map `jobs` ist, schlägt
ebenfalls fehl. Nur die Person nimmt einen Runner auf.

## Nach der Installation

Mit `mode: links` folgt der Check jedem Symlink im Checkout außerhalb von `.git`, auch denen in `node_modules`. Ein
Symlink schlägt fehl, wenn er ins Leere oder auf einen Pfad außerhalb des Checkouts zeigt.

## Die Action

[`action.yml`](action.yml) führt den Check in deinem Job aus:

- **`mode`**: `check` oder `links`; jeder andere Wert lässt den Schritt fehlschlagen, bevor der
  Check läuft.
- **`repository`**: wählt die Ausnahmen und Git-Quellen; `check` läuft nicht ohne es.
- **Node und pnpm**: Die Action richtet Node 24 ein und schaltet Corepack an, und der Check selbst
  läuft immer auf Node 24. Danach richtet die Action die Version der Eingabe `node-version` ein,
  standardmäßig 24. Diese Version und pnpm bleiben für die Schritte danach an, also führt dein
  `pnpm install` das pnpm aus, das `package.json` nennt. Gib beiden Aufrufen der Action dieselbe
  `node-version`, denn jeder Aufruf richtet Node neu ein. Die Eingabe nimmt `24` oder
  `26`. Jeder andere Wert lässt den Schritt fehlschlagen, bevor der Check läuft, auch ein leerer aus
  einem Matrix-Schlüssel, den es nicht gibt. Nur die Person nimmt eine Version auf.
- **Das Token**: `check` bekommt das Token des Jobs. Gib dem Job `contents: read`. Ohne Token
  erlaubt GitHub 60 Anfragen pro Stunde.

Wie die Action den Check installiert und ausführt, steht in
[SECURITY-REFERENCE.de.md](../SECURITY-REFERENCE.de.md#die-actions-supply-check-und-plugin-validate).

## Als Paket

Das Paket `@honeyglass/actions` enthält den Check als Programm, für ein Commit-Werkzeug oder dein
eigenes Skript:

```json
{
  "dependencies": {
    "@honeyglass/actions": "github:honeyglass/actions#<40-character commit sha>",
    "@honeyglass/utils": "github:honeyglass/utils#<the commit its peerDependency names>"
  }
}
```

Mit `blockExoticSubdeps: true`, wie das Template es setzt, nenne `@honeyglass/utils` selbst, bei
dem Commit, den `peerDependencies` dieses Pakets nennt. Ohne das bricht pnpm mit
`ERR_PNPM_EXOTIC_SUBDEP` ab, da eine Git-Quelle tief im Baum nicht erlaubt ist.

Der Supply-Check deines eigenen Repositorys lehnt beide Werte ab, bis die Person sie für dein
Repository in `GIT_SOURCES` aufnimmt.

Führe das Programm im Checkout aus, den es prüfen soll:

```sh
node_modules/.bin/supply-check check <owner/name>
node_modules/.bin/supply-check links
node_modules/.bin/supply-check staged <owner/name> -- <path>...
node_modules/.bin/supply-check staged --no-repository --tree <tree> -- <path>...
```

| Befehl   | Liest                                                                                                                                                                 | Exit                                                 |
| :------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------- |
| `check`  | jede verfolgte Abhängigkeitsdatei, jeden Symlink und jede Workflow-Datei; fragt GitHubs API mit `GITHUB_TOKEN` und liest `GITHUB_REPOSITORY` für die Workflow-Dateien | 0 nichts gefunden, 1 ein Treffer oder eine Ablehnung |
| `links`  | jeden Symlink im Checkout außerhalb von `.git`                                                                                                                        | 0 nichts gefunden, 1 ein Treffer oder eine Ablehnung |
| `staged` | die Pfade, die ein Commit vormerkt, aus dem Index oder `--tree`, ohne Netzwerk                                                                                        | 0 nichts gefunden, 1 Treffer, 2 eine Ablehnung       |

`staged` gibt eine JSON-Zeile pro Treffer aus, mit `file`, `field`, `value` und `reason`, oder eine
Zeile für eine Ablehnung. Pfade werden ab dem Wurzelordner des Repositorys genannt, und ein Ordner steht für jede Datei darunter. Ein Pfad, den weder der Index noch der Tree führt, zählt als gelöscht, also geht ein falsch geschriebener Pfad durch. `staged` prüft bei einem gepinnten Commit nur die Form, fragt GitHub nichts und liest keine Workflow-Datei: Das entscheidet `check` in CI. `--no-repository` wendet keine
Ausnahmen an und erlaubt keine Git-Quelle. Der Check folgt keiner Weiterleitung von GitHubs API:
Ein umbenanntes oder übertragenes Repository wird abgelehnt, damit du es dir ansiehst.

> [!WARNING]
> Exit 1 ohne Zeile ist keine Antwort: Node ist gescheitert, bevor das Programm lief, etwa an einem
> fehlenden Modul. Behandle es als Ablehnung, nie als Bestehen.

> [!WARNING]
> Als Paket gibt es den Check erst nach deiner Installation, also ist er keine Sperre davor: Was die
> Installation ausgeführt hat, ist gelaufen. Die Sperre vor der Installation ist die Action.

`@honeyglass/actions/supply-check` exportiert die Funktionen des Checks, aufgeführt in [`index.ts`](index.ts).
