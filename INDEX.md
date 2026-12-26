# AGDP · Kandidat 0.1.0
Aus dem Workspace mit PowerShell 7 aufrufen. Platform/Foundation.ps1 status liest den Checkpoint. index erzeugt den Modulindex, find K20 liefert bis zu fünf Belegstellen. resume prüft die Hashes. -QuotaWarning blockiert die Übergabe. Der Aufrufer speichert den Checkpoint vor der Pause. Keine automatische Quotaerkennung.
Registry.json verweist auf Task, Projekte und Werkzeuge. Ereignisse mit event build, event resume oder event find melden. review zeigt Wiederholungen in den letzten 20 Meldungen. Anbieterquote bleibt unbekannt. Rohlogs bleiben lokal in runtime. Nur Fehlercode, Modul und Version erfassen, keine Rohdaten übernehmen.
Test-Foundation.ps1 prüft die Übergabe. Lokales Kandidatenrepo ohne Remote. Rückfall durch Abwahl des Kandidaten und bisherigen manuellen Resume über RESUME_TASK.md.

## CS1002 im Testmodul Fixture
Probe mit SDK 10.0.405. Bei System.Console.WriteLine(42) fehlte das abschließende Semikolon. Ergänzen, neu bauen, Ausgabe 42 prüfen. Nur die geprüfte Kombination aus Modul, SDK-Version und Diagnose verwenden. Errors.ps1 -Module Fixture -Line "error CS1002" prüft den Eintrag. Nur -Record zählt eine weitere Beobachtung. Bei neuen Ursachen zuerst reproduzieren.

## Lokaler P07-Test
PowerShell 7 im Workspace. ./Platform/New-Project.ps1 probe-a ist ein Dry-run. -Apply erzeugt ausschließlich technische Offline-Proben unter runtime/projects. Eine gültige Teilkopie wird ergänzt, Konflikte stoppen. Keine Spielproduktion. Keine externen Konten oder Ports erforderlich.
Lokaler CI-Ersatz per pwsh -NoProfile -File runtime/projects/probe-a/Tests/Check.ps1 ausführen. Nur Exit 0, PASS-Marker, leeres Fehlerprotokoll und geprüfter DLL-Hash zählen. Tests separat für probe-b. Keine automatische Veröffentlichung. Die Debug-DLL ist kein Clientdownload. Loopback.cs zusammen mit Template/Shared/Rules.cs als net10.0-Konsole prüfen. Keine echten Spieldaten. Bei Rückfall vorherigen Kandidatenstand separat prüfen und bestehende Projekte beibehalten.

## Spielworkspaces

Für neue Spiele den Eintrag game-generator-local aus runtime/registry/local-tools.json prüfen. Der [lokale Kandidat](Workspace/README.md) ergänzt GameReady. Gemeinsame [Rollen und Auslöser](Workspace/skills.json) werden nur bei Bedarf geladen. Bestehende Spiele verwenden den Einstieg in ihrer Workspace.json. Ohne kompatiblen Pin zuerst den Übernahmeplan prüfen.
