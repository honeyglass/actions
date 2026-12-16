# Organization

`setup` schreibt die Sicherheitseinstellungen deiner GitHub-Organisation in einem Lauf: wer
einen Default-Branch oder einen Tag ändern darf, was das Token eines Workflows von GitHub Actions
darf und welche Sicherheitsfunktionen von GitHub an sind. Du startest es als Admin der
Organisation, und jeder Lauf stellt eine Einstellung, die es schreibt, wieder her, wenn sie von Hand geändert wurde.

Seine drei Rulesets, GitHubs Regeln dafür, wer einen Branch oder einen Tag ändern darf, decken jedes
Repository der Organisation ab, auch ein neues, so wartet kein Repository auf ein eigenes Setup.

## Voraussetzungen

Hier stehen zwei Arten von Punkten: was `setup` zum Laufen braucht, und was du vor dem ersten Lauf
prüfst.

Zum Laufen braucht `setup`:

- **Das Token eines Admins der Organisation**: `setup` schreibt damit die Einstellungen der
  Organisation. Das Token von `gh` braucht die Scopes `admin:org` und `repo`.
- **Die App-Id der Merge-App**, der GitHub App, mit der
  [dependabot-auto-merge](../dependabot-auto-merge/README.de.md) mergt, das Werkzeug dieses
  Repositorys, das die Pull Requests von Dependabot mergt, GitHubs Bot, der Updates vorschlägt: `setup` nennt sie im
  Ruleset des Default-Branches, so darf die App über einen Pull Request in diesen Branch mergen.
  `setup` lehnt einen Befehl ohne die Id ab.

Vor dem ersten Lauf prüfst du die Workflows jedes Repositorys, die Dateien, die GitHub Actions
ausführt. `setup` läuft auch ohne diese Prüfungen, aber zwei Einstellungen, die es schreibt,
stoppen danach einen Workflow, der nicht vorbereitet ist:

- **Jeder Workflow nennt jede Action mit einem vollen Commit-SHA.** `setup` schaltet "Require
  actions to be pinned to a full-length commit SHA" ein, und GitHub startet danach keinen Workflow,
  der eine Action per Tag oder Branch nutzt.
- **Jeder Workflow, der einen Pull Request öffnet, tut das mit dem Token einer GitHub App.**
  `setup` schaltet "Allow GitHub Actions to create and approve pull requests" aus, und das eigene
  `GITHUB_TOKEN` eines Workflows darf danach keinen mehr öffnen oder genehmigen. Die Einstellung
  begrenzt nur dieses Token: Das Token einer App öffnet weiter Pull Requests.

## Installation

Du richtest eine Organisation einmal ein, in drei Schritten:

1. **Merge-App**: Leg die App im Browser an, denn Code kann keine GitHub App anlegen; Schritt 3
   braucht ihre App-Id ([Von dir im Browser erledigt](REFERENCE.de.md#von-dir-im-browser-erledigt)).
2. **Workflows**: Mach die zwei Prüfungen aus "Voraussetzungen" in jedem Repository.
3. **`setup`**: Starte es in einem Checkout von honeyglass/actions, nach
   `pnpm install --frozen-lockfile --ignore-scripts` ([Der Befehl](REFERENCE.de.md#der-befehl)):

```sh
GITHUB_TOKEN=$(gh auth token) node dist/organization/ci/index.js setup <org> <app id>
```

Starte es erneut nach einer Änderung an einer Einstellung, die es schreibt, und nachdem sich die
Sichtbarkeit eines Repositorys geändert hat
([Wenn sich die Sichtbarkeit eines Repositorys ändert](REFERENCE.de.md#wenn-sich-die-sichtbarkeit-eines-repositorys-ändert)).

`setup` kommt auch als Programm `organization` des Pakets `@honeyglass/actions`, das die drei
Rulesets als Daten exportiert ([Als Paket](REFERENCE.de.md#als-paket)).

## Ein Beispiel

Ein Admin der Organisation honeyglass startet `setup` zum ersten Mal, mit der Id der Merge-App:

```sh
GITHUB_TOKEN=$(gh auth token) node dist/organization/ci/index.js setup honeyglass 6112728
```

1. `setup` schreibt jede Einstellung, gibt dann eine Zeile je Einstellung aus und endet mit 0.
2. Die erste Zeile lautet `honeyglass: ruleset "main: only the person" created`. The person ist ein
   Admin der Organisation: du.
3. Ein späterer Lauf gibt dort `replaced` aus.

Hätte GitHub zwei Rulesets dieses Namens gelistet, würde `setup` nichts schreiben, eine Ablehnung,
seine Meldung, wenn es anhält, ausgeben, die das sagt, und mit 2 enden.

## Was `setup` schreibt

| Einstellung                                                     | Nach einem Lauf                                                                                                                                                                  |
| :-------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Ruleset](REFERENCE.de.md#die-rulesets) `main: only the person` | GitHub verweigert ein Update, ein Löschen und einen Force-Push eines Default-Branches, außer durch einen Admin der Organisation und durch die Merge-App über einen Pull Request. |
| Ruleset `tags: only the person`                                 | GitHub verweigert das Anlegen, Update und Löschen eines Tags, außer durch einen Admin der Organisation.                                                                          |
| Ruleset `dependabot: only Dependabot`                           | GitHub verweigert das Anlegen und Update eines Branches unter `dependabot/`, außer durch Dependabot.                                                                             |
| [GitHub Actions](REFERENCE.de.md#github-actions)                | Das Token eines Workflows schreibt nur dort, wo seine Datei es unter `permissions:` verlangt, und die zwei Einstellungen aus "Voraussetzungen" gelten.                           |

## Die zwei Code Security Configurations

Eine Code Security Configuration ist ein benannter Satz von GitHubs Sicherheitsfunktionen. Secret
Scanning findet Schlüssel und Tokens, die in ein Repository gepusht wurden; Push Protection
blockiert einen Push, der eines enthält.

| Konfiguration                            | `dependabot: alerts and security updates`                                               | `public: dependabot and secret scanning`                                        |
| :--------------------------------------- | :-------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------ |
| Gilt für                                 | jedes private oder interne Repository, das angelegt wird, nachdem sie der Default wurde | jedes Repository, das bei einem Lauf öffentlich ist, und jedes neue öffentliche |
| Dependabot-Alerts und Security Updates   | enabled                                                                                 | enabled                                                                         |
| Secret Scanning, Push Protection         | disabled                                                                                | enabled                                                                         |
| Generic Patterns, etwa private Schlüssel | disabled                                                                                | enabled                                                                         |
| Private Vulnerability Reporting          | wie jedes Repository es hat                                                             | enabled                                                                         |
| Der Owner eines Repositorys ändert das   | nein: enforced                                                                          | nein: enforced                                                                  |

Ein privates oder internes Repository, das es vorher schon gab, behält seine eigenen Einstellungen,
außer es hält noch die öffentliche Konfiguration
([Dependabot-Alerts und Security Updates](REFERENCE.de.md#dependabot-alerts-und-security-updates)).
Secret Scanning einzuschalten scannt die ganze Git-History eines Repositorys, also kann der erste
Lauf Alerts für Secrets auslösen, die vorher gepusht wurden
([Secret Scanning in öffentlichen Repositorys](REFERENCE.de.md#secret-scanning-in-öffentlichen-repositorys)).

## Die drei Zahlen

| Zahl                  | Gilt für                                                                                                                                                                                    | Geändert durch  |
| :-------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :-------------- |
| 5000 ms (5 Sekunden)  | die Zeit zwischen zwei Prüfungen, während `setup` auf GitHub wartet                                                                                                                         | `--interval-ms` |
| 300000 ms (5 Minuten) | jedes einzelne Warten, nicht den ganzen Lauf, der mehrere hat                                                                                                                               | `--timeout-ms`  |
| 100                   | 100 oder mehr Rulesets, Konfigurationen (GitHubs eigene mitgezählt), öffentliche Repositorys oder Repositorys einer Konfiguration: `setup` lehnt ab, da eine spätere Seite mehr halten kann | keine Option    |

## Der Ablauf

```text
 1 protect          2 restrict          3 configure         4 attach            5 reserve

 rulesets for ──▶   GitHub        ──▶   two code      ──▶   public        ──▶   ruleset for
 the default        Actions             security            configuration       Dependabot's
 branch and tags    settings            configurations      to every public     branches
                                                            repository
```

1. **Protect** (schützen): `setup` schreibt die Rulesets für den Default-Branch und für Tags.
2. **Restrict** (beschränken): Es schreibt die Einstellungen von GitHub Actions.
3. **Configure** (konfigurieren): Es legt beide Konfigurationen an oder aktualisiert sie und macht
   jede zum Default für neue Repositorys ihrer Sichtbarkeit.
4. **Attach** (anhängen): Es hängt die öffentliche Konfiguration an jedes öffentliche Repository und
   wartet, bis GitHub sie in jedem durchsetzt.
5. **Reserve** (reservieren): Es schreibt das Ruleset für Dependabots Branches zuletzt, so hält eine
   Ablehnung davon keine Einstellung davor zurück.

Nach jedem Ruleset und jeder Konfiguration prüft `setup`, dass GitHub hält, was es gesendet hat.
Jeder Schritt im Detail: [Wie setup schreibt](REFERENCE.de.md#wie-setup-schreibt).

## Wenn etwas fehlschlägt

Eine Ablehnung ist, was `setup` auf stderr ausgibt, wenn es anhält. Die Zeile, die mit `Refused`
beginnt, sagt warum, `Next:` sagt, was zu tun ist, die Zeile danach nennt, wo vorhanden, die
Einstellungen, die vorher geschrieben wurden, und `Cause:`, wo vorhanden, hält GitHubs Antwort oder
den Fehler. Die Einstellungen nach der Ablehnung sind nicht geschrieben, und ein neuer Lauf schreibt
sie alle. Nach `Refused (bug)` ohne die Zeile der geschriebenen Einstellungen ist unbekannt, welche
geschrieben wurden.

| Du siehst …                           | Tu das                                                                                                                                 |
| :------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------- |
| `Refused (fix)`                       | Ein Argument ist falsch: Starte den Befehl so, wie `Next:` ihn zeigt.                                                                  |
| `Refused (retry)`                     | Starte `setup` erneut, wenn `Next:` es sagt, etwa sobald GitHub eine Konfiguration fertig angewendet hat.                              |
| `Refused (ask)` und `GitHub answered` | Lies `Cause:` und `Next:`; bei 401, 403 oder 404 prüf zuerst, dass das Token einem Admin der Organisation gehört und beide Scopes hat. |
| jedes andere `Refused (ask)`          | Tu, was `Next:` nennt.                                                                                                                 |
| `Refused (bug)`                       | Melde es bei honeyglass/actions mit dem `Cause:`.                                                                                      |
