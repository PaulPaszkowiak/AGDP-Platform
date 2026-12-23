# AGDP Platform

Lokale Entwicklungswerkzeuge für die AI Game Development Platform. Dieses Repository enthält die Plattformkandidaten und eine technische Godot-Vorlage. Spieldaten und Arbeitszustand bleiben im lokalen Workspace.

## Tests

Im AGDP-Workspace aus der Plattformwurzel mit PowerShell 7 und dem .NET 10 SDK im Prozess-PATH ausführen.

    ./ci/Test.ps1

Der Test verwendet synthetische Dateien, prüft Index, Wiederaufnahme, Fehlererkennung und zwei Projekt-IDs und baut einen C#-Loopback-Test ohne Paketquellen. Die echte Godot-Probe benötigt das separate lokale SDK- und Engine-Verzeichnis. Siehe [Index](INDEX.md).

## Änderungen

Eine Änderung beginnt auf feature/<name> von develop. Nach lokalem Test und Review geht sie über einen Pull Request nach develop. Für main nur einen geprüften Stand aus develop übernehmen. Auf GitHub Free gelten diese Regeln für das private Repository als manueller Prozess.

Der Workflow nutzt einen Standard-Linux-Runner mit Leserechten und einem Zeitlimit von fünf Minuten. Jobs laufen nur bei gesetzter Repositoryvariable AGDP_CI_ENABLED=true. Vor Aktivierung das verfügbare Kontingent und eine wirksame Kostensperre prüfen. Übersprungene Jobs sind kein Testnachweis. Kein Deployment, keine Produktionsschlüssel.
