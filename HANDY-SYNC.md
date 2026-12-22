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
