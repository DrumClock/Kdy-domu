# Zapnutí zálohy na Google Disk (jednorázově, cca 10 minut)

Stačí tvůj účet Google a je to zdarma. Google Disk sám používat nemusíš, má ho každý účet Google automaticky. Záloha se ukládá do skryté složky aplikace, kterou na Disku nikdo nevidí a nepřekáží.

## 1. Založ projekt
1. Otevři **https://console.cloud.google.com** a přihlas se.
2. Nahoře vedle loga klikni na výběr projektu → **Nový projekt** → název `kdy-domu` → **Vytvořit**. Pak ho nahoře vyber.

## 2. Zapni Google Drive API
1. Do horního vyhledávání napiš **Google Drive API** a otevři ho.
2. Klikni na **Povolit** (Enable).

## 3. Nastav přihlašovací obrazovku
1. Vyhledej **Google Auth Platform** (dřív „OAuth consent screen“) → **Začít** (Get started).
2. Název aplikace: `Píchačka`, e-mail podpory: tvůj e-mail → Další.
3. Cílové publikum (Audience): **Externí** (External) → Další.
4. Kontaktní e-mail: tvůj → Další → souhlas s podmínkami → **Vytvořit**.
5. Vlevo **Publikum** (Audience) → **Testovací uživatelé** → **Add users** → napiš svůj Gmail → Uložit.
   (Až budeš chtít appku dát dalším lidem, klikni tamtéž na **Publikovat aplikaci**.)

## 4. Vytvoř ID klienta
1. Vlevo **Klienti** (Clients) → **Vytvořit klienta** (Create client).
2. Typ aplikace: **Webová aplikace** (Web application), název třeba `kdy-domu`.
3. **Autorizované zdroje JavaScriptu** (Authorized JavaScript origins) → **Přidat URI** → `https://drumclock.github.io`
   (Bez lomítka na konci a bez `/Kdy-domu`. Kolonku „Autorizované URI přesměrování“ nech prázdnou.)
4. **Vytvořit**. Zobrazí se **ID klienta** ve tvaru `123456789012-xxxx.apps.googleusercontent.com`. Zkopíruj ho.

## 5. Vlož ID do appky
Na GitHubu otevři soubor **cloud-config.js** a řádek `window.KD_GOOGLE = null;` nahraď:

```js
window.KD_GOOGLE = { clientId: '123456789012-xxxx.apps.googleusercontent.com' };
```
ID klienta není tajné, může být veřejně na GitHubu.

## 6. Hotovo
Otevři appku. Nahoře se objeví **☁ Zapni zálohu na Google Disk → Přihlásit přes Google**.
Při přihlášení Google upozorní, že aplikace není ověřená („Google hasn’t verified this app“). U tvé vlastní appky je to v pořádku: klikni na **Pokračovat**.

Každá změna se pak sama uloží na Disk a jednou za měsíc se navíc uloží samostatná měsíční kopie.
Po resetu Chrome nebo na novém telefonu stačí ťuknout na **Přihlásit přes Google** a data se vrátí sama.
