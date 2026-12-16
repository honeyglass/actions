# Sicherheit

Diese Datei listet die Regeln, die dieses Repository vor Supply-Chain-Angriffen schützen. Ein
solcher Angriff ersetzt etwas, von dem ein Workflow abhängt, eine Action oder ein Paket, und nutzt
dann das Token, das der Workflow ihm gibt.

Ein Workflow ist eine Datei unter `.github/workflows/`, die GitHub sagt, welche Jobs laufen, und
ein Token ist der Schlüssel, mit dem ein Job das Repository lesen oder schreiben darf. Sechs
dokumentierte Angriffe auf GitHub Actions zwischen 2024 und 2026 folgten genau diesem Muster. Jede
Regel unten sagt, wovor sie schützt;
[SECURITY-REFERENCE.de.md](SECURITY-REFERENCE.de.md) enthält die Einzelheiten und die Grenzen jeder
Regel.

## Eine Schwachstelle melden

Öffne für eine Schwachstelle kein Issue. Melde sie privat, über
[das Formular dieses Repositorys](https://github.com/honeyglass/actions/security/advisories/new).
Nur du und die Personen, die das Repository betreuen, sehen die Meldung, bis der Fix
veröffentlicht ist.

## Ein Beispiel

Jemand bekommt Schreibzugriff auf das Repository einer Action, die dieses Repository nutzt, und
verschiebt ihren Tag `v7` auf einen Commit mit eigenem Code.

1. Ein Workflow, der die Action über ihren Tag nennt, `actions/checkout@v7`, führt beim nächsten
   Lauf diesen Code aus. So wurde `tj-actions/changed-files` im März 2025 übernommen.
2. Dieses Repository nennt die Action über eine Commit-ID: `actions/checkout@3d3c42e…`. Diese ID ist
   der Pin. Eine Commit-ID steht für genau einen Inhalt und lässt sich nicht verschieben.
3. Der Workflow führt also weiter den Code aus, den er vorher ausgeführt hat. Die Organisation
   honeyglass verweigert außerdem jede Action aus einem anderen Repository, die ein Workflow nicht
   über eine volle Commit-ID nennt.

Der umgekehrte Fall ist eine Änderung in diesem Repository selbst. Ein Pull Request führt seine
eigene Fassung jeder Workflow-Datei aus. Ein Pull Request, der den Supply-Check aus `ci.yml`
entfernt, besteht die CI also trotzdem. Nur ein Organisations-Admin kann einen Pull Request mergen,
der eine Workflow-Datei ändert, also muss der Admin die Änderung vor dem Merge lesen.

## Was dieses Repository schützt

### Pins

| Regel                                                                                          | Schützt vor                                                   | Steht in                                      |
| :--------------------------------------------------------------------------------------------- | :------------------------------------------------------------ | :-------------------------------------------- |
| Jede Action aus einem anderen Repository ist auf eine volle Commit-ID gepinnt                  | einem verschobenen Tag, der fremden Code ausführt             | Workflows, `action.yml`-Dateien, Organisation |
| Jedes Paket ist auf eine exakte Version gepinnt, ein Paket von GitHub auf eine volle Commit-ID | einem neuen Release, das ungesehen in eine Installation kommt | `package.json`                                |
| pnpm ist mit dem Hash seines Downloads gepinnt                                                 | einem ausgetauschten pnpm-Download                            | `package.json`                                |
| Dependabot schlägt neue Pins vor, innerhalb derselben Major-Version                            | einem Pin, der keine Fixes mehr bekommt                       | `.github/dependabot.yml`                      |

### Die Installation

| Regel                                                                            | Schützt vor                                                                                                                    | Steht in              |
| :------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------- | :-------------------- |
| Jede Installation hält sich exakt an die Lockfile                                | einer Installation anderer Versionen, als die Lockfile festhält                                                                | CI                    |
| Keine Paketversion unter drei Tagen wird installiert                             | einem kompromittierten Release, das meist innerhalb von Stunden auffällt                                                       | `pnpm-workspace.yaml` |
| Keine Abhängigkeit führt ein Install-Skript aus, und keine pnpmfile wird geladen | Code, der während der Installation läuft                                                                                       | `pnpm-workspace.yaml` |
| Nur ein Paket aus `package.json` darf aus git oder von einer URL kommen          | einem Paket tief im Baum, das Code von einem Host holt, den niemand gewählt hat                                                | `pnpm-workspace.yaml` |
| Eine Version mit schwächerem Herkunftsnachweis lässt die Installation scheitern  | einem Release, das mit einem gestohlenen npm-Token veröffentlicht wurde, wenn frühere Releases einen stärkeren Nachweis hatten | `pnpm-workspace.yaml` |

Die Lockfile, `pnpm-lock.yaml`, hält die exakte Version und den Hash jedes Pakets fest.

### Workflows und Tokens

| Regel                                                                        | Schützt vor                                                                       | Steht in                |
| :--------------------------------------------------------------------------- | :-------------------------------------------------------------------------------- | :---------------------- |
| Jedes Workflow-Token kann lesen, nicht schreiben, außer ein Job braucht mehr | einem Token, das Code pusht, einen Tag verschiebt oder ein Release veröffentlicht | Workflows, Organisation |
| Kein Workflow-Token öffnet oder genehmigt einen Pull Request                 | Code in einem Job, der mit dem Workflow-Token eine Änderung zum Merge stellt      | Organisation            |
| Workflows starten bei `pull_request`, nie bei `pull_request_target`          | Code aus einem Fork, der mit schreibendem Token und den Secrets läuft             | Workflows               |
| `actions/checkout` lässt kein Token zurück                                   | einem späteren Schritt, der das Token aus `.git/config` liest                     | Workflows               |
| Kein Job bekommt ein Secret, außer dem Merge-Job                             | einem Schritt, der ein Secret stiehlt                                             | Workflows               |
| Die CI läuft nur unter Linux                                                 | keinem Angriff: sie hält die CI günstig und überall gleich                        | Supply-Check            |

### Branches, Tags und Dependabot

Dependabot ist der Bot von GitHub, der Pull Requests öffnet, um Pakete und Actions zu aktualisieren.

| Regel                                                                                                                                                                             | Schützt vor                                                                                                                                                              | Steht in              |
| :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------- |
| Nur ein Organisations-Admin und die Merge-App über einen Dependabot-Pull-Request, den ihr Check durchließ, ändern den Default-Branch; nur ein Admin ändert einen Tag              | einem gestohlenen Token, das Code auf `main` bringt oder einen Tag verschiebt                                                                                            | Organisation          |
| Nur Dependabot pusht auf einen Branch unter `dependabot/`                                                                                                                         | dem Commit einer anderen Person in einem Pull Request, der von selbst mergt                                                                                              | Organisation          |
| Ein Dependabot-Pull-Request mergt nur von selbst, wenn sein Check ihn durchlässt                                                                                                  | einem ungesehenen Merge eines Pakets von einem neuen Publisher oder aus einer neuen Quelle, oder einer Action, die nicht auf der Liste steht oder jünger als 14 Tage ist | dependabot-auto-merge |
| Eine bekannte Schwachstelle in einem Paket bekommt sofort einen Pull Request                                                                                                      | einem Fix, der auf das wöchentliche Update wartet                                                                                                                        | Organisation          |
| Öffentliche Repositories suchen nach Secrets, auch privaten Schlüsseln, und verweigern einen Push, der eines bringt, außer jemand mit Schreibrecht umgeht es mit einer Begründung | einem Token oder Schlüssel, der in die Historie gelangt                                                                                                                  | Organisation          |
| Öffentliche Repositories nehmen private Meldungen einer Schwachstelle an                                                                                                          | einer Schwachstelle, die vor ihrem Fix öffentlich wird                                                                                                                   | Organisation          |

## Was du selbst prüfst

| Was du tust                                                                                                            | Warum                                                                                                                                                                                                                                                                                                                |
| :--------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lies jede Änderung unter `.github/workflows/` und jede Workflow-Datei, die ein Pull Request hinzufügt, bevor du mergst | ein Pull Request führt seine eigene Fassung jeder Workflow-Datei aus: einer, der den Supply-Check-Schritt aus `ci.yml` entfernt, besteht die CI trotzdem, weil der Pflicht-Check auch ohne den Schritt besteht, und jede Workflow-Datei, die ein Dependabot-Ereignis startet, kann den Schlüssel der Merge-App lesen |
| Rufe keinen wiederverwendbaren Workflow auf; schreibe seine Schritte in die Datei                                      | die Commit-ID-Regel der Organisation gilt nicht für einen wiederverwendbaren Workflow, und der Supply-Check lässt jeden Job scheitern, der einen aufruft                                                                                                                                                             |
| Halte Secrets aus jedem Commit heraus, privat oder öffentlich                                                          | private Repositories haben kein Secret Scanning                                                                                                                                                                                                                                                                      |
| Wenn der Check `dependabot-rerun-active` scheitert, führe das `gh workflow enable` aus, das er nennt                   | GitHub schaltet den täglichen Re-run-Workflow in einem öffentlichen Repository nach 60 Tagen ohne Aktivität ab                                                                                                                                                                                                       |

## Wenn du einen Workflow schreibst

1. Pinne jede Action aus einem anderen Repository auf eine volle Commit-ID und schreibe ihre Version
   als Kommentar dazu. Kopiere die Dependabot-Workflow-Vorlagen unverändert, ohne Kommentar.
   [Pins](SECURITY-REFERENCE.de.md#pins)
2. Beginne die Datei mit `permissions: contents: read` und gib einem Job nur dort mehr, wo er es
   braucht. [Workflow-Tokens](SECURITY-REFERENCE.de.md#workflow-tokens)
3. Starte sie bei `pull_request`, nie bei `pull_request_target`.
   [Workflow-Tokens](SECURITY-REFERENCE.de.md#workflow-tokens)
4. Setze `persist-credentials: false` bei `actions/checkout`.
   [Workflow-Tokens](SECURITY-REFERENCE.de.md#workflow-tokens)
5. Gib keinem Job ein Secret. Ein Workflow, der einen Pull Request öffnen muss, nutzt eine eigene
   GitHub App, die nur auf diesem Repository installiert ist.
   [Secrets](SECURITY-REFERENCE.de.md#secrets)
6. Lass jeden Job auf `ubuntu-latest` laufen und rufe keinen wiederverwendbaren Workflow auf.
   [Runner](SECURITY-REFERENCE.de.md#runner)

Die Einstellungen der Organisation, darunter die drei Rulesets, schreibt das Programm
[organization](organization/README.de.md); seine [REFERENCE.de.md](organization/REFERENCE.de.md)
enthält die Schritte, die du im Browser machst.
