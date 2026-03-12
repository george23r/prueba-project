import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting seed...');

  const adminUsername = 'mono660617Luis';
  const adminPassword = '1109660617nn6n4h27J@';

  // Check if admin already exists
  const existingAdmin = await prisma.user.findFirst({
    where: {
      OR: [
        { email: 'admin@smartbiz.com' },
        { name: adminUsername }
      ]
    },
  });

  if (existingAdmin) {
    console.log('⚠️  Admin user already exists, updating...');
    
    // Update to admin with new credentials
    const hashedPassword = await bcrypt.hash(adminPassword, 10);
    await prisma.user.update({
      where: { id: existingAdmin.id },
      data: { 
        email: 'admin@smartbiz.com',
        password: hashedPassword,
        name: adminUsername,
        role: Role.ADMIN,
      },
    });
    console.log('✅ Admin user updated with new credentials');
  } else {
    // Create admin user
    const hashedPassword = await bcrypt.hash(adminPassword, 10);
    
    const admin = await prisma.user.create({
      data: {
        email: 'admin@smartbiz.com',
        password: hashedPassword,
        name: adminUsername,
        role: Role.ADMIN,
      },
    });

    console.log('✅ Admin user created:', admin.email);
  }

  // Update or create the manager user
  const managerEmail = '--112.jor1020@gmail.com';
  const managerPassword = 'Jor1020@'; // You may need to set this password
  
  const existingManager = await prisma.user.findUnique({
    where: { email: managerEmail },
  });

  if (existingManager) {
    console.log('⚠️  Manager user already exists, updating role...');
    await prisma.user.update({
      where: { id: existingManager.id },
      data: { role: Role.MANAGER },
    });
    console.log('✅ Manager user role updated to MANAGER');
  } else {
    console.log('⚠️  Manager user does not exist, creating...');
    const hashedPassword = await bcrypt.hash(managerPassword, 10);
    await prisma.user.create({
      data: {
        email: managerEmail,
        password: hashedPassword,
        name: 'Manager User',
        role: Role.MANAGER,
      },
    });
    console.log('✅ Manager user created with MANAGER role');
  }

  console.log('✅ Seed completed!');
  console.log('📝 Login credentials:');
  console.log('   Username:', adminUsername);
  console.log('   Manager Email:', managerEmail);
}

main()
  .catch((e) => {
    console.error('❌ Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
