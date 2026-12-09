CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE FUNCTION card_search_text(title text, description text) RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE
  RETURN public.unaccent('public.unaccent'::regdictionary, lower(title || ' ' || coalesce(description, '')));

ALTER TABLE "cards" ADD COLUMN "searchText" TEXT GENERATED ALWAYS AS (card_search_text("title", "description")) STORED;

CREATE INDEX "cards_searchText_idx" ON "cards" USING GIN ("searchText" gin_trgm_ops);
