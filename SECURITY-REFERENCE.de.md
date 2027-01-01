# Sicherheit im Detail

Lies zuerst [SECURITY.de.md](SECURITY.de.md): Dort stehen die Regeln und wovor jede schützt. Diese
Datei enthält die Einzelheiten und die Grenzen jeder Regel.

- [Pins](#pins)
- [Die Installation](#die-installation)
- [Die Actions supply-check und plugin-validate](#die-actions-supply-check-und-plugin-validate)
- [Workflow-Tokens](#workflow-tokens)
- [Secrets](#secrets)
- [Anfragen an GitHub und die Registry](#anfragen-an-github-und-die-registry)
- [Rulesets](#rulesets)
- [Pull Requests, die von selbst mergen](#pull-requests-die-von-selbst-mergen)
- [Die Dependabot-Workflow-Dateien](#die-dependabot-workflow-dateien)
- [Re-runs](#re-runs)
- [Alerts und Security-Updates](#alerts-und-security-updates)
- [Secret Scanning](#secret-scanning)
- [Meldungen von Schwachstellen](#meldungen-von-schwachstellen)
- [Runner](#runner)
- [Pull Requests, die einen Workflow ändern](#pull-requests-die-einen-workflow-ändern)

## Pins

Ein Pin nennt eine Abhängigkeit über einen Wert, der sich nicht ändern kann: eine Commit-ID für
eine Action, eine exakte Version für ein Paket.

| Was                                           | Gepinnt über                                                   | Beispiel                                    |
| :-------------------------------------------- | :------------------------------------------------------------- | :------------------------------------------ |
| eine Action aus einem anderen Repository      | ihre volle Commit-ID mit 40 Zeichen, die Version als Kommentar | `actions/checkout@3d3c42e5…b1 # v7.0.1`     |
| eine Action dieses Repositorys, beim Aufrufer | ihre volle Commit-ID                                           | `honeyglass/actions/supply-check@360a5d3…`  |
| ein Paket aus der npm-Registry                | seine exakte Version                                           | `"zod": "4.6.7"`                            |
| ein Paket von GitHub                          | seine volle Commit-ID                                          | `github:honeyglass/utils#a6c8b94…`          |
| pnpm                                          | seine Version und den sha512 seines Downloads                  | `"packageManager": "pnpm@12.31.0+sha512.…"` |

Einen Tag kann jeder auf einen anderen Commit verschieben, der Schreibzugriff auf das Repository der
Action bekommt. Eine Commit-ID nicht. Die Organisation honeyglass lässt GitHub das erzwingen: Eine
Action aus einem anderen Repository läuft nur, wenn der Workflow sie über eine volle Commit-ID
nennt.

> [!WARNING]
> Ein wiederverwendbarer Workflow fällt nicht unter diese Einstellung der Organisation und kann
> noch über einen Tag genannt werden. Der Supply-Check lässt jeden Job scheitern, der einen
> aufruft, also schreibe die Schritte des Jobs in die Datei; siehe [Runner](#runner).

pnpm kommt über Corepack, das mit Node 24 ausgeliefert wird und einen Download mit anderem Hash
verweigert. Keine Action installiert pnpm, denn die dafür vorgesehene liest die Version und
verwirft den Hash.

Ein Pin, den niemand bewegt, bekommt keine Fixes mehr. Dependabot schlägt neue Pins vor:

| Update     | Wann                                         | Wartet, bis das Release so alt ist | Major-Versionen     |
| :--------- | :------------------------------------------- | :--------------------------------- | :------------------ |
| Actions    | monatlich, am 1. um 11:00 Berliner Zeit      | 14 Tage                            | nicht vorgeschlagen |
| npm-Pakete | wöchentlich, sonntags um 11:00 Berliner Zeit | 3 Tage                             | nicht vorgeschlagen |

Die Major-Version einer direkten Abhängigkeit mergt nie von selbst, du hebst sie also von Hand an,
wenn du sie brauchst. Ein Update einer Action in einer Workflow-Datei wartet immer auf einen
Organisations-Admin; monatlich hält diese Pull Requests wenige. Ein Security-Update fällt nicht
unter diese Tabelle und kann eine Major-Version vorschlagen; siehe
[Alerts und Security-Updates](#alerts-und-security-updates).

Steht in: `package.json`, `.github/dependabot.yml`, jedem Workflow und jeder `action.yml`.

## Die Installation

Die Installation ist der Schritt, der die Pakete lädt, die die Lockfile festhält. Die Lockfile,
`pnpm-lock.yaml`, hält die exakte Version und den Integritäts-Hash jedes Pakets fest.

| Einstellung                                   | Was sie tut                                                                                             |
| :-------------------------------------------- | :------------------------------------------------------------------------------------------------------ |
| `pnpm install --frozen-lockfile`              | verweigert, wenn Lockfile und `package.json` nicht übereinstimmen                                       |
| `minimumReleaseAge: 4320`                     | pnpm löst keine Version auf, die jünger als drei Tage ist                                               |
| `allowBuilds: {}` und `strictDepBuilds: true` | keine Abhängigkeit führt ein Install-Skript aus; eine, die es täte, lässt die Installation scheitern    |
| `ignorePnpmfile: true`                        | pnpm lädt keine `.pnpmfile.cjs`, deren Code bei jeder Installation liefe                                |
| `blockExoticSubdeps: true`                    | nur ein Paket aus `package.json` darf aus git oder von einer Tarball-URL kommen                         |
| `trustPolicy: no-downgrade`                   | eine Version mit schwächerem Herkunftsnachweis als die Versionen davor lässt die Installation scheitern |

Ein kompromittiertes Release fällt meist innerhalb von Stunden auf und wird zurückgezogen, deshalb
wartet Dependabot dieselben drei Tage, bevor es eine npm-Version vorschlägt. Eine Version, die
ihren Herkunftsnachweis verliert, zum Beispiel eine, die nach Releases aus der CI des Projekts von
einem einfachen Token kommt, sieht aus wie ein gestohlenes npm-Token. Der Supply-Check verweigert
eine `pnpm-workspace.yaml` ohne `ignorePnpmfile: true`.

> [!NOTE]
> Die drei Tage gelten nur für Versionen aus der npm-Registry. Ein `github:`-Paket und eine Action
> hält ihre Commit-ID fest, und eine Action, die die Merge-App mergt, zusätzlich die 14 Tage ihres
> Releases.

Das committete `dist/` enthält das eigene TypeScript dieses Repositorys, Datei für Datei
kompiliert, und kein Bundle. `pnpm test` scheitert, wenn `dist/` von einem frischen Build abweicht.

Steht in: `pnpm-workspace.yaml`, `.github/workflows/ci.yml`, `package.json`.

## Die Actions supply-check und plugin-validate

Beide Actions laufen im Job eines Aufrufers. Jede installiert ihre eigenen Abhängigkeiten, ohne
die Dev-Abhängigkeiten, aus der Lockfile dieses Repositorys, mit `--ignore-scripts` und
`--ignore-pnpmfile`, bevor sie eine Datei des Aufrufers liest. So entscheidet keine Datei des
Aufrufers, was die Action installiert oder ausführt. Node kommt ohne Cache, damit kein Speicher,
den ein anderer Lauf abgelegt hat, in diese Installation gelangt. Beide Checks laufen auf Node 24:
Die Eingabe `node-version` von supply-check nennt die Version für die Schritte nach der Action, und
die Action richtet sie erst nach ihrem Check ein. So entscheidet kein Aufrufer, auf welchem Node der
Check läuft. Die Eingabe nimmt die Versionen, die der erste Schritt von `supply-check/action.yml`
auflistet, 24 und 26, und jeder andere Wert lässt diesen Schritt fehlschlagen. Nur ein
Organisations-Admin fügt eine Version hinzu.

Steht in: `supply-check/action.yml`, `claude/plugin-validate/action.yml`.

## Workflow-Tokens

Jeder Job bekommt von GitHub ein Token. Was das Token darf, legt `permissions` fest.

Jeder Workflow beginnt mit `permissions: contents: read`. Die Voreinstellung der Organisation für
das Token ist ebenfalls lesen, und kein Repository kann schreiben wählen, also bekommt auch ein
Workflow ohne diese Zeile ein Token, das nicht schreiben kann. Die eigenen `permissions` eines Jobs
ersetzen die Zeile für diesen Job:

| Job            | Workflow                      | Rechte                                                  | Warum                                                                                   |
| :------------- | :---------------------------- | :------------------------------------------------------ | :-------------------------------------------------------------------------------------- |
| `check`        | `dependabot-auto-merge.yml`   | `contents: read`, `pull-requests: read`, `checks: read` | liest den Pull Request und seine Checks                                                 |
| `find`         | `dependabot-rerun.yml`        | kein Recht außer `Metadata: read` (`permissions: {}`)   | GitHub zeigt einem solchen Token Pull Requests und Läufe eines öffentlichen Repositorys |
| `rerun-active` | `dependabot-rerun-active.yml` | kein Recht außer `Metadata: read` (`permissions: {}`)   | GitHub zeigt einem solchen Token den Workflow-Zustand eines öffentlichen Repositorys    |
| `rerun`        | `dependabot-rerun.yml`        | `actions: write`, `pull-requests: read`                 | GitHub verlangt `actions: write` für einen Re-run; siehe [Re-runs](#re-runs)            |

Die Organisation lässt GitHub Actions keine Pull Requests erstellen oder genehmigen, auch nicht für
einen Workflow, der `pull-requests: write` verlangt. Code, der in einem Job läuft, kann also im
Namen von GitHub Actions keine Änderung zum Merge stellen und keine genehmigen.

Zwei weitere Regeln für jeden Workflow:

- **`pull_request`, nie `pull_request_target`.** Das zweite läuft im Kontext des Ziel-Repositorys,
  mit schreibendem Token und den Secrets in Reichweite, während es den Code des Forks auscheckt.
  Dieses Muster heißt Pwn Request.
- **`actions/checkout` mit `persist-credentials: false`.** Sonst bleibt das Token in
  `.git/config`, und jeder spätere Schritt, auch der Code einer Abhängigkeit, kann es lesen.

Steht in: jedem Workflow, `organization/ci/permissions.ts`.

## Secrets

Ein Secret ist ein Wert, den GitHub einem Job nur gibt, wenn der Workflow ihn nennt, zum Beispiel
ein Schlüssel.

Kein Job bekommt ein Secret außer dem Job `merge` aus `dependabot-auto-merge.yml`, der den
Schlüssel der Merge-App bekommt (siehe
[Pull Requests, die von selbst mergen](#pull-requests-die-von-selbst-mergen)).

| Schritt                                                   | Token, das er bekommt                                                                                                                   |
| :-------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------- |
| der Supply-Check, `mode: check`                           | das lesende Token des Jobs, um GitHub nach einem gepinnten Commit, der Sichtbarkeit des Repositorys und den Workflow-Vorlagen zu fragen |
| der Supply-Check, jeder andere Modus                      | keines                                                                                                                                  |
| der Schritt von plugin-validate, der die Prüfung ausführt | keines                                                                                                                                  |
| `actions/setup-node` in beiden Actions                    | das Token des Jobs, seine Voreinstellung, um Node zu laden                                                                              |

Ein Workflow, der einen Pull Request öffnen muss, nutzt eine eigene GitHub App, die nur auf diesem
Repository installiert ist und deren Schlüssel nur dieses Repository kennt. Ein gestohlener
Schlüssel öffnet dann nirgends sonst einen Pull Request.

## Anfragen an GitHub und die Registry

Der TypeScript-Code von dependabot-auto-merge, organization und supply-check folgt keiner
Weiterleitung, weder von der API von GitHub noch von der npm-Registry. Er schickt sein Token nur
an die Adresse, die er gefragt hat, und nimmt nur deren Antwort. Ein umbenanntes oder übertragenes
Repository antwortet mit einer Weiterleitung; das Programm hält dann an und nennt sie, und du
entscheidest. Die Schritte, die nur `gh` ausführen, in `merge`, `rerun` und `rerun-active`,
überlassen eine Weiterleitung `gh`.

Die Anfragen von dependabot-auto-merge an die npm-Registry gehen nur an `registry.npmjs.org`, ohne
Token. Der Job hält ein Token, das das Repository liest, und dieses Token darf keinen anderen
Server erreichen.

## Rulesets

Ein Ruleset ist eine Liste von Regeln, die GitHub für Branches oder Tags durchsetzt. Die
Organisation honeyglass hat drei, und jedes gilt für jedes Repository, auch für ein neues.

| Ruleset                       | Verweigert                                                                                                        | Wer es umgehen darf                                                                                                    |
| :---------------------------- | :---------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------- |
| `main: only the person`       | einen Push, einen Force-Push und das Löschen des Default-Branches                                                 | ein Organisations-Admin; die Merge-App nur über einen Pull Request, in den Repositories, auf denen sie installiert ist |
| `tags: only the person`       | das Anlegen, Verschieben und Löschen eines Tags                                                                   | ein Organisations-Admin                                                                                                |
| `dependabot: only Dependabot` | das Anlegen eines Branches unter `dependabot/` und den Push darauf, auch Force-Push und den Knopf „Update branch“ | nur Dependabot, nicht einmal ein Organisations-Admin                                                                   |

„The person“ in diesen Namen ist ein Organisations-Admin. Ohne die ersten beiden könnte ein
gestohlenes Token mit Schreibrecht Code auf den Default-Branch bringen oder einen Tag verschieben,
und jeder Workflow, der ihn pinnt, liefe mit diesem Code.

Der Check von dependabot-auto-merge lässt nur einen Pull Request durch, dessen Branch unter
`dependabot/` im Repository selbst liegt. Ruleset und Check halten also dieselben Branches. Ein
Dependabot-Branch, der anders heißt, durch ein anderes `separator`, `prefix` oder `template` in
`.github/dependabot.yml`, wartet auf einen Organisations-Admin.

> [!WARNING]
> Einen Branch unter `dependabot/` löschen kann weiterhin jeder mit Schreibrecht: Die Merge-App
> löscht den Branch nach dem Merge und hat dort keine Ausnahme.

`setup`, der Befehl des Programms organization, liest jedes Ruleset nach dem Schreiben zurück und
hält an, wenn GitHub einen anderen Wert behalten hat als gesendet. Jedes Repository, das
dependabot-auto-merge nutzt, hat ein viertes Ruleset, `main: required checks`, das die Merge-App
auch auf seine CI warten lässt.

Steht in: `organization/core/rulesets.ts`, `dependabot-auto-merge/core/rulesets.ts`; die Schritte
in [organization/REFERENCE.de.md](organization/REFERENCE.de.md).

## Pull Requests, die von selbst mergen

Die Merge-App ist die GitHub App honeyglass-dependabot-auto-merge. Sie mergt einen
Dependabot-Pull-Request nur, wenn der Check von dependabot-auto-merge ihn durchlässt. Die App
umgeht `main: only the person`, also steht nur dieser Check zwischen einem Paket oder einer Action
und dem Default-Branch.

Der Check lässt einen Pull Request durch, wenn all das gilt:

- Dependabot hat ihn gegen den Default-Branch geöffnet, von einem Branch unter `dependabot/` im
  selben Repository.
- Er hat genau einen verifizierten Commit, und der stammt von Dependabot selbst.
- Er ändert nur `package.json` und `pnpm-lock.yaml`, mit jeder Version als Minor oder Patch oder so,
  wie die Lockfile-Regel sie durchlässt, oder nur `action.yml`-Dateien nach der Actions-Regel.
- Die Pflicht-Checks sind bestanden.

Die Lockfile-Regel lässt eine neue Version nur sofort durch, wenn jemand, dem die Lockfile schon
vertraut, sie aus derselben Quelle veröffentlicht hat; jede andere wartet 14 Tage. Die
Actions-Regel mergt nur eine JavaScript-Action von der Liste, deren Release unveränderlich und
mindestens 14 Tage alt ist. Nur ein Organisations-Admin ergänzt diese Liste.
`actions/create-github-app-token` steht nicht darauf, weil es den Schlüssel der Merge-App bekommt.
Beide Regeln stehen vollständig in
[dependabot-auto-merge/REFERENCE.de.md](dependabot-auto-merge/REFERENCE.de.md).

Ein Update in einer Workflow-Datei wartet immer auf einen Organisations-Admin: Die Merge-App hat
kein Recht, Workflow-Dateien zu ändern, und ein Workflow legt die Auslöser, Rechte und Secrets
seiner Jobs fest.

`dependabot-auto-merge.yml` führt zwei Jobs aus:

| Job     | Führt aus                                                        | Bekommt                                 |
| :------ | :--------------------------------------------------------------- | :-------------------------------------- |
| `check` | den npm-Code des Checks                                          | das lesende Token des Jobs, kein Secret |
| `merge` | nur `gh`, auf einer eigenen Maschine, auf der kein npm-Code lief | den Schlüssel der Merge-App             |

`merge` mergt den Head-Commit, den `check` beurteilt hat. Keiner der beiden Jobs checkt Code des
Pull Requests aus oder führt ihn aus. Das App-Token, das `merge` erzeugt, schreibt nur Inhalte und
Pull Requests dieses Repositorys, und es wird am Ende des Jobs widerrufen.

## Die Dependabot-Workflow-Dateien

Die Dependabot-Workflows eines Repositorys sind Kopien der Workflow-Vorlagen von
honeyglass/actions unter `dependabot-auto-merge/workflows/public/` oder `.../private/`. Zwei
Prüfungen halten sie an den Vorlagen fest.

Der Supply-Check findet jede Workflow-Datei unter dem Namen einer Vorlage, in beliebiger Groß- und
Kleinschreibung, und jede, die eine Action
aus `honeyglass/actions/dependabot-auto-merge/` nennt. Diese Dateien müssen den Vorlagen der
Sichtbarkeit des Repositorys Byte für Byte gleichen, mit jedem Pin auf einem Commit auf main von
honeyglass/actions. Ein erweitertes Recht, die Datei der anderen Sichtbarkeit, ein Überbleibsel,
eine fehlende Datei oder Pins auf zwei Commits lassen den Pflicht-Check scheitern. Eine
Workflow-Datei, die der Check nicht lesen kann, eine als Symlink getrackte oder YAML mit Anchor,
Alias, Merge-Key oder explizitem Tag, scheitert in jedem Repository. Die Formen stehen in
[supply-check/REFERENCE.de.md](supply-check/REFERENCE.de.md).

Jede der fünf Actions von dependabot-auto-merge verweigert den Lauf, außer der Workflow, der sie
ausführt, trägt den Dateinamen ihrer Vorlage, im Repository, in dem der Job läuft:

| Action                 | Vorlage                       |
| :--------------------- | :---------------------------- |
| `check`, `merge`       | `dependabot-auto-merge.yml`   |
| `find-reruns`, `rerun` | `dependabot-rerun.yml`        |
| `rerun-active`         | `dependabot-rerun-active.yml` |

Die Action prüft den Dateinamen, nicht den Inhalt: Eine geänderte Datei unter dem Namen der Vorlage
führt sie trotzdem aus, und nur der Supply-Check hält diesen Inhalt an der Vorlage fest. In `merge`
wird das App-Token vor dieser Ablehnung erzeugt.

> [!WARNING]
> Keine der beiden Prüfungen schützt den Schlüssel der Merge-App. Er ist ein Dependabot-Secret der
> Organisation: Jede Workflow-Datei, die ein Dependabot-Ereignis startet, kann ihn ohne diese
> Actions lesen und nutzen.

Der Supply-Check liest eine Datei über ihren Namen und über das, was sie nennt. Ein Workflow unter
einem anderen Namen, der die Actions über eine Action des Repositorys ausführt, besteht den
Supply-Check, und die Action verweigert dann selbst den Lauf. Ein Job, der einen
wiederverwendbaren Workflow aufruft, scheitert am Supply-Check; siehe [Runner](#runner).

## Re-runs

Ein Lauf ist eine Ausführung eines Workflows. Ein Dependabot-Pull-Request für einen frischen Fix
scheitert in der CI, solange der Fix jünger als drei Tage ist, weil die Installation ihn
verweigert. `dependabot-rerun.yml` führt eine solche CI einmal erneut aus, drei Tage nachdem der
Commit GitHub erreicht hat. Es läuft einmal am Tag und lässt sich von Hand starten.

Der Job `find` nennt jeden Lauf eines offenen Dependabot-Pull-Requests außer dem Auto-Merge-Lauf,
der beim ersten Versuch gescheitert ist, vor Ablauf der drei Tage gestartet und in den letzten 30
Tagen angelegt wurde. Sobald jeder andere Lauf des Commits
bestanden hat, nennt er auch den Auto-Merge-Lauf, damit der Check die Checks so liest, wie sie
jetzt stehen. Kein Log-Text entscheidet, also läuft auch ein Fehler mit anderer Ursache einmal
erneut.

Diese werden nicht erneut ausgeführt und warten auf einen Organisations-Admin:

- ein Lauf, der abgebrochen wurde oder in ein Zeitlimit lief
- ein Auto-Merge-Lauf, der gescheitert ist
- ein Lauf, den schon jemand von Hand erneut ausgeführt hat

Der Job `rerun` hat `actions: write`, das Recht, das GitHub für einen Re-run verlangt. Dieses
Recht erlaubt einem Job auch, jeden Lauf und Job erneut auszuführen und zu genehmigen, Läufe
abzubrechen und zu löschen, Logs, Artefakte und Caches zu löschen, Workflows aus- und
einzuschalten, einen Workflow zu starten und den OIDC-Subject-Claim anzupassen. Deshalb führt `rerun` nur
`gh` aus, auf einer eigenen Maschine, auf der kein npm-Code lief. Es führt einen Lauf nur erneut
aus, wenn GitHub ihn als `pull_request`-Lauf von Dependabot nennt, dessen Commit der Head eines
offenen Pull Requests ist, den Dependabot gegen den Default-Branch geöffnet hat, von einem Branch
unter `dependabot/` im selben Repository. Kein Text aus einem Pull Request erreicht seine
Shell. Ein Re-run behält Akteur, Commit, Workflow und Pins seines Laufs, also wird ein Pull Request
mit dem Code beurteilt, mit dem er zuerst beurteilt wurde.

Einmal am Tag, bevor er einen Pull Request liest, prüft `find`, dass GitHub die
Dependabot-Workflows der Sichtbarkeit des Repositorys ausführt und keine anderen. Ein privates
Repository, das öffentlich wurde, scheitert innerhalb eines Tages und bekommt keinen Re-run, bis
seine Dateien passen. Eine Datei, die nur auf einem anderen Branch lief, kann einen Eintrag
behalten, den GitHub aktiv nennt.

> [!WARNING]
> In einem öffentlichen Repository schaltet GitHub einen geplanten Workflow nach 60 Tagen ohne
> Aktivität ab. Dann kommt kein Re-run, bis du `gh workflow enable dependabot-rerun.yml -R <repository>` ausführst.

`dependabot-rerun-active.yml` zeigt diesen Fall an jedem Dependabot-Pull-Request: Sein Job scheitert,
außer GitHub nennt den Re-run-Workflow aktiv, und nennt den Befehl. Er hat kein Recht außer
`Metadata: read` und führt
nur `gh` aus. Ein privates Repository hat keine solche Datei; dort scheitert der Job vor jeder
Anfrage und sagt, dass sie zu löschen ist.

## Alerts und Security-Updates

Dependabot-Alerts und Security-Updates sind zwei Einstellungen jedes Repositorys. Sind beide an,
öffnet Dependabot einen Pull Request, sobald GitHub eine bekannte Schwachstelle in einem Paket aus
`pnpm-lock.yaml` meldet und es eine behobene Version gibt. Dieser Pull Request überspringt den
wöchentlichen Zeitplan, die drei Tage, die ein Versions-Update wartet, und die Regel gegen
Major-Versionen.

Die Installation der CI verweigert trotzdem einen Fix, der jünger als drei Tage ist, also scheitert
der Fix zuerst in der CI; siehe [Re-runs](#re-runs). Der Check von dependabot-auto-merge beurteilt
ihn dann wie jedes Versions-Update.

> [!NOTE]
> GitHub meldet keinen Alert für eine Action, die über eine Commit-ID gepinnt ist, also bekommt
> eine Action kein Security-Update.

Die Code-Security-Konfigurationen der Organisation schalten beide Einstellungen in jedem neuen
Repository ein und erzwingen sie, sodass der Besitzer des Repositorys sie nicht abschalten kann.
Nur ein Organisations-Admin oder Security-Manager ändert eine Konfiguration. In einem Repository,
das vor der Konfiguration angelegt oder in die Organisation übertragen wurde, schaltet ein
Organisations-Admin sie ein.

Die Konfiguration für private und interne Repositories hält GitHub Advanced Security und seine
kostenpflichtigen Funktionen aus und erzwingt das: Ein neues privates oder internes Repository hat
Secret Scanning, Push-Schutz und Code-Scanning aus, und sein Besitzer kann sie nicht einschalten.
Eines davon einzuschalten ist eine Änderung am Code von `setup`.

Steht in: `organization/ci/configuration.ts`; die Schritte in
[organization/REFERENCE.de.md](organization/REFERENCE.de.md).

## Secret Scanning

Secret Scanning meldet einen Zugangsschlüssel, der irgendwo in der Historie eines Repositorys
steht. Push-Schutz verweigert einen Push, der einen mitbringt; wer Schreibrecht hat, kann ihn mit
einer Begründung umgehen, und GitHub legt dann einen Alert an. In einem öffentlichen Repository
erfassen beide auch Generic Patterns: Secrets, die kein Dienst ausstellt, etwa private Schlüssel und
Verbindungs-Strings mit Passwort.

| Repository         | Secret Scanning und Push-Schutz                                                                                  |
| :----------------- | :--------------------------------------------------------------------------------------------------------------- |
| öffentlich         | an, durch die Konfiguration `public: dependabot and secret scanning`, kostenlos in einem öffentlichen Repository |
| privat oder intern | aus                                                                                                              |

Die öffentliche Konfiguration ist die Voreinstellung für neue öffentliche Repositories, und `setup`
hängt sie an jedes bestehende öffentliche. Secret Scanning einzuschalten durchsucht die ganze
Historie und kann Alerts für alte Secrets auslösen; Push-Schutz wirkt nur auf neue Pushes.

Zwischen zwei Läufen von `setup` kann ein Repository die falsche Konfiguration haben:

- ein Repository, das öffentlich wurde, hat Secret Scanning bis zum nächsten Lauf aus
- ein Repository, das nicht mehr öffentlich ist, behält die öffentliche Konfiguration bis zum
  nächsten Lauf, und GitHub berechnet dort Secret Protection

## Meldungen von Schwachstellen

Private Vulnerability Reporting lässt jeden eine Schwachstelle privat melden, als Entwurf eines
Security Advisorys des Repositorys. GitHub bietet es nur in öffentlichen Repositorys an.

| Repository         | Private Vulnerability Reporting                                                  |
| :----------------- | :------------------------------------------------------------------------------- |
| öffentlich         | an, durch die Konfiguration `public: dependabot and secret scanning`             |
| privat oder intern | von GitHub nicht angeboten; eine Schwachstelle geht an einen Organisations-Admin |

Die Konfiguration ist erzwungen, also kann der Besitzer eines Repositorys sie nicht ausschalten.
Eine Meldung bleibt privat, bis die Admins des Repositorys das Advisory veröffentlichen, meist mit
dem Fix. Ein Repository, das öffentlich wurde, bekommt die Einstellung beim nächsten Lauf von
`setup`.

## Runner

Ein Runner ist die Maschine, auf der ein Job läuft. Der Supply-Check lässt eine Workflow-Datei
scheitern, deren Job auf einem Runner läuft, der nicht in `ALLOWED_RUNNERS` in
`supply-check/core/runners.ts` steht; dort steht nur `ubuntu-latest`. Ebenso scheitert jeder Job,
der einen wiederverwendbaren Workflow aufruft, da der Check dessen Runner nicht sieht. Nur ein
Organisations-Admin
fügt einen Runner hinzu.

Diese Regel schützt vor keinem Angriff. Eine macOS-Runner-Minute kostet etwa zehnmal so viel wie
eine unter Linux, und ein Image hält die CI in jedem Repository gleich; macOS-Läufe bleiben auf dem
Rechner des Entwicklers. Die Formen, die der Runner eines Jobs haben darf, stehen in
[supply-check/REFERENCE.de.md](supply-check/REFERENCE.de.md#die-runner).

## Pull Requests, die einen Workflow ändern

Bei `pull_request` führt GitHub die Workflow-Dateien so aus, wie der Pull Request sie ändert. Ein
Pull Request führt also seine eigene Fassung jeder Workflow-Datei aus.

Ein Pull Request, der den Supply-Check-Schritt aus seiner eigenen `ci.yml` entfernt, wird vom Check
nicht aufgehalten: Der Job `checks` besteht trotzdem, und das Ruleset `main: required checks`
verlangt diesen Job über seinen Namen. Der Supply-Check hält eine versehentliche Änderung auf,
keine absichtliche.

Was trotzdem gilt:

- Nur ein Organisations-Admin kann einen Pull Request mergen, der eine Workflow-Datei ändert, denn
  die Merge-App hat kein Recht, Workflow-Dateien zu ändern. Also muss der Admin die Änderung vorher
  lesen.
- Ein Dependabot-Pull-Request, der eine Workflow-Datei ändert, mergt nie von selbst.
