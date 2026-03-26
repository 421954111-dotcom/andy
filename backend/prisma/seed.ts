import "dotenv/config";
import bcrypt from "bcrypt";
import { PrismaClient } from "../generated/prisma/client";
import { UserRole } from "../generated/prisma/enums";

const prisma = new PrismaClient();

function getLocalYMD(dateObj: Date) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

async function main() {
  // Reset for dev/seed runs.
  await prisma.trackingOpen.deleteMany();
  await prisma.aiExtraction.deleteMany();
  await prisma.event.deleteMany();
  await prisma.trackingLink.deleteMany();
  await prisma.lead.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash("123456", 10);

  const sales1 = await prisma.user.create({
    data: {
      identifier: "sales_001",
      displayName: "张弛",
      passwordHash,
      role: UserRole.SALES,
    },
  });
  const sales2 = await prisma.user.create({
    data: {
      identifier: "sales_002",
      displayName: "王总",
      passwordHash,
      role: UserRole.SALES,
    },
  });

  // Seed leads (matching the demo UI companies).
  const leads = [
    {
      name: "北京字节跳动科技有限公司",
      legalRep: "张一鸣",
      code: "911100MA00XXXX",
      region: "北京市 海淀区",
      shareholders: "字节跳动有限公司 (100%)",
      score: 0,
      assignedToUserId: null,
    },
    {
      name: "阿里巴巴网络技术有限公司",
      legalRep: "戴珊",
      code: "9133017996XXXX",
      region: "浙江省 杭州市",
      shareholders: "淘宝软件有限公司 (100%)",
      score: 8,
      assignedToUserId: sales2.id,
    },
    {
      name: "腾讯科技（深圳）有限公司",
      legalRep: "马化腾",
      code: "914403007298XXXX",
      region: "广东省 深圳市",
      shareholders: "深圳市腾讯计算机系统 (100%)",
      score: 0,
      assignedToUserId: null,
    },
    {
      name: "百度时代网络技术有限公司",
      legalRep: "崔珊珊",
      code: "911100008021XXXX",
      region: "北京市 海淀区",
      shareholders: "百度控股有限公司 (100%)",
      score: 6,
      assignedToUserId: sales2.id,
    },
    {
      name: "美团点评",
      legalRep: "王兴",
      code: "911101085513XXXX",
      region: "北京市 朝阳区",
      shareholders: "王兴 (95%), 穆荣均 (5%)",
      score: 0,
      assignedToUserId: null,
    },
    {
      name: "京东集团",
      legalRep: "刘强东",
      code: "911103027839XXXX",
      region: "北京市 大兴区",
      shareholders: "刘强东 (45%), 腾讯控股 (15%)",
      score: 9,
      assignedToUserId: sales2.id,
    },
    {
      name: "拼多多科技有限公司",
      legalRep: "陈磊",
      code: "91310000MA1FXXXX",
      region: "上海市 长宁区",
      shareholders: "杭州埃米网络科技 (100%)",
      score: 0,
      assignedToUserId: null,
    },
    {
      name: "网易（杭州）网络有限公司",
      legalRep: "丁磊",
      code: "913301087882XXXX",
      region: "浙江省 杭州市",
      shareholders: "丁磊 (99%), 广州网易 (1%)",
      score: 5,
      assignedToUserId: sales2.id,
    },
    {
      name: "滴滴出行科技有限公司",
      legalRep: "程维",
      code: "91110108MA00XXXX",
      region: "北京市 海淀区",
      shareholders: "程维 (49%), 软银亚洲 (50%)",
      score: 0,
      assignedToUserId: null,
    },
    {
      name: "华为投资控股有限公司",
      legalRep: "赵明路",
      code: "914403007452XXXX",
      region: "广东省 深圳市",
      shareholders: "工会委员会 (99%), 任正非 (1%)",
      score: 7,
      assignedToUserId: sales2.id,
    },
  ];

  await prisma.lead.createMany({
    data: leads.map((l) => ({
      name: l.name,
      legalRep: l.legalRep,
      code: l.code,
      region: l.region,
      shareholders: l.shareholders,
      score: l.score,
      assignedToUserId: l.assignedToUserId ?? undefined,
      assignedAt: l.assignedToUserId ? new Date() : undefined,
    })),
  });

  // Seed events (matching the demo initial 2 items).
  const today = new Date();
  const tomorrow = new Date(today.getTime() + 86400000);

  await prisma.event.createMany({
    data: [
      {
        ownerUserId: sales1.id,
        eventDate: getLocalYMD(today),
        eventTime: "14:30",
        customer: "李总 (阿里网络)",
        profile: "采购负责人，对价格敏感，需要提供竞品对比。",
        score: 10,
      },
      {
        ownerUserId: sales1.id,
        eventDate: getLocalYMD(tomorrow),
        eventTime: "10:00",
        customer: "张总 (腾讯科技)",
        profile: "业务线老大，看重效率，讨厌繁琐流程。",
        score: 6,
      },
    ],
  });
}

main()
  .catch((e) => {
    // eslint-disable-next-line no-console
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

