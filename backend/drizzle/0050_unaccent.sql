-- 0050: unaccent para filtrar por zona sin distinguir tildes
-- (tucuman matchea Tucumán en el filtro ?lugar= del feed).
CREATE EXTENSION IF NOT EXISTS unaccent;
