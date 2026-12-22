-- Spec 13: Welche Zutat gehört zu welchem Arbeitsschritt? Einmal von Claude zugeordnet.
-- Nur hinzufügend: keine bestehende Tabelle wird geändert.
CREATE TABLE step_ingredients (
  recipe_id INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  version TEXT NOT NULL CHECK (version IN ('original', 'tm6', 'airfryer', 'beide')),
  fingerprint TEXT NOT NULL,           -- Prüfsumme über Zutaten und Schritte; passt sie nicht mehr, gilt die Zeile als veraltet
  data TEXT NOT NULL,                  -- JSON: je Schritt [{ "i": Position der Zutat, "share": Anteil 0–1 oder null }]
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (recipe_id, version)
);
