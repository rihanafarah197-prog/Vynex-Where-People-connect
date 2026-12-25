import 'dotenv/config';
import readline from 'readline';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Ask a question in the terminal. hidden=true hides what you type (for passwords).
function ask(question, hidden = false) {
  return new Promise(resolve => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      rl._writeToOutput = text => {
        if (text.includes(question)) rl.output.write(text); // show the question itself
      };
    }
    rl.question(question, answer => {
      rl.close();
      if (hidden) process.stdout.write('\n');
      resolve(answer);
    });
  });
}

const email = String(process.argv[2] || '').toLowerCase().trim();
const role = process.argv[3] === 'member' ? 'member' : 'admin';

if (!emailPattern.test(email)) {
  console.log('Usage: node scripts/createAdmin.js person@company.com [admin|member]');
  process.exit(1);
}

await mongoose.connect(process.env.MONGODB_URI);
try {
  const existing = await User.findOne({ email });
  if (existing) {
    // The person already has an account: only change the role, never the password.
    existing.role = role;
    existing.isActive = true;
    await existing.save();
    console.log(`${email} is now "${role}". They must sign out and sign in again.`);
  } else {
    console.log(`No account for ${email} yet. Creating one.`);
    const firstName = (await ask('First name: ')).trim();
    const lastName = (await ask('Last name: ')).trim();
    const password = await ask('Password (min 12 characters, hidden): ', true);
    const confirm = await ask('Confirm password: ', true);
    if (password.length < 12) throw new Error('Password must be at least 12 characters.');
    if (password !== confirm) throw new Error('Passwords do not match.');
    await User.create({
      firstName, lastName, email, role, isActive: true,
      passwordHash: await bcrypt.hash(password, 12)
    });
    console.log(`Created ${role} account for ${email}.`);
  }
} catch (err) {
  console.log('Error:', err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}