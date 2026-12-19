import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const menu = await prisma.menu.upsert({
    where: { code: 'service_requests' },
    update: { name: 'Request Jasa', route: '/service-requests', icon: 'FileSpreadsheet', sortOrder: 13 },
    create: {
      code: 'service_requests',
      name: 'Request Jasa',
      route: '/service-requests',
      icon: 'FileSpreadsheet',
      sortOrder: 13,
      isMobileVisible: false,
    },
  });
  console.log('Menu upserted:', menu.code, menu.id);

  // Beri akses penuh ke ACCOUNTING & ADMIN_OPS & MANAGER yang sudah punya matrix permission menu lain
  const roles = await prisma.role.findMany({
    where: { code: { in: ['ACCOUNTING', 'ADMIN_OPS', 'MANAGER'] } },
    include: { users: { select: { id: true } } },
  });
  for (const role of roles) {
    for (const u of role.users) {
      const isManager = role.code === 'MANAGER';
      await prisma.userMenuPermission.upsert({
        where: { uq_user_menu: { userId: u.id, menuId: menu.id } } as never,
        update: {},
        create: {
          userId: u.id,
          menuId: menu.id,
          canView: true,
          canCreate: !isManager,
          canEdit: !isManager,
          canDelete: role.code === 'ADMIN_OPS',
          canApprove: role.code === 'ACCOUNTING' || isManager,
        },
      }).catch(async () => {
        const exists = await prisma.userMenuPermission.findFirst({
          where: { userId: u.id, menuId: menu.id },
        });
        if (!exists) {
          await prisma.userMenuPermission.create({
            data: {
              userId: u.id,
              menuId: menu.id,
              canView: true,
              canCreate: !isManager,
              canEdit: !isManager,
              canDelete: role.code === 'ADMIN_OPS',
              canApprove: role.code === 'ACCOUNTING' || isManager,
            },
          });
        }
      });
    }
  }
  console.log('Permission default menu Request Jasa diterapkan.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
