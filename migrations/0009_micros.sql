-- Spec 11: Mikronährwerte je 100 g aus dem BLS 4.0 (nur neue Spalten, bestehende Daten bleiben).
-- NULL bis scripts/import-bls.mjs mit Mikro-Spalten gelaufen ist.
ALTER TABLE bls_foods ADD COLUMN fiber REAL;       -- FIBT Ballaststoffe [g]
ALTER TABLE bls_foods ADD COLUMN magnesium REAL;   -- MG [mg]
ALTER TABLE bls_foods ADD COLUMN calcium REAL;     -- CA [mg]
ALTER TABLE bls_foods ADD COLUMN iron REAL;        -- FE [mg]
ALTER TABLE bls_foods ADD COLUMN potassium REAL;   -- K [mg]
ALTER TABLE bls_foods ADD COLUMN vitamin_c REAL;   -- VITC [mg]
ALTER TABLE bls_foods ADD COLUMN folate REAL;      -- FOL Folat-Äquivalent [µg]
ALTER TABLE bls_foods ADD COLUMN vitamin_b12 REAL; -- VITB12 [µg]
