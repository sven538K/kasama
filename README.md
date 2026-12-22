# Kasama

Familien-App für Einkauf, Termine, Aufgaben und Planung. Läuft als Web-App über GitHub Pages und kommt auf den Home-Bildschirm.
Im Code stehen keine Namen und keine Einträge. Die liegen nur auf euren Handys und in eurem privaten Repository.

## So funktioniert es
- Dieses Repository ist öffentlich und enthält nur die App. Adresse: https://sven538k.github.io/kasama/
- Eure Einträge und Fotos liegen im **privaten** Repository `kasama-daten`. Beide Handys lesen und schreiben dort mit demselben Schlüssel.
- Neue Einträge lösen dort eine GitHub Action aus, die das andere Handy benachrichtigt. Morgens kommt eine Übersicht.

## 1. Schlüssel erstellen
1. [Neuen Schlüssel anlegen](https://github.com/settings/personal-access-tokens/new) (GitHub: Settings > Developer settings > Fine-grained tokens).
2. **Token name:** `Kasama`. **Expiration:** 1 Jahr.
3. **Repository access:** "Only select repositories", dann nur `kasama-daten` auswählen.
4. **Permissions > Repositories > Add permissions:** `Contents`, dann auf **Read and write** stellen. Mehr nicht.
5. **Generate token** und den Schlüssel (`github_pat_…`) kopieren. GitHub zeigt ihn nur einmal.

## 2. Erstes iPhone
1. In **Safari** https://sven538k.github.io/kasama/ öffnen, Teilen > **Zum Home-Bildschirm**, danach nur noch von dort starten.
2. Eure Namen eintragen.
3. Einstellungen (oben rechts) > **Handys verbinden**, Schlüssel einfügen.
4. Einstellungen > **Mitteilungen einschalten**.

## 3. Zweites iPhone
1. Auf dem ersten Handy Einstellungen > **Schlüssel kopieren** und direkt weitergeben, am besten per AirDrop.
2. Auf dem zweiten Handy die App genauso auf den Home-Bildschirm legen und öffnen.
3. **Ich habe schon einen Schlüssel** antippen, einfügen und den eigenen Namen wählen.
4. Einstellungen > **Mitteilungen einschalten**.

## Gut zu wissen
- Wer den Schlüssel hat, kann alles in `kasama-daten` lesen und ändern. Handy verloren? Schlüssel auf GitHub löschen, neuen anlegen, in den Einstellungen eintragen.
- Nach einem Jahr läuft der Schlüssel ab. Die App sagt Bescheid, bis dahin geht nichts verloren.
- Jede Änderung bleibt in der Historie des privaten Repositorys. Das ist eure Sicherung, heißt aber auch: Gelöschte Fotos sind dort weiter auffindbar.
- Mitteilungen brauchen meist etwa eine Minute.

## Prospekte
Sonntags um 16:17 UTC und montags um 4:23 UTC. Automatisch: Aldi Nord, Penny, Lidl (nur Getränke, Drogerie und Kindersachen).
Rewe, Edeka, Netto und Go Asia blocken automatische Abrufe, Rossmann erlaubt sie nicht. Dafür gibt es Links und "Gesehenen Preis eintragen".

## Entwickeln
`npm start` startet die App auf Port 4173, `npm test` prüft die Logik, `npm run prospekte` holt Angebote.
Nach Änderungen an Dateien in `sw.js` die Nummer hinter `kasama-` erhöhen.
Die Vorlagen für die Abläufe im privaten Repository liegen in `speicher/`.
