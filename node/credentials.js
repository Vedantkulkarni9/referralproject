import { pool } from './postgres.js';

const Credentials = {
  async findByEmail(email) {
    const { rows } = await pool.query(
      'SELECT profile_id, email, password_hash FROM user_credentials WHERE email = $1', [email]
    );
    return rows[0] || null;
  },

  async create({ profileId, email, passwordHash }) {
    await pool.query(
      'INSERT INTO user_credentials (profile_id, email, password_hash) VALUES ($1, $2, $3)',
      [profileId, email, passwordHash]
    );
  },

  async upgradePassword(profileId, previousHash, passwordHash) {
    await pool.query(
      'UPDATE user_credentials SET password_hash = $1 WHERE profile_id = $2 AND password_hash = $3',
      [passwordHash, profileId, previousHash]
    );
  }
};

export default Credentials;
