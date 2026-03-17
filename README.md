# Clinic Bot Frontend
# Run Project Locally

## 1. Clone the Repo
```bash
git clone https://github.com/Aadya-health-sciences-pvt-ltd/clinic_bot_front_end.git
cd clinic_bot_front_end
```

## 2. Create `.env`
Choose one:

**HTTPS**
```
NEXT_PUBLIC_WEBSOCKET_URL_BASE=wss://localhost:8000/ws/
```

**HTTP**
```
NEXT_PUBLIC_WEBSOCKET_URL_BASE=ws://localhost:8000/ws/
```

## 3. Install Dependencies
```bash
npm install
```

## 4. Start Dev Server
```bash
npm run dev
```

App runs at: **http://localhost:9002**
