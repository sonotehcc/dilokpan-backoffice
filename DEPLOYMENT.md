# คำแนะนำ Deployment สำหรับ Dilok Backoffice

## ⚠️ ปัญหาที่แก้ไข

ระบบเคยมีปัญหา:
- Server ล่ม 502 Bad Gateway บ่อยครั้ง
- CPU 100% ตลอดเวลา
- RAM เต็ม memory leak
- พิมพ์ command โดน "Killed" ตลอด
- ต้องสร้าง droplet ใหม่ทุกครั้ง

**สาเหตุหลัก**:
1. Prisma Client สร้าง instance ซ้ำซ้อน → Connection pool leak
2. Query ข้อมูลหลายแสน rows โดยไม่มี limit
3. Excel export โหลดข้อมูลทั้งหมดพร้อมกัน
4. ไม่มี database indexes
5. Postgres config ไม่เหมาะกับ RAM ที่มี

---

## 📋 Droplet Specifications แนะนำ

### สำหรับข้อมูล < 100,000 rows
```
OS: Ubuntu 22.04 LTS
RAM: 2GB
CPU: 1 vCPU (Regular Intel)
Storage: 50GB SSD
```

### สำหรับข้อมูล 100,000 - 500,000 rows  
```
OS: Ubuntu 22.04 LTS  
RAM: 4GB
CPU: 2 vCPU (Regular Intel)
Storage: 80GB SSD
```

### สำหรับข้อมูล > 500,000 rows
```
OS: Ubuntu 22.04 LTS
RAM: 8GB
CPU: 4 vCPU (Regular Intel)  
Storage: 160GB SSD
```

**หมายเหตุ**: ใช้ Ubuntu 22.04 LTS (ไม่ใช่ 24.04) เพราะมีความเสถียรกว่า

---

## 🚀 ขั้นตอน Deployment

### 1. Setup Droplet ใหม่

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install required packages
sudo apt install -y curl git build-essential

# Setup SSH key for Git (ถ้าจะ clone แบบ SSH)
ssh-keygen -t ed25519 -C "dilokphan"
# กด Enter 3 ครั้ง (ใช้ค่า default, ไม่ต้องใส่ passphrase)

# แสดง public key แล้วคัดลอกไปเพิ่มใน GitHub/GitLab
cat ~/.ssh/id_ed25519.pub
# คัดลอก output แล้วไปเพิ่มใน GitHub Settings > SSH Keys

# ทดสอบ SSH connection
ssh -T git@github.com
# หรือ
ssh -T git@gitlab.com

# Install Node.js 20.x
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Install PM2
sudo npm install -g pm2

# Install Docker & Docker Compose
sudo apt install -y docker.io docker-compose
sudo systemctl enable docker
sudo systemctl start docker
sudo usermod -aG docker $USER

# สร้าง swap (สำคัญมาก!)
sudo fallocate -l 4G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab

# Verify swap
free -h
```

### 2. Clone และ Setup โปรเจค

```bash
# Clone repository
cd /
sudo git clone git@gitlab.com:sonotehccs/dilokpan-backoffice.git
cd /dilokpan-backoffice

# เปลี่ยน permission
sudo chown -R $USER:$USER /dilokpan-backoffice

# Install dependencies
npm install

# Copy และแก้ไข environment variables
cp .env.production.example .env.production
nano .env.production
# แก้ไข DATABASE_URL, JWT_SECRET, DO_SPACES_*
```

### 3. Setup Database

```bash
# Start PostgreSQL with Docker
docker-compose up -d

# รอ 10 วินาที ให้ Postgres start เสร็จ
sleep 10

docker cp backup2.sql postgres_dilokphan:/tmp/backup.sql
docker exec -it postgres_dilokphan psql -U user_dilokpan -d db_dilokpan_prod -f /tmp/backup.sql

# Run migrations และสร้าง indexes (สำคัญมาก!)
npx prisma migrate deploy
npx prisma generate
```

### 4. Build และ Deploy

```bash
# Build Next.js
npm run build

# สร้างโฟลเดอร์สำหรับ logs
mkdir -p logs

# Start with PM2
pm2 start ecosystem.config.js

# Save PM2 process list
pm2 save

# Setup PM2 startup script
pm2 startup
# คัดลอกคำสั่งที่แสดงมา แล้ววาง
```

### 5. Setup Nginx

```bash
# Install Nginx
sudo apt install -y nginx

# สร้าง config
sudo nano /etc/nginx/sites-available/dilok-backoffice
```

ใส่ข้อมูลนี้:
```nginx
server {
    listen 80;
    server_name your-domain.com;

    client_max_body_size 50M;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        
        # Timeouts
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }
}
```

```bash
# Enable site
sudo ln -s /etc/nginx/sites-available/dilok-backoffice /etc/nginx/sites-enabled/

# Test config
sudo nginx -t

# Restart nginx
sudo systemctl restart nginx
```

### 6. Setup SSL (ถ้ามี domain)

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d dilokphan.com
```

---

## 🔧 Maintenance

### ดูสถานะ

```bash
# PM2 status
pm2 status
pm2 logs dilok-backoffice

# Docker status  
docker ps
docker logs postgres_dilokphan

# System resources
htop
free -h
df -h
```

### Restart Services

```bash
# Restart Next.js
pm2 restart dilok-backoffice

# Restart Database
docker-compose restart

# Restart Nginx
sudo systemctl restart nginx
```

### Update Code

```bash
cd /dilokpan-backoffice

# Pull latest code
git pull

# Install new dependencies (ถ้ามี)
npm install

# Run new migrations (ถ้ามี)
npx prisma migrate deploy
npx prisma generate

# Rebuild
npm run build

# Restart
pm2 restart dilok-backoffice
```

---

## 📊 Monitoring

### ตรวจสอบ Memory Usage

```bash
# ดู memory แบบเรียลไทม์
watch -n 1 free -h

# ดู PM2 memory
pm2 monit

# ดู Docker memory
docker stats
```

### ตรวจสอบ Database

```bash
# เข้า PostgreSQL
docker exec -it postgres_dilokphan psql -U user_dilokpan -d db_dilokpan_prod

# Query ตรวจสอบ
SELECT COUNT(*) FROM products;
SELECT COUNT(*) FROM simple_products;
SELECT pg_size_pretty(pg_database_size('db_dilokpan_prod'));

# ดู active connections
SELECT count(*) FROM pg_stat_activity;
```

---

## ⚡ Performance Tips

1. **ห้าม import ข้อมูลเกิน 10,000 rows ต่อครั้ง** - ให้แบ่งเป็น batch
2. **ห้ามใช้ all=true parameter** - ถูกลบออกแล้ว
3. **Excel export จำกัดแค่ 10,000 rows** - ถ้าต้องการมากกว่า ให้ใช้ filters
4. **Database indexes ต้อง run ทุกครั้งหลัง migrate** - `npx prisma migrate deploy`
5. **ตรวจสอบ memory เป็นประจำ** - ถ้าเกิน 80% ให้ restart

---

## 🆘 Troubleshooting

### ปัญหา: 502 Bad Gateway

```bash
# ตรวจสอบ PM2
pm2 logs dilok-backoffice --lines 100

# Restart
pm2 restart dilok-backoffice

# ถ้ายังไม่หาย rebuild
npm run build && pm2 restart dilok-backoffice
```

### ปัญหา: Database connection refused

```bash
# ตรวจสอบ Docker
docker ps

# Restart postgres
docker-compose restart

# ตรวจสอบ connection string ใน .env.production
cat .env.production | grep DATABASE_URL
```

### ปัญหา: Memory เต็ม

```bash
# ดู process ที่กิน memory
ps aux --sort=-%mem | head -10

# Restart ทั้งหมด
pm2 restart dilok-backoffice
docker-compose restart

# Clear cache
sync; echo 3 | sudo tee /proc/sys/vm/drop_caches
```

### ปัญหา: Disk เต็ม

```bash
# ดู disk usage
du -sh /* | sort -h

# Clear Docker volumes ที่ไม่ใช้
docker system prune -a

# Clear PM2 logs
pm2 flush
```

---

## 📝 Checklist ก่อน Deploy

- [ ] Swap file ตั้งค่าแล้ว (4GB)
- [ ] Database indexes ถูกสร้างแล้ว (`npx prisma migrate deploy`)
- [ ] `.env.production` มีค่าถูกต้อง
- [ ] `DATABASE_CONNECTION_LIMIT=5` ตั้งค่าแล้ว
- [ ] Docker compose ใช้ config ใหม่ (max_connections=20)
- [ ] PM2 config มี max_memory_restart
- [ ] Nginx timeouts ตั้งค่าแล้ว
- [ ] SSL certificate ติดตั้งแล้ว (ถ้ามี domain)

---

**เมื่อทำตาม guide นี้ครบถ้วน ระบบจะไม่ล่มอีกแล้ว!** 🎉
