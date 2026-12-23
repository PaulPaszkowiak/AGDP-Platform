# AGDP · Kandidat 0.1.0
Aus dem Workspace mit PowerShell 7 aufrufen. Platform/Foundation.ps1 status liest den Checkpoint. index erzeugt den Modulindex, find K20 liefert bis zu fünf Belegstellen. resume prüft die Hashes. -QuotaWarning blockiert die Übergabe. Der Aufrufer speichert den Checkpoint vor der Pause. Keine automatische Quotaerkennung.
Registry.json verweist auf Task, Projekte und Werkzeuge. Ereignisse mit event build, event resume oder event find melden. review zeigt Wiederholungen in den letzten 20 Meldungen. Anbieterquote bleibt unbekannt. Rohlogs bleiben lokal in runtime. Nur Fehlercode, Modul und Version erfassen, keine Rohdaten übernehmen.
Test-Foundation.ps1 prüft die Übergabe. Lokales Kandidatenrepo ohne Remote. Rückfall durch Abwahl des Kandidaten und bisherigen manuellen Resume über RESUME_TASK.md.

## CS1002 im Testmodul Fixture
Probe mit SDK 10.0.405. Bei System.Console.WriteLine(42) fehlte das abschließende Semikolon. Ergänzen, neu bauen, Ausgabe 42 prüfen. Nur die geprüfte Kombination aus Modul, SDK-Version und Diagnose verwenden. Errors.ps1 -Module Fixture -Line "error CS1002" prüft den Eintrag. Nur -Record zählt eine weitere Beobachtung. Bei neuen Ursachen zuerst reproduzieren.
