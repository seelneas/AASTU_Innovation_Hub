const bcrypt = require('bcrypt');
const { Client } = require('pg');
require('dotenv').config();

async function seed() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL
  });

  try {
    await client.connect();
    console.log('Connected to database');

    const passwordHash = await bcrypt.hash('Password123', 10);
    
    const users = [
      { email: 'innovator@aastu.edu.et',  name: 'Abebe Girma',    role: 'STU', college: 'ELEC', department: 'Software Engineering',     phone: '+251911223344' },
      { email: 'innovator1@aastu.edu.et', name: 'Selam Tesfaye',  role: 'STU', college: 'ELEC', department: 'Software Engineering',     phone: '+251911223345' },
      { email: 'innovator2@aastu.edu.et', name: 'Tigist Haile',   role: 'STU', college: 'ELEC', department: 'Electrical Engineering',   phone: '+251922334455' },
      { email: 'innovator3@aastu.edu.et', name: 'Dawit Bekele',   role: 'STU', college: 'MECH', department: 'Mechanical Engineering',   phone: '+251933445566' },
      { email: 'innovator4@aastu.edu.et', name: 'Hana Mulugeta',  role: 'STU', college: 'CVIL', department: 'Civil Engineering',        phone: '+251944556677' },
      { email: 'innovator5@aastu.edu.et', name: 'Yonas Alemu',    role: 'STU', college: 'ELEC', department: 'Computer Engineering',    phone: '+251955667788' },
      { email: 'test3@aastu.edu.et',     name: 'Test Innovator 3', role: 'STU', college: 'ELEC', department: 'Software Engineering',   phone: '+251955667789' },
      { email: 'mentor@aastu.edu.et',  name: 'Test Mentor',          role: 'MTR', college: 'ELEC', department: 'Software Engineering',   phone: '+251911556677' },
      { email: 'mentor1@aastu.edu.et', name: 'Test Mentor 1',         role: 'MTR', college: 'ELEC', department: 'Electrical Engineering', phone: '+251911556678' },
      { email: 'mentor2@aastu.edu.et', name: 'Dr. Alemu Teshome',     role: 'MTR', college: 'ELEC', department: 'Software Engineering',   phone: '+251911556679' },
      { email: 'mentor3@aastu.edu.et', name: 'Dr. Mekdes Hailu',      role: 'MTR', college: 'ELEC', department: 'Software Engineering',   phone: '+251911556680' },
      { email: 'mentor4@aastu.edu.et', name: 'Dr. Biruk Tadesse',     role: 'MTR', college: 'ELEC', department: 'Software Engineering',   phone: '+251911556681' },
      { email: 'coordinator@aastu.edu.et', name: 'Test Coordinator', role: 'CRD', college: 'ADMIN', department: 'Management', phone: '+251911889900' },
      { email: 'advisor@aastu.edu.et', name: 'Test Advisor', role: 'ADV', college: 'ADMIN', department: 'Management', phone: '+251911889901' },
      { email: 'uil@aastu.edu.et', name: 'Test UIL', role: 'UIL', college: 'ADMIN', department: 'Management', phone: '+251911889902' },
      { email: 'vp@aastu.edu.et', name: 'Test VP', role: 'VP', college: 'ADMIN', department: 'Management', phone: '+251911889903' },
      { email: 'president@aastu.edu.et', name: 'Test President', role: 'PRES', college: 'ADMIN', department: 'Management', phone: '+251911889904' },
    ];

    for (const u of users) {
      await client.query(
        `INSERT INTO users (email, full_name, password_hash, role, college, department, phone, is_verified, is_active) 
         VALUES ($1, $2, $3, $4, $5, $6, $7, true, true) 
         ON CONFLICT (email) DO UPDATE SET 
         role = EXCLUDED.role, 
         password_hash = EXCLUDED.password_hash,
         college = EXCLUDED.college,
         department = EXCLUDED.department,
         phone = EXCLUDED.phone,
         is_verified = true,
         is_active = true`,
        [u.email, u.name, passwordHash, u.role, u.college, u.department, u.phone]
      );
      console.log(`Seeded/Updated user: ${u.email} (${u.role})`);
    }

    console.log('\nSeed completed successfully!');
    console.log('Password for all users: Password123');
  } catch (err) {
    console.error('Seed error:', err);
  } finally {
    await client.end();
  }
}

seed();
