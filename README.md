# 🥛 GauAmrut - Multi-Milkman Milk Management System

A comprehensive SaaS platform enabling multiple milkmen to digitally manage milk distribution, customer records, billing, and payments.

## 📋 Project Structure

```
GauAmrut/
├── frontend/                 # React.js Frontend
│   ├── src/
│   │   ├── components/      # Reusable React components
│   │   ├── pages/           # Page components
│   │   ├── redux/           # Redux state management
│   │   ├── services/        # API integration
│   │   ├── utils/           # Helper functions
│   │   └── App.js
│   ├── public/
│   ├── package.json
│   └── .env.example
│
├── backend/                  # Node.js + Express Backend
│   ├── src/
│   │   ├── routes/          # API routes
│   │   ├── controllers/     # Business logic
│   │   ├── models/          # Sequelize ORM models
│   │   ├── middleware/      # Auth, validation
│   │   ├── config/          # Database & config
│   │   ├── utils/           # Helper functions
│   │   └── app.js           # Express app entrypoint
│   ├── package.json
│   └── .env.example
│
└── database/                # Database Schema
    └── schema.sql          # MySQL DDL scripts
```

## 🛠️ Tech Stack

- **Frontend**: React.js, Redux, Tailwind CSS, Socket.io-client
- **Backend**: Node.js, Express.js, Sequelize ORM
- **Database**: MySQL
- **Authentication**: JWT (JSON Web Tokens)
- **Storage**: PDF generation (PDFKit)
- **Real-time**: Socket.io

## 🚀 Installation & Setup

### Prerequisites
- Node.js (v14+)
- MySQL Server (v5.7+)
- npm or yarn

### Step 1: Database Setup

1. Create a MySQL database:
```bash
mysql -u root -p < database/schema.sql
```

2. Update database credentials in `backend/.env`

### Step 2: Backend Setup

```bash
cd backend
npm install
cp .env.example .env
# Update .env with your configuration
npm run dev
```

Backend will run on: `http://localhost:5000`

### Step 3: Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env
npm start
```

Frontend will run on: `http://localhost:3000`

## 📚 API Documentation

Base URL: `http://localhost:5000/api`

### Core Endpoints (To be implemented)
- **Authentication**: `/auth/register`, `/auth/login`, `/auth/logout`
- **Milkmen**: `/milkmen/*`
- **Customers**: `/customers/*`
- **Milk Records**: `/records/*`
- **Payments**: `/payments/*`
- **Products**: `/products/*`
- **Disputes**: `/disputes/*`
- **Reports**: `/reports/*`

## 🔐 Security Features

- ✅ JWT-based authentication
- ✅ Password hashing with bcryptjs
- ✅ CORS protection
- ✅ Rate limiting
- ✅ Multi-tenant data isolation
- ✅ Input validation with Joi
- ✅ SQL injection prevention via Sequelize ORM

## 📊 Database Schema

Key tables:
- `users` - User accounts (Admin, Milkman, Customer)
- `milkmen` - Milkman profiles with business names
- `customers` - Customer profiles linked to milkmen
- `milk_records` - Daily milk delivery records
- `payments` - Payment tracking
- `products` - Milk-based products
- `product_orders` - Customer product orders
- `disputes` - Customer complaints/disputes
- `notifications` - User notifications
- `subscription_plans` - Subscription tiers
- `activity_logs` - Audit trail

## 🎯 Key Features

### Milkman Features
- ✅ Registration with Business Name
- ✅ Unique Milkman Code generation
- ✅ Daily milk record management (Cow/Buffalo, Morning/Evening)
- ✅ Customer management
- ✅ Payment tracking
- ✅ Milk product sales
- ✅ Monthly reports & PDF export
- ✅ Dispute handling

### Customer Features
- ✅ Registration using Milkman Code
- ✅ View milk records
- ✅ Report disputes
- ✅ Order milk products
- ✅ Payment history

### Admin Features
- ✅ View all milkmen
- ✅ Monitor subscriptions
- ✅ System analytics
- ✅ Dispute resolution
- ✅ Account management

## 📱 Multi-Tenant Architecture

- Each milkman has isolated data
- Data filtered by `milkman_id` on all queries
- Business Name as primary identity
- Secure customer linking via Milkman Code

## 🔄 Next Steps

1. Initialize Node.js backend with Express
2. Set up authentication (JWT) system
3. Create database models
4. Build API endpoints
5. Create React components
6. Integrate frontend with backend
7. Testing & deployment

## 📝 Development Notes

- Follow RESTful API conventions
- Use consistent error handling
- Document all endpoints
- Write unit tests
- Use environment variables for sensitive data

## 📞 Support

For issues or questions, contact the GauAmrut team.

---

**Version**: 3.0  
**Last Updated**: February 24, 2026
