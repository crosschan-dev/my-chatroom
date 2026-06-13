const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
// 將 Express 應用程式與 HTTP 伺服器結合
const server = http.createServer(app);
// 讓 Socket.IO 附加到這個 HTTP 伺服器上，負責即時雙向通訊
const io = new Server(server);

// 加入簡易的密碼保護 (HTTP Basic Auth)
app.use((req, res, next) => {
    // 讀取並解析瀏覽器傳來的 Authorization 授權資料
    const b64auth = (req.headers.authorization || '').split(' ')[1] || '';
    const [login, password] = Buffer.from(b64auth, 'base64').toString().split(':');

    // 檢查輸入的密碼是否為 'fifa2026' (考量到方便性，帳號或密碼欄位擇一輸入即可)
    if (password === 'fifa2026' || login === 'fifa2026') {
        return next(); // 密碼正確，放行進入下一關
    }

    // 密碼錯誤或尚未驗證，要求瀏覽器跳出內建的帳密輸入視窗
    res.set('WWW-Authenticate', 'Basic realm="Private Chatroom"');
    res.status(401).send('存取被拒絕：請輸入正確的進入密碼。');
});

// 告訴伺服器：如果有靜態檔案需求（例如 HTML、CSS），請去 public 資料夾找
app.use(express.static('public'));

// 暫存聊天紀錄的陣列與最大限制數量
const chatHistory = [];
const MAX_HISTORY = 50;

// 監聽是否有客戶端（瀏覽器）連線進來
io.on('connection', (socket) => {
    console.log('一位使用者已連線！');

    // 將目前的聊天紀錄發送給剛連線的使用者
    socket.emit('chat history', chatHistory);

    // 接收新使用者加入的事件，並廣播給所有人
    socket.on('user joined', (username) => {
        socket.username = username; // 將暱稱記錄在這個使用者的 socket 連線中
        io.emit('system message', `${username} 加入了聊天室！`);
    });

    // 監聽該名使用者發送的 'chat message' 事件
    socket.on('chat message', (data) => {
        console.log(`伺服器收到來自 ${data.user} 的訊息: ${data.text}`);
        
        // 將訊息加入歷史紀錄
        chatHistory.push(data);
        if (chatHistory.length > MAX_HISTORY) {
            chatHistory.shift(); // 移除最舊的訊息，保持在限制數量內
        }
        
        // io.emit 會把這則訊息「廣播」給當前所有連線到聊天室的使用者
        io.emit('chat message', data);
    });

    // 監聽使用者關閉網頁或斷線的事件
    socket.on('disconnect', () => {
        // 如果這個連線有綁定暱稱，就廣播他離開的訊息
        if (socket.username) {
            io.emit('system message', `${socket.username} 離開了聊天室。`);
        }
        console.log('使用者已斷線。');
    });
});

// 啟動伺服器，讓它監聽雲端主機指定的通訊埠，若無則預設為 3000
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`聊天室伺服器已順利啟動！請打開瀏覽器前往 http://localhost:${PORT}`);
});
