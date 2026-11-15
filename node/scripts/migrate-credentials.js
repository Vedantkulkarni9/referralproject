import 'dotenv/config';
import mongoose from 'mongoose';
import Profile from '../models/Profile.js';
import Credentials from '../credentials.js';
import { connectPostgres, pool } from '../postgres.js';
import { hashPassword } from '../passwords.js';

// Stop the API before running this command. Safe to rerun after interruption.
try {
  await connectPostgres();
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/referral_project');
  let migrated = 0;
  for await (const profile of Profile.collection.find({})) {
    const profileId = String(profile._id);
    const email = profile.email.trim().toLowerCase();
    let existing = await Credentials.findByEmail(email);
    if (!existing) {
      if (!profile.passwordHash && (!process.argv.includes('--allow-legacy-phone') || !profile.phone)) {
        throw new Error(`Profile ${profileId} has no password hash. Use --allow-legacy-phone to explicitly migrate its old phone password.`);
      }
      await Credentials.create({ profileId, email,
        passwordHash: profile.passwordHash || await hashPassword(profile.phone) });
      existing = await Credentials.findByEmail(email);
    }
    // Never discard a MongoDB hash if SQL points to another account or password.
    if (existing.profile_id !== profileId || (profile.passwordHash && existing.password_hash !== profile.passwordHash)) {
      throw new Error(`Credential conflict for profile ${profileId}; resolve it before retrying.`);
    }
    await Profile.collection.updateOne({ _id: profile._id }, { $unset: { passwordHash: '' } });
    migrated++;
  }
  console.log(`Migrated ${migrated} account(s). Password hashes now live only in PostgreSQL.`);
} catch (error) {
  console.error('Credential migration failed:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
  await pool.end();
}
