import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';

import config from './config.js';
import db from './db.js';
import { authMiddleware } from './middleware/auth.js';
import { authLimiter, apiLimiter } from './middleware/rateLimit.js';

import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import productRoutes from './routes/products.js';
import orderRoutes from './routes/orders.js';
import postRoutes from './routes/posts.js';
import dashboardRoutes from './routes/dashboard.js';
import uploadRoutes from './routes/upload.js';
import notificationRoutes from './routes/notifications.js';
import roleRoutes from './routes/roles.js';
import settingsRoutes from './routes/settings.js';
import communityRoutes from './routes/community.js';
import auditRoutes from './routes/audit.js';
import gamificationRoutes from './routes/gamification.js';
import { startNotificationScheduler } from './lib/notifier.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

// ── 中间件 ───────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// 请求日志
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - start;
    if (req.path.startsWith('/api')) {
      console.log(`${req.method} ${req.path} ${res.statusCode} ${ms}ms`);
    }
  });
  next();
});

// 静态文件
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

// ── 路由 ─────────────────────────────────────────────────────────────
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/users', apiLimiter, userRoutes);
app.use('/api/products', apiLimiter, productRoutes);
app.use('/api/orders', apiLimiter, orderRoutes);
app.use('/api/posts', apiLimiter, postRoutes);
app.use('/api/dashboard', apiLimiter, dashboardRoutes);
app.use('/api/upload', apiLimiter, authMiddleware, uploadRoutes);
app.use('/api/notifications', apiLimiter, notificationRoutes);
app.use('/api/roles', apiLimiter, roleRoutes);
app.use('/api/settings', apiLimiter, settingsRoutes);
app.use('/api/community', apiLimiter, communityRoutes);
app.use('/api/audit', apiLimiter, auditRoutes);
app.use('/api/gamification', apiLimiter, gamificationRoutes);

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// ── 全局错误处理 ─────────────────────────────────────────────────────
app.use((err, req, res, _next) => {
  console.error('❌', err.message);
  if (err.message?.includes('仅支持图片文件')) {
    return res.status(400).json({ message: err.message });
  }
  res.status(err.status || 500).json({
    message: process.env.NODE_ENV === 'production' ? '服务器内部错误' : err.message,
  });
});

// ── 初始种子数据 ─────────────────────────────────────────────────────
function seed() {
  const existing = db.queryOne("SELECT id FROM users WHERE username='admin'");
  if (existing) return;

  console.log('🌱 正在生成初始数据...');

  const adminPwd = bcrypt.hashSync('admin123', 10);
  const userPwd  = bcrypt.hashSync('123456', 10);

  // ── RBAC: 角色 ────────────────────────────────────────────────────
  const roles = [
    ['super_admin', '超级管理员', '拥有系统全部权限', 1],
    ['operations',  '运营',       '负责商品、订单、社区运营', 1],
    ['finance',     '财务',       '查看订单和营收数据', 1],
    ['customer_service', '客服',  '处理订单和用户咨询', 1],
    ['warehouse',   '仓库管理员', '管理商品库存和发货', 1],
  ];
  roles.forEach(([name, label, desc, isSys]) => {
    db.run('INSERT INTO roles (name,label,description,is_system) VALUES (?,?,?,?)', [name, label, desc, isSys]);
  });

  // ── RBAC: 权限树 ──────────────────────────────────────────────────
  const perms = [
    // menu permissions (parent_id=null)
    ['dashboard',       '仪表盘',    'menu',   '', null, '/dashboard',    'LayoutDashboard', 1],
    ['products',        '商品管理',  'menu',   '', null, '/products',     'Package',         2],
    ['orders',          '订单管理',  'menu',   '', null, '/orders',       'ShoppingCart',    3],
    ['users',           '用户管理',  'menu',   '', null, '/users',        'Users',           4],
    ['community',       '社区',      'menu',   '', null, '/community',    'MessageSquare',   5],
    ['notifications',   '消息通知',  'menu',   '', null, '/notifications','Bell',            6],
    ['roles',           '角色管理',  'menu',   '', null, '/roles',        'Shield',          7],
    ['settings',        '系统设置',  'menu',   '', null, '/settings',     'Settings',        8],
    ['moderator',       '版主后台',  'menu',   '', null, '/moderator',    'Gavel',           9],
    ['audit',           '内容审核',  'menu',   '', null, '/audit',        'ShieldAlert',    10],
    ['gamification',    '社区中心',  'menu',   '', null, '/gamification', 'Trophy',         11],
    // button permissions (products)
    ['products:create', '新增商品',  'button', 'products', null, '', '', 0],
    ['products:edit',   '编辑商品',  'button', 'products', null, '', '', 0],
    ['products:delete', '删除商品',  'button', 'products', null, '', '', 0],
    // button permissions (orders)
    ['orders:edit',     '修改订单',  'button', 'orders', null, '', '', 0],
    ['orders:export',   '导出订单',  'button', 'orders', null, '', '', 0],
    // button permissions (users)
    ['users:create',    '新增用户',  'button', 'users', null, '', '', 0],
    ['users:edit',      '编辑用户',  'button', 'users', null, '', '', 0],
    ['users:delete',    '删除用户',  'button', 'users', null, '', '', 0],
    ['users:assign',    '分配角色',  'button', 'users', null, '', '', 0],
    // button permissions (community)
    ['community:create','发布帖子',  'button', 'community', null, '', '', 0],
    ['community:delete','删除帖子',  'button', 'community', null, '', '', 0],
    // button permissions (roles)
    ['roles:create',    '新增角色',  'button', 'roles', null, '', '', 0],
    ['roles:edit',      '编辑角色',  'button', 'roles', null, '', '', 0],
    ['roles:delete',    '删除角色',  'button', 'roles', null, '', '', 0],
    ['roles:assign',    '分配权限',  'button', 'roles', null, '', '', 0],
    // data permissions
    ['data:all',        '查看全部数据', 'data', '', null, '', '', 0],
    ['data:department', '仅查看本部门', 'data', '', null, '', '', 0],
  ];
  perms.forEach(([name, label, type, module, parentId, path, icon, sort]) => {
    db.run('INSERT INTO permissions (name,label,type,module,parent_id,path,icon,sort) VALUES (?,?,?,?,?,?,?,?)',
      [name, label, type, module, parentId, path, icon, sort]);
  });

  // Set parent_id for button perms (link to their menu parent)
  const allPerms = db.query('SELECT id, name, module FROM permissions');
  const permMap = Object.fromEntries(allPerms.map(p => [p.name, p.id]));
  allPerms.filter(p => p.module).forEach(p => {
    const parentId = permMap[p.module];
    if (parentId) db.run('UPDATE permissions SET parent_id = ? WHERE id = ?', [parentId, p.id]);
  });

  // ── RBAC: 角色-权限关联 ───────────────────────────────────────────
  const allRoles = db.query('SELECT id, name FROM roles');
  const roleMap = Object.fromEntries(allRoles.map(r => [r.name, r.id]));

  // super_admin: all permissions
  const allPermIds = allPerms.map(p => p.id);
  allPermIds.forEach(pid => {
    db.run('INSERT INTO role_permissions (role_id, permission_id) VALUES (?,?)', [roleMap.super_admin, pid]);
  });

  // operations: dashboard, products(all), orders(all), community(all), notifications
  const opsPerms = ['dashboard','products','products:create','products:edit','products:delete',
    'orders','orders:edit','orders:export','community','community:create','community:delete',
    'notifications','moderator','audit','gamification','data:department'];
  opsPerms.forEach(n => {
    if (permMap[n]) db.run('INSERT INTO role_permissions (role_id,permission_id) VALUES (?,?)', [roleMap.operations, permMap[n]]);
  });

  // finance: dashboard, orders(view only + export)
  const finPerms = ['dashboard','orders','orders:export','data:department'];
  finPerms.forEach(n => {
    if (permMap[n]) db.run('INSERT INTO role_permissions (role_id,permission_id) VALUES (?,?)', [roleMap.finance, permMap[n]]);
  });

  // customer_service: orders(view+edit), notifications, community
  const csPerms = ['orders','orders:edit','notifications','community','community:create','data:department'];
  csPerms.forEach(n => {
    if (permMap[n]) db.run('INSERT INTO role_permissions (role_id,permission_id) VALUES (?,?)', [roleMap.customer_service, permMap[n]]);
  });

  // warehouse: products(view+edit stock), orders(view shipping)
  const whPerms = ['products','products:edit','orders','notifications','data:department'];
  whPerms.forEach(n => {
    if (permMap[n]) db.run('INSERT INTO role_permissions (role_id,permission_id) VALUES (?,?)', [roleMap.warehouse, permMap[n]]);
  });

  // ── 用户 (with departments and new roles) ─────────────────────────
  db.run("INSERT INTO users (username,password,nickname,email,role,department,community_role) VALUES (?,?,?,?,?,?,?)",
    ['admin', adminPwd, '超级管理员', 'admin@example.com', 'super_admin', '管理层', 'admin']);
  db.run("INSERT INTO users (username,password,nickname,email,role,department,community_role) VALUES (?,?,?,?,?,?,?)",
    ['user1', userPwd, '小红薯', 'user1@example.com', 'operations', '运营部', 'moderator']);
  db.run("INSERT INTO users (username,password,nickname,email,role,department,community_role) VALUES (?,?,?,?,?,?,?)",
    ['editor', userPwd, '编辑员', 'editor@example.com', 'operations', '运营部', 'vip']);
  db.run("INSERT INTO users (username,password,nickname,email,role,department,community_role) VALUES (?,?,?,?,?,?,?)",
    ['xiaoming', userPwd, '小明同学', 'xiaoming@example.com', 'finance', '财务部', 'member']);
  db.run("INSERT INTO users (username,password,nickname,email,role,department,community_role) VALUES (?,?,?,?,?,?,?)",
    ['foodie', userPwd, '美食达人', 'foodie@example.com', 'customer_service', '客服部', 'vip']);
  db.run("INSERT INTO users (username,password,nickname,email,role,department,community_role) VALUES (?,?,?,?,?,?,?)",
    ['warehouse1', userPwd, '仓库管理员小王', 'warehouse1@example.com', 'warehouse', '仓储部', 'member']);

  // ── 商品 ────────────────────────────────────────────────────────────
  const products = [
    ['无线蓝牙耳机',  '高品质真无线蓝牙5.3耳机，主动降噪，续航30小时',    299, 200, '电子产品'],
    ['MacBook Pro 14','M3 Pro芯片, 18GB内存, 512GB SSD, 深空黑',      16999, 50, '电子产品'],
    ['iPhone 15 Pro', 'A17 Pro芯片, 钛金属设计, 4800万像素相机',       8999, 120, '电子产品'],
    ['机械键盘',      '87键热插拔红轴，RGB背光，PBT键帽',              399, 300, '电子产品'],
    ['4K显示器',      '27英寸IPS面板, HDR400, Type-C 65W反向充电',     2499, 80, '电子产品'],
    ['运动T恤',       '速干面料，透气排汗，四季百搭',                    89, 500, '服装'],
    ['牛仔裤',        '弹力修身直筒，经典水洗蓝，纯棉牛仔布',            199, 400, '服装'],
    ['羽绒服',        '90%白鹅绒，防风防水面料，-30°C抗寒',            599, 150, '服装'],
    ['运动鞋',        '轻量化设计，EVA缓震中底，透气网面',              329, 350, '服装'],
    ['棒球帽',        '纯棉刺绣，可调节尺寸，多色可选',                  59, 600, '服装'],
    ['有机牛奶',      '新西兰进口有机纯牛奶，1L×6盒装',                 79, 800, '食品'],
    ['进口咖啡豆',    '埃塞俄比亚耶加雪菲，中度烘焙，227g',             68, 300, '食品'],
    ['坚果礼盒',      '每日坚果混合装，30袋/盒，年货送礼首选',           128, 250, '食品'],
    ['特级初榨橄榄油', '西班牙原瓶进口，500ml，适合凉拌沙拉',             89, 200, '食品'],
    ['百花蜂蜜',      '秦岭深山野生百花蜜，500g天然纯正',               49, 400, '食品'],
    ['JavaScript高级程序设计', '第4版，前端开发者必读经典',              99, 100, '图书'],
    ['深入理解计算机系统',     '原书第3版，CSAPP经典教材',               139, 80, '图书'],
    ['算法导论',              '第3版，MIT经典算法教材',                  89, 60, '图书'],
    ['设计模式',              '可复用面向对象软件的基础，GoF经典',        59, 90, '图书'],
    ['React实战',             '从入门到精通，含Hooks与Next.js实战',      69, 120, '图书'],
    ['智能台灯',      'LED护眼台灯，色温亮度无级调节，支持智能语音控制',   199, 250, '家居'],
    ['空气净化器',    'HEPA滤网，PM2.5实时监测，适用面积40㎡',          1299, 100, '家居'],
    ['扫地机器人',    '激光导航，3000Pa大吸力，自动回充',               1999, 60, '家居'],
    ['电动牙刷',      '声波振动，5种模式，IPX7防水',                    199, 300, '家居'],
    ['胶囊咖啡机',    '19bar高压萃取，一键操作，30秒即饮',              499, 150, '家居'],
  ];
  products.forEach(([name, desc, price, stock, cat]) => {
    db.run('INSERT INTO products (name,description,price,stock,category,status) VALUES (?,?,?,?,?,?)',
      [name, desc, price, stock, cat, 1]);
  });

  // ── 订单 ────────────────────────────────────────────────────────────
  const statuses = ['pending', 'paid', 'shipped', 'delivered', 'cancelled'];
  const addresses = [
    '北京市朝阳区建国路88号', '上海市浦东新区陆家嘴环路100号',
    '广州市天河区天河路385号', '深圳市南山区科技园南路16号',
    '杭州市西湖区文三路90号',
  ];
  for (let i = 0; i < 50; i++) {
    const now = new Date();
    now.setDate(now.getDate() - Math.floor(Math.random() * 60));
    const dateStr = now.toISOString().replace('T', ' ').slice(0, 19);
    const orderNo = `ORD${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}${String(i).padStart(4,'0')}`;
    const userId = (i % 5) + 1;
    const amount = Math.floor(Math.random() * 8000 + 100);
    const status = statuses[Math.floor(Math.random() * statuses.length)];
    const addr = addresses[Math.floor(Math.random() * addresses.length)];
    db.run(
      "INSERT INTO orders (order_no,user_id,total_amount,status,address,phone,receiver,remark,created_at) VALUES (?,?,?,?,?,?,?,?,?)",
      [orderNo, userId, amount, status, addr, `138${String(Math.floor(Math.random()*100000000)).padStart(8,'0')}`, `收件人${i+1}`, '', dateStr]
    );
    const itemCount = Math.floor(Math.random() * 3) + 1;
    for (let j = 0; j < itemCount; j++) {
      const pid = Math.floor(Math.random() * 25) + 1;
      const pname = products[pid - 1][0];
      db.run(
        "INSERT INTO order_items (order_id,product_id,product_name,product_image,price,quantity) VALUES (?,?,?,?,?,?)",
        [i + 1, pid, pname, '', Math.floor(Math.random() * 2000 + 50), Math.floor(Math.random() * 3) + 1]
      );
    }
  }

  // ── 帖子 ────────────────────────────────────────────────────────────
  const postData = [
    [2, '今天发现一家超好吃的餐厅！', '在三里屯偶然走进一家日料小店，omakase套餐真的绝了！三文鱼入口即化，师傅手艺一流。人均300左右，性价比超高，强烈推荐给大家！', 32, 8],
    [4, '分享我的读书笔记 |《原子习惯》', '最近读了James Clear的《原子习惯》，核心观点：微小的改变能带来显著的结果。关键要建立身份认同，而不是仅仅设定目标。每天进步1%，一年后你会变得强大37倍。', 45, 12],
    [1, '周末去了趟故宫，太美了！', '趁着好天气去了故宫，冬天的故宫别有一番韵味。角楼倒影、红墙金瓦、配上蓝天白云，随手一拍就是壁纸。建议大家避开节假日去，体验感拉满！', 67, 15],
    [5, '新入手的数码好物推荐', '刚收到的AirPods Pro 3代，降噪效果比2代提升太多了。还有这个机械键盘，红轴打字手感绝了。最后推荐一下这个27寸4K显示器，程序员必备！', 28, 6],
    [3, '健身打卡第30天', '从0开始健身一个月，体重从75kg降到71kg。主要靠控制饮食+每天30分钟有氧+隔天力量训练。分享一下我的训练计划和饮食搭配，希望能帮到想减脂的朋友。', 89, 23],
    [2, '旅行攻略：云南自由行7天', '大理→丽江→香格里拉，7天人均花费4500元。洱海骑行、玉龙雪山、虎跳峡徒步，每一站都值得。附详细行程安排和住宿推荐，快收藏！', 120, 35],
    [4, '美食DIY：自制提拉米苏', '第一次尝试做提拉米苏，没想到成功了！用的马斯卡彭芝士+手指饼干+浓缩咖啡，层层叠叠的口感太棒了。详细食谱和步骤都在下面，小白也能学会！', 56, 18],
    [5, '好物分享：秋冬护肤品推荐', '干皮星人的秋冬续命好物！SK-II神仙水+珂润面霜+Laneige唇膜，三件套用了一个月，皮肤状态肉眼可见变好了。还有平价替代推荐~', 73, 21],
    [1, '学习编程的心得体会', '自学前端半年的感悟：1.不要一上来就学框架，先打好HTML/CSS/JS基础 2.多做项目，光看视频没用 3.GitHub是最好的简历 4.坚持比天赋更重要。共勉！', 95, 28],
    [3, '城市漫步：上海外滩夜景', '夜晚的外滩真的太美了！对面陆家嘴的灯光秀配上黄浦江的倒影，随手拍都是大片。推荐从南京路步行到外滩，一路上可以感受老上海的风情。', 41, 9],
    [2, '每周书单推荐 Vol.5', '本周推荐三本书：《被讨厌的勇气》、《人类简史》、《小王子》。每本都是不同领域的经典，适合不同心境下阅读。你最近在看什么书？评论区分享一下~', 38, 14],
    [4, '程序员的日常 | 加班篇', '今天又是debugging到深夜的一天…最后发现bug是因为少了一个分号。分享一些提高效率的VSCode插件和快捷键，希望能帮大家少加点班！', 62, 19],
  ];
  postData.forEach(([userId, title, content, likes, comments]) => {
    db.run('INSERT INTO posts (user_id,title,content,images,like_count,comment_count) VALUES (?,?,?,?,?,?)',
      [userId, title, content, '[]', likes, comments]);
  });

  // ── 评论种子 ────────────────────────────────────────────────────────
  const commentData = [
    [1, 3, '求地址！看起来太好吃了'],
    [1, 4, '已加入书单，感谢分享'],
    [2, 1, '故宫冬天去真的很棒'],
    [3, 5, '太厉害了，加油！'],
    [4, 2, '红轴确实手感好'],
    [5, 1, '洱海骑行也太浪漫了'],
    [6, 3, '收藏了，周末试试做'],
    [7, 4, '干皮星人感谢分享！'],
    [8, 2, '说得太对了，基础最重要'],
    [9, 5, '上海夜景yyds'],
  ];
  commentData.forEach(([postId, userId, content]) => {
    db.run('INSERT INTO comments (post_id,user_id,content) VALUES (?,?,?)', [postId, userId, content]);
  });

  // ── 通知种子数据 ──────────────────────────────────────────────────────
  const notifSeed = [
    [1, 'order_anomaly', '订单超时未支付', '订单 ORD202501120003（¥3,520）已超过24小时未支付，客户：小红薯', 'order_unpaid', 4],
    [1, 'order_anomaly', '高额订单已取消', '订单 ORD202501080012（¥6,800）已被取消，客户：小明同学', 'order_cancelled_high', 13],
    [1, 'low_stock', '库存不足提醒', '商品「MacBook Pro 14」(电子产品) 库存仅剩 5 件，请及时补货', 'product', 2],
    [1, 'low_stock', '商品已售罄', '商品「算法导论」(图书) 已售罄，请及时补货或下架', 'product_out', 18],
    [1, 'low_stock', '库存不足提醒', '商品「扫地机器人」(家居) 库存仅剩 3 件，请及时补货', 'product', 23],
    [1, 'system', '系统更新通知', '系统已升级至 v2.0 版本，新增消息通知功能，请查看更新日志', '', null],
    [1, 'system', '安全提醒', '检测到您的账号在新设备上登录，如非本人操作请及时修改密码', '', null],
    [1, 'order_anomaly', '订单异常退款', '订单 ORD202501150021（¥1,299）申请退款，原因：商品质量问题', 'order_refund', 22],
  ];
  notifSeed.forEach(([userId, type, title, content, refType, refId]) => {
    db.run('INSERT INTO notifications (user_id,type,title,content,ref_type,ref_id) VALUES (?,?,?,?,?,?)',
      [userId, type, title, content, refType, refId]);
  });

  // ── 站内信种子数据 ────────────────────────────────────────────────────
  const msgSeed = [
    [2, 1, '关于订单配送问题', '管理员您好，我的订单ORD202501100005已经3天了还没发货，能帮忙催一下吗？谢谢！'],
    [4, 1, '建议增加商品分类', '管理员好，建议增加数码配件的分类，目前耳机和键盘都放在电子产品类目下，不太方便查找。'],
    [5, 1, '提交商品评价功能建议', '希望能增加商品评价功能，方便买家参考其他用户的使用体验。'],
    [3, 1, '活动优惠咨询', '请问最近有什么促销活动吗？想趁活动入手几本书和一些食品。'],
  ];
  msgSeed.forEach(([from, to, title, content]) => {
    db.run('INSERT INTO messages (from_user_id,to_user_id,title,content) VALUES (?,?,?,?)',
      [from, to, title, content]);
  });

  // ── 系统设置种子数据 ──────────────────────────────────────────────────
  const settingsSeed = [
    // 基础设置
    ['general', 'site_name',       'PixelCommerce',   '站点名称',     'text',     '', 1, '系统显示的站点名称'],
    ['general', 'site_description', '企业级电商管理系统', '站点描述',   'text',     '', 2, '站点的简短描述'],
    ['general', 'admin_email',     'admin@pixelcommerce.com', '管理员邮箱', 'text', '', 3, '系统管理员联系邮箱'],
    ['general', 'language',        'zh-CN',           '系统语言',     'select',   'zh-CN:中文,en-US:English', 4, ''],
    ['general', 'timezone',        'Asia/Shanghai',   '时区',         'select',   'Asia/Shanghai:上海,Asia/Tokyo:东京,America/New_York:纽约,Europe/London:伦敦', 5, ''],
    ['general', 'maintenance_mode', 'false',           '维护模式',     'switch',   '', 6, '开启后前台将显示维护页面'],
    // 支付配置
    ['payment', 'alipay_enabled',  'true',            '支付宝支付',   'switch',   '', 1, '是否启用支付宝支付'],
    ['payment', 'alipay_appid',    '2021000000000001','支付宝 AppID', 'text',     '', 2, '支付宝开放平台应用ID'],
    ['payment', 'alipay_private_key','',              '支付宝私钥',   'password', '', 3, '支付宝应用私钥（RSA2）'],
    ['payment', 'alipay_public_key','',               '支付宝公钥',   'password', '', 4, '支付宝公钥'],
    ['payment', 'wechat_enabled',  'true',            '微信支付',     'switch',   '', 5, '是否启用微信支付'],
    ['payment', 'wechat_appid',    'wx0000000000000001','微信 AppID', 'text',     '', 6, '微信支付应用ID'],
    ['payment', 'wechat_mchid',    '1600000001',      '微信商户号',   'text',     '', 7, '微信支付商户号'],
    ['payment', 'wechat_api_key',  '',                '微信 API 密钥','password', '', 8, '微信支付APIv3密钥'],
    ['payment', 'payment_timeout',  '30',             '支付超时(分钟)','number',  '', 9, '订单未支付自动取消时间'],
    // 邮件配置
    ['email', 'smtp_host',         'smtp.example.com','SMTP 服务器',  'text',     '', 1, '邮件服务器地址'],
    ['email', 'smtp_port',         '465',            'SMTP 端口',    'number',   '', 2, '邮件服务器端口'],
    ['email', 'smtp_secure',       'true',           'SSL/TLS',      'switch',   '', 3, '是否启用SSL加密'],
    ['email', 'smtp_user',         'noreply@pixelcommerce.com','发件人邮箱','text','', 4, 'SMTP认证用户名'],
    ['email', 'smtp_password',     '',               '邮箱密码/授权码','password','', 5, 'SMTP认证密码或授权码'],
    ['email', 'email_from_name',   'PixelCommerce',  '发件人名称',    'text',     '', 6, '邮件显示的发件人名称'],
    ['email', 'order_notify',      'true',           '订单通知',      'switch',   '', 7, '新订单时发送邮件通知管理员'],
    ['email', 'stock_notify',      'true',           '库存通知',      'switch',   '', 8, '库存不足时发送邮件提醒'],
    // 日志配置
    ['log', 'log_level',           'info',           '日志级别',      'select',   'debug:Debug,info:Info,warn:Warn,error:Error', 1, '系统日志输出级别'],
    ['log', 'log_retain_days',     '30',             '日志保留天数',   'number',  '', 2, '自动清理超过N天的日志'],
    ['log', 'access_log',          'true',           '访问日志',      'switch',   '', 3, '记录API请求访问日志'],
    ['log', 'error_log',           'true',           '错误日志',      'switch',   '', 4, '记录系统错误日志'],
    ['log', 'slow_query_threshold','1000',            '慢查询阈值(ms)','number',  '', 5, '超过该时间的请求将被记录'],
    // OSS 存储配置
    ['oss', 'storage_type',        'local',          '存储类型',      'select',   'local:本地存储,aliyun:阿里云OSS,qiniu:七牛云,tencent:腾讯COS,aws:AWS S3', 1, '文件存储方式'],
    ['oss', 'oss_access_key',      '',               'Access Key',   'password', '', 2, 'OSS访问密钥ID'],
    ['oss', 'oss_secret_key',      '',               'Secret Key',   'password', '', 3, 'OSS访问密钥Secret'],
    ['oss', 'oss_bucket',          '',               'Bucket 名称',  'text',     '', 4, '存储桶名称'],
    ['oss', 'oss_region',          '',               'Region',       'text',     '', 5, '存储区域，如 oss-cn-hangzhou'],
    ['oss', 'oss_endpoint',        '',               'Endpoint',     'text',     '', 6, '访问端点URL'],
    ['oss', 'oss_cdn_domain',      '',               'CDN 域名',     'text',     '', 7, '自定义CDN加速域名'],
    ['oss', 'upload_max_size',     '10',             '最大上传(MB)',  'number',   '', 8, '单个文件最大上传大小'],
    ['oss', 'upload_allowed_types','jpg,jpeg,png,gif,webp,pdf,doc,docx,xls,xlsx','允许类型','text','', 9, '允许上传的文件扩展名'],
  ];
  settingsSeed.forEach(([group, key, value, label, type, options, sort, desc]) => {
    db.run('INSERT INTO system_settings (group_name,key,value,label,type,options,sort,description) VALUES (?,?,?,?,?,?,?,?)',
      [group, key, value, label, type, options, sort, desc]);
  });

  // ── 敏感词种子数据 ──────────────────────────────────────────────────
  const sensitiveWordsSeed = [
    ['赌博', 'gambling', 3], ['博彩', 'gambling', 3], ['网赌', 'gambling', 3],
    ['代开发票', 'fraud', 3], ['刷单', 'fraud', 2], ['假货', 'fraud', 2],
    ['传销', 'fraud', 3], ['诈骗', 'fraud', 3], ['洗钱', 'fraud', 3],
    ['色情', 'adult', 3], ['约炮', 'adult', 3],
    ['枪支', 'violence', 3], ['毒品', 'violence', 3],
    ['代购', 'spam', 1], ['加微信', 'spam', 1], ['免费领取', 'spam', 1],
    ['日赚', 'spam', 2], ['月入过万', 'spam', 2], ['躺赚', 'spam', 2],
    ['私聊', 'spam', 1], ['优惠券群', 'spam', 1],
    ['傻逼', 'abuse', 2], ['垃圾', 'abuse', 1], ['废物', 'abuse', 1],
  ];
  sensitiveWordsSeed.forEach(([word, category, level]) => {
    db.run('INSERT INTO sensitive_words (word, category, level) VALUES (?,?,?)', [word, category, level]);
  });

  // ── 举报种子数据 ────────────────────────────────────────────────────
  const reportsSeed = [
    [4, 'post', 1, '垃圾广告', '这个帖子像是广告推广'],
    [5, 'post', 3, '内容不当', '标题涉及敏感话题'],
    [3, 'comment', 2, '言语攻击', '评论内容包含人身攻击'],
  ];
  reportsSeed.forEach(([reporter, ttype, tid, reason, desc]) => {
    db.run('INSERT INTO reports (reporter_id, target_type, target_id, reason, description) VALUES (?,?,?,?,?)',
      [reporter, ttype, tid, reason, desc]);
  });

  // ── 审核日志种子数据 ────────────────────────────────────────────────
  db.run("INSERT INTO audit_logs (operator_id, action, target_type, target_id, detail) VALUES (?,?,?,?,?)",
    [1, 'approve_post', 'post', 1, '通过帖子审核']);
  db.run("INSERT INTO audit_logs (operator_id, action, target_type, target_id, detail) VALUES (?,?,?,?,?)",
    [1, 'add_sensitive_words', 'sensitive_words', null, '初始化敏感词库']);
  db.run("INSERT INTO audit_logs (operator_id, action, target_type, target_id, detail) VALUES (?,?,?,?,?)",
    [2, 'pin_post', 'post', 2, '置顶帖子']);

  // ── 勋章种子数据 ────────────────────────────────────────────────────
  const badgesSeed = [
    // [name, label, description, icon, category, condition_type, condition_value, points_reward, exp_reward, sort]
    ['first_post',     '初次发帖',    '发布第一篇帖子',          '📝', 'milestone', 'post_count',     1,   10,  20, 1],
    ['post_10',        '笔耕不辍',    '累计发布10篇帖子',        '✍️', 'milestone', 'post_count',    10,   50, 100, 2],
    ['post_50',        '创作达人',    '累计发布50篇帖子',        '🖊️', 'milestone', 'post_count',    50,  200, 500, 3],
    ['first_comment',  '初次评论',    '发布第一条评论',          '💬', 'milestone', 'comment_count',  1,    5,  10, 4],
    ['comment_50',     '评论达人',    '累计发布50条评论',        '🗣️', 'milestone', 'comment_count', 50,  100, 200, 5],
    ['first_like',     '初次点赞',    '第一次给别人点赞',        '👍', 'milestone', 'like_count',     1,    3,   5, 6],
    ['like_100',       '点赞狂魔',    '累计点赞100次',          '❤️', 'milestone', 'like_count',   100,   80, 150, 7],
    ['liked_10',       '小有人气',    '帖子获得10个赞',          '🌟', 'social',    'liked_received', 10,   30,  50, 8],
    ['liked_100',      '人气之星',    '帖子获得100个赞',         '⭐', 'social',    'liked_received',100,  150, 300, 9],
    ['checkin_3',      '三天打卡',    '连续签到3天',             '📅', 'checkin',   'checkin_streak',  3,   15,  30, 10],
    ['checkin_7',      '周签达人',    '连续签到7天',             '🔥', 'checkin',   'checkin_streak',  7,   50, 100, 11],
    ['checkin_30',     '月签王者',    '连续签到30天',            '👑', 'checkin',   'checkin_streak', 30,  200, 500, 12],
    ['checkin_total_7','签到新手',    '累计签到7天',             '✅', 'checkin',   'checkin_total',   7,   20,  40, 13],
    ['checkin_total_30','签到老手',   '累计签到30天',            '🏅', 'checkin',   'checkin_total',  30,  100, 200, 14],
    ['points_100',     '小有积蓄',    '积分达到100',             '💰', 'growth',    'points',        100,    0,  30, 15],
    ['points_1000',    '积分大户',    '积分达到1000',            '💎', 'growth',    'points',       1000,    0, 100, 16],
    ['level_3',        '初出茅庐',    '等级达到3级',             '🎯', 'growth',    'level',           3,   20,   0, 17],
    ['level_5',        '社区达人',    '等级达到5级',             '🏆', 'growth',    'level',           5,   50,   0, 18],
    ['level_8',        '社区大神',    '等级达到8级',             '🌈', 'growth',    'level',           8,  200,   0, 19],
  ];
  badgesSeed.forEach(([name, label, desc, icon, cat, condType, condVal, ptsRew, expRew, sort]) => {
    db.run('INSERT INTO badges (name,label,description,icon,category,condition_type,condition_value,points_reward,exp_reward,sort) VALUES (?,?,?,?,?,?,?,?,?,?)',
      [name, label, desc, icon, cat, condType, condVal, ptsRew, expRew, sort]);
  });

  db.save();
  console.log('✅ 初始数据已创建');
}

// ── 启动 ─────────────────────────────────────────────────────────────
async function start() {
  await db.init();
  seed();
  startNotificationScheduler();
  app.listen(config.port, () => {
    console.log(`🚀 服务器运行在 http://localhost:${config.port}`);
  });
}

start().catch(err => {
  console.error('启动失败:', err);
  process.exit(1);
});
