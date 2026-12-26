BEGIN;
CREATE TABLE IF NOT EXISTS provider (
 id int PRIMARY KEY, active boolean DEFAULT true NOT NULL,
 used int NOT NULL DEFAULT 0 CHECK(used BETWEEN 0 AND 10),
 month_key text NOT NULL DEFAULT to_char(now() at time zone 'UTC','YYYY-MM')
);
INSERT INTO provider(id) SELECT generate_series(1,8) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS service (
 id int PRIMARY KEY, required int[] NOT NULL, rotating int[] NOT NULL, pos int NOT NULL DEFAULT 0
);
INSERT INTO service(id,required,rotating) VALUES
 (1,'{1}','{2,3,4}'), (2,'{5}','{6,7,8}'), (3,'{1,4}','{2,3,5,6,7,8}') ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS lead (
 id serial PRIMARY KEY, name text NOT NULL, mobile text NOT NULL CHECK(mobile ~ '^[0-9]{10}$'),
 city text NOT NULL, service int NOT NULL REFERENCES service, details text NOT NULL,
 created timestamptz DEFAULT now(), reason text, UNIQUE(mobile,service)
);
CREATE TABLE IF NOT EXISTS assignment (
 provider int REFERENCES provider, lead int REFERENCES lead, received timestamptz DEFAULT clock_timestamp(),
 notification text DEFAULT 'queued', attempts int DEFAULT 0, PRIMARY KEY(provider,lead)
);
CREATE INDEX IF NOT EXISTS inbox ON assignment(provider,received DESC);
CREATE TABLE IF NOT EXISTS payment (
 id uuid PRIMARY KEY, provider int REFERENCES provider, status text DEFAULT 'pending', created timestamptz DEFAULT now()
);
CREATE TABLE IF NOT EXISTS event (
 id uuid PRIMARY KEY, payment uuid REFERENCES payment, status text, created timestamptz DEFAULT now()
);
ALTER TABLE provider ENABLE ROW LEVEL SECURITY;
ALTER TABLE service ENABLE ROW LEVEL SECURITY;
ALTER TABLE lead ENABLE ROW LEVEL SECURITY;
ALTER TABLE assignment ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment ENABLE ROW LEVEL SECURITY;
ALTER TABLE event ENABLE ROW LEVEL SECURITY;
COMMIT;
