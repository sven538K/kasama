# Kasama

Familien-App für Einkauf, Termine, Aufgaben und Planung. Läuft als Web-App über GitHub Pages und kommt auf den Home-Bildschirm.
Im Code stehen keine Namen und keine Einträge. Die liegen nur auf euren Handys und in eurer eigenen Datenbank.

Die Teile bauen aufeinander auf, ihr könnt aber nach jedem aufhören:
nach Teil 1 läuft die App auf jedem Handy für sich, nach Teil 2 gemeinsam, nach Teil 3 mit Mitteilungen.

## Teil 1: App online stellen
1. [Settings > Pages](https://github.com/sven538K/kasama/settings/pages) öffnen und bei **Source** "GitHub Actions" wählen.
2. [Actions > Seite und Prospekte](https://github.com/sven538K/kasama/actions/workflows/seite.yml) öffnen, **Run workflow** und noch einmal den grünen Knopf drücken.
3. Etwa zwei Minuten warten, bis ein grüner Haken erscheint. Ein älterer Lauf mit rotem Kreuz ist normal: Da war Pages noch aus.
4. Auf dem iPhone in **Safari** https://sven538k.github.io/kasama/ öffnen, **Teilen > Zum Home-Bildschirm**, danach nur noch von dort starten.

## Teil 2: Gemeinsame Liste (Supabase)
1. Auf [supabase.com](https://supabase.com) ein kostenloses Konto anlegen, dann **New project**, Region Frankfurt. Das Datenbank-Passwort gut aufheben.
2. **SQL Editor**: den ganzen Inhalt von [schema.sql](supabase/schema.sql) einfügen und **Run** drücken.
3. **Authentication > Sign In / Providers**: "Allow new users to sign up" **ausschalten** und speichern.
4. **Authentication > Users > Add user**: zwei Konten anlegen, für jeden eins, mit starkem Passwort und bestätigter E-Mail (Auto Confirm).
5. **SQL Editor**: [mitglieder.sql](supabase/mitglieder.sql) einfügen und **Run**. Das Ergebnis muss 2 sein.
6. Projekt-Adresse (`https://….supabase.co`) und **Publishable key** kopieren und in [js/config.js](js/config.js) bei `SUPABASE_URL` und `SUPABASE_KEY` eintragen. Nie den **secret** Key: Der darf in keine Datei.
7. App auf beiden Handys neu öffnen und unter Einstellungen anmelden (steht dort oder erscheint gleich beim Start).

Das kostenlose Projekt pausiert nach einer Woche ohne Nutzung. Der tägliche Erinnerungslauf aus Teil 3 greift jeden Tag darauf zu.

## Teil 3: Mitteilungen
Dafür muss auf dem Mac Node.js installiert sein.
1. Im Terminal `npx web-push generate-vapid-keys` ausführen. Den Public Key in [js/config.js](js/config.js) bei `VAPID_PUBLIC` eintragen, den Private Key geheim halten.
2. Supabase, **Edge Functions > Secrets**, vier Werte anlegen: `VAPID_PUBLIC`, `VAPID_PRIVATE`, `VAPID_KONTAKT` (`mailto:` plus eure Adresse) und `ERINNERUNG_GEHEIM` (langer Zufallstext).
3. Im Projektordner `npx supabase login` und danach `npx supabase functions deploy push --project-ref <projekt>` ausführen. `<projekt>` ist der Teil der Projekt-Adresse vor `.supabase.co`.
4. GitHub, [Secrets and variables > Actions](https://github.com/sven538K/kasama/settings/secrets/actions), drei Werte anlegen: `SUPABASE_URL`, `SUPABASE_GEHEIM` (der secret Key) und `ERINNERUNG_GEHEIM` (derselbe Text wie in Schritt 2).
5. Auf beiden iPhones die App vom Home-Bildschirm öffnen, dann Einstellungen > Mitteilungen einschalten.

## Prospekte
Sonntags um 16:17 UTC und montags um 4:23 UTC. Automatisch: Aldi Nord, Penny, Lidl (nur Getränke, Drogerie und Kindersachen).
Rewe, Edeka, Netto und Go Asia blocken automatische Abrufe, Rossmann erlaubt sie nicht. Dafür gibt es Links und "Gesehenen Preis eintragen".

## Entwickeln
`npm start` startet die App auf Port 4173, `npm test` prüft die Logik, `npm run prospekte` holt Angebote.
Nach Änderungen an Dateien in `sw.js` die Nummer hinter `kasama-` erhöhen.
