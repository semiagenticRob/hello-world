-- Migration 016: Remove community UGC (signals, reviews, sale_scores, review_aggregates)
-- The app no longer collects user-generated content. Dropping the tables and
-- RPCs that backed worth-it/skip-it signals and 4-axis reviews.

DROP FUNCTION IF EXISTS submit_signal(UUID, TEXT, TEXT, DOUBLE PRECISION, DOUBLE PRECISION);
DROP FUNCTION IF EXISTS submit_review(UUID, TEXT, DOUBLE PRECISION, DOUBLE PRECISION, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN);
DROP FUNCTION IF EXISTS get_sale_scores(UUID[]);

DROP TABLE IF EXISTS signals CASCADE;
DROP TABLE IF EXISTS sale_scores CASCADE;
DROP TABLE IF EXISTS reviews CASCADE;
DROP TABLE IF EXISTS review_aggregates CASCADE;
