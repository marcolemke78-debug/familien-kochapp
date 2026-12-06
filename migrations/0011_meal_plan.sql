-- Spec 09: Wochenplan. Nur hinzufügend.
-- Ein Rezept pro Tag und Mahlzeit (UNIQUE): wer zuletzt einplant, gewinnt.
-- Wird das Rezept gelöscht, bleibt der Eintrag mit dem gemerkten Titel stehen ("Rezept entfernt").
CREATE TABLE meal_plan (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  plan_date TEXT NOT NULL,             -- "JJJJ-MM-TT"
  meal TEXT NOT NULL CHECK (meal IN ('fruehstueck', 'mittag', 'abend', 'zwischendurch')),
  recipe_id INTEGER REFERENCES recipes(id) ON DELETE SET NULL,
  recipe_title TEXT NOT NULL,          -- Titel beim Einplanen, für "Rezept entfernt"
  servings INTEGER NOT NULL CHECK (servings BETWEEN 1 AND 50),
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (plan_date, meal)
);

-- Export-Adressen für "Woche zu Bring" (wie bring_exports, aber für eine Woche statt ein Rezept)
CREATE TABLE bring_week_exports (
  token TEXT PRIMARY KEY,              -- 32 Hex-Zeichen, zufällig
  week_start TEXT NOT NULL,            -- Montag "JJJJ-MM-TT"
  expires_at TEXT NOT NULL             -- "JJJJ-MM-TT HH:MM:SS" (UTC)
);
