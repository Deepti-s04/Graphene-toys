-- Fuzzy (typo-tolerant) catalogue search, ADR-032.
-- pg_trgm gives word_similarity(), so "robt" still finds "Robot" and "plushy" finds the
-- "Plush" type. It is a trusted extension (PostgreSQL 13+), so the database owner can create it.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Trigram indexes on the lower-cased names that search compares against: product names and
-- category ("type") names.
CREATE INDEX IF NOT EXISTS "Product_name_trgm_idx" ON "Product" USING GIN (lower("name") gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "Category_name_trgm_idx" ON "Category" USING GIN (lower("name") gin_trgm_ops);
