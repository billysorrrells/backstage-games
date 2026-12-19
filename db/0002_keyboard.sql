-- NULL keeps existing accounts on the built-in layout.
ALTER TABLE game_user ADD COLUMN keyboard jsonb;
