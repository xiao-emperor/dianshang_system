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

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

// ── 中间件 ───────────────────────────────────────────────────────────
app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
  credentials: true,
}));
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

  db.run("INSERT INTO users (username,password,nickname,email,role) VALUES (?,?,?,?,?)",
    ['admin', adminPwd, '管理员', 'admin@example.com', 'admin']);
  db.run("INSERT INTO users (username,password,nickname,email,role) VALUES (?,?,?,?,?)",
    ['user1', userPwd, '小红薯', 'user1@example.com', 'user']);
  db.run("INSERT INTO users (username,password,nickname,email,role) VALUES (?,?,?,?,?)",
    ['editor', userPwd, '编辑员', 'editor@example.com', 'editor']);
  db.run("INSERT INTO users (username,password,nickname,email,role) VALUES (?,?,?,?,?)",
    ['xiaoming', userPwd, '小明同学', 'xiaoming@example.com', 'user']);
  db.run("INSERT INTO users (username,password,nickname,email,role) VALUES (?,?,?,?,?)",
    ['foodie', userPwd, '美食达人', 'foodie@example.com', 'user']);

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

  db.save();
  console.log('✅ 初始数据已创建（5用户 + 25商品 + 50订单 + 12帖子 + 10评论）');
}

// ── 启动 ─────────────────────────────────────────────────────────────
async function start() {
  await db.init();
  seed();
  app.listen(config.port, () => {
    console.log(`🚀 服务器运行在 http://localhost:${config.port}`);
  });
}

start().catch(err => {
  console.error('启动失败:', err);
  process.exit(1);
});
