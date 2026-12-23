/**
 * 诺亚方舟产研团队座位表 — Single Source of Truth (60 Main Seats: A~F, 01~10)
 *
 * Spatial mapping in Blender world coordinates:
 *   Row A (瞿栋组) -> Y = 7.70   (Southmost, next to 运维区)
 *   Row B (许杰组) -> Y = 10.85
 *   Row C (坤敏组) -> Y = 14.00
 *   Row D (金磊组) -> Y = 17.15  (D05 王威 = User's own desk!)
 *   Row E (周宇组) -> Y = 20.30
 *   Row F (文强组) -> Y = 23.45  (Northmost, next to 领导办公室)
 *
 *   Seat 01..05 (Left column in chart)  = South side of desk (Y - 0.35), facing North (+Y)
 *   Seat 06..10 (Right column in chart) = North side of desk (Y + 0.35), facing South (-Y)
 *   01/06 = closest to Main Corridor & Plant Cabinet (X = 3.50)
 *   05/10 = closest to East Curtain Wall Window      (X = 8.70)
 */

export const ROW_YS = [7.7, 10.85, 14.0, 17.15, 20.3, 23.45];
export const DESK_XS = [3.5, 4.8, 6.1, 7.4, 8.7];

export const ROLES = {
  product_lead: { label: '产品负责人', short: '产品负责人', bg: '#8c4a12', text: '#ffffff', border: '#5c2f0a' },
  pm:           { label: '产品经理',   short: '产品',       bg: '#f7d674', text: '#3d2c06', border: '#c99b2e' },
  pm_be:        { label: '项目经理兼后端', short: '项目',   bg: '#126b5c', text: '#ffffff', border: '#0a443a' },
  backend:      { label: '其他后端',   short: '后端',       bg: '#ffffff', text: '#252832', border: '#9aa4b2' },
  qa:           { label: '测试',       short: '测试',       bg: '#dce9fa', text: '#1d4478', border: '#8cb0df' },
  fe_lead:      { label: '前端负责人', short: '前端负责人', bg: '#5a3d99', text: '#ffffff', border: '#3a2468' },
  fe:           { label: '前端',       short: '前端',       bg: '#eae0fa', text: '#4a2b82', border: '#b399e2' },
  intern:       { label: '实习生',     short: '实习生',     bg: '#dbf2e3', text: '#1f6137', border: '#85c49b' },
  impl:         { label: '实施',       short: '实施',       bg: '#fde8cd', text: '#8c4408', border: '#e5a35c' },
  flex:         { label: '机动位',     short: '机动',       bg: '#eef1f5', text: '#7d8594', border: '#b8c0cc', dashed: true },
};

export const GROUPS_META = [
  {
    code: 'A',
    name: '瞿栋组',
    rowIdx: 0,
    locationHint: '最南侧第 1 排 · 紧邻运维区与茶水间',
    seats: [
      ['A01', '白久文', 'backend'],
      ['A02', '黄易奇', 'backend'],
      ['A03', '姚明昊', 'backend'],
      ['A04', '机动', 'flex'],
      ['A05', '机动', 'flex'],
      ['A06', '程喜文', 'qa'],
      ['A07', '丁叶霞', 'qa'],
      ['A08', '洪璨婵', 'pm'],
      ['A09', '机动', 'flex'],
      ['A10', '机动', 'flex'],
    ],
  },
  {
    code: 'B',
    name: '许杰组',
    rowIdx: 1,
    locationHint: '南侧第 2 排 · 正对 HONOR 25项软著墙',
    seats: [
      ['B01', '郭振宇', 'fe'],
      ['B02', '尉胡龙', 'backend'],
      ['B03', '朱琴', 'backend'],
      ['B04', '张贵元', 'impl'],
      ['B05', '章淑敏', 'impl'],
      ['B06', '邹思', 'qa'],
      ['B07', '杨德胜', 'backend'],
      ['B08', '许杰', 'pm_be'],
      ['B09', '陈秋欢', 'pm'],
      ['B10', '机动', 'flex'],
    ],
  },
  {
    code: 'C',
    name: '坤敏组',
    rowIdx: 2,
    locationHint: '中南段第 3 排 · 正对木饰面墙',
    seats: [
      ['C01', '张华', 'qa'],
      ['C02', '敖冲', 'qa'],
      ['C03', '沈哲', 'backend'],
      ['C04', '陈颖', 'pm'],
      ['C05', '王坤敏', 'pm_be'],
      ['C06', '吴俊杰', 'fe'],
      ['C07', '王帅', 'backend'],
      ['C08', '陈学礼', 'backend'],
      ['C09', '施敏燕', 'pm'],
      ['C10', '机动', 'flex'],
    ],
  },
  {
    code: 'D',
    name: '金磊组',
    rowIdx: 3,
    locationHint: '正中第 4 排 · 绿萝长廊中段（带金奖牌矮柜）',
    seats: [
      ['D01', '张争', 'backend'],
      ['D02', '薛丽佳', 'qa'],
      ['D03', '胡丹', 'qa'],
      ['D04', '张文鑫', 'fe'],
      ['D05', '王威', 'fe_lead'],
      ['D06', '吉星有', 'backend'],
      ['D07', '陈杰', 'backend'],
      ['D08', '金磊', 'pm_be'],
      ['D09', '叶洗亚', 'intern'],
      ['D10', '王书敏', 'intern'],
    ],
  },
  {
    code: 'E',
    name: '周宇组',
    rowIdx: 4,
    locationHint: '中北段第 5 排 · 靠近西侧玻璃中门',
    seats: [
      ['E01', '杜海洋', 'qa'],
      ['E02', '林浩', 'qa'],
      ['E03', '梅敏杰', 'pm'],
      ['E04', '刘强', 'pm'],
      ['E05', '朱晨阳', 'backend'],
      ['E06', '俞敏敏', 'qa'],
      ['E07', '顾玲峰', 'backend'],
      ['E08', '王瑞阳', 'backend'],
      ['E09', '周宇', 'pm_be'],
      ['E10', '朱国强', 'backend'],
    ],
  },
  {
    code: 'F',
    name: '文强组',
    rowIdx: 5,
    locationHint: '最北侧第 6 排 · 紧邻领导玻璃办公室与北区',
    seats: [
      ['F01', '沈佳玲', 'qa'],
      ['F02', '王万通', 'qa'],
      ['F03', '高晶晶', 'qa'],
      ['F04', '徐畅', 'pm'],
      ['F05', '刘斌元', 'product_lead'],
      ['F06', '尚世康', 'backend'],
      ['F07', '花东权', 'backend'],
      ['F08', '张卫杰', 'backend'],
      ['F09', '郑哲辉', 'pm'],
      ['F10', '贾文强', 'pm_be'],
    ],
  },
];

// Flattened list of all 60 seats with exact Blender (bx, by) coordinates
export const ALL_SEATS = [];
export const SEAT_MAP = new Map();

for (const grp of GROUPS_META) {
  const ry = ROW_YS[grp.rowIdx];
  grp.seats.forEach(([id, name, role], idx) => {
    const isSouth = idx < 5; // 01..05 = South side, 06..10 = North side
    const slotIdx = isSouth ? idx : idx - 5;
    const bx = DESK_XS[slotIdx];
    const deskY = isSouth ? ry - 0.35 : ry + 0.35;
    const chairY = isSouth ? ry - 0.90 : ry + 0.90;
    const seatObj = {
      id,
      name,
      role,
      roleMeta: ROLES[role],
      groupCode: grp.code,
      groupName: grp.name,
      rowIdx: grp.rowIdx,
      side: isSouth ? 'S' : 'N',
      slotIdx,
      bx,
      by: deskY,
      chairY,
      rowY: ry,
      isFlex: role === 'flex',
      isOwner: id === 'D05',
    };
    ALL_SEATS.push(seatObj);
    SEAT_MAP.set(id, seatObj);
  });
}
