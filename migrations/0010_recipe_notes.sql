-- Spec 12: Fragen zum Rezept, gespeichert als Notiz (Frage + Antwort). Nur hinzufügend.
CREATE TABLE recipe_notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  recipe_id INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX recipe_notes_recipe ON recipe_notes (recipe_id, created_at);
