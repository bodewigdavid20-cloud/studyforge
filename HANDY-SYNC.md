# Handy-Synchronisation einrichten (Android PWA + lokales WLAN)

Mit dieser Einrichtung bekommst du eine **echte, offline-fähige Android-App** (Homescreen-Icon, Vollbild, läuft im Flugmodus in der Bahn) – komplett kostenlos über GitHub Pages und **100 % privat**, weil `.gitignore` deine Ordner `content/`, `data/`, `materials/` und `config.json` strikt vom GitHub-Upload ausschließt.

---

## Einmalige Einrichtung (ca. 3 Minuten)

### Schritt 1: Leeres GitHub-Repo anlegen & App-Hülle hochladen
1. Erstelle auf [github.com/new](https://github.com/new) ein neues **öffentliches** Repository (z. B. `studyforge`). *Keine README/gitignore auf GitHub anhaken.*
2. Führe im Projektordner `Lern App` in PowerShell aus (ersetze `<DEIN-NAME>` durch deinen GitHub-Benutzernamen):
   ```powershell
   git init
   git branch -M main
   git add .
   git status
   ```
   > **Sicherheitscheck:** Bei `git status` dürfen **weder** `content/`, `data/`, `materials/` noch `config.json` erscheinen!
   ```powershell
   git commit -m "StudyForge PWA"
   git remote add origin https://github.com/<DEIN-NAME>/studyforge.git
   git push -u origin main
   ```

### Schritt 2: GitHub Pages aktivieren
1. Öffne auf GitHub dein Repo → **Settings** → **Pages**.
2. Wähle unter **Build and deployment → Source** die Option **„GitHub Actions“**.
3. Nach ca. 1 Minute ist deine leere HTTPS-PWA live unter:
   `https://<DEIN-NAME>.github.io/studyforge/`

### Schritt 3: Auf Android installieren & URL am PC eintragen
1. Öffne `https://<DEIN-NAME>.github.io/studyforge/` in **Android Chrome** und tippe auf **„App installieren“** (oder Menü `⋮` → *Zum Startbildschirm hinzufügen*).
2. Starte am PC [start.bat](./start.bat) → klicke oben rechts auf **„Handy-Sync“**.
3. Trage deine URL `https://<DEIN-NAME>.github.io/studyforge/` ein und klicke auf **Speichern**.
   *(Falls Windows Defender Firewall beim ersten Zugriff vom Handy fragt, erlaube den Zugriff für **Privates Netzwerk**.)*

---

## So einfach läuft der Alltag

### Vor der Bahnfahrt (PC → Handy im WLAN)
1. Am PC auf **„Handy-Sync“** klicken.
2. Gewünschte **Bahn-Quizze** und **Erklärseiten** anhaken (oder 1-Klick *„Alle Quizze + Erklärseiten“*).
3. **„QR-Code für WLAN-Sync erzeugen“** klicken und mit dem Android-Handy im Heim-WLAN scannen.
4. Die App öffnet sich automatisch und speichert alle Quizze, Erklärseiten, SVGs und Problemfragen **dauerhaft offline**.

### Unterwegs in der Bahn (100 % offline)
- App vom Homescreen öffnen → Bahn-Quizze lösen, zurückblättern, **„Besprechen“** markieren, interaktive Erklärseiten anschauen – alles ohne Internet.

### Zuhause (Handy → PC im WLAN)
1. Am PC läuft StudyForge (`start.bat`).
2. In der Handy-App auf den Tab **„PC-Sync“** tippen (zeigt die Zahl der ungesyncten Änderungen) → **„Fortschritt jetzt mit PC synchronisieren“**.
3. Dein Lernstand, neue Problemfragen und alle **„Besprechen“**-Markierungen werden verlustfrei (ohne Duplikate!) in `data/progress.json`, `data/discuss.json` und `data/flags.json` zusammengeführt.

---

## Automatischer Cloud-Sync über Firebase (ohne Klicks, wie WhatsApp – 100 % offline-fähig!)

Mit Firebase synchronisieren PC und Handy **vollautomatisch im Hintergrund** (auch über Mobilfunk und selbst wenn der PC aus ist). In der Bahn läuft trotzdem alles **100 % offline** weiter – sobald wieder Netz da ist, gleicht sich alles still ab.

> **Kosten & Datenschutz:** Kostenloser **Spark-Tarif (0 €, keine Kreditkarte nötig)**. Deine Zugangsdaten liegen lokal in `config.json` (durch `.gitignore` vom GitHub-Upload ausgeschlossen), und die Firestore-Regel erlaubt **ausschließlich deinem eigenen Login** den Zugriff.

### Einmalige Einrichtung in Firebase (ca. 5 Minuten)

#### 1. Projekt erstellen
1. Öffne [console.firebase.google.com](https://console.firebase.google.com) und melde dich mit deinem Google-Konto an.
2. Klicke auf **„Projekt hinzufügen“** (z. B. Name `studyforge-sync`).
3. **Google Analytics** kannst du **ausschalten** → **Projekt erstellen**.

#### 2. Login (Authentication) aktivieren
1. Links im Menü: **Erstellen → Authentication** → **Jetzt starten**.
2. Unter **Anmeldemethode** auf **E-Mail/Passwort** klicken → **Aktivieren** → **Speichern**.
3. Oben auf den Tab **Nutzer (Users)** wechseln → **Nutzer hinzufügen**.
4. Eine E-Mail und ein Passwort für deinen persönlichen StudyForge-Sync vergeben → **Nutzer hinzufügen**.

#### 3. Datenbank (Firestore) aktivieren & absichern
1. Links im Menü: **Erstellen → Firestore Database** → **Datenbank erstellen**.
2. Standort wählen (z. B. `eur3 (europe-west)` oder `europe-west3`) → **Weiter**.
3. **Im Produktionsmodus starten** wählen → **Erstellen**.
4. Oben auf den Tab **Regeln (Rules)** wechseln, den Inhalt komplett durch diese 6 Zeilen ersetzen und auf **Veröffentlichen** klicken:
   ```javascript
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /users/{userId}/{document=**} {
         allow read, write: if request.auth != null && request.auth.uid == userId;
       }
     }
   }
   ```

#### 4. Web-App-Config kopieren & in StudyForge eintragen
1. Klicke oben links auf das **Zahnrad-Symbol** neben *Projektübersicht* → **Projekteinstellungen**.
2. Scrolle nach unten zu **Deine Apps** → klicke auf das **Web-Symbol `</>`**.
3. App-Nickname z. B. `studyforge` eingeben → **App registrieren** (Firebase Hosting *nicht* anhaken).
4. Kopiere den Block `const firebaseConfig = { ... };`.
5. Öffne StudyForge am PC (`start.bat`) → oben rechts **„Handy-Sync“** → Tab **„Cloud Auto-Sync (Firebase)“**:
   - Füge das kopierte `firebaseConfig`-Snippet ins Import-Feld ein.
   - Trage deine E-Mail & dein Passwort aus Schritt 2 ein.
   - Klicke auf **„Verbindung testen & Auto-Sync aktivieren“**.

#### 5. Handy einmalig koppeln (1 QR-Scan)
1. Pushe die aktualisierte App einmal kurz zu GitHub (`git add app HANDY-SYNC.md && git commit -m "Firebase Auto-Sync" && git push`), damit deine GitHub-Pages-PWA das neue Feature hat.
2. Scanne am PC im Tab **„Cloud Auto-Sync (Firebase)“** einmalig den **Kopplungs-QR-Code** mit deinem Handy.
3. Fertig! Ab jetzt synchronisieren sich neue Quizze, Erklärseiten, Übungen und dein Lernfortschritt **komplett automatisch ohne Klicks** – und offline in der Bahn funktioniert alles wie gewohnt weiter.
