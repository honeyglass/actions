# Dependabot-auto-merge: Referenz

Die Details hinter dem [README](README.de.md). Lies zuerst das README. Jeder Abschnitt hier
beantwortet eine Frage und lässt sich allein lesen.

- [Welche Pull Requests gemergt werden](#welche-pull-requests-gemergt-werden)
- [Die Lockfile-Regel](#die-lockfile-regel): Updates von npm-Paketen
- [Die Actions-Regel](#die-actions-regel): Updates von GitHub Actions
- [Wer mergt](#wer-mergt)
- [Die Workflow-Dateien](#die-workflow-dateien)
- [Der tägliche Re-Run](#der-tägliche-re-run)
- [Die Einstellungen des Repositorys](#die-einstellungen-des-repositorys)
- [Wenn ein Run fehlschlägt](#wenn-ein-run-fehlschlägt)

## Welche Pull Requests gemergt werden

Ein Pull Request wird gemergt, wenn alle vier Punkte gelten. Alles andere wartet auf dich.

- **Autor**: Dependabot hat ihn gegen den Default-Branch geöffnet und seinen Head gepusht, von
  einem Branch unter `dependabot/` des Repositorys selbst.
- **Commit**: Er enthält einen Commit, den von Dependabot, den GitHub verifiziert hat.
- **Dateien**: Er ändert nur `package.json`- und `pnpm-lock.yaml`-Dateien, oder nur
  `action.yml`-Dateien. Die erste Art beurteilt die Lockfile-Regel, die zweite die Actions-Regel.
- **Checks**: Jeder Check, den der Default-Branch verlangt, ist grün.

Der Kopf von [`core/verdict.ts`](core/verdict.ts) listet jeden Fall, der wartet.

## Die Lockfile-Regel

Ein Lockfile, `pnpm-lock.yaml`, hält die genaue Version jedes Pakets fest: die Pakete, die du in
`package.json` nennst, und die, von denen diese Pakete abhängen. Der Check vergleicht das
Lockfile vor und nach dem Pull Request und beurteilt jede Version, die neu hineinkommt.

**Was durchgeht**

- **Eine Patch- oder Minor-Version.** Jede neue Version wird mit der höchsten Version desselben
  Pakets unter ihr verglichen, nach npms Caret-Bereich. 0.3.1 auf 0.4.0 zählt als Major-Version.
- **Ein Paket, das du selbst nennst**, geht nur als Patch oder Minor zwischen zwei Releases
  durch. Ein Prerelease wartet, auch `1.2.3-rc.1` auf `1.2.3-rc.2`.
- **`package.json`** darf nur Werte von `dependencies`, `devDependencies` und
  `optionalDependencies` ändern, jeden auf die Angabe, die sein Lockfile festhält.

**Was die npm-Registry gefragt wird**

Ein Paket, das neu im Lockfile ist, und jede neue Version eines Pakets, das es schon enthält,
wird zusätzlich danach beurteilt, was registry.npmjs.org liefert: seine Maintainer, sein
Publisher, seine Provenance und sein Alter. Der Check liest die Registry ohne Token. Er prüft die
Signatur einer Provenance-Angabe nicht. Eine Version, deren Publisher keine der gehaltenen Versionen veröffentlicht hat, wartet, weil sie
Code einer Partei ist, der das Lockfile nie vertraut hat. Eine, deren Provenance eine andere Quelle
nennt, wartet ebenso, weil ein gestohlenes Account-Token ohne Provenance oder mit Provenance aus
einem anderen Repository veröffentlicht.

`npm_config_registry` darf nur registry.npmjs.org oder einen Server auf 127.0.0.1 nennen. Jeder
andere Wert lässt den Check fehlschlagen, sobald er die Registry liest.

**Wenn ein Paket seine eigenen Abhängigkeiten mitbringt**

Ein Beispiel: Du nutzt Paket A, und A braucht Paket B. Dependabot hebt A von 1.2.0 auf 1.3.0. Das
neue A braucht B in 3.0.0 statt 2.5.0. Für B ist das eine Major-Version, die allein warten würde.
Aber B kommt nur wegen A mit, und A selbst macht einen erlaubten Schritt. Also geht der Schritt
durch. Die neue Version von B wird trotzdem nach den Registry-Angaben oben beurteilt.

```text
 Dependabot hebt A (1.2.0 auf 1.3.0)
        │
        ▼
 Ist der Schritt von A erlaubt? ──── nein ───▶ der Pull Request wartet auf dich
        │ ja
        ▼
 Bringt A eine Abhängigkeit B mit, die einen größeren Schritt macht?
        │ nein                      │ ja
        ▼                           ▼
   A geht durch              B kommt mit A mit ───▶ der Schritt von B geht auch durch
```

Sechs solche Fälle sind erlaubt. Die Ausgabe des Checks nennt den Fall. Keiner davon gilt für
ein Paket, das du selbst in `package.json` nennst.

| Name               | Was durchgeht                                                                                                              |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| `held-version`     | A braucht neu eine Version, die das Lockfile schon enthält                                                                 |
| `alias`            | dasselbe unter einem Alias-Namen                                                                                           |
| `held-name`        | A braucht neu eine Patch- oder Minor-Version eines Pakets, das das Lockfile schon enthält                                  |
| `consumer-move`    | eine Abhängigkeit von A macht einen größeren Schritt: eine Major, eine 0.x-Minor, eine 0.0.x-Version oder einen Prerelease |
| `same-maintainers` | A bringt ein Paket mit, das neu im Lockfile ist und dessen Maintainer alle auch A pflegen                                  |
| `release-age`      | A bringt ein Paket mit, das neu im Lockfile ist und dessen Version seit 14 Tagen öffentlich ist                            |

Die letzten drei gelten nur, wenn A selbst um Patch oder Minor weitergeht oder seinerseits durch
einen dieser Fälle durchgeht. `same-maintainers` verlangt außerdem, dass beide Versionen in ihrer
Provenance dasselbe Quell-Repository nennen, oder dass keine eine hat.

**Was nicht von selbst gemergt wird**

In diesen Fällen mergt der Check nicht. Der Pull Request bleibt offen, bis du ihn mergst oder
schließt:

- Eine Version ist niedriger als jede Version des Pakets im Lockfile.
- Ein Paket, das du selbst nennst, geht um eine Major, eine 0.x-Minor oder eine 0.0.x-Version
  weiter, oder auf einen Prerelease oder von einem weg.
- Ein Paket behält seine Version, bekommt aber eine Abhängigkeit mit einem Major-Schritt oder ein
  neues Paket.
- Die Registry weiß zu wenig über eine neue Version (ein neuer Publisher, eine fehlende
  Provenance oder andere Maintainer), und die Version ist jünger als 14 Tage.
- Die Registry liefert keine Version mit der Integrity des Lockfiles, ihrer Prüfsumme. Das gilt
  in jedem Alter.

Die 14 Tage hier sind eine andere Zeit als die 3 Tage von `minimumReleaseAge`
([Die zwei Wartezeiten](README.de.md#die-zwei-wartezeiten)).

> [!WARNING]
> Nichts beurteilt eine wartende Version neu, wenn sie 14 Tage alt wird. Das tut nur ein Re-Run
> des Auto-Merge-Runs oder Dependabots nächster Pull Request für dasselbe Update. Ein
> Sicherheitsupdate mit so einer Version wartet also auf dich.

Die Regel steht in [`core/lockfile.ts`](core/lockfile.ts) und
[`core/manifest.ts`](core/manifest.ts).

## Die Actions-Regel

Eine `action.yml` nennt andere Actions per Commit-Id, mit der Version in einem Kommentar:

```yaml
uses: actions/checkout@<commit> # v4.2.2
```

Dependabot hebt so einen Pin auf ein neueres Release. Die Actions-Regel beurteilt einen Pull
Request, dessen geänderte Dateien alle `action.yml`- oder `action.yaml`-Dateien außerhalb von
`.github/workflows/` sind.

- **Zeilen**: Die Datei darf sich nur in solchen `uses`-Zeilen eines Steps unter `runs.steps`
  unterscheiden, und jede Zeile nennt vorher und nachher dieselbe Action
  ([`core/pin.ts`](core/pin.ts)).
- **Liste**: Die Action steht auf `ALLOWED_ACTIONS` in [`core/verdict.ts`](core/verdict.ts):
  `actions/checkout`, `actions/setup-node`, `actions/upload-artifact`,
  `actions/download-artifact` und `actions/github-script`. Nur du erweiterst die Liste.
- **Schritt**: eine Patch- oder Minor-Version.
- **Angaben von GitHub**: Der Tag jeder Version nennt ihren gepinnten Commit. Der neue Commit
  liegt auf dem Default-Branch der Action, und seine `action.yml` nennt als `runs.using` `node20`
  oder `node24`, eine JavaScript-Action. Ihr Release nennt diesen Tag und ist weder Draft noch
  Prerelease. GitHub hält das Release unveränderlich (immutable), und es ist seit 14 Tagen
  öffentlich.

Eine Angabe, die GitHub mit 404 beantwortet, lässt das Update warten. Jede andere Antwort, die
der Check nicht lesen kann, lässt den Check fehlschlagen. Eine Composite- oder Docker-Action kann Code laden,
den ihre Commit-ID nicht festlegt, deshalb geht nur eine JavaScript-Action durch. Nur der Tag
eines unveränderlichen Release lässt sich nicht verschieben, also datiert nur seine
Veröffentlichung den Commit. Die 14 Tage geben Zeit, ein schlechtes Release zu finden, weil eine
Action ihre Pakete bündelt, wo die Lockfile-Regel sie nicht sieht.

> [!WARNING]
> Ein Update einer Action in einer Workflow-Datei wird nie von selbst gemergt: Die Merge-App hat
> keine Workflows-Berechtigung.

> [!WARNING]
> Ein Release, das jünger als 14 Tage ist, wartet, und nichts beurteilt es neu, wenn es 14 Tage
> alt wird. Dependabots Cooldown von 14 Tagen in `.github/dependabot.yml` öffnet den Pull Request
> erst, wenn er gemergt werden kann.

> [!WARNING]
> Eine Action, deren Releases GitHub nicht unveränderlich hält, wartet bei jedem Update. Das
> entscheiden ihre Maintainer.

## Wer mergt

Zwei Jobs teilen sich die Arbeit, damit der Code, der Pakete liest, nie das Recht zu mergen hat.

- **Der Check-Job** führt [`check`](check/action.yml) aus. Er führt npm-Code aus, mit dem
  Nur-Lese-Token des Jobs und ohne Secret. Er entscheidet, und er wartet auf CI.
- **Der Merge-Job** führt [`merge`](merge/action.yml) auf einer eigenen Maschine aus, auf der
  kein npm-Code lief. Er hat den Schlüssel der Merge-App und mergt nur mit `gh`.

Neben einem Organisations-Admin, der beide Rulesets umgeht, kann nur die Merge-App mergen, eine
eigene GitHub App, und nur über einen Pull Request. Das Ruleset `main: only the person` der
Organisation lässt außer einem Organisations-Admin niemanden den Default-Branch ändern
([Die Rulesets](../organization/REFERENCE.de.md#die-rulesets)). Das Ruleset `main: required checks` des
Repositorys nennt keine App als Ausnahme, also wartet auch die Merge-App auf CI.

> [!WARNING]
> GitHubs eigenes Auto-Merge nutzt die Ausnahme der Merge-App nie, es würde also ewig warten.
> Stattdessen wartet der Check-Job selbst auf CI. Er läuft so lange wie das CI, auf das er
> wartet, höchstens 30 Minuten.

## Die Workflow-Dateien

Ein Workflow ist eine Datei in `.github/workflows/`. Sie sagt GitHub, was bei einem Ereignis
laufen soll, etwa bei einem neuen Pull Request. Für das Auto-Merge braucht ein Repository zwei
oder drei solche Dateien. Du schreibst sie nicht selbst, du kopierst die Vorlagen aus diesem
Repository.

| Datei                         | Läuft                                 | Was sie tut                                                           |
| ----------------------------- | ------------------------------------- | --------------------------------------------------------------------- |
| `dependabot-auto-merge.yml`   | bei jedem Pull Request von Dependabot | entscheidet und mergt (`check`, dann `merge`)                         |
| `dependabot-rerun.yml`        | einmal am Tag, oder von Hand          | startet fehlgeschlagene Runs einmal neu (`find-reruns`, dann `rerun`) |
| `dependabot-rerun-active.yml` | bei jedem Pull Request von Dependabot | prüft, dass der tägliche Workflow noch an ist (`rerun-active`)        |

**Öffentlich oder privat**

Die Vorlagen liegen in zwei Ordnern, einer für öffentliche und einer für private Repositorys.
Nimm den Ordner, der zur Sichtbarkeit deines Repositorys passt.

| Datei                         | Öffentlich                                                                | Privat                                                                     |
| ----------------------------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `dependabot-auto-merge.yml`   | [Vorlage](workflows/public/dependabot-auto-merge.yml)                     | [Vorlage](workflows/private/dependabot-auto-merge.yml), derselbe Text      |
| `dependabot-rerun.yml`        | [Vorlage](workflows/public/dependabot-rerun.yml), liest ohne Berechtigung | [Vorlage](workflows/private/dependabot-rerun.yml), braucht zwei Leserechte |
| `dependabot-rerun-active.yml` | [Vorlage](workflows/public/dependabot-rerun-active.yml)                   | keine                                                                      |

Der Grund für den Unterschied: Das Token eines Jobs liest die Pull Requests und Runs eines
öffentlichen Repositorys ohne Berechtigung, die eines privaten nur mit `actions: read` und
`pull-requests: read`. Und nur in einem öffentlichen Repository schaltet GitHub einen geplanten
Workflow nach 60 Tagen ohne Aktivität ab, deshalb gibt es die dritte Datei nur dort. In einem
privaten Repository schlägt sie vor jeder Anfrage fehl und sagt, dass du sie löschen sollst.

Drei Sicherungen halten diese Dateien so, wie sie sind:

- **Secrets**: Ein Workflow, den Dependabot startet, sieht nur Dependabot-Secrets. Deshalb sind
  Client-Id und Schlüssel der Merge-App, `DEPENDABOT_AUTO_MERGE_CLIENT_ID` und
  `DEPENDABOT_AUTO_MERGE_PRIVATE_KEY`, Dependabot-Secrets der Organisation.
- **Supply-Check**: Der [Supply-Check](../supply-check/README.de.md) lehnt jeden anderen Text unter
  diesen Dateinamen ab, und jede andere Datei, die eine dieser Actions nennt.
- **Workflow**: Das Programm oder Skript jeder Action läuft nur aus ihrer Workflow-Vorlage, in
  dem Repository, in dem der Job läuft. Es liest den Namen des Workflows aus
  `github.workflow_ref` und lehnt jeden anderen ab, vor jeder eigenen Anfrage
  ([SECURITY-REFERENCE.de.md](../SECURITY-REFERENCE.de.md#die-dependabot-workflow-dateien)). In `merge` wird das Token der App erzeugt, bevor das Skript
  ablehnt. Es bleibt in der Action und wird widerrufen, wenn der Job endet.

> [!WARNING]
> Der Schlüssel der Merge-App ist ein Dependabot-Secret der Organisation. Jede Workflow-Datei,
> die ein Dependabot-Ereignis startet, kann ihn lesen und nutzen, ohne eine Action von
> honeyglass/actions. Weder der Supply-Check noch die Actions sehen so eine Nutzung.

## Der tägliche Re-Run

pnpm installiert keine Version, die jünger als drei Tage ist. Das sagt die Einstellung
`minimumReleaseAge` in `pnpm-workspace.yaml`. Ein Sicherheitsupdate kommt aber sofort, mit der
ersten Version, die den Alert behebt, egal wie jung. Dann schlägt `pnpm install` in CI fehl, und
nichts startet CI noch einmal. Der Rerun-Workflow tut es, allein nach der Zeit.

- **Wann**: beim ersten täglichen Run, nachdem `minimumReleaseAge` seit dem Anlegen des ersten
  Runs des Commits vergangen ist. Das Alter ist das, das der Supply-Check für das Repository
  erlaubt.
- **Was, zuerst**: die fehlgeschlagenen Jobs jedes Runs neben dem Auto-Merge-Run, der beim ersten
  Versuch fehlschlug.
- **Was, danach**: der Auto-Merge-Run, damit der Check CI so liest, wie es jetzt steht. Das
  passiert nur, wenn der Auto-Merge-Run beim ersten Versuch grün war, jeder andere Run
  erfolgreich ist und einer davon in einem Re-Run erfolgreich wurde, der nach ihm startete.
- **Einmal**: Ein Run wird nur bei seinem ersten Versuch neu gestartet, egal woran er scheiterte.
  Ein Re-Run, den GitHub ablehnt, hält keinen anderen auf.

Diese warten auf dich: ein Run, der als `cancelled` oder `timed_out` endete, ein Auto-Merge-Run,
der fehlschlug, und ein Run, den schon jemand von Hand neu gestartet hat.

**Zwei Prüfungen, bevor etwas neu gestartet wird**

- **Sichtbarkeit**: `find-reruns` schlägt fehl, wenn GitHubs Einträge zu den Workflow-Dateien
  nicht zur Sichtbarkeit des Repositorys passen. Dann wird an dem Tag nichts neu gestartet.
- **Abgeschaltet**: In einem öffentlichen Repository schaltet GitHub einen geplanten Workflow
  nach 60 Tagen ohne Aktivität ab. Deshalb schlägt bei jedem Pull Request von Dependabot
  [`rerun-active`](rerun-active/action.yml) fehl, wenn GitHub `dependabot-rerun.yml` nicht
  `active` nennt. Sein fehlgeschlagener Run wird mit den fehlgeschlagenen Runs von CI neu
  gestartet, sobald der Rerun-Workflow wieder an ist.

**Die Rechte der zwei Jobs**

| Job     | Öffentliches Repository                 | Privates Repository                     |
| ------- | --------------------------------------- | --------------------------------------- |
| `find`  | keine Berechtigung                      | `pull-requests: read`, `actions: read`  |
| `rerun` | `actions: write`, `pull-requests: read` | `actions: write`, `pull-requests: read` |

`actions: read` liest jeden Workflow, Run und Job des Repositorys mit ihren Logs, Artefakten und
Caches, seine Concurrency-Gruppen, seine Environments mit ihren Branch-Regeln und Schutzregeln,
und die Anpassung des OIDC-Subject-Claims. `actions: write` ist das Recht, das GitHub für einen
Re-Run verlangt. `rerun` hat es auf einer eigenen Maschine. In einem öffentlichen Repository
wurde gemessen, dass die Lesezugriffe von `find` unter `permissions: {}` beantwortet werden.

Die Regel steht in [`core/reruns.ts`](core/reruns.ts), ihre Sicherungen in
[SECURITY-REFERENCE.de.md](../SECURITY-REFERENCE.de.md#re-runs).

> [!WARNING]
> Der Rerun-Workflow erkennt den Auto-Merge-Run an seinem Dateinamen,
> `.github/workflows/dependabot-auto-merge.yml`. Unter jedem anderen Namen zählt er als ein
> weiterer CI-Run: Sein Fehlschlag wird neu gestartet wie der von CI, und er wird nie neu
> gestartet, nachdem CI grün wurde.

> [!WARNING]
> Ein Re-Run läuft mit der Workflow-Version und den Pins seines ersten Runs, nicht mit denen, die
> jetzt auf dem Default-Branch stehen.

> [!WARNING]
> Einem privaten Repository, das öffentlich wird, fehlt `dependabot-rerun-active.yml`. Sein
> tägliches `find` schlägt fehl, bis die Datei da ist. Ein öffentliches Repository, das privat
> wird, behält die Datei. Sein tägliches `find` schlägt fehl, bis du sie löschst.

Zu dieser letzten Warnung: GitHub führt zu jeder Workflow-Datei einen Eintrag. Wo es gemessen
wurde, hatte eine Datei, die vom Default-Branch gelöscht wurde, nach diesem Push keinen Eintrag
mehr. Eine Datei, die nur auf einem anderen Branch lief, behält einen Eintrag, den GitHub
`active` nennt.

Nicht in einem Run gemessen: der `find`-Job eines privaten Repositorys ohne seine zwei Rechte,
und, unter `permissions: {}`, eine Liste mit einem offenen Pull Request sowie die Antwort für
einen Workflow, zu dem GitHub keinen Eintrag führt.

## Die Einstellungen des Repositorys

`setup` sagt GitHub, welche CI-Jobs grün sein müssen, bevor ein Pull Request gemergt wird. Führe
es einmal pro Repository aus, mit dem Token eines Organisations-Admins:

```sh
GITHUB_TOKEN=$(gh auth token) node dist/dependabot-auto-merge/ci/index.js \
  setup honeyglass/oriko -- 'checks (ubuntu-latest)'
```

Es legt das Ruleset `main: required checks` an oder ersetzt das mit diesem Namen. Nenne jeden
Check so, wie GitHub den Job nennt, mit seinen Matrix-Werten. Jeder Check ist an die GitHub
Actions App gebunden. `setup` schreibt nichts, wenn GitHub die Liste der Rulesets bei einer vollen Seite abgeschnitten
haben kann oder `main: required checks` zweimal nennt, und hält an, wenn GitHub das Ruleset anders
hält als gesendet.

> [!WARNING]
> Das Ruleset verlangt nur die Checks, die du genannt hast. Ein Job, der später zu `ci.yml`
> dazukommt, oder ein neuer Matrix-Wert hält einen Merge nicht auf, bis du `setup` mit der neuen
> Liste noch einmal ausführst.

## Wenn ein Run fehlschlägt

Ein Run ist eine Ausführung eines Workflows auf GitHub, zu sehen im Tab „Actions" des
Repositorys. Zwei sind hier wichtig: der Auto-Merge-Run bei jedem Pull Request von Dependabot und
der tägliche Run des Rerun-Workflows.

- **`no merge, left to the person`**: Der Auto-Merge-Run ist grün und nichts wird gemergt. Die
  Zeile nennt den ersten Grund.
- **Der Check schlägt beim Lesen fehl**: Die Registry oder GitHub antwortet nicht rechtzeitig,
  schlägt fehl, leitet weiter oder antwortet etwas, das der Check nicht lesen kann. Der
  Rerun-Workflow startet einen fehlgeschlagenen Auto-Merge-Run nie neu. Du startest ihn neu, oder
  Dependabots nächster Pull Request für dasselbe Update wird neu beurteilt.
- **Das Warten läuft ab**: Starte den Job neu, sobald CI fertig ist.
- **Kein Ruleset verlangt einen Check**: Führe `setup` aus.
- **`rerun-active` schlägt fehl**: Schalte zuerst den Rerun-Workflow mit dem `gh workflow enable`
  an, das die Meldung nennt, dann starte den Job neu. Bei einem 404 füge zuerst
  `dependabot-rerun.yml` hinzu.
- **Das tägliche `find` schlägt fehl**: Bring die Workflow-Dateien auf den Stand des Ordners, den
  die Meldung nennt, oder führe das `gh workflow enable` aus, das sie nennt. In einem privaten
  Repository kann ein abgelehnter Lesezugriff heißen, dass dem `find`-Job `actions: read` oder
  `pull-requests: read` fehlt.
- **Ein Run, den du von Hand neu gestartet hast, schlägt wieder fehl**: Starte ihn noch einmal
  neu, denn der Workflow startet einen Run nur einmal neu. Ein `rerun-active`-Run, der vor
  `gh workflow enable` neu gestartet wurde, schlägt wieder fehl und hält den Auto-Merge-Run auf,
  bis du ihn noch einmal neu startest.
