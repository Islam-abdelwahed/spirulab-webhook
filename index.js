const express = require("express");
const admin = require("firebase-admin");

// Initialize Firebase
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    }),
    databaseURL: process.env.FIREBASE_DATABASE_URL
  });
}

const app = express();
app.use(express.json());

// The endpoint the ESP32 will send POST requests to
app.post("/api/notify", async (req, res) => {
  const { deviceId, msg, severity } = req.body;
  
  if (severity !== 2) return res.status(200).send("Not critical, skipped");

  try {
    // Get the Flutter app's FCM token from RTDB
    const tokenSnapshot = await admin.database()
      .ref(`/device/notification_tokens/${deviceId}/token`)
      .once("value");
      
    const token = tokenSnapshot.val();
    if (!token) return res.status(404).send("Token not found");

    // Build and send the FCM message
    const payload = {
      token: token,
      notification: {
        title: "🚨 SpiruLab Critical Alert",
        body: msg || "Critical alert occurred!",
      },
      android: {
        priority: "high",
        notification: { channelId: "spirulab_alerts" }
      }
    };

    await admin.messaging().send(payload);
    return res.status(200).send("Notification sent");
  } catch (error) {
    console.error("FCM Error:", error);
    return res.status(500).send(error.message);
  }
});

// Render provides the PORT environment variable dynamically
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Webhook running on port ${PORT}`));