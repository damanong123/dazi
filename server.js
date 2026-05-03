const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;
const JWT_SECRET = 'typing-game-secret-key-2024';

app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

const DATA_DIR = path.join(__dirname, 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const SCORES_FILE = path.join(DATA_DIR, 'scores.json');

if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}

function readJSON(file) {
    if (!fs.existsSync(file)) return [];
    const data = fs.readFileSync(file, 'utf-8');
    return JSON.parse(data || '[]');
}

function writeJSON(file, data) {
    fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf-8');
}

function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return res.status(401).json({ error: '未登录' });

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.status(403).json({ error: 'token无效' });
        req.user = user;
        next();
    });
}

app.post('/api/register', (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) {
        return res.status(400).json({ error: '用户名和密码不能为空' });
    }

    const users = readJSON(USERS_FILE);
    if (users.find(u => u.username === username)) {
        return res.status(400).json({ error: '用户名已存在' });
    }

    const hashedPassword = bcrypt.hashSync(password, 8);
    const newUser = {
        id: Date.now(),
        username,
        password: hashedPassword,
        createdAt: new Date().toISOString()
    };
    users.push(newUser);
    writeJSON(USERS_FILE, users);

    res.status(201).json({ message: '注册成功' });
});

app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) {
        return res.status(400).json({ error: '用户名和密码不能为空' });
    }

    const users = readJSON(USERS_FILE);
    const user = users.find(u => u.username === username);
    
    if (!user || !bcrypt.compareSync(password, user.password)) {
        return res.status(401).json({ error: '用户名或密码错误' });
    }

    const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '24h' });
    res.json({ token, username: user.username, userId: user.id });
});

app.get('/api/user/stats', authenticateToken, (req, res) => {
    const scores = readJSON(SCORES_FILE).filter(s => s.userId === req.user.id);
    
    if (scores.length === 0) {
        return res.json({
            totalGames: 0,
            bestSpeed: 0,
            avgAccuracy: 0,
            totalErrors: 0
        });
    }

    const bestSpeed = Math.max(...scores.map(s => s.speed || 0));
    const avgAccuracy = (scores.reduce((sum, s) => sum + (s.accuracy || 0), 0) / scores.length).toFixed(1);
    const totalErrors = scores.reduce((sum, s) => sum + (s.errors || 0), 0);

    res.json({
        totalGames: scores.length,
        bestSpeed,
        avgAccuracy: parseFloat(avgAccuracy),
        totalErrors
    });
});

app.get('/api/user/history', authenticateToken, (req, res) => {
    const scores = readJSON(SCORES_FILE)
        .filter(s => s.userId === req.user.id)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 20);
    
    res.json(scores);
});

app.post('/api/score', authenticateToken, (req, res) => {
    const { mode, speed, accuracy, errors, grade, time, wordCount } = req.body;
    
    const scores = readJSON(SCORES_FILE);
    const newScore = {
        id: Date.now(),
        userId: req.user.id,
        username: req.user.username,
        mode,
        speed: speed || 0,
        accuracy: accuracy || 0,
        errors: errors || 0,
        grade: grade || 'C',
        time: time || 0,
        wordCount: wordCount || 0,
        createdAt: new Date().toISOString()
    };
    
    scores.push(newScore);
    writeJSON(SCORES_FILE, scores);
    
    res.status(201).json({ message: '成绩已保存', score: newScore });
});

const TEXT_POOL = [
    "先帝创业未半而中道崩殂，今天下三分，益州疲弊，此诚危急存亡之秋也。然侍卫之臣不懈于内，忠志之士忘身于外者，盖追先帝之殊遇，欲报之于陛下也。诚宜开张圣听，以光先帝遗德，恢弘志士之气，不宜妄自菲薄，引喻失义，以塞忠谏之路也。",
    "宫中府中，俱为一体，陟罚臧否，不宜异同。若有作奸犯科及为忠善者，宜付有司论其刑赏，以昭陛下平明之理，不宜偏私，使内外异法也。",
    "侍中、侍郎郭攸之、费祎、董允等，此皆良实，志虑忠纯，是以先帝简拔以遗陛下。愚以为宫中之事，事无大小，悉以咨之，然后施行，必能裨补阙漏，有所广益。",
    "将军向宠，性行淑均，晓畅军事，试用于昔日，先帝称之曰能，是以众议举宠为督。愚以为营中之事，悉以咨之，必能使行阵和睦，优劣得所。",
    "亲贤臣，远小人，此先汉所以兴隆也；亲小人，远贤臣，此后汉所以倾颓也。先帝在时，每与臣论此事，未尝不叹息痛恨于桓、灵也。侍中、尚书、长史、参军，此悉贞良死节之臣，愿陛下亲之信之，则汉室之隆，可计日而待也。",
    "臣本布衣，躬耕于南阳，苟全性命于乱世，不求闻达于诸侯。先帝不以臣卑鄙，猥自枉屈，三顾臣于草庐之中，咨臣以当世之事，由是感激，遂许先帝以驱驰。后值倾覆，受任于败军之际，奉命于危难之间，尔来二十有一年矣。",
    "先帝知臣谨慎，故临崩寄臣以大事也。受命以来，夙夜忧叹，恐托付不效，以伤先帝之明；故五月渡泸，深入不毛。今南方已定，兵甲已足，当奖率三军，北定中原，庶竭驽钝，攘除奸凶，兴复汉室，还于旧都。此臣所以报先帝而忠陛下之职分也。至于斟酌损益，进尽忠言，则攸之、祎、允之任也。",
    "愿陛下托臣以讨贼兴复之效，不效，则治臣之罪，以告先帝之灵。若无兴德之言，则责攸之、祎、允等之慢，以彰其咎；陛下亦宜自谋，以咨诹善道，察纳雅言，深追先帝遗诏。臣不胜受恩感激。今当远离，临表涕零，不知所言。",
    "初，权谓吕蒙曰：卿今当涂掌事，不可不学！蒙辞以军中多务。权曰：孤岂欲卿治经为博士邪！但当涉猎，见往事耳。卿言多务，孰若孤？孤常读书，自以为大有所益。蒙乃始就学。及鲁肃过寻阳，与蒙论议，大惊曰：卿今者才略，非复吴下阿蒙！蒙曰：士别三日，即更刮目相待，大兄何见事之晚乎！肃遂拜蒙母，结友而别。",
    "山不在高，有仙则名。水不在深，有龙则灵。斯是陋室，惟吾德馨。苔痕上阶绿，草色入帘青。谈笑有鸿儒，往来无白丁。可以调素琴，阅金经。无丝竹之乱耳，无案牍之劳形。南阳诸葛庐，西蜀子云亭。孔子云：何陋之有？",
    "从小丘西行百二十步，隔篁竹，闻水声，如鸣佩环，心乐之。伐竹取道，下见小潭，水尤清冽。全石以为底，近岸，卷石底以出，为坻，为屿，为嵁，为岩。青树翠蔓，蒙络摇缀，参差披拂。潭中鱼可百许头，皆若空游无所依，日光下澈，影布石上。佁然不动，俶尔远逝，往来翕忽，似与游者相乐。"
];

function getRandomText(minLength = 50, maxLength = 500) {
    let text = '';
    while (text.length < minLength) {
        const randomText = TEXT_POOL[Math.floor(Math.random() * TEXT_POOL.length)];
        text += randomText;
    }
    return text.substring(0, Math.min(text.length, maxLength));
}

app.get('/api/text', (req, res) => {
    const { length = 200 } = req.query;
    const text = getRandomText(parseInt(length));
    res.json({ text });
});

app.listen(PORT, () => {
    console.log(`打字测速游戏服务器运行在 http://localhost:${PORT}`);
});
