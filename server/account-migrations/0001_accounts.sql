CREATE TABLE IF NOT EXISTS careeros_accounts (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
  username VARCHAR(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  email VARCHAR(254) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  avatar VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'orbit',
  password_hash VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY careeros_accounts_username_unique (username),
  UNIQUE KEY careeros_accounts_email_unique (email)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS careeros_account_sessions (
  token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
  user_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  expires_at DATETIME(3) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY careeros_session_owner_expiry (user_id, expires_at),
  CONSTRAINT careeros_session_owner_fk FOREIGN KEY (user_id) REFERENCES careeros_accounts(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS careeros_workspaces (
  user_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
  entries JSON NOT NULL,
  revision BIGINT UNSIGNED NOT NULL DEFAULT 0,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT careeros_workspace_owner_fk FOREIGN KEY (user_id) REFERENCES careeros_accounts(id)
) ENGINE=InnoDB;
