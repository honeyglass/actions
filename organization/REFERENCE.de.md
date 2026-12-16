# Organization: Referenz

Die Details hinter dem [README](README.de.md). Lies zuerst das README. Jeder Abschnitt hier
beantwortet eine Frage und lässt sich allein lesen.

- [Die Rulesets](#die-rulesets)
- [GitHub Actions](#github-actions)
- [Dependabot-Alerts und Security Updates](#dependabot-alerts-und-security-updates)
- [Secret Scanning in öffentlichen Repositorys](#secret-scanning-in-öffentlichen-repositorys)
- [Wenn sich die Sichtbarkeit eines Repositorys ändert](#wenn-sich-die-sichtbarkeit-eines-repositorys-ändert)
- [Der Befehl](#der-befehl)
- [Wie setup schreibt](#wie-setup-schreibt)
- [Wenn setup abbricht](#wenn-setup-abbricht)
- [Von dir im Browser erledigt](#von-dir-im-browser-erledigt)
- [Als Paket](#als-paket)

`<org>` steht für den Login deiner Organisation. Ein Lauf ist eine Ausführung von `setup`.

## Die Rulesets

Ein Ruleset ist GitHubs Satz von Regeln dafür, wer einen Branch oder einen Tag ändern darf. Ein
Bypass ist jemand, den GitHub die Regeln überspringen lässt. `setup` schreibt drei Rulesets für die
ganze Organisation. Sie gelten so für jedes Repository, auch für ein neues.

| Ruleset                       | Deckt ab                         | Verweigert                    | Bypass                                                                  |
| :---------------------------- | :------------------------------- | :---------------------------- | :---------------------------------------------------------------------- |
| `main: only the person`       | den Default-Branch               | Push, Löschen, Force-Push     | jeder Admin der Organisation; die Merge-App nur über einen Pull Request |
| `tags: only the person`       | jeden Tag                        | Anlegen, Verschieben, Löschen | jeder Admin der Organisation                                            |
| `dependabot: only Dependabot` | jeden Branch unter `dependabot/` | Anlegen, Push, Force-Push     | nur Dependabot                                                          |

„The person“ in den Namen ist ein Admin der Organisation: du. Die Merge-App ist die GitHub App, mit
der [dependabot-auto-merge](../dependabot-auto-merge/README.de.md) mergt. Warum niemand sonst einen
Default-Branch oder einen Tag ändert, steht in [SECURITY-REFERENCE.de.md](../SECURITY-REFERENCE.de.md#rulesets).

Das dritte Ruleset hält alle außer Dependabot von dessen Branches fern, denn dependabot-auto-merge
mergt nur einen Pull Request, dessen einziger Commit von Dependabot ist. Um einen Pull Request von
Dependabot zu ändern, kommentiere `@dependabot recreate` darauf oder schließe ihn.

Nicht abgedeckt vom dritten Ruleset:

- **Einen Branch löschen**: Die Merge-App löscht den Branch nach dem Merge.
- **Ein Branch außerhalb von `dependabot/`**: Ein Repository, dessen `.github/dependabot.yml`
  `pull-request-branch-name` ändert, bekommt solche Branches. dependabot-auto-merge überlässt deren
  Pull Requests dir.

Lehnt GitHub Dependabot als Bypass ab, bricht `setup` bei jedem Lauf am dritten Ruleset ab; jede
Einstellung davor ist geschrieben.

> [!WARNING]
> Verweigert das dritte Ruleset einen Push von Dependabot, zeigt der Pull Request kein Zeichen
> davon: Dependabot öffnet oder aktualisiert dann keinen.

Ein Lauf ohne Fehler zeigt, dass GitHub Dependabot als Bypass hält, nicht, dass ein Push von
Dependabot durchkommt.

Einen verweigerten Push siehst du in den Settings des Repositorys unter Rules → Insights, oder mit:

```sh
gh api 'repos/<org>/<repository>/rulesets/rule-suites?rule_suite_result=fail'
```

Die eigene Liste der Rule Suites einer Organisation braucht GitHub Enterprise, also sieh pro
Repository nach.

> [!WARNING]
> Ein eigenes Ruleset eines Repositorys mit demselben Namen bleibt neben dem der Organisation
> bestehen, und GitHub wendet beide an. Lösche die Kopie im Repository, sobald das der Organisation
> aktiv ist.

Die Rulesets stehen in [`core/rulesets.ts`](core/rulesets.ts).

## GitHub Actions

GitHub Actions führt die Workflows eines Repositorys aus, die Dateien unter `.github/workflows/`.
`setup` schreibt drei Einstellungen, die für jeden Workflow der Organisation gelten:

| Einstellung                                              | Nach einem Lauf                                                                         |
| :------------------------------------------------------- | :-------------------------------------------------------------------------------------- |
| Workflow permissions                                     | read: Ein Workflow schreibt nur, wo seine Datei es unter `permissions:` verlangt        |
| Allow GitHub Actions to create and approve pull requests | aus: Das eigene `GITHUB_TOKEN` eines Workflows öffnet und genehmigt keinen Pull Request |
| Require actions to be pinned to a full-length commit SHA | an: GitHub führt keinen Workflow aus, der eine Action per Tag oder Branch nennt         |

Welche Repositorys Actions ausführen dürfen und welche Actions sie nutzen dürfen, bleibt, wie du es
eingestellt hast.

> [!WARNING]
> Die zweite und die dritte Einstellung stoppen einen Workflow, der nicht dafür bereit ist. Prüfe
> die zwei Punkte unter [Voraussetzungen](README.de.md#voraussetzungen) in jedem Repository vor dem
> ersten Lauf.

Du siehst die Einstellungen in den Settings deiner Organisation unter Actions → General. Sie stehen
in [`ci/permissions.ts`](ci/permissions.ts).

## Dependabot-Alerts und Security Updates

Eine Code Security Configuration ist ein benannter Satz von GitHubs Sicherheitsfunktionen. `setup`
schreibt zwei. GitHub gibt die erste, `dependabot: alerts and security updates`, jedem neuen privaten
oder internen Repository:

| Funktion                                        | Wert |
| :---------------------------------------------- | :--- |
| Dependency Graph                                | an   |
| Dependabot-Alerts                               | an   |
| Dependabot Security Updates                     | an   |
| Secret Scanning, Push Protection, Code Scanning | aus  |

> [!Note]
> Die Funktionen, die aus sind, brauchen in einem privaten oder internen Repository eine bezahlte
> Lizenz von [GitHub Advanced Security](https://docs.github.com/en/billing/concepts/product-billing/github-advanced-security).

Die Konfiguration lässt drei Funktionen, wie jedes Repository sie hat: Automatic Dependency
Submission, Reachability Analysis und Private Vulnerability Reporting, das GitHub nur in
öffentlichen Repositorys anbietet.

So meldet GitHub ab dem ersten Push eine bekannte Schwachstelle in einer Abhängigkeit eines neuen
Repositorys, und Dependabot öffnet einen Pull Request mit der behobenen Version.

Die Konfiguration ist erzwungen: Wer ein Repository besitzt, kann keine dieser Funktionen umschalten.
Um Secret Scanning oder Code Scanning für private Repositorys einzuschalten, ändere `CONFIGURATION` in
[`ci/configuration.ts`](ci/configuration.ts) und führe `setup` erneut aus. Noch kein Repository, das
nach einem Lauf angelegt wurde, hat die Konfiguration gezeigt.

Nichts passiert von selbst bei diesen:

- **Ein privates oder internes Repository, das es vorher schon gab**, behält seine eigenen
  Einstellungen.
- **Ein Repository, das in die Organisation übertragen wurde**, bekommt keine Konfiguration. Hänge
  die seiner Sichtbarkeit im Browser an, oder führe für ein öffentliches `setup` aus.

> [!WARNING]
> Beide Konfigurationen sind erzwungen. Soll ein Repository von seiner Konfiguration abweichen,
> musst du die Konfiguration zuerst von ihm lösen. Der nächste Lauf hängt sie an ein öffentliches
> wieder an.

Du siehst die Konfigurationen in den Settings deiner Organisation unter Advanced Security →
Configurations.

## Secret Scanning in öffentlichen Repositorys

Secret Scanning meldet einen Schlüssel oder ein Token, das es in einem Repository findet. Push
Protection verweigert einen Push, der eines enthält. Die zweite Konfiguration,
`public: dependabot and secret scanning`, fügt beides zu den Dependabot-Funktionen der ersten hinzu,
für jedes öffentliche Repository. Sie schaltet auch Generic Patterns ein, sodass beides auch Secrets
erfasst, die kein Dienst ausstellt, etwa private Schlüssel und Verbindungs-URLs mit Passwort. Code
Scanning und die anderen bezahlten Funktionen bleiben aus,
da GitHubs [Doku](https://docs.github.com/en/billing/concepts/product-billing/github-advanced-security)
sie für öffentliche Repositorys nicht kostenlos nennt. Für Generic Patterns nennt die Doku auch
keinen Preis, aber GitHub berechnet Secret Protection nur für die aktiven Committer privater und
interner Repositorys.

Sie schaltet außerdem Private Vulnerability Reporting ein, sodass jeder dir eine Schwachstelle
privat melden kann, als Entwurf eines Security Advisorys.

Die Konfiguration ist erzwungen: Wer ein Repository besitzt, kann Secret Scanning, Push
Protection und Private Vulnerability Reporting nicht ausschalten.

| Repository                              | Bekommt die Konfiguration                                    |
| :-------------------------------------- | :----------------------------------------------------------- |
| öffentlich bei einem Lauf               | durch diesen Lauf, der wartet, bis GitHub sie angewendet hat |
| neu und öffentlich                      | sofort von GitHub                                            |
| zwischen zwei Läufen öffentlich gemacht | durch den nächsten Lauf                                      |

> [!WARNING]
> Der erste Lauf durchsucht die ganze Git-Historie jedes öffentlichen Repositorys. Er kann im
> Security-Tab Alerts für Secrets auslösen, die lange vorher gepusht wurden. Noch kein Lauf hat
> solche Alerts gezeigt.

Push Protection wirkt nur auf neue Pushes. Sie ändert nichts, was vorher gepusht wurde.

## Wenn sich die Sichtbarkeit eines Repositorys ändert

Jede Konfiguration passt zu einer Sichtbarkeit. GitHub berechnet Secret Scanning in einem privaten
oder internen Repository, also muss ein Repository, das nicht mehr öffentlich ist, auch die
öffentliche Konfiguration verlassen.

| Wann                  | Privat oder intern gemacht                               | Öffentlich gemacht                             |
| :-------------------- | :------------------------------------------------------- | :--------------------------------------------- |
| Bis zum nächsten Lauf | behält die öffentliche Konfiguration, Secret Scanning an | behält die erste, Secret Scanning aus          |
| Beim nächsten Lauf    | `setup` hängt die erste Konfiguration an                 | `setup` hängt die öffentliche Konfiguration an |

> [!WARNING]
> Zwischen zwei Läufen bewegt nichts ein solches Repository. Führe `setup` aus, nachdem sich eine
> Sichtbarkeit geändert hat.

Ein nicht mehr öffentliches Repository, das du selbst gelöst hast, bleibt, wie es ist. Ein
öffentliches, das du gelöst hast, bekommt beim nächsten Lauf wieder die öffentliche Konfiguration.
`setup` gibt eine Zeile für jedes Repository aus, das es zurück zur ersten Konfiguration bewegt.
Noch kein Lauf hat eine solche Bewegung gezeigt.

## Der Befehl

`setup` ist der einzige Befehl des Programms `organization`. Du führst es in einem Checkout von
honeyglass/actions aus:

```sh
pnpm install --frozen-lockfile --ignore-scripts
GITHUB_TOKEN=$(gh auth token) node dist/organization/ci/index.js setup <org> <app id> \
  [--interval-ms <ms>] [--timeout-ms <ms>]
```

`--frozen-lockfile` stoppt die Installation, wenn Lockfile und `package.json` nicht übereinstimmen,
und `--ignore-scripts` führt kein Installationsskript eines Pakets aus.

| Eingabe              | Was sie ist                                                                                     |
| :------------------- | :---------------------------------------------------------------------------------------------- |
| `<org>`              | der Login deiner Organisation                                                                   |
| `<app id>`           | die ID der Merge-App, eine ganze Zahl                                                           |
| `--interval-ms <ms>` | die Zeit zwischen zwei Prüfungen, während `setup` auf GitHub wartet; 5000, wenn nicht angegeben |
| `--timeout-ms <ms>`  | die längste Dauer einer Wartezeit; 300000 (5 Minuten), wenn nicht angegeben                     |
| `GITHUB_TOKEN`       | das Token eines Admins der Organisation, mit den Scopes `admin:org` und `repo`                  |
| `GITHUB_API_URL`     | lass es ungesetzt; `setup` verweigert jeden Server außer GitHubs und einem lokalen für Tests    |

`setup` verweigert jedes andere Argument und eine Eingabe, die nicht zu ihrer Zeile passt.

Wenn es fertig ist, gibt `setup` eine Zeile pro Einstellung aus und endet mit 0. Ein Lauf in
honeyglass gab aus:

```text
honeyglass: ruleset "main: only the person" replaced
honeyglass: ruleset "tags: only the person" replaced
honeyglass: workflow token read, pull requests by GitHub Actions off
honeyglass: actions pinned by commit sha required
honeyglass: code security configuration "dependabot: alerts and security updates" updated; setup leaves out dependabot_reachability, which GitHub returns only to an organization with access and does not return to honeyglass
honeyglass: code security configuration "public: dependabot and secret scanning" created; setup leaves out dependabot_reachability, which GitHub returns only to an organization with access and does not return to honeyglass
honeyglass: code security configuration "dependabot: alerts and security updates" default for new private and internal repositories
honeyglass: code security configuration "public: dependabot and secret scanning" default for new public repositories
honeyglass: code security configuration "public: dependabot and secret scanning" attached to every public repository
honeyglass: secret scanning, its generic patterns and push protection enabled in blog, utils, actions, oriko, skills, adx
honeyglass: ruleset "dependabot: only Dependabot" replaced
```

`; setup leaves out …` nennt eine Funktion, die deine Organisation nicht hat, also setzt `setup` sie
nicht. `; GitHub answers no …` nennt Funktionen, die `setup` gesetzt hat, aber nicht prüfen kann.

Der Befehl steht in [`ci/index.ts`](ci/index.ts).

## Wie setup schreibt

`setup` schreibt in fünf Schritten, in der Reihenfolge von [Der Ablauf](README.de.md#der-ablauf).
Nachdem es ein Ruleset oder eine Konfiguration geschrieben hat, liest es sie von GitHub zurück und
bricht ab, wenn GitHub etwas anderes hält.

| Schritt         | Was `setup` schreibt                                                                                                         | Es bricht außerdem ab, wenn                                                                      |
| :-------------- | :--------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------- |
| 1 Schützen      | die Rulesets `main: only the person` und `tags: only the person`                                                             | zwei Rulesets einen Namen tragen, den es schreibt                                                |
| 2 Beschränken   | die drei Einstellungen von GitHub Actions                                                                                    | kein weiterer Fall                                                                               |
| 3 Konfigurieren | beide Konfigurationen, und jede als Default für neue Repositorys ihrer Sichtbarkeit                                          | zwei Konfigurationen einen seiner Namen tragen, oder GitHubs oder die eines Enterprise ihn trägt |
| 4 Anhängen      | die erste Konfiguration an Repositorys, die nicht mehr öffentlich sind, dann die öffentliche an jedes öffentliche Repository | ein öffentliches Repository am Ende der Wartezeit nicht erzwungen ist                            |
| 5 Reservieren   | das Ruleset `dependabot: only Dependabot`                                                                                    | wie in Schritt 1                                                                                 |

Bricht ein Schritt ab, schreiben die Schritte danach nichts. Ein neuer Lauf schreibt alles wieder.

> [!WARNING]
> Ein Ruleset, das GitHub anders hält, als `setup` es gesendet hat, bleibt so auf GitHub stehen,
> bis du es im Browser deaktivierst oder löschst.

**Die Wartezeiten**: Während GitHub eine Konfiguration anwendet, wartet `setup`, jedes Mal bis zum
Timeout. Ein Lauf kann mehrmals warten. Scheitert das Setzen eines Defaults, versucht `setup`, die
erste Konfiguration wieder dort zum Default zu machen, wo sie es vorher war; die Ablehnung sagt, ob
das geklappt hat. Noch kein Lauf hat das gezeigt.

**Die Grenze von 100**: `setup` liest höchstens 100 Einträge einer Liste und bricht ab, wenn eine
Liste 100 oder mehr hält. Die Liste der Konfigurationen zählt GitHubs eigene und die eines
Enterprise mit. Bei 100 oder mehr lösche ungenutzte Rulesets oder Konfigurationen, bis weniger
übrig sind.

> [!WARNING]
> Bei 100 oder mehr öffentlichen Repositorys, oder 100 oder mehr unter einer Konfiguration, bricht
> `setup` bei jedem Lauf ab, bevor es die öffentliche Konfiguration anhängt. Nur eine Änderung
> seines Codes hilft.

Die Schritte stehen in [`ci/setup.ts`](ci/setup.ts) und [`ci/configuration.ts`](ci/configuration.ts).

## Wenn setup abbricht

Wenn `setup` abbricht, gibt es eine Ablehnung auf stderr aus und endet mit 2. Ein Beispiel: GitHub
listet zwei Rulesets namens `main: only the person`, also schreibt `setup` nichts.

```text
::stop-commands::<random token>
Refused (ask) at organization: GitHub lists 2 rulesets of honeyglass named "main: only the person", and setup writes a single one of each name.
Next: ask the person to keep at most one ruleset of honeyglass named "main: only the person", and to rename or delete the others, then run setup again.
Nothing was written.
::<random token>::
```

Die erste und die letzte Zeile zählen nur, wenn `setup` in einem Workflow läuft; übergehe sie.

| Zeile                  | Sagt                                                                                                                  |
| :--------------------- | :-------------------------------------------------------------------------------------------------------------------- |
| `Refused (<kind>) …`   | die Art, und warum `setup` abgebrochen hat                                                                            |
| `Next: …`              | was du tust; „ask the person“ heißt, die Entscheidung liegt bei dir                                                   |
| die Zeile nach `Next:` | wo vorhanden, was vorher geschrieben wurde: `Nothing was written.` oder die Liste unter `Written before the failure:` |
| `Cause: …`             | wo vorhanden, die Antwort von GitHub oder der Fehler                                                                  |

Was du bei jeder Art tust, steht unter [Wenn etwas fehlschlägt](README.de.md#wenn-etwas-fehlschlägt).

| Art     | Kommt, wenn                                                                                                                                                               |
| :------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `fix`   | ein Argument falsch ist; `Next:` nennt das Programm `organization`, also `node dist/organization/ci/index.js`                                                             |
| `retry` | GitHub nicht antwortete, beschäftigt war oder am Ende der Wartezeit noch eine Konfiguration anwendete                                                                     |
| `ask`   | GitHub eine Anfrage ablehnte oder eine Prüfung von `setup` fehlschlug                                                                                                     |
| `bug`   | `setup` eine Ausnahme warf oder GitHubs Antwort eine Form hat, die `setup` nicht erwartet; ohne Zeile nach `Next:` ist unbekannt, welche Einstellungen geschrieben wurden |

## Von dir im Browser erledigt

Eine GitHub App handelt unter eigenem Namen, in den Repositorys, in denen du sie installierst. Code
kann keine App und keinen Schlüssel dafür anlegen, und der Schlüssel geht nie durch `setup`, also
erledigst du das. Zwei Apps sind beteiligt:

| App                                                   | Gebraucht von                                                                 | Ihre Secrets                                                                                |
| :---------------------------------------------------- | :---------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------ |
| die Merge-App                                         | dependabot-auto-merge, und `setup`, das ihre App-Id nimmt                     | Dependabot-Secrets ([warum](../dependabot-auto-merge/REFERENCE.de.md#die-workflow-dateien)) |
| eine App für Workflows, die einen Pull Request öffnen | jeder solche Workflow, da sein eigenes `GITHUB_TOKEN` keinen mehr öffnen darf | Actions-Secrets                                                                             |

In honeyglass, als Beispiel:

| App                                | App-Id  | Installation                                                                              | Secrets                                                                |
| :--------------------------------- | :------ | :---------------------------------------------------------------------------------------- | :--------------------------------------------------------------------- |
| `honeyglass-dependabot-auto-merge` | 6112728 | [190376848](https://github.com/organizations/honeyglass/settings/installations/190376848) | `DEPENDABOT_AUTO_MERGE_CLIENT_ID`, `DEPENDABOT_AUTO_MERGE_PRIVATE_KEY` |
| `honeyglass-baseline-update`       | 6120786 | [190564996](https://github.com/organizations/honeyglass/settings/installations/190564996) | `BASELINE_UPDATE_CLIENT_ID`, `BASELINE_UPDATE_PRIVATE_KEY`             |

Die Schritte, einmal pro App:

1. [Lege die App an](https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/registering-a-github-app)
   in den Settings deiner Organisation unter Developer settings → GitHub Apps → New GitHub App:
   Webhook aus, nur auf diesem Account installierbar, Repository-Rechte Contents und Pull requests,
   beide Lesen und Schreiben.
2. [Installiere sie](https://docs.github.com/en/apps/using-github-apps/installing-your-own-github-app)
   über die Settings der App → Install App → deine Organisation → Only select repositories. Wähle
   die Repositorys, die sie brauchen. Ein Repository, in dem sie nicht installiert ist, gibt ihr
   kein Token.
3. [Erzeuge ihren privaten Schlüssel](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/managing-private-keys-for-github-apps)
   in den Settings der App unter Credentials → Key pairs. Der Browser lädt ihn als `.pem`-Datei
   herunter.
4. Setze die Secrets aus der Client-ID der App und der `.pem`, für die Repositorys der Installation,
   durch Kommas getrennt. `rm` löscht den Schlüssel erst, wenn das Hochladen geklappt hat. Für die
   zweite App nimm die Namen, die dein Workflow liest:

```sh
gh secret set DEPENDABOT_AUTO_MERGE_CLIENT_ID --org <org> --app dependabot \
  --visibility selected --repos '<repositories>' --body '<client id>'
gh secret set DEPENDABOT_AUTO_MERGE_PRIVATE_KEY --org <org> --app dependabot \
  --visibility selected --repos '<repositories>' < ~/Downloads/<key>.pem && rm ~/Downloads/<key>.pem

gh secret set BASELINE_UPDATE_CLIENT_ID --org <org> --app actions \
  --visibility selected --repos '<repositories>' --body '<client id>'
gh secret set BASELINE_UPDATE_PRIVATE_KEY --org <org> --app actions \
  --visibility selected --repos '<repositories>' < ~/Downloads/<key>.pem && rm ~/Downloads/<key>.pem
```

Ein Repository, das du einer App später hinzufügst, braucht die Schritte 2 und 4 erneut: die
Installation und das Repository in `--repos` jedes Secrets.

## Als Paket

Das Paket `@honeyglass/actions` exportiert die drei Rulesets als Daten, in der Form, die GitHubs API
annimmt. Es schreibt selbst nichts.

```ts
import { rulesetsOf } from '@honeyglass/actions/organization';

const [main, tags, dependabot] = rulesetsOf({ merge: mergeAppId, dependabot: dependabotAppId });
```

`merge` ist die ID der Merge-App, und `dependabot` die ID der GitHub App von Dependabot. Neben
`rulesetsOf` exportiert das Paket `ORGANIZATION_ADMIN`, den Bypass der Rolle Admin der Organisation,
und `Ruleset`, den Typ eines Rulesets. Die Exporte stehen in [`index.ts`](index.ts).
