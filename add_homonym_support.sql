-- ═══════════════════════════════════════════════════════════════
--  HOMONYM SUPPORT MIGRATION
--  Run this in the Supabase SQL Editor on an existing database.
--  For fresh installs use schema.sql instead.
-- ═══════════════════════════════════════════════════════════════

-- ── 1. Add homonym column to words & word_overrides ────────────
ALTER TABLE words
    ADD COLUMN IF NOT EXISTS homonym TEXT NOT NULL DEFAULT '';

ALTER TABLE word_overrides
    ADD COLUMN IF NOT EXISTS homonym TEXT;

-- ── 2. Update import_word_list RPC ─────────────────────────────
CREATE OR REPLACE FUNCTION import_word_list(
  p_created_by  UUID,
  p_list_name   TEXT,
  p_scope       TEXT,
  p_owner_id    UUID,
  p_words       JSONB
) RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_list_id  UUID;
  v_word_id  UUID;
  v_word     JSONB;
  v_nw       TEXT;
  v_np       TEXT;
  v_src      TEXT;
  v_idx      INT := 0;
BEGIN
  INSERT INTO word_lists (name, scope, owner_id, created_by)
  VALUES (p_list_name, p_scope, p_owner_id, p_created_by)
  RETURNING id INTO v_list_id;

  FOR v_word IN SELECT * FROM jsonb_array_elements(p_words) LOOP
    v_nw  := trim(v_word->>'normalizedWord');
    v_np  := coalesce(trim(v_word->>'normalizedPronunciation'), '');
    v_src := coalesce(v_word->>'id', (v_idx + 1)::text);
    v_idx := v_idx + 1;

    INSERT INTO words (
      word, normalized_word, normalized_pronunciation,
      pronunciation, definition, allowable_spellings,
      origin, part_of_speech, sentence, audio_link, bundle, homonym
    ) VALUES (
      trim(v_word->>'word'), v_nw, v_np,
      coalesce(trim(v_word->>'pronunciation'), ''),
      coalesce(trim(v_word->>'definition'), ''),
      coalesce(trim(v_word->>'allowableSpellings'), ''),
      coalesce(trim(v_word->>'origin'), ''),
      coalesce(trim(v_word->>'partOfSpeech'), ''),
      coalesce(trim(v_word->>'sentence'), ''),
      coalesce(trim(v_word->>'audioLink'), ''),
      coalesce(trim(v_word->>'bundle'), ''),
      coalesce(trim(v_word->>'homonym'), '')
    )
    ON CONFLICT (normalized_word, normalized_pronunciation)
    DO UPDATE SET
      word                = EXCLUDED.word,
      pronunciation       = EXCLUDED.pronunciation,
      definition          = EXCLUDED.definition,
      allowable_spellings = EXCLUDED.allowable_spellings,
      origin              = EXCLUDED.origin,
      part_of_speech      = EXCLUDED.part_of_speech,
      sentence            = EXCLUDED.sentence,
      audio_link          = EXCLUDED.audio_link,
      bundle              = EXCLUDED.bundle,
      homonym             = EXCLUDED.homonym
    RETURNING id INTO v_word_id;

    INSERT INTO word_list_words (word_id, word_list_id, source_id)
    VALUES (v_word_id, v_list_id, v_src)
    ON CONFLICT DO NOTHING;
  END LOOP;

  -- Child-scope imports are automatically assigned as the child's active list.
  IF p_scope = 'child' AND p_owner_id IS NOT NULL THEN
    DELETE FROM user_word_lists WHERE user_id = p_owner_id;
    INSERT INTO user_word_lists (user_id, word_list_id) VALUES (p_owner_id, v_list_id);
  END IF;

  RETURN v_list_id;
END;
$$;
GRANT EXECUTE ON FUNCTION import_word_list TO authenticated;

-- ── 3. Update apply_list_update RPC ────────────────────────────
CREATE OR REPLACE FUNCTION apply_list_update(
    p_list_id      UUID,
    p_changes      JSONB,   -- array of {wordId, ...fields} for existing-word overrides
    p_new_words    JSONB    -- array of full word objects for brand-new words
)
RETURNS INT
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
    v_entry    JSONB;
    v_word_id  UUID;
    v_count    INT;
BEGIN
    IF NOT (
        is_admin()
        OR EXISTS (
            SELECT 1 FROM word_lists wl
            WHERE wl.id = p_list_id
              AND (
                  wl.created_by = auth_user_id()
                  OR (wl.scope = 'child' AND is_self_or_child(wl.owner_id))
              )
        )
    ) THEN
        RAISE EXCEPTION 'Unauthorized';
    END IF;

    -- Apply overrides for existing words
    FOR v_entry IN SELECT * FROM jsonb_array_elements(p_changes) LOOP
        v_word_id := (v_entry->>'wordId')::UUID;
        INSERT INTO word_overrides (
            word_id, word_list_id,
            word, pronunciation, definition, allowable_spellings,
            origin, part_of_speech, sentence, audio_link, bundle, homonym, updated_at
        ) VALUES (
            v_word_id, p_list_id,
            NULLIF(trim(v_entry->>'word'), ''),
            NULLIF(trim(v_entry->>'pronunciation'), ''),
            NULLIF(trim(v_entry->>'definition'), ''),
            NULLIF(trim(v_entry->>'allowableSpellings'), ''),
            NULLIF(trim(v_entry->>'origin'), ''),
            NULLIF(trim(v_entry->>'partOfSpeech'), ''),
            NULLIF(trim(v_entry->>'sentence'), ''),
            NULLIF(trim(v_entry->>'audioLink'), ''),
            NULLIF(trim(v_entry->>'bundle'), ''),
            NULLIF(trim(v_entry->>'homonym'), ''),
            NOW()
        )
        ON CONFLICT (word_id, word_list_id) DO UPDATE SET
            word                = COALESCE(EXCLUDED.word,                word_overrides.word),
            pronunciation       = COALESCE(EXCLUDED.pronunciation,       word_overrides.pronunciation),
            definition          = COALESCE(EXCLUDED.definition,          word_overrides.definition),
            allowable_spellings = COALESCE(EXCLUDED.allowable_spellings, word_overrides.allowable_spellings),
            origin              = COALESCE(EXCLUDED.origin,              word_overrides.origin),
            part_of_speech      = COALESCE(EXCLUDED.part_of_speech,      word_overrides.part_of_speech),
            sentence            = COALESCE(EXCLUDED.sentence,            word_overrides.sentence),
            audio_link          = COALESCE(EXCLUDED.audio_link,          word_overrides.audio_link),
            bundle              = COALESCE(EXCLUDED.bundle,              word_overrides.bundle),
            homonym             = COALESCE(EXCLUDED.homonym,             word_overrides.homonym),
            updated_at          = NOW();
    END LOOP;

    -- Insert new words
    FOR v_entry IN SELECT * FROM jsonb_array_elements(p_new_words) LOOP
        INSERT INTO words (
            word, normalized_word, normalized_pronunciation,
            pronunciation, definition, allowable_spellings,
            origin, part_of_speech, sentence, audio_link, bundle, homonym
        ) VALUES (
            trim(v_entry->>'word'),
            trim(v_entry->>'normalizedWord'),
            coalesce(trim(v_entry->>'normalizedPronunciation'), ''),
            coalesce(trim(v_entry->>'pronunciation'), ''),
            coalesce(trim(v_entry->>'definition'), ''),
            coalesce(trim(v_entry->>'allowableSpellings'), ''),
            coalesce(trim(v_entry->>'origin'), ''),
            coalesce(trim(v_entry->>'partOfSpeech'), ''),
            coalesce(trim(v_entry->>'sentence'), ''),
            coalesce(trim(v_entry->>'audioLink'), ''),
            coalesce(trim(v_entry->>'bundle'), ''),
            coalesce(trim(v_entry->>'homonym'), '')
        )
        ON CONFLICT (normalized_word, normalized_pronunciation)
        DO UPDATE SET
            word    = EXCLUDED.word,
            homonym = COALESCE(NULLIF(EXCLUDED.homonym, ''), words.homonym)
        RETURNING id INTO v_word_id;

        INSERT INTO word_list_words (word_id, word_list_id, source_id)
        VALUES (
            v_word_id, p_list_id,
            coalesce(v_entry->>'id', gen_random_uuid()::text)
        )
        ON CONFLICT DO NOTHING;
    END LOOP;

    SELECT COUNT(*) INTO v_count
    FROM word_list_words WHERE word_list_id = p_list_id;

    RETURN v_count;
END;
$$;
GRANT EXECUTE ON FUNCTION apply_list_update TO authenticated;
