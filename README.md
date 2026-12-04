# Piano Falling Notes (kiểu Synthesia)

Thuần HTML + CSS + JavaScript, không cần cài đặt hay build.

## Chạy
Mở `index.html` trong trình duyệt (hoặc bật GitHub Pages).

## Tính năng
- Nốt rơi xuống bàn phím 88 phím, phím sáng khi nốt chạm
- Mở file `.mid` bất kỳ (bộ đọc MIDI tự viết)
- Chỉnh tốc độ rơi và tempo
- Click/chạm vào phím để tự chơi

## Cấu trúc
```
index.html
css/style.css
js/keyboard.js    bố cục phím
js/midiParser.js  đọc MIDI
js/song.js        bài demo
js/audio.js       âm thanh WebAudio
js/renderer.js    vẽ canvas
js/input.js       chơi bằng chuột
js/main.js        vòng lặp, UI
```

## Đưa lên GitHub Pages
```
git init
git add .
git commit -m "Piano falling notes"
git branch -M main
git remote add origin https://github.com/<user>/<repo>.git
git push -u origin main
```
Sau đó: Settings → Pages → Branch `main` / root.
