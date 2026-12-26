# AGDP Platform

Lokale Entwicklungswerkzeuge für die AI Game Development Platform. Dieses Repository enthält die Plattformkandidaten und eine technische Godot-Vorlage. Spieldaten und Arbeitszustand bleiben im lokalen Workspace.

## Tests

Im AGDP-Workspace aus der Plattformwurzel mit PowerShell 7 und dem .NET 10 SDK im Prozess-PATH ausführen.

    ./ci/Test.ps1

Der Test verwendet synthetische Dateien, prüft Index, Wiederaufnahme, Fehlererkennung und zwei Projekt-IDs und baut einen C#-Loopback-Test ohne Paketquellen. Die echte Godot-Probe benötigt das separate lokale SDK- und Engine-Verzeichnis. Siehe [Index](INDEX.md).

## Workspace-Integration 0.3.0

Mit Node 24 und SQLite/FTS5 führt `node ci/Workspace.mjs` die [Workspace-Tests](Workspace/README.md) in einem temporären Verzeichnis aus. Die Plattform-CI startet sie ebenfalls. Die Testdaten sind synthetisch. Für die tatsächliche Neuanlage mit Godot ist der lokale AGDP-Workspace mit GameReady 0.2.0 erforderlich. Private Projekte, Register und SDKs bleiben lokal.

## Änderungen

Eine Änderung beginnt auf feature/<name> von develop. Nach lokalem Test und Review geht sie über einen Pull Request nach develop. Für master nur einen geprüften Stand aus develop per Pull Request übernehmen. Der erforderliche GitHub-Actions-Check heißt `checks`. Bei nur einem Maintainer ist keine zweite Genehmigung vorgeschrieben.

Der Workflow nutzt einen Standard-Linux-Runner mit Leserechten und einem Zeitlimit von fünf Minuten. Übersprungene Jobs sind kein Testnachweis. Kein Deployment, keine Produktionsschlüssel.

## Sichtbarkeit

Nur die Entwicklungsplattform ist öffentlich. Spiele, eigene Assets, lokale Zustände und Zugangsdaten gehören in getrennte private Arbeitsbereiche. Die Ignore-Regeln gelten für neue Dateien. Vor jedem Push den vorgemerkten Diff prüfen. Für Git-Befehle reichen Git und PowerShell 7 aus.
