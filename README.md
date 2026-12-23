# แผนที่เล่าทริป

เว็บแอพทำวิดีโอแผนที่เล่าทริป เลือกเมืองและพาหนะ แล้วสร้างไฟล์ MP4 ในเครื่องของผู้ใช้เอง ไม่มีเซิร์ฟเวอร์และไม่เก็บข้อมูลผู้ใช้

- ตัวเว็บอยู่ใน `public/`
- `wrangler.jsonc` ใช้ขึ้น Cloudflare Workers แบบไฟล์นิ่ง คำสั่ง deploy: `npx wrangler deploy`

ที่มาของข้อมูล: ภาพโลกจาก NASA Blue Marble, พรมแดนจาก Natural Earth, ชื่อเมืองจาก GeoNames (CC BY 4.0), ธงจาก flag-icons (MIT)
