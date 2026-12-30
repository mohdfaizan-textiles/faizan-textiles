CREATE TABLE photo_storage (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  encrypted_settings TEXT NOT NULL
);
