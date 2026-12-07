CREATE TABLE accounts (
    email TEXT PRIMARY KEY NOT NULL,
    salt TEXT NOT NULL,
    password_hash TEXT NOT NULL
);
CREATE TABLE sessions (
    token_hash TEXT PRIMARY KEY NOT NULL,
    owner TEXT NOT NULL,
    expires_at INTEGER NOT NULL
);
CREATE INDEX sessions_expiry ON sessions(expires_at);
CREATE TABLE profiles (
    owner TEXT PRIMARY KEY NOT NULL,
    nickname TEXT NOT NULL
);
CREATE TABLE cart_items (
    owner TEXT NOT NULL,
    product TEXT NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 20),
    PRIMARY KEY (owner, product)
) WITHOUT ROWID;
CREATE TABLE favorites (
    owner TEXT NOT NULL,
    position INTEGER NOT NULL,
    product TEXT NOT NULL,
    PRIMARY KEY (owner, position)
) WITHOUT ROWID;
CREATE TABLE order_history (
    owner TEXT NOT NULL,
    position INTEGER NOT NULL,
    description TEXT NOT NULL,
    PRIMARY KEY (owner, position)
) WITHOUT ROWID;
CREATE TABLE chat_messages (
    owner TEXT NOT NULL,
    position INTEGER NOT NULL,
    sender TEXT NOT NULL,
    body TEXT NOT NULL,
    sent_at INTEGER NOT NULL,
    PRIMARY KEY (owner, position)
) WITHOUT ROWID;
