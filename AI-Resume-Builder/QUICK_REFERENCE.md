# 🚀 QUICK REFERENCE GUIDE

## App is Running! ✅
```
URL: http://localhost:5000
Server: Node.js + Express
Database: MongoDB (local)
```

---

## Test the App Now

### Test 1: Register as Student
1. Go to `http://localhost:5000/login`
2. Click "Register"
3. Fill form with:
   - **Name:** John Student
   - **Email:** john@example.com  
   - **Password:** 123456
4. Click Register → Should redirect to login
5. Login with those credentials
6. **Expected:** Land on `/dashboard` (student view)

### Test 2: Check Role-Based Routing
- Try visiting `/recruiter/dashboard` as student → ❌ Should see "Access denied"
- Try visiting `/resume-builder` as recruiter → ❌ Should see "Access denied"

### Test 3: Data Security
- Create 2 student accounts
- Student A goes to `/my-resumes` → Should see ONLY their resumes
- Student B goes to `/my-resumes` → Should see ONLY their resumes
- **NOT each other's resumes** ✅ No data leak!

---

## Files You Modified

```
✅ middleware/authMiddleware.js - Added role middleware
✅ routes/resumeRoutes.js - Fixed bugs, added isLoggedIn  
✅ app.js - Added smart redirects + new routes
✅ views/partials/header.ejs - Created (new file)
✅ views/partials/sidebar.ejs - Created (new file)
✅ views/partials/footer.ejs - Created (new file)
✅ views/recruiter/dashboard.ejs - Created (new file)
✅ views/admin/dashboard.ejs - Created (new file)
```

---

## Commands to Remember

```bash
# Start dev server (auto-reload)
npm run dev

# Start production
npm start

# Restart nodemon manually
# (In terminal) type: rs  [Enter]
```

---

## Next Features to Build (PHASE 2)

### Priority Order:
1. **Email Verification** - Verify email after signup
2. **Forgot Password** - Recovery flow with reset link
3. **Better Error Messages** - Replace basic text with flash messages
4. **Account Lockout** - Protection against brute force

### How to add these:
```bash
npm install express-flash nodemailer
```

---

## Bug Reference (What Was Fixed)

| Bug | Status | File | Line |
|-----|--------|------|------|
| req.user undefined in PDF | ✅ FIXED | resumeRoutes.js | 47 |
| Data leak in /my-resumes | ✅ FIXED | resumeRoutes.js | 151 |
| No role-based routing | ✅ FIXED | app.js + middleware | All |

---

## Important Notes

⚠️ **User Model Issue**: Currently just has `role` field with default "student"
- When you manually create admin/recruiter accounts in MongoDB, set `role` field to "recruiter" or "admin"
- Or modify signup to allow role selection

⚠️ **Session Storage**: Using default memory storage (not persistent)
- For production, use `connect-mongo` package to store sessions in MongoDB
- Currently sessions are lost when server restarts

✅ **What's Secure Now**: 
- User resumes are private (filtered by userId)
- Routes protected by middleware
- Passwords hashed with bcrypt

---

## Server Restart Issues?

If you get errors:
1. Check MongoDB is running: `mongod`
2. Check `.env` file has correct credentials
3. Check port 5000 is not in use
4. In terminal, type `rs` to restart nodemon

---

**You're 18-20% done! 🎉 Bugs fixed, foundation solid. Ready to build!**
