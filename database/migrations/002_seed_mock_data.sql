-- seed_mock_data.sql
-- Goal: Populate Core and School databases for demo purposes

-- 1. Insert into CORE (Mocking the centralized DB)
-- We'll assume the tables exist as per the logic in the controllers
CREATE TABLE IF NOT EXISTS children (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255),
  photo_url TEXT,
  qr_token VARCHAR(255) UNIQUE
);

CREATE TABLE IF NOT EXISTS parents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255),
  push_token TEXT
);

CREATE TABLE IF NOT EXISTS children_parents (
  child_id UUID REFERENCES children(id),
  parent_id UUID REFERENCES parents(id),
  PRIMARY KEY (child_id, parent_id)
);

INSERT INTO children (id, name, photo_url, qr_token)
VALUES 
  ('c1c1c1c1-1111-1111-1111-c1c1c1c1c1c1', 'Jean Dupont', 'https://api.dicebear.com/7.x/avataaars/svg?seed=Jean', 'KIDY-JEAN-123'),
  ('c2c2c2c2-2222-2222-2222-c2c2c2c2c2c2', 'Marie Curie', 'https://api.dicebear.com/7.x/avataaars/svg?seed=Marie', 'KIDY-MARIE-456'),
  ('c3c3c3c3-3333-3333-3333-c3c3c3c3c3c3', 'Pierre Gasly', 'https://api.dicebear.com/7.x/avataaars/svg?seed=Pierre', 'KIDY-PIERRE-789')
ON CONFLICT (qr_token) DO NOTHING;

INSERT INTO parents (id, name, push_token)
VALUES 
  ('p1p1p1p1-1111-1111-1111-p1p1p1p1c1c1', 'Parent Jean', 'dummy_token_jean'),
  ('p2p2p2p2-2222-2222-2222-p2p2p2p2c2c2', 'Parent Marie', 'dummy_token_marie')
ON CONFLICT DO NOTHING;

INSERT INTO children_parents (child_id, parent_id)
VALUES 
  ('c1c1c1c1-1111-1111-1111-c1c1c1c1c1c1', 'p1p1p1p1-1111-1111-1111-p1p1p1p1c1c1'),
  ('c2c2c2c2-2222-2222-2222-c2c2c2c2c2c2', 'p2p2p2p2-2222-2222-2222-p2p2p2p2c2c2')
ON CONFLICT DO NOTHING;

-- 2. Insert into SCHOOL MODULE (Mocking the local school setup)
INSERT INTO schools (id, name, address)
VALUES ('b1c2d3e4-f5a6-7b8c-9d0e-1f2a3b4c5d6e', 'Établissement Alpha', 'Abidjan, Côte d''Ivoire')
ON CONFLICT DO NOTHING;

INSERT INTO bus_routes (id, school_id, name)
VALUES ('a1b2c3d4-e5f6-7g8h-9i0j-k1l2m3n4o5p6', 'b1c2d3e4-f5a6-7b8c-9d0e-1f2a3b4c5d6e', 'Ligne A - Campus Express')
ON CONFLICT DO NOTHING;

INSERT INTO school_enrollments (school_id, child_uuid, class_name, transport_mode, bus_route_id)
VALUES 
  ('b1c2d3e4-f5a6-7b8c-9d0e-1f2a3b4c5d6e', 'c1c1c1c1-1111-1111-1111-c1c1c1c1c1c1', 'CM2-A', 'BUS', 'a1b2c3d4-e5f6-7g8h-9i0j-k1l2m3n4o5p6'),
  ('b1c2d3e4-f5a6-7b8c-9d0e-1f2a3b4c5d6e', 'c2c2c2c2-2222-2222-2222-c2c2c2c2c2c2', 'CP-B', 'PARENT', NULL),
  ('b1c2d3e4-f5a6-7b8c-9d0e-1f2a3b4c5d6e', 'c3c3c3c3-3333-3333-3333-c3c3c3c3c3c3', '6ème', 'MIXTE', 'a1b2c3d4-e5f6-7g8h-9i0j-k1l2m3n4o5p6')
ON CONFLICT DO NOTHING;
