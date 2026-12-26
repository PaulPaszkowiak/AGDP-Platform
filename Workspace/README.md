# AGDP · Lokale Workspace-Anbindung 0.3.0

**Neues Spiel nach NEW_GAME_TASK.md: <Idee>**

Im AGDP-Stamm arbeiten. AGENTS.md, NEW_GAME_TASK.md, aktuellen Bootstrap-Checkpoint und Eintrag game-generator-local aus runtime/registry/local-tools.json prüfen. GameReady 0.2.0 bleibt der Generator. Diese Erweiterung verwendet dessen GameSpec unverändert und ergänzt die Anbindung, den Ersttest und den Wiederanlauf. Das lokale Paket liegt einmal in runtime/workspace-v0.3.0. Projekte speichern den Einstieg und Hash in Workspace.json. Die Quellen unter Platform/Workspace dienen der Entwicklung. Keine GitHub-, Installations- oder Veröffentlichungsaktion.

## Neuanlage

PowerShell 7 auf Windows, Node 24 mit node:sqlite und FTS5, lokales .NET und Godot. Die Spec ist eine Hashtable mit projectId, name, genre, concept, data, acceptance, platform (Windows x64), multiplayer (Bool), visibility (local), budgetEUR (Integer 0). Projekt- und Assetrecht, Ziel und MVP im Auftrag klären. Bei Multiplayer zunächst nur Serverordner. Keine echte Serverbereitstellung.

~~~powershell
$tool = Get-Content runtime/registry/local-tools.json -Raw | ConvertFrom-Json | Where-Object toolId -eq 'game-generator-local'
if ((Get-FileHash $tool.invocation).Hash -ne $tool.sha256) { throw 'Review' }
$plan = & $tool.invocation -Spec $spec
$plan.workspace
~~~

Unter der Bootstrap-Sperre mit Checkpoint vor und nach Anlage nur für beauftragte neue Spiele denselben Aufruf mit -Apply verwenden. 120 s Smoke-Timeout. Nur ready mit smoke PASS oder nachweislich unveränderter Bestand gilt als angelegt. Bei Abbruch Journal und Dateien abgleichen, dann mit identischer Spec wiederholen. Keine fremden Dateien überschreiben. Bei unklarer Änderung oder verwaister workspace-writer.lock zuerst PID und laufende Sitzungen prüfen. Die Sperre niemals während eines laufenden Schreibers entfernen.

## Folgeauftrag

Immer die CLI aus dem Projektpin verwenden. Das Beispiel nimmt die Projekt-ID in $id an. Die CLI antwortet mit JSON, bei Fehler mit Exit 1. Kein Netzwerk. Nur ein Schreiber. Pausenstatus auch bei Exit 0 beachten.

~~~powershell
$cli = (Get-Content "runtime/projects/$id/Workspace.json" -Raw | ConvertFrom-Json).entry
node $cli resume $id
node $cli catalog $id
node $cli context $id feature Step
node $cli context $id architecture K08 Server
node $cli error $id Fixture CS1002
node $cli finish $id Proof
~~~

Bei review-drift betroffene Dateien und Tests vor weiteren Änderungen abgleichen. Nur Ziel, GameSpec-Akzeptanz, letzte Entscheidung und die benötigten Treffer lesen. Beleg immer am aktuellen Pfad und Hash prüfen. Nach der Bearbeitung eine kurze Evidenz wie Docs/Proof.md anlegen. finish speichert Verweis und Hash, bewertet den Inhalt nicht. Spielwissen bleibt lokal. Die Suche aktualisiert den wegwerfbaren SQLite-Index bei index und context. Projektdateien und Paketverweise werden lokal gehasht, Assetordner, Logs und Buildprodukte ausgeschlossen. Textsuche und einfache Deklarationserkennung liefern Hinweise, keine semantische C#-Analyse.

skills.json ist das zentrale Register sequenzieller Arbeitsmodi nach K03. Spalten sind Rolle, Trigger, Ausschluss, Eingabe, Konzept-IDs, Ergebnis und Referenz. Routen über catalog nachschlagen. Für ein Inventarfeature feature wählen, bei Netzwerk zusätzlich network und gesondertes Sicherheitsreview. Kein Subagent oder Modellwechsel wird gestartet. Zentrale Konzepte über runtime/registry/modules.json auflösen. Bei veraltetem Index Platform/Foundation.ps1 index prüfen. Fehler nur mit passendem Modul und SDK übernehmen. Platform/Errors.ps1 bleibt die Quelle für Diagnosepflege.

Maximal fünf Treffer, kompakte Kontextantwort, 6000 UTF-8-Bytes mit 20 % Reserve als lokales Ausgabelimit. Identische Pakete werden durch Verweis ersetzt, --full fordert die Ausgabe erneut an. Keine Aussage über echte Token oder Quota. K20 gilt zusätzlich. Bei Warnung context mit --quota vor weiterem Auftrag aufrufen. Erst nach geprüfter Freigabe mit resume ID --ack fortsetzen.

## Rückführung und Versionswechsel

review ID zeigt wiederholte Such-, Rollen- und Fehlerereignisse der letzten 20 Aufrufe als lokale Fingerprints. Keine automatische Änderung von Spielen. Vor einem Review zuerst vorhandene Lösung prüfen. Für einen allgemeinen Suchkurzbefehl aus drei Beobachtungen eine manuell geprüfte JSON-Datei unter runtime/registry/proposals/NAME.json anlegen. Erlaubt sind change=lookup, alias (kurze Kleinbuchstaben), code (K-ID), drei eindeutige anchors aus dieser öffentlichen Konzeptquelle, route (lookup, feature, fix oder ui), costBytes und expectedUses. Nur belegte Schätzungen einsetzen. Ohne Basis keine Freigabe. Keine Projekttexte, personenbezogenen Daten oder Geheimnisse.

1. propose A NAME prüft die drei Fundstellen gegen die vollständige Quelle, die Byteersparnis und den Nettoeffekt. Nur nach Review mit dem ausgegebenen Prüfhash als letztem Argument wiederholen. Der Prüfhash bindet den Plan, er ersetzt keine menschliche Zustimmung.
2. upgrade A PIN zunächst ohne weitere Argumente aufrufen. Nach Prüfung denselben Aufruf um den Reviewhash ergänzen. Im Pilot context A ALIAS ausführen und Qualität und Regressionen prüfen. Erst dann für B separat planen und freigeben. Ein Alias kann zusammen mit der passenden Skillfolge abgerufen werden. lookup ALIAS mit optionalem Index 0, 1 oder 2 liefert die einzelnen Fundstellen über context ID lookup ALIAS INDEX.
3. rollback B plant die Rückkehr zum letzten Pin. Nach Prüfung rollback B REVIEW ausführen. Die Spielquellen bleiben erhalten. Im Projekt eigene Tests wiederholen. Vorschlag und Übernahme sind lokale Aktionen, kein Push.
4. Bestehende registrierte GameReady-0.2-Projekte ohne Pin nur über adopt ID prüfen. Erst adopt ID REVIEW ergänzt Hinweise, Projektdateien und Pin. Abweichende Texte bleiben erhalten, kollidierende Dokumente sperren die Übernahme. Sicherung in .cache/adoption-backup.json vor Cachebereinigung separat sichern. Ältere technische P07-Proben ohne kompatible GameSpec nicht automatisch migrieren.

Nur deklarative Wissensverweise und bereits geprüfte Skillfolgen dürfen diesen Weg nutzen. Ausführbarer Code, neue Skills und Templates benötigen einen separat versionierten, getesteten Kandidaten nach K17/K18/K22. Bestehende Pakete nicht überschreiben. K15, Sicherheits- und Budgetregeln bleiben verbindlich. Keine automatische Promotion, Rechteänderung oder Live-Aktualisierung.

## Nachweise

Test-Workspace.ps1 aus dem AGDP-Stamm testet zwei technische Projekte. Nur mit freiem Bootstrap-Lock ausführen. Die Testprojekte werden aus dem Register genommen und unter runtime/tasks/ws-* isoliert geprüft. Kein Änderungstest auf echten Spielständen. Der Rückfall für Neuanlagen erfolgt durch Wiederherstellung des bisherigen Generatorregistereintrags. Bereits referenzierte Pakete und Projektpins erhalten.
